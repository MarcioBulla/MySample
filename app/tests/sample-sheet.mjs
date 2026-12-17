import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createMySampleServer } from '../server/index.mjs';

export async function checkSampleSheet(browser) {
  const directory = await mkdtemp(join(tmpdir(), 'mysample-sheet-'));
  const appRoot = new URL('../', import.meta.url);
  let app, origin, credentials, cookie;

  try {
    const probe = createServer();
    await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
    const port = probe.address().port;
    await new Promise((resolve) => probe.close(resolve));
    origin = `http://127.0.0.1:${port}`;
    app = createMySampleServer({
      directory,
      webRoot: fileURLToPath(new URL('dist/', appRoot)),
      publicOrigin: 'https://mysample.marciobulla.com',
      localOrigin: origin,
    });
    await new Promise((resolve) => app.listen(port, '127.0.0.1', resolve));
    credentials = { username: 'sheet-test', password: 'temporary-sheet-test-password' };
    const token = (await readFile(join(directory, 'bootstrap-token'), 'utf8')).trim();
    const setup = await fetch(origin + '/api/auth/setup', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ ...credentials, token }),
    });
    assert.equal(setup.status, 201);
    cookie = setup.headers.get('set-cookie').split(';')[0];
    const page = await browser.newPage({ acceptDownloads: true });
    page.setDefaultTimeout(8500);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    try {
      const create = async (title, blocks, groupKey = null) => {
        const response = await fetch(origin + '/api/samples', {
          method: 'POST',
          headers: { origin, cookie, 'content-type': 'application/json' },
          body: JSON.stringify({
            title,
            group_key: groupKey,
            tag: 'SAXS',
            lin: 'LIN001',
            author: 'Test',
            label_date: '2026-12-16',
            blocks,
          }),
        });
        assert.equal(
          response.status,
          201,
          await response
            .clone()
            .text()
            .then((t) => t.slice(0, 90)),
        );
        return (await response.json()).sample;
      };
      const lots = await create(
        'OVER-80',
        Array.from({ length: 81 }, (_, i) => ({ type: 'portion', value: 'P' + i })),
      );
      assert.equal(new Set(lots.blocks.map((b) => b.portionUid)).size, 81);
      const empty = await create('TEST-EMPTY-001', []);
      const longText = 'Synthetic note '.repeat(300);
      const many = await create('TEST-MANY-001', [
        { type: 'text', value: longText },
        {
          type: 'furnaceRamp',
          title: 'Ramp test',
          value: JSON.stringify([
            { time: '00:00:00', temperature: 25 },
            { time: '00:10:00', temperature: 125 },
          ]),
        },
        ...Array.from({ length: 24 }, (_, i) => ({
          type: 'portion',
          value: `P-${String(i + 1).padStart(2, '0')}`,
        })),
      ]);
      const logo = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 280;
        canvas.height = 100;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#00645f';
        ctx.fillRect(0, 0, 280, 100);
        ctx.fillStyle = 'white';
        ctx.font = 'bold 36px sans-serif';
        ctx.fillText('MySample', 40, 62);
        return canvas.toDataURL();
      });
      const example = await create('STF50-asdf', [
        { type: 'text', value: 'Thermal cycle and sample preparation. [Reference](https://example.org/)' },
        {
          type: 'furnaceRamp',
          title: 'Thermal cycle',
          value: JSON.stringify([
            { time: '00:00:00', temperature: 25 },
            { time: '00:08:20', temperature: 50 },
            { time: '01:31:40', temperature: 1000 },
            { time: '02:55:00', temperature: 1000 },
            { time: '03:50:00', temperature: 25 },
          ]),
        },
        { type: 'portion', value: 'SANS', tag: 'SANS', lin: 'L01', label_date: '2026-12-14' },
        { type: 'text', value: 'Independent note A.' },
        { type: 'attachment', name: 'data', extension: '.txt', value: 'YWJj' },
        { type: 'portion', value: 'DRX', tag: 'DRX', lin: 'L02', label_date: '2026-12-16' },
        { type: 'text', value: 'Independent note B.' },
        { type: 'text', value: '| Time | Value |\n| --- | --- |\n| 12 | 17 |\n\n$$E=mc^2$$' },
        { type: 'image', value: logo },
      ], 'test');
      const long = await create('LONG-' + 'A'.repeat(133), [
        { type: 'text', value: '- First\n- Second' },
        {
          type: 'calculation',
          batchScale: 1,
          rows: [{ reagent: 'Water', formula: 'H2O', molarMass: 18.015, stoichiometricRatio: 1, purity: 100 }],
        },
      ]);
      assert.equal((await fetch(origin + '/api/samples/' + example.uid)).status, 401);
      assert.equal(
        (await fetch(origin + '/samples/record?id=' + example.uid, { redirect: 'manual' })).status,
        303,
      );
      for (const [sample, prefix] of [
        [empty, ''],
        [many, '/en'],
        [example, ''],
        [long, '/es'],
      ]) {
        await page
          .context()
          .addCookies([{ name: cookie.split('=')[0], value: cookie.split('=')[1], url: origin, httpOnly: true }]);
        if (sample === example)
          await page.evaluate((src) => localStorage.setItem('mysample-record-print-logo', src), logo);
        await page.goto(origin + prefix + '/samples/record?id=' + sample.uid);
        await page.locator('[data-note-reader]').waitFor({ state: 'visible' });
        assert.equal(await page.locator('.sheet-header, .sheet-links, .scientific-sheet').count(), 0);
        assert.equal(await page.locator('[data-original-id] code').textContent(), sample.uid);
        assert.equal(await page.locator('.sample-record-heading h1').textContent(), sample.title);
        assert.equal(await page.locator('[data-record-tag]').textContent(), sample.tag);
        const portionCount = await page.locator('.portion-panels > .panel:has(.sample-portion)').count();
        assert.equal(portionCount, sample === many ? 24 : sample === example ? 2 : 0);
        assert.equal(await page.locator('[data-note-reader] .sample-portion a').count(), portionCount);
        if (sample === long) assert.equal(await page.locator('[data-note-reader] table').count(), 1);
        if (sample === example) {
          assert.equal(
            await page
              .locator('.portion-panels > .panel:has(.sample-portion)')
              .first()
              .locator('a[download]')
              .count(),
            1,
          );
          assert.equal(
            await page.locator('.portion-panels > .panel:has(.sample-portion)').last().locator('table').count(),
            1,
          );
          assert.equal(
            await page.locator('.portion-panels > .panel:has(.sample-portion)').last().locator('.katex').count(),
            1,
          );
          assert.equal(await page.locator('.portion-panels > section:first-child table').count(), 0);
        }
        if (sample === many) {
          assert.ok((await page.locator('[data-note-reader]').innerText()).includes(longText.slice(0, 80)));
          assert.ok(await page.locator('[data-note-reader] .furnace-ramp-chart').count());
        }
        if (sample === example) {
          const originalIds = await page
            .locator('[data-note-reader] .sample-portion[id]')
            .evaluateAll((nodes) => nodes.map((n) => n.id));
          await page.locator('[data-note-reader] .sample-portion a').last().click();
          await page.locator('.sample-portion[data-current]').waitFor();
          assert.deepEqual(
            await page
              .locator('[data-note-reader] .sample-portion[id]')
              .evaluateAll((nodes) => nodes.map((n) => n.id)),
            originalIds,
          );
          assert.equal(
            await page.locator('[data-original-id]').evaluate((a) => a.href),
            origin + '/samples/record?id=' + sample.uid,
          );
        }
        await page.setViewportSize({ width: 390, height: 844 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const button = page.locator('[data-print-record]');
        await button.waitFor({ state: 'visible' });
        const download = page.waitForEvent('download');
        await button.click();
        const pdf = await download;
        assert.match(pdf.suggestedFilename(), /\.pdf$/i);
        const bytes = await readFile(await pdf.path());
        assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
        const pages = bytes.toString('latin1').match(/\/Type \/Page\b/g)?.length;
        if (sample === empty) assert.equal(pages, 1);
        if (sample === many) assert.ok(pages > 2);
        if (process.env.SHEET_OUTPUT)
          await pdf.saveAs(join(process.env.SHEET_OUTPUT, sample.title.slice(0, 34) + '.pdf'));
      }
      await page.setViewportSize({ width: 1366, height: 800 });
      await page.locator('[data-edit-record]').click();
      const controls = page.locator('.reagent-grid-actions:visible');
      await controls.waitFor();
      const centers = await controls.evaluate(el =>
        [...el.querySelectorAll('label, input, button')].map(item => {
          const rect = item.getBoundingClientRect();
          return rect.y + rect.height / 2;
        }),
      );
      assert.equal(centers.length, 3);
      assert.ok(Math.max(...centers) - Math.min(...centers) < 1);
      await page.setViewportSize({ width: 390, height: 844 });
      assert.ok(await controls.evaluate(el => el.scrollWidth <= el.clientWidth));
      const { PDFDocument, rgb } = await import('pdf-lib');
      const logoPdf = await PDFDocument.create();
      for (const color of [rgb(0, 0, 1), rgb(0, 1, 0)])
        logoPdf.addPage([600, 840]).drawRectangle({ x: 350, y: 670, width: 200, height: 60, color });
      for (const [ext, mimeType, content] of [
        [
          'svg',
          'image/svg+xml',
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 840"><!--' +
            ' '.repeat(1100000) +
            '--><rect x="350" y="110" width="200" height="60" fill="green"/></svg>',
        ],
        ['pdf', 'application/pdf', await logoPdf.save()],
        [
          'eps',
          'application/postscript',
          `%!PS-Adobe-3.0 EPSF-3.0
%%BoundingBox: 0 0 200 60
1 0 0 setrgbcolor 0 0 200 60 rectfill
showpage
%%EOF`,
        ],
      ]) {
        await page.goto(origin + '/settings');
        assert.equal(await page.locator('.settings-flow [data-record-print-settings]').count(), 1);
        assert.equal(await page.locator('.subnav a[href*="record-print"]').count(), 0);
        const upload = async (buffer) => {
          await page
            .locator('[data-record-logo]:enabled')
            .setInputFiles({ name: 'logo.' + ext, mimeType, buffer });
          await page.locator('[data-record-print-settings]:not([aria-busy])').waitFor({ timeout: 50000 });
        };
        await upload(Buffer.from(content));
        assert.equal(await page.locator('[data-logo-error]').isVisible(), false, ext);
        await page.reload();
        const preview = page.locator('[data-logo-preview]');
        await preview.waitFor();
        const saved = await preview.getAttribute('src');
        await upload(Buffer.from('invalid'));
        assert.ok(await page.locator('[data-logo-error]').isVisible());
        assert.equal(await preview.getAttribute('src'), saved);
        await page.goto(origin + '/samples/record?id=' + example.uid);
        const download = page.waitForEvent('download');
        await page.locator('[data-print-record]').click();
        const exported = await download;
        const result = await PDFDocument.load(await readFile(await exported.path()));
        assert.ok(result.getPageCount() >= 2);
        if (process.env.SHEET_OUTPUT)
          await exported.saveAs(join(process.env.SHEET_OUTPUT, 'vector-' + ext + '.pdf'));
      }
      await page.goto(origin + '/settings/record-print');
      await page.locator('[data-remove-logo]').click();
      await page.locator('[data-logo-preview]').waitFor({ state: 'hidden' });
      await page.goto(origin + '/samples');
      assert.equal(await page.locator('[data-sample-sort="portions"]').count(), 0);
      const original = page.locator('[data-note-results] tr').filter({hasText:example.uid});
      assert.equal(await original.locator('td').nth(1).innerText(), 'Test');
      const partRow = page.locator('[data-note-results] tr.portion-row').filter({hasText:'STF50-asdf · SANS'});
      const filter = page.locator('[data-note-search]');
      await filter.fill('sft50');
      await partRow.waitFor();
      await filter.fill('snas');
      await partRow.waitFor();
      await filter.fill('sans');
      assert.ok((await page.locator('[data-note-results] tr').first().innerText()).includes('SANS'));
      await filter.fill('');
      const cells = await partRow.locator('td').allTextContents();
      assert.deepEqual(cells.slice(1,6), ['Test','SANS','L01',example.author,'2026-12-14']);
      assert.equal(await partRow.locator('button').count(), 0);
      assert.ok((await partRow.locator('a').getAttribute('href')).endsWith('id=' + cells[6]));
      await page.locator('[data-dialog="scan"]').first().click();
      const code = page.locator('#scan input[name=id]');
      const options = page.locator('#scan-options [role=option]');
      await code.fill(example.uid.slice(0, 8).toLowerCase());
      await options.first().waitFor();
      await code.press('ArrowDown');
      await code.press('Enter');
      assert.equal(await code.inputValue(), example.uid);
      assert.equal(await options.count(), 0);
      for (const query of ['saxs', 'lin001']) {
        await code.fill(query);
        await options.filter({ hasText: example.uid }).waitFor();
      }
      await code.fill('stf50');
      const portion = options.filter({ hasText: 'SANS' });
      const portionId = await portion.getAttribute('data-id');
      await code.fill('l01');
      await portion.waitFor();
      assert.ok((await portion.innerText()).includes('LIN L01'));
      await portion.click();
      assert.equal(await code.inputValue(), portionId);
      await page.locator('#scan button[type=submit]').click();
      await page.waitForURL(origin + '/samples/record?id=' + portionId);
      await page.locator('.sample-portion[data-current]').waitFor();
      await page.locator('[data-dialog="search"]').first().click();
      await page.locator('#global-search').fill('sft50 snas');
      await page.locator('[data-sample-results] a').filter({ hasText: portionId }).waitFor();
      await page.locator('#global-search').fill('l01');
      const result = page.locator('[data-sample-results] a').filter({ hasText: portionId });
      assert.ok((await result.innerText()).includes('TAG SANS'));
      assert.ok((await result.getAttribute('href')).endsWith('id=' + portionId));
      await page.locator('#search .dialog-header button').click();
      await page.locator('[data-dialog="scan"]').first().click();
      const { default: qr } = await import('qrcode');
      await page.locator('#scan input[type=file]').setInputFiles({
        name:'portion.png', mimeType:'image/png', buffer:await qr.toBuffer(portionId),
      });
      const summary = page.locator('[data-scan-match]');
      await summary.waitFor();
      assert.match(await summary.innerText(), /TAG SANS · LIN L01/);
      for (const name of ['M. Álvarez', '']) {
        await page.goto(origin + '/settings/account');
        const authorForm = page.locator('[data-author-form]');
        await authorForm.locator('input').fill(name);
        await authorForm.locator('button').click();
        await authorForm.getByText('Nome de autoria salvo.').waitFor();
        await page.goto(origin + '/samples/record');
        const author = page.locator('input[name=author]');
        await author.waitFor();
        assert.equal(await author.inputValue(), name || credentials.username);
        await page.goto(origin + '/samples/record?id=' + example.uid);
        await page.locator('[data-record-byline]').waitFor();
        assert.equal(await page.locator('[data-record-byline]').innerText(), example.author);
      }
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  } finally {
    if (app?.listening) await new Promise((resolve) => app.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
}
