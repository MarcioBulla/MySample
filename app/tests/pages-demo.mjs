// Run against a built Pages site in an isolated browser context.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:19347/MySample/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 880 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/')) errors.push(request.url());
  });
  page.setDefaultTimeout(15000);
  await page.goto(base + 'en/');
  await page.locator('[data-demo-list] a').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  if (process.env.DEMO_SCREENSHOT) await page.screenshot({ path: process.env.DEMO_SCREENSHOT, animations: 'disabled' });
  const label = await page.locator('canvas.ticket').screenshot();
  await page.click('[data-demo-banner] button');
  await page.locator('[data-dialog=scan]').first().click();
  await page.locator('#scan input[type=file]').setInputFiles(process.env.DEMO_PHOTO ||
    { name: 'matrix.png', mimeType: 'image/png', buffer: label });
  await page.locator('[data-scan-match]').waitFor();
  assert.match(await page.locator('[data-scan-match]').innerText(), /TEST-DEMO-001/);
  await page.click('#scan [type=submit]');
  await page.waitForSelector('h1:text("TEST-DEMO-001")');
  assert.equal(await page.locator('[data-original-id] code').innerText(), 'V0E8TZK05MDHJYSY');
  assert.equal(await page.isVisible('[data-demo-banner]'), false);
  const download = page.waitForEvent('download');
  await page.click('[data-print-record]');
  const pdf = await download;
  assert.equal(await pdf.failure(), null);
  if (process.env.DEMO_PDF) await pdf.saveAs(process.env.DEMO_PDF);
  await page.click('[data-dialog=new-sample]');
  await page.click('#new-sample [type=submit]');
  await page.fill('[data-note-form] input[name=title]', 'SAMPLE-TRIAL-42');
  await page.fill('[data-note-form] textarea.note-block-text', 'Local notes');
  await page.click('[data-edit-record]');
  await page.waitForSelector('[data-note-reader]:visible');
  await page.reload();
  await page.waitForSelector('[data-note-reader]:visible');
  assert.match(await page.locator('[data-note-reader]').innerText(), /Local notes/);
  await page.goto(base + 'samples/');
  await page.waitForSelector('[data-note-results] a:text("TRIAL")');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + 'es/');
  await page.waitForSelector('[data-demo-list] a:text("TRIAL")');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  page.once('dialog', dialog => dialog.accept());
  await page.click('[data-reset-demo]');
  await page.waitForFunction(() => document.querySelectorAll('[data-demo-list] a').length === 2);
  assert.deepEqual(errors, []);
  console.log('Pages demo passed: scan, record, PDF, local edits, mobile, reset, no API requests.');
} finally {
  await browser.close();
}
