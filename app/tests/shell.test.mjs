import { checkSampleSheet } from './sample-sheet.mjs';
import { fileURLToPath } from "node:url";
import { mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createMySampleServer } from '../server/index.mjs';
import { build, preview } from 'astro';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import axe from 'axe-core';

const appRoot = new URL('../', import.meta.url);
const screenshotPath = process.env.MYSAMPLE_SCREENSHOTS;
const target = process.env.MYSAMPLE_URL;
let server;
let browser;
let origin;
let routes;

before(async () => {
  if (target) {
    origin = new URL(target).origin;
  } else {
    await build({ root: appRoot });
    server = await preview({ root: fileURLToPath(appRoot), server: { host: '127.0.0.1', port: 0 } });
    origin = `http://127.0.0.1:${server.port}`;
    assert.equal((await fetch(origin)).status, 200);
  }
  const dist = new URL('dist/', appRoot);
  const files = await readdir(dist, { recursive: true });
  routes = files.filter(file => file.endsWith('index.html')).map(file => '/' + file.slice(0, -'index.html'.length));
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, chromiumSandbox: process.env.CHROMIUM_SANDBOX === '1' });
  if (screenshotPath) await mkdir(screenshotPath, { recursive: true });
});

after(async () => {
  await browser?.close();
  await server?.stop();
});

async function usePage(run, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'light', ...options });
  page.setDefaultTimeout(6000);
  try { await run(page); }
  finally { await page.close(); }
}

async function visit(page, path) {
  const response = await page.goto(new URL(path, origin).href);
  assert.equal(response?.status(), 200, path);
}

async function screenshot(page, name, fullPage = true) {
  if (screenshotPath) await page.screenshot({ path: `${screenshotPath}/${name}.png`, fullPage });
}

test('Astro startup and every built route', () => usePage(async page => {
  assert.equal(routes.length, 120);
  for (const route of routes) {
    await visit(page, route);
    assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1, route);
    if (route.endsWith('/login')) {
      assert.equal(await page.locator('a[href*="catalog"]').count(), 0);
      assert.equal(await page.locator('[data-login-passkey]').count(), 1);
    }
  }
}));

test('server bootstraps the administrator and protects private routes', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'mysample-auth-test-'));
  const probe = createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const endpoint = `http://127.0.0.1:${port}`;
  const options = {
    directory, webRoot: fileURLToPath(new URL('dist/', appRoot)),
    publicOrigin: 'https://mysample.marciobulla.com', localOrigin: endpoint,
    pubchem: {
      search: async query => {
        searchCalls += 1;
        return query.toLowerCase().includes('titanium') ? ['Titanium isopropoxide'] : [];
      },
      resolve: async () => {
        resolveCalls += 1;
        return [{ cid: 11026, title: 'Titanium isopropoxide', formula: 'C12H28O4Ti', molarMass: 284.22 }];
      },
      identify: async (query, direction) => {
        identifyCalls += 1;
        return { status: 'remote', providersUnavailable: false, candidates: [{
          cid: 11026, title: 'Titanium isopropoxide', formula: direction === 'formula' ? query : 'Ti(OC3H7)4',
          synthesisFormula: 'Ti(OC3H7)4', molecularFormula: 'C12H28O4Ti', molarMass: 284.219,
          cas: '546-68-9', source: 'PubChem', evidence: 'name-match', aliases: ['Titanium isopropoxide'],
        }] };
      },
    },
  };
  let resolveCalls = 0;
  let searchCalls = 0;
  let identifyCalls = 0;
  let app = createMySampleServer(options);
  const credentials = { username: 'test-admin', password: 'temporary-test-password' };
  const request = (action, body, headers = {}) => fetch(endpoint + '/api/auth/' + action, {
    method: 'POST', headers: { connection: 'close', origin: endpoint, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  try {
    await new Promise(resolve => app.listen(port, '127.0.0.1', resolve));
    const restricted = await fetch(endpoint + '/es/settings/labels?test=1', { redirect: 'manual' });
    assert.equal(restricted.status, 303);
    const login = new URL(restricted.headers.get('location'), endpoint);
    assert.equal(login.pathname, '/es/login');
    assert.equal(login.searchParams.get('next'), '/es/settings/labels?test=1');
    const catalog = await fetch(endpoint + '/catalog/', { redirect: 'manual' });
    assert.equal(catalog.status, 303);
    assert.match(catalog.headers.get('location'), /\/login\?/);
    assert.equal((await fetch(endpoint + '/api/reagents/identify?q=Ti(OC3H7)4&direction=formula')).status, 401);
    assert.equal((await fetch(endpoint + '/_astro/%2e%2e%2fsettings/index.html', { redirect: 'manual' })).status, 400);
    assert.equal((await request('setup', credentials, { origin: 'https://unrelated.invalid' })).status, 403);
    assert.equal((await request('setup', { ...credentials, token: 'invalid' })).status, 403);
    const tokenPath = join(directory, 'bootstrap-token');
    const bootstrapToken = (await readFile(tokenPath, 'utf8')).trim();
    await usePage(async page => {
      await page.goto(endpoint + '/labels/');
      await page.waitForURL('**/login?**');
      await page.getByLabel('Usuário').fill(credentials.username);
      await page.getByLabel('Senha').fill(credentials.password);
      await page.getByLabel('Token de primeiro acesso').fill(bootstrapToken);
      await page.getByRole('button', { name: 'Criar administrador' }).click();
      await page.getByRole('heading', { name: 'Simulação de Etiqueta', exact: true }).waitFor();
      await assert.rejects(readFile(tokenPath), { code: 'ENOENT' });
      assert.equal((await request('setup', { ...credentials, token: bootstrapToken })).status, 409);
      await page.getByLabel('Menu da conta').click();
      await page.getByText(credentials.username, { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Sair', exact: true }).click();
      await page.getByRole('dialog', { name: 'Encerrar sessão' }).getByRole('button', { name: 'Sair', exact: true }).click();
      await page.getByRole('button', { name: 'Entrar', exact: true }).waitFor();
      await page.goto(endpoint + '/settings/');
      await page.waitForURL('**/login?**');
    });
    assert.equal((await request('login', { ...credentials, password: 'incorrect' })).status, 401);
    const loginResponse = await request('login', credentials);
    assert.equal(loginResponse.status, 200);
    const responseCookie = loginResponse.headers.get('set-cookie');
    assert.match(responseCookie, /HttpOnly; SameSite=Strict/);
    const cookie = responseCookie.split(';')[0];
    const identified = await fetch(endpoint + '/api/reagents/identify?q=Titanium%20isopropoxide&direction=name', { headers: { cookie, connection: 'close' } });
    assert.equal(identified.status, 200);
    assert.equal((await identified.json()).candidates[0].cas, '546-68-9');
    const identifiedCached = await fetch(endpoint + '/api/reagents/identify?q=Titanium%20isopropoxide&direction=name', { headers: { cookie, connection: 'close' } });
    assert.equal((await identifiedCached.json()).candidates[0].formula, 'Ti(OC3H7)4');
    assert.equal(identifyCalls, 1, 'chemical identification results are cached in SQLite');
    const searchResponse = await fetch(endpoint + '/api/reagents/search?q=titanium', { headers: { cookie, connection: 'close' } });
    assert.ok((await searchResponse.json()).terms.includes('Titanium isopropoxide'));
    const repeatedSearch = await fetch(endpoint + '/api/reagents/search?q=titanium', { headers: { cookie, connection: 'close' } });
    assert.ok((await repeatedSearch.json()).terms.includes('Titanium isopropoxide'));
    assert.equal(searchCalls, 1, 'external autocomplete results are combined with local suggestions and cached in SQLite');
    const firstResolution = await fetch(endpoint + '/api/reagents/resolve?name=Titanium%20isopropoxide', { headers: { cookie, connection: 'close' } });
    assert.equal((await firstResolution.json()).matches[0].formula, 'Ti(OC3H7)4');
    assert.equal(resolveCalls, 0, 'the versioned catalog resolves the reagent without network access');
    await new Promise(resolve => app.close(resolve));
    app = createMySampleServer(options);
    await new Promise(resolve => app.listen(port, '127.0.0.1', resolve));
    const authenticated = await fetch(endpoint + '/labels/', { headers: { cookie, connection: 'close' }, redirect: 'manual' });
    assert.equal(authenticated.status, 200);
    assert.equal(authenticated.headers.get('cache-control'), 'no-store');
    assert.equal((await fetch(endpoint + '/api/reagents/resolve?name=Titanium%20isopropoxide')).status, 401);
    const localSearch = await fetch(endpoint + '/api/reagents/search?q=Titanium%20isopropoxide', { headers: { cookie, connection: 'close' } });
    assert.deepEqual((await localSearch.json()).terms.includes('Titanium isopropoxide'), true);
    const cachedQuery = await fetch(endpoint + '/api/reagents/search?q=titanium', { headers: { cookie, connection: 'close' } });
    assert.ok((await cachedQuery.json()).terms.includes('Titanium isopropoxide'));
    assert.equal(searchCalls, 1, 'the SQLite search cache survives a server restart');
    const cachedReagent = await fetch(endpoint + '/api/reagents/resolve?name=Titanium%20isopropoxide', { headers: { cookie, connection: 'close' } });
    const cachedMatches = (await cachedReagent.json()).matches;
    assert.equal(cachedMatches.length, 1);
    assert.equal(cachedMatches[0].formula, 'Ti(OC3H7)4');
    assert.equal(cachedMatches[0].molarMass, 284.219);
    assert.equal(resolveCalls, 0, 'the seeded catalog survives server restart without a PubChem request');
    const identifiedAfterRestart = await fetch(endpoint + '/api/reagents/identify?q=Titanium%20isopropoxide&direction=name', { headers: { cookie, connection: 'close' } });
    assert.equal((await identifiedAfterRestart.json()).candidates[0].title, 'Titanium isopropoxide');
    assert.equal(identifyCalls, 1, 'chemical identification cache survives a server restart');
    const ttlResponse = await fetch(endpoint + '/api/settings/pubchem', {
      method: 'POST', headers: { cookie, connection: 'close', origin: endpoint, 'Content-Type': 'application/json' }, body: JSON.stringify({ days: 1 }),
    });
    assert.equal(ttlResponse.status, 200);
    const database = new DatabaseSync(join(directory, 'auth.sqlite'));
    database.prepare('UPDATE chemical_lookup_cache SET updated_at = ?').run(Date.now() - 2 * 86400000);
    database.close();
    const refreshedAfterExpiry = await fetch(endpoint + '/api/reagents/identify?q=Titanium%20isopropoxide&direction=name', { headers: { cookie, connection: 'close' } });
    assert.equal((await refreshedAfterExpiry.json()).candidates[0].title, 'Titanium isopropoxide');
    assert.equal(identifyCalls, 2, 'expired chemical lookup cache triggers a fresh provider lookup');
    assert.equal((await request('logout', {}, { cookie })).status, 200);
    assert.equal((await fetch(endpoint + '/labels/', { headers: { cookie, connection: 'close' }, redirect: 'manual' })).status, 303);
  } finally {
    if (app.listening) await new Promise(resolve => app.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});

test('workspace and sign-in share the SVG logo and favicon', () => usePage(async page => {
  for (const [path, selector] of [['/', '.sidebar .brand-mark'], ['/', '.mobile-brand img'], ['/login', '.public-brand .brand-mark']]) {
    await page.setViewportSize({ width: selector.includes('mobile') ? 390 : 1440, height: 900 });
    await visit(page, path);
    const mark = page.locator(selector);
    assert.ok(await mark.isVisible());
    const href = await page.locator('link[rel="icon"]').getAttribute('href');
    assert.equal(await mark.getAttribute('src'), href);
    assert.ok(await mark.evaluate(async element => {
      await element.decode();
      return element.naturalWidth > 0;
    }));
    const response = await fetch(new URL(href, origin));
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /image\/svg\+xml/);
  }
}));

test('workspace navigation and demonstration group browsing', () => usePage(async page => {
  await visit(page, '/');
  const repositoryLink = page.getByRole('link', { name: 'Repositório do MySample no GitHub' });
  assert.equal(await repositoryLink.getAttribute('href'), 'https://github.com/MarcioBulla/MySample');
  assert.equal(await repositoryLink.getAttribute('target'), '_blank');
  assert.ok(await repositoryLink.locator('svg').isVisible());
  await screenshot(page, 'overview-desktop');
  const sidebar = page.getByRole('navigation', { name: 'Navegação principal' });
  await sidebar.getByRole('link', { name: 'Grupos', exact: true }).click();
  await sidebar.locator('a[href="/groups"][aria-current="page"]').waitFor();
  await page.getByRole('link', { name: 'Test', exact: true }).click();
  await page.getByRole('link', { name: 'Sample01', exact: true }).click();
  assert.equal(await page.getByRole('textbox', { name: 'Documento científico' }).inputValue(), '');
  assert.ok(await page.getByText('0123456789ABCDEF', { exact: true }).isVisible());
  await screenshot(page, 'sample-record');
  await page.getByRole('link', { name: 'Calculadora', exact: true }).last().click();
  await page.getByText('Contexto da amostra de demonstração').waitFor();
  await screenshot(page, 'calculations');
}));

test('primary actions and dialog focus', () => usePage(async page => {
  await visit(page, '/');
  const top = page.getByRole('banner');
  for (const [label, title] of [['Escanear', 'Escanear amostra'], ['Novo grupo', 'Novo grupo'], ['Nova amostra', 'Nova amostra']]) {
    const trigger = top.getByRole('button', { name: label, exact: true });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: title });
    assert.ok(await dialog.isVisible());
    if (label === 'Novo grupo') {
      assert.ok(await dialog.getByRole('button', { name: 'Criar grupo' }).isDisabled());
    }
    if (label === 'Nova amostra') {
      const group = dialog.getByRole('combobox', { name: 'Grupo' });
      await group.selectOption('test');
      assert.equal(await group.inputValue(), 'test');
      assert.ok(await dialog.getByRole('combobox', { name: 'Modelo' }).isEnabled());
      assert.ok(await dialog.getByRole('button', { name: 'Criar amostra' }).isEnabled());
      await screenshot(page, 'new-sample-dialog');
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await trigger.evaluate(element => element === document.activeElement));
  }
}));

test('global search, account menu and access state pages', () => usePage(async page => {
  await visit(page, '/');
  await page.keyboard.press('Control+k');
  const search = page.getByRole('dialog', { name: 'Busca global' });
  await search.getByRole('searchbox').fill('sem resultado');
  assert.ok(await search.getByText('Nenhum resultado.').isVisible());
  await search.getByRole('searchbox').fill('sample01');
  await search.getByRole('link', { name: /Sample01/ }).click();
  await page.waitForURL('**/samples/sample01');
  await page.getByRole('textbox', { name: 'Documento científico' }).waitFor();
  await page.getByLabel('Menu da conta').click();
  await page.getByRole('link', { name: 'Sessão necessária' }).click();
  await page.getByRole('heading', { name: 'Sessão necessária' }).waitFor();
  await page.getByRole('link', { name: 'Ver página de entrada' }).click();
  assert.ok(await page.getByRole('button', { name: 'Entrar', exact: true }).isDisabled());
  await visit(page, '/access-denied');
  assert.ok(await page.getByRole('heading', { name: 'Acesso negado' }).isVisible());
}));

test('desktop sidebar collapse and persistent theme selection', () => usePage(async page => {
  await visit(page, '/');
  await page.getByRole('button', { name: 'Recolher barra lateral' }).click();
  assert.equal(await page.locator('html').getAttribute('data-sidebar'), 'compact');
  await page.getByLabel('Tema', { exact: true }).click();
  await page.getByRole('button', { name: 'Escuro', exact: true }).click();
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.getByRole('button', { name: 'Expandir barra lateral' }).click();
  await page.setViewportSize({width:960,height:800});
  await page.waitForSelector('html[data-sidebar="compact"]');
  await page.setViewportSize({width:1366,height:850});
  await page.waitForSelector('html[data-sidebar="expanded"]');
  await screenshot(page, 'overview-dark');
  await page.getByLabel('Tema', { exact: true }).click();
  await page.getByRole('button', { name: 'Sistema', exact: true }).click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), null);
}));

test('mobile and tablet layouts keep actions available without horizontal overflow', () => usePage(async page => {
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ['/', '/samples/sample01', '/calculations', '/labels', '/print', '/guide', '/login', '/settings']) {
      await visit(page, path);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px ${path}`);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, '/');
  const drawer = page.getByRole('button', { name: 'Abrir navegação' });
  await drawer.click();
  assert.equal(await drawer.getAttribute('aria-expanded'), 'true');
  await screenshot(page, 'navigation-mobile', false);
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Amostras', exact: true }).click();
  assert.ok(await page.getByRole('heading', { name: 'Amostras', exact: true }).isVisible());
  await drawer.click();
  await page.keyboard.press('Escape');
  assert.equal(await drawer.getAttribute('aria-expanded'), 'false');
  await screenshot(page, 'samples-mobile');
  await page.getByRole('banner').getByRole('button', { name: 'Nova amostra' }).click();
  assert.ok(await page.getByRole('dialog', { name: 'Nova amostra' }).isVisible());
}));

test('update settings display the running commit and published version', () => usePage(async page => {
  const commit = 'a'.repeat(40);
  await page.route('**/release.json', route => route.fulfill({ json: { commit } }));
  await page.route('https://api.github.com/repos/MarcioBulla/MySample/releases/latest',
    route => route.fulfill({ json: { tag_name: 'v1.0.1' } }));
  await visit(page, '/settings/updates');
  await page.locator('[data-installed-revision][title="' + commit + '"]').waitFor();
  await page.getByRole('button', { name: 'Buscar atualizações' }).click();
  await page.getByText('v1.0.1', { exact: true }).waitFor();
  await visit(page, '/guide');
  const help = page.getByRole('navigation', { name: 'Tópicos da ajuda' });
  assert.deepEqual(await help.getByRole('link').allTextContents(), ['Grupos e amostras', 'Calculadora', 'Etiqueta', 'Segurança da conta']);
  await visit(page, '/guide/updates');
  assert.deepEqual(await help.getByRole('link').allTextContents(), ['Grupos e amostras', 'Calculadora', 'Etiqueta', 'Segurança da conta']);
}));

test('printer settings retain label defaults and update the safety margin', () => usePage(async page => {
  await visit(page, '/labels');
  await page.getByRole('button', { name: 'Status da impressora' }).click();
  await page.getByRole('link', { name: 'Configurações de etiquetas' }).click();
  await page.getByRole('radio', { name: '12 × 30 mm' }).check();
  await page.getByLabel('Margem de segurança (mm)').fill('3');
  await page.getByRole('slider', { name: 'Densidade de impressão' }).fill('4');
  await page.getByRole('radio', { name: '1,5 mL / 2,0 mL' }).check();
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  assert.ok(await page.getByText('Preferências salvas.').isVisible());

  await visit(page, '/labels');
  assert.ok(await page.locator('[name="stock-length"][value="30"]').isChecked());
  const firstPreview = page.locator('[data-label-simulation]').first();
  const whiteBand = Number((await firstPreview.locator('[data-white-band]').textContent()).replace(',', '.'));
  assert.ok(whiteBand >= 30 - Math.PI * 7.8 + 3);
  await page.getByRole('button', { name: 'Baixar PDF' }).click();
  assert.ok(await page.locator('[name="print-profile"][value="large"]').isChecked());
}));

test('printer session and debug survive in-app navigation', () => usePage(async page => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice() {} } }));
  await page.route(/\/label-printer\.[^/]+\.js$/, route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export function createLabelPrinter() {
        let response;
        return {
          onRawResponse(callback) { response = callback; },
          onHeartbeat() {},
          onDisconnect() {},
          async connect() { response(new Uint8Array([0x55, 0xaa])); return true; },
          async readStockSize() { return { width: 12, length: 30, source: 'paper' }; },
          details() { return { battery: 72, density: 3, densityMin: 1, densityMax: 5 }; },
        };
      }
    `,
  }));
  await visit(page, '/labels');
  const topbar = page.getByRole('banner');
  await topbar.getByRole('button', { name: 'Status da impressora' }).click();
  await topbar.getByRole('button', { name: 'Conectar Bluetooth' }).click();
  await topbar.getByRole('button', { name: 'Desconectar D11-H' }).waitFor();
  assert.equal(await topbar.getByText('Debug Bluetooth').count(), 0);
  await topbar.getByRole('link', { name: 'Configurações de etiquetas' }).click();
  const debug = page.locator('[data-printer-debug]');
  await debug.getByText(/55 aa/).waitFor();
  assert.ok(await topbar.locator('[data-printer-battery]').filter({ hasText: '72%' }).isVisible());
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Etiqueta', exact: true }).click();
  await page.locator('[data-bluetooth-print]:not([data-needs-bluetooth]):enabled').waitFor();
  assert.ok(await page.locator('[name="stock-length"][value="30"]').isChecked());
}));

test('Label gallery shows all tube sizes and rotates each preview independently', () => usePage(async page => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'bluetooth', { value: undefined }));
  await visit(page, '/labels?sample=sample01');
  assert.equal(await page.locator('.label-workspace .page-title .badge.preview').count(), 0);
  const topbar = page.getByRole('banner');
  await topbar.getByRole('button', { name: 'Status da impressora' }).click();
  assert.ok(await topbar.getByRole('button', { name: 'Conectar Bluetooth' }).isDisabled());
  await page.keyboard.press('Escape');
  assert.ok(await page.getByRole('button', { name: 'Imprimir' }).isDisabled());
  await page.getByText('Contexto da amostra de demonstração').waitFor();
  const gallery = page.locator('#simulations');
  const previews = gallery.locator('[data-label-simulation]');
  const flatPreview = page.locator('[data-flat-label-preview]');
  const fullPrintArtwork = page.locator('canvas[data-print-artwork="full"]');
  assert.equal(await previews.count(), 3);
  assert.equal(await page.locator('.label-artwork').count(), 3);
  assert.ok(await page.locator('[name="stock-length"][value="40"]').isChecked());
  assert.deepEqual(await gallery.locator('.label-overlap-legend li').allTextContents(), [
    'Área sobreposta', 'Margem de segurança', 'Área visível',
  ]);
  assert.deepEqual(await previews.getByRole('heading').allTextContents(), ['Eppendorf · 0,5 mL', 'Eppendorf · 1,5 mL', 'Eppendorf · 2,0 mL']);
  for (const length of [22, 30, 40]) {
    await page.locator('.label-control-row .stock-options').getByText(`12 × ${length} mm`, { exact: true }).click();
    assert.ok(await page.locator(`[name="stock-length"][value="${length}"]`).isChecked());
    assert.deepEqual(await flatPreview.evaluate(canvas => ({ width: canvas.width, height: canvas.height })), {
      width: Math.round(length * 300 / 25.4), height: 142,
    });
    assert.equal(await flatPreview.evaluate(canvas => canvas.toDataURL()), await fullPrintArtwork.evaluate(canvas => canvas.toDataURL()));
    const ratios = await previews.locator('.label-artwork').evaluateAll(labels => labels.map(label => {
      const { width, height } = label.getBoundingClientRect();
      return width / height;
    }));
    assert.ok(ratios.every(ratio => Math.abs(ratio - length / 12) < .02), `12 × ${length} mm aspect ratio`);
  }
  assert.equal(await previews.first().locator('[data-overlap]').textContent(), '15,5');
  assert.equal(await previews.first().locator('[data-overlap-area]').textContent(), '185,95');
  assert.ok(await previews.first().locator('.label-overlap-zone').evaluate(element => element.getBoundingClientRect().width > 0));
  assert.equal(await previews.locator('.label-artwork').count(), 3);
  const firstArtwork = previews.first().locator('[data-label-artwork]');
  const initialArtwork = await firstArtwork.evaluate(canvas => canvas.toDataURL());
  const tag = previews.first().getByRole('textbox', { name: 'Tag experimental' });
  await tag.clear();
  assert.deepEqual(await previews.locator('[data-label-line="1"]').evaluateAll(inputs => inputs.map(input => input.value)), ['', '', '']);
  assert.ok(await firstArtwork.evaluate((canvas, original) => canvas.toDataURL() !== original, initialArtwork));
  await tag.fill('TAG000');
  await tag.blur();
  assert.equal(await firstArtwork.evaluate(canvas => canvas.toDataURL()), initialArtwork);
  assert.ok(await firstArtwork.evaluate(canvas => {
    const card = canvas.closest('[data-label-simulation]');
    const width = Math.round(canvas.width * parseFloat(card.style.getPropertyValue('--stock-white-band')) / 100);
    const pixels = canvas.getContext('2d').getImageData(0, 0, width, canvas.height).data;
    return pixels.every(value => value === 255);
  }));
  await page.getByRole('button', { name: 'Baixar PDF' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Confirmar impressão' });
  assert.ok(await confirmation.getByRole('radio', { name: '12 × 40 mm' }).isChecked());
  assert.equal(await confirmation.locator('[data-print-preview]').getAttribute('src'), initialArtwork);
  await confirmation.getByRole('button', { name: 'Cancelar' }).click();
  assert.equal(await confirmation.isVisible(), false);
  await page.getByRole('button', { name: 'Baixar PDF' }).click();
  await confirmation.getByText('12 × 30 mm', { exact: true }).click();
  assert.ok(await confirmation.getByRole('radio', { name: '12 × 30 mm' }).isChecked());
  assert.notEqual(await confirmation.locator('[data-print-preview]').getAttribute('src'), initialArtwork);
  const downloadEvent = page.waitForEvent('download');
  await confirmation.getByRole('button', { name: 'Baixar PDF' }).click();
  assert.equal((await downloadEvent).suggestedFilename(), 'mysample-test-label.pdf');
  const firstTube = previews.first().locator('.label-tube-preview');
  const initial = await firstTube.evaluate(canvas => {
    const bottom = canvas.getContext('2d').getImageData(0, 340, canvas.width, canvas.height - 340).data;
    return { artwork: canvas.toDataURL(), blankBottom: bottom.every(value => value === 0) };
  });
  assert.ok(initial.blankBottom);
  await previews.first().getByRole('button', { name: 'Girar 90°' }).click();
  assert.deepEqual(await previews.locator('[data-angle]').allTextContents(), ['90°', '0°', '0°']);
  assert.ok(await firstTube.evaluate((canvas, original) => canvas.toDataURL() !== original, initial.artwork));
  await page.locator('.label-control-row').getByRole('slider').fill('180');
  assert.equal(await page.locator('[data-master-angle]').textContent(), '180°');
  assert.deepEqual(await previews.locator('[data-angle]').allTextContents(), ['180°', '180°', '180°']);
  await page.locator('.label-control-row').getByRole('slider').fill('0');
  await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); });
  await screenshot(page, 'label');
  await visit(page, '/print');
  assert.ok(await page.getByRole('heading', { level: 1, name: 'Simulação de Etiqueta' }).isVisible());
}));

test('the calculator derives molar mass, scales recipe mass and localizes the controls', () => usePage(async page => {
  let markSlowStarted;
  let slowLookupStarted;
  let releaseSlow;
  await page.route('**/api/reagents/search*', async route => {
    const query = new URL(route.request().url()).searchParams.get('q')?.toLowerCase() ?? '';
    const terms = query.includes('titanium') ? ['Titanium isopropoxide']
      : query.includes('copper') || query.includes('cobre') || query.includes('copper')
        ? ['Copper(II) sulfate pentahydrate', 'Sulfato de cobre(II) pentahidratado'] : [];
    await route.fulfill({ json: { terms } });
  });
  await page.route('**/api/reagents/resolve*', async route => {
    const name = new URL(route.request().url()).searchParams.get('name')?.toLowerCase() ?? '';
    const matches = name.includes('titanium') ? [{ cid: 11026, title: 'Titanium isopropoxide', formula: 'C12H28O4Ti', molarMass: 284.22 }]
      : name.includes('copper') || name.includes('cobre') ? [{ cid: 769, title: 'Copper(II) sulfate pentahydrate', formula: 'CuSO4·5H2O', molarMass: 249.677 }] : [];
    await route.fulfill({ json: { matches } });
  });
  await page.route('**/api/reagents/identify*', async route => {
    const url = new URL(route.request().url());
    const query = url.searchParams.get('q') ?? '';
    const direction = url.searchParams.get('direction');
    if (query === 'Slow reagent') {
      await new Promise(resolve => {
        markSlowStarted();
        releaseSlow = async () => {
          await route.fulfill({ json: { query, direction, status: 'remote', candidates: [{ title: 'Stale result', formula: 'H2O', source: 'PubChem', evidence: 'name-match' }] } });
          resolve();
        };
      });
      return;
    }
    let candidates = [];
    if (direction === 'formula' && query.replaceAll('*', '·') === 'Fe(NO3)3·9H2O') candidates = [{
      cid: 16211566, title: 'Nitrato de ferro(III) nonahidratado', formula: 'Fe(NO3)3*9H2O',
      molecularFormula: 'FeH18N3O18', cas: '7782-61-8', source: 'Verified catalog', evidence: 'verified-identifier', molarMass: 403.992,
    }];
    if (direction === 'formula' && query === 'Sr(NO3)2') candidates = [{
      cid: 24848, title: 'Nitrato de estrôncio', formula: 'Sr(NO3)2', molecularFormula: 'N2O6Sr', cas: '10042-76-9',
      source: 'Verified catalog', evidence: 'verified-identifier', molarMass: 211.628,
    }];
    if (direction === 'name' && /copper|cobre/i.test(query)) candidates = [{
      cid: 769, title: 'Copper(II) sulfate pentahydrate', formula: 'CuSO4·5H2O',
      molecularFormula: 'CuH10O9S', cas: '7758-99-8', source: 'PubChem', evidence: 'name-match', molarMass: 249.677,
    }];
    if (direction === 'name' && /titanium/i.test(query)) candidates = [{
      cid: 11026, title: 'Titanium isopropoxide', formula: 'Ti(OC3H7)4',
      molecularFormula: 'C12H28O4Ti', cas: '546-68-9', source: 'Verified catalog', evidence: 'verified-identifier', molarMass: 284.219,
    }];
    await route.fulfill({ json: { query, direction, status: candidates.length ? 'local' : 'not-found', candidates } });
  });
  const grid = page.locator('[data-reagent-grid]');
  const assertTextEventually = async (locator, expected) => {
    await locator.evaluate(async (element, text) => {
      for (let attempt = 0; attempt < 40 && element.textContent?.trim() !== text; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 25));
      }
    }, expected);
    assert.equal((await locator.textContent()).trim(), expected);
  };
  for (const [prefix, add, remove, reagent, molarMassHeading, recipeScaleHeading] of [
    ['', 'Adicionar linha', 'Remover reagente', 'Reagente', 'Massa molar (g/mol)', 'Escala do lote (%)'],
    ['/en', 'Add row', 'Remove reagent', 'Reagent', 'Molar mass (g/mol)', 'Batch scale (%)'],
    ['/es', 'Agregar fila', 'Eliminar reactivo', 'Reactivo', 'Masa molar (g/mol)', 'Escala del lote (%)'],
  ]) {
    await visit(page, prefix + '/calculations');
    assert.equal(await grid.evaluate(element => Boolean(
      element.querySelector('[data-grid-table]').compareDocumentPosition(element.querySelector('[data-chemical-results]')) & Node.DOCUMENT_POSITION_FOLLOWING,
    )), true, 'chemical suggestions appear below the reagent table');
    const callout = grid.locator('.hydrate-callout');
    assert.deepEqual(await callout.locator('code').allTextContents(), ['…·nH2O', '…*nH2O']);
    const readCallout = theme => callout.evaluate((element, theme) => {
      document.documentElement.dataset.theme = theme;
      const style = getComputedStyle(element);
      return [style.backgroundColor, style.color];
    }, theme);
    assert.notDeepEqual(await readCallout('light'), await readCallout('dark'));
    await page.evaluate(() => { delete document.documentElement.dataset.theme; });
    const addButton = grid.getByRole('button', { name: add, exact: true });
    assert.ok(await grid.getByRole('columnheader', { name: new RegExp('^' + reagent + ' ') }).isVisible());
    assert.ok(await grid.getByRole('columnheader', { name: molarMassHeading, exact: true }).isVisible());
    assert.equal(await grid.getByRole('columnheader', { name: /linha|line|fila|razão fracionária|fractional ratio|proporción fraccionaria|unidade|unit|unidad|quantidade de referência|reference amount|cantidad de referencia/i }).count(), 0);
    assert.ok(await grid.getByLabel(recipeScaleHeading).isVisible());
    assert.equal(await grid.locator('.tabulator-row').count(), 3);
    const first = grid.locator('.tabulator-row').first();
    const reagentCell = first.locator('[tabulator-field="reagent"]');
    await reagentCell.click();
    await reagentCell.locator('input').fill('CaCO3 <b>');
    await reagentCell.locator('input').press('Tab');
    assert.equal(await reagentCell.textContent(), 'CaCO3 <b>');
    assert.equal(await reagentCell.locator('b').count(), 0);

    const formula = first.locator('[tabulator-field="formula"]');
    await formula.click();
    await formula.locator('input').fill('Ca(OH)2');
    await formula.locator('input').press('Enter');
    const molarMass = first.locator('[tabulator-field="molarMass"]');
    await assertTextEventually(molarMass, prefix === '/en' ? '74.092' : '74,092');

    await molarMass.click();
    await molarMass.locator('input').fill('80');
    await molarMass.locator('input').press('Enter');
    await formula.click();
    await formula.locator('input').fill('H2O');
    await formula.locator('input').press('Enter');
    await assertTextEventually(molarMass, '80');
    await molarMass.click();
    await molarMass.locator('input').fill('');
    await molarMass.locator('input').press('Enter');
    await assertTextEventually(molarMass, prefix === '/en' ? '18.015' : '18,015');

    const ratio = first.locator('[tabulator-field="stoichiometricRatio"]');
    await ratio.click();
    await ratio.locator('input').fill('2');
    await ratio.locator('input').press('Enter');
    const purity = first.locator('[tabulator-field="purity"]');
    await purity.click();
    await purity.locator('input').fill('100');
    await purity.locator('input').press('Enter');
    await grid.getByLabel(recipeScaleHeading).fill('50');
    await assertTextEventually(first.locator('[tabulator-field="calculatedMass"]'), prefix === '/en' ? '18.015' : '18,015');

    const calculatedMass = first.locator('[tabulator-field="calculatedMass"]');
    await grid.locator('[data-scale-mode]').selectOption('ratio');
    await grid.locator('[data-scale-denominator]').fill('2');
    await formula.click();
    await formula.locator('input').fill('Fe(NO3)3*9H2O');
    await formula.locator('input').press('Enter');
    await assertTextEventually(formula.locator('.grid-reagent-value'), 'Fe(NO3)3·9H2O');
    await assertTextEventually(molarMass, prefix === '/en' ? '403.992' : '403,992');
    await assertTextEventually(calculatedMass, prefix === '/en' ? '403.992' : '403,992');
    const ironCandidate = grid.locator('.chemical-candidate').filter({ hasText: 'Nitrato de ferro(III) nonahidratado' });
    assert.ok(await ironCandidate.isVisible());
    assert.equal(await reagentCell.locator('.grid-reagent-value').textContent(), 'CaCO3 <b>', 'lookup suggestions do not overwrite a manual name');
    await ironCandidate.getByRole('button', { name: /Usar esta sugestão|Use this suggestion|Usar esta sugerencia/ }).click();
    assert.equal(await reagentCell.locator('.grid-reagent-value').textContent(), 'Nitrato de ferro(III) nonahidratado');
    await formula.click();
    assert.equal(await formula.locator('input').inputValue(), 'Fe(NO3)3*9H2O', 'formula query keeps the user-entered hydration syntax');
    await formula.locator('input').press('Escape');
    const second = grid.locator('.tabulator-row').nth(1);
    const secondFormula = second.locator('[tabulator-field="formula"]');
    await secondFormula.click();
    await secondFormula.locator('input').fill('CuSO4*5H2O');
    await secondFormula.locator('input').press('Enter');
    const expectedName = prefix === '/en' ? 'Copper(II) sulfate pentahydrate' : 'Sulfato de cobre(II) pentahidratado';
    const third = grid.locator('.tabulator-row').nth(2);
    const thirdReagent = third.locator('[tabulator-field="reagent"]');
    await thirdReagent.click();
    const nameEditor = thirdReagent.locator('input');
    await nameEditor.fill(expectedName);
    await nameEditor.press('Enter');
    assert.equal(await third.locator('[tabulator-field="formula"]').textContent(), '');
    const copperCandidate = grid.locator('.chemical-candidate').filter({ hasText: 'Copper(II) sulfate pentahydrate' });
    await copperCandidate.getByRole('button', { name: /Usar esta sugestão|Use this suggestion|Usar esta sugerencia/ }).click();
    await assertTextEventually(third.locator('[tabulator-field="formula"] .grid-reagent-value'), 'CuSO4·5H2O');
    await assertTextEventually(third.locator('[tabulator-field="molarMass"]'), prefix === '/en' ? '249.677' : '249,677');
    await secondFormula.click();
    await secondFormula.locator('input').fill('C2H6O');
    await secondFormula.locator('input').press('Enter');
    assert.match(await secondFormula.locator('a').getAttribute('href'), /pubchem.*C2H6O/);


    await formula.click();
    assert.equal(await formula.locator('input').inputValue(), 'Fe(NO3)3*9H2O');
    await formula.locator('input').fill('Fe(NO3)3·9Xx');
    await formula.locator('input').press('Enter');
    assert.equal(await formula.getAttribute('aria-invalid'), 'true');
    await assertTextEventually(molarMass, '');
    await assertTextEventually(calculatedMass, '—');

    await purity.click();
    await purity.locator('input').fill('125');
    await purity.locator('input').press('Enter');
    await purity.locator('input').waitFor();
    await purity.locator('input').press('Escape');
    await purity.click();
    const decimal = prefix === '/en' ? '98.5' : '98,5';
    await purity.locator('input').fill(decimal);
    await purity.locator('input').press('Enter');
    assert.equal(await purity.textContent(), decimal, prefix || 'pt-BR');

    await addButton.click();
    const extraRow = grid.locator('.tabulator-row').last();
    const titaniumInput = extraRow.locator('[tabulator-field="reagent"] input');
    await titaniumInput.waitFor();
    slowLookupStarted = new Promise(resolve => { markSlowStarted = resolve; });
    releaseSlow = undefined;
    await titaniumInput.fill('Slow reagent');
    await titaniumInput.press('Enter');
    await slowLookupStarted;
    const extraFormulaCell = extraRow.locator('[tabulator-field="formula"]');
    await extraFormulaCell.click();
    await extraFormulaCell.locator('input').fill('Sr(NO3)2');
    await extraFormulaCell.locator('input').press('Enter');
    const strontiumCandidate = grid.locator('.chemical-candidate').filter({ hasText: 'Nitrato de estrôncio' });
    await strontiumCandidate.waitFor();
    await releaseSlow();
    assert.equal(await grid.locator('.chemical-candidate').filter({ hasText: 'Stale result' }).count(), 0, 'a late response cannot replace newer results');
    const extraReagentCell = extraRow.locator('[tabulator-field="reagent"]');
    await extraReagentCell.click();
    const reagentEditor = extraReagentCell.locator('input');
    await reagentEditor.fill('Titanium isopropoxide');
    await reagentEditor.press('Enter');
    const titaniumCandidate = grid.locator('.chemical-candidate').filter({ hasText: 'Titanium isopropoxide' });
    await titaniumCandidate.getByRole('button', { name: /Usar esta sugestão|Use this suggestion|Usar esta sugerencia/ }).click();
    await assertTextEventually(extraRow.locator('[tabulator-field="formula"] .grid-reagent-value'), 'Ti(OC3H7)4');
    await assertTextEventually(extraRow.locator('[tabulator-field="molarMass"]'), prefix === '/en' ? '284.219' : '284,219');
    await grid.getByRole('button', { name: remove + ' 4', exact: true }).click();
    assert.equal(await grid.locator('.tabulator-row').count(), 3);
    await page.reload();
    assert.equal((await grid.locator('.tabulator-row').first().locator('[tabulator-field="reagent"] .grid-reagent-value').textContent()).trim(), '');
  }
  await page.setViewportSize({ width: 320, height: 840 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.ok(await grid.locator('.tabulator-tableholder').evaluate(element => element.scrollWidth > element.clientWidth));
  await page.setViewportSize({ width: 1280, height: 900 });
  await visit(page, '/samples/sample01');
  const reagentCell = grid.locator('.tabulator-row').first().locator('[tabulator-field="reagent"]');
  await reagentCell.click();
  const editor = reagentCell.locator('input');
  await editor.fill('Titanium isopropoxide');
  await page.keyboard.press('Enter');
  await grid.locator('.chemical-candidate').filter({ hasText: 'Titanium isopropoxide' })
    .getByRole('button', { name: 'Usar esta sugestão' }).click();
  await assertTextEventually(grid.locator('.tabulator-row').first().locator('[tabulator-field="formula"] .grid-reagent-value'), 'Ti(OC3H7)4');
}));

test('internal links, fragments and dialog destinations resolve', () => usePage(async page => {
  const normalizePath = path => path.replace(/\/$/, '') || '/';
  const knownRoutes = new Set(routes.map(normalizePath));
  for (const route of routes) {
    await visit(page, route);
    const broken = await page.evaluate(() => {
      const dialogs = Array.from(document.querySelectorAll('[data-dialog]'))
        .filter(item => !document.getElementById(item.dataset.dialog))
        .map(item => item.dataset.dialog);
      const fragments = Array.from(document.querySelectorAll('a[href^="#"]'))
        .filter(item => !document.getElementById(item.hash.slice(1)))
        .map(item => item.hash);
      const links = Array.from(document.querySelectorAll('a[href^="/"]'))
        .map(link => ({ path: new URL(link.href).pathname, locale: link.getAttribute('lang') || document.documentElement.lang }));
      return { dialogs, fragments, links };
    });
    assert.deepEqual(broken.dialogs, [], route);
    assert.deepEqual(broken.fragments, [], route);
    for (const { path, locale } of broken.links) {
      assert.ok(knownRoutes.has(normalizePath(path)), `${route} → ${path}`);
      const prefix = path.split('/')[1];
      assert.equal(({ en: 'en', es: 'es-AR' })[prefix] ?? 'pt-BR', locale, `${route} → ${path}`);
    }
  }
}));

test('axe checks representative pages and an open dialog', () => usePage(async page => {
  async function audit(name) {
    await page.evaluate(axe.source);
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } });
      return result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }));
    });

    assert.deepEqual(violations, [], name);
  }
  for (const path of ['/', '/samples/sample01', '/guide', '/login', '/settings/account', '/calculations', '/labels']) {
    await visit(page, path);
    await audit(path);
    if (path === '/settings/account') {
      assert.ok(await page.getByRole('heading', { name: /Passkeys|Chaves de acesso/ }).isVisible());
      assert.ok(await page.getByRole('heading', { name: /TOTP|autenticador/ }).isVisible());
    }
  }
  await visit(page, '/');
  await page.getByRole('button', { name: 'Nova amostra', exact: true }).click();
  await audit('new sample dialog');
  await page.keyboard.press('Escape');
  await page.getByLabel('Tema', { exact: true }).click();
  await page.getByRole('button', { name: 'Escuro', exact: true }).click();
  await audit('dark overview');
  await page.getByLabel('Tema', { exact: true }).click();
  await page.getByRole('button', { name: 'Claro', exact: true }).click();
  await visit(page, '/guide');
  await screenshot(page, 'guide');
}));

test('localized static routes set the document language and preserve the current destination', () => usePage(async page => {
  for (const [path, lang, choice, expected] of [
    ['/en/guide', 'en', 'Español (Argentina)', '/es/guide'],
    ['/es/labels?sample=sample01#main', 'es-AR', 'English', '/en/labels?sample=sample01#main'],
  ]) {
    await visit(page, path);
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    assert.equal(await page.locator(`.language-menu a[lang="${lang}"]`).getAttribute('aria-current'), 'page');
    await page.locator('.language-menu summary').click();
    await page.getByRole('link', { name: choice, exact: true }).click();
    await page.waitForURL(`**${expected}`);
    assert.equal(await page.locator('html').getAttribute('lang'), choice === 'English' ? 'en' : 'es-AR');
  }
  assert.ok(await page.getByRole('group', { name: 'Label size' }).isVisible());
  await page.setViewportSize({ width: 320, height: 840 });
  for (const path of ['/en/', '/es/']) {
    await visit(page, path);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
    await page.locator('.language-menu summary').click();
    assert.ok(await page.getByRole('link', { name: 'Português (Brasil)' }).isVisible());
  }
  await visit(page, '/');
  assert.equal(await page.locator('html').getAttribute('lang'), 'pt-BR');
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [prefix, workspace, tools, guide, settings] of [
    ['', 'Área de trabalho', 'Ferramentas', 'Ajuda', 'Configurações'],
    ['/en', 'Workspace', 'Tools', 'Help', 'Settings'],
    ['/es', 'Espacio de trabajo', 'Herramientas', 'Ayuda', 'Configuración'],
  ]) {
    await visit(page, prefix + '/');
    const sidebar = page.locator('.sidebar nav');
    assert.deepEqual(await sidebar.locator('.nav-section > p').allTextContents(), [workspace, tools]);
    assert.ok(await sidebar.locator('.nav-section').first().getByRole('link', { name: guide, exact: true }).isVisible());
    assert.equal(await sidebar.locator(`a[href="${prefix}/catalog"]`).count(), 0);
    const shortcut = sidebar.getByRole('link', { name: settings, exact: true });
    assert.equal(await shortcut.getAttribute('href'), prefix + '/settings');
    await shortcut.click();
    await page.waitForURL(url => url.pathname.replace(/\/$/, '') === prefix + '/settings');
    assert.equal(await shortcut.getAttribute('aria-current'), 'page');
    await visit(page, prefix + '/');
    await page.locator('.user-menu summary').click();
    await page.locator('.user-menu').getByRole('link', { name: settings, exact: true }).click();
    await page.waitForURL(url => url.pathname.replace(/\/$/, '') === prefix + '/settings');
    await page.getByRole('heading', { level: 1, name: settings, exact: true }).waitFor();
  }
}));

test('saved sheets export authenticated A4 documents across locales and portions', () => checkSampleSheet(browser));

test('mobile scanner reads camera, pasted Data Matrix and uploaded QR, then opens a local record', () => usePage(async page => {
  const {default: QRCode} = await import('qrcode');
  const {encodeLabelUid} = await import('../src/label-data-matrix.ts');
  const uid = 'ADWB6PS3ZQSTDXX1';
  await page.setViewportSize({width:390,height:844});
  await visit(page,'/en/');
  await page.locator('[data-dialog=scan]').first().click();
  const field=page.locator('#scan input[name=id]');
  const submit=page.locator('#scan button[type=submit]');
  const waitForCode=()=>page.waitForFunction(code=>document.querySelector('#scan input[name=id]').value===code,uid);
  await field.fill('invalid');
  await submit.click();
  assert.ok(await page.locator('#scan[open]').count());
  await page.evaluate(async modules=>{
    const canvas=document.createElement('canvas');
    // A small, off-center label in a portrait frame, as in a phone photograph.
    canvas.width=720;
    canvas.height=1280;
    const ctx=canvas.getContext('2d');
    function draw(){
      ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.save();
      ctx.translate(450, 750);
      ctx.rotate(0.055);
      ctx.fillStyle='black';
      modules.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)ctx.fillRect(x*8,y*8,8,8);}));
      ctx.restore();
    }
    draw();
    const transfer=new DataTransfer();
    transfer.items.add(new File([await new Promise(resolve=>canvas.toBlob(resolve))],'dm.png',{type:'image/png'}));
    document.querySelector('#scan').dispatchEvent(new ClipboardEvent('paste',{clipboardData:transfer,bubbles:true}));
    navigator.mediaDevices.getUserMedia=async()=>{
      const stream=canvas.captureStream(5);
      window.cameraTrack=stream.getVideoTracks()[0];
      setTimeout(draw,100);
      return stream;
    };
  },encodeLabelUid(uid));
  await waitForCode();
  await page.locator('#scan [data-camera]').click();
  await waitForCode();
  assert.equal(await page.evaluate(()=>window.cameraTrack.readyState),'ended');
  await field.fill('');
  await page.locator('#scan input[type=file]').setInputFiles({name:'qr.png',mimeType:'image/png',buffer:await QRCode.toBuffer('https://example.org/samples/record?id='+uid,{width:400})});
  await waitForCode();
  assert.ok(await page.locator('#scan').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await submit.click();
  await page.waitForURL(origin+'/en/samples/record?id='+uid);
  await page.locator('[data-dialog=scan]').first().click();
  await field.fill(uid.toLowerCase());
  await submit.click();
  await page.waitForSelector('#scan[open]',{state:'hidden'});
}));

test('furnace rate edits shift later vertices without changing their durations', () => usePage(async page => {
  await visit(page, '/furnace-ramp');
  const rows = page.locator('[data-furnace-tool] .furnace-ramp-row');
  const field = (row, column) => rows.nth(row).locator('input').nth(column);
  const add = page.locator('[data-furnace-tool] [id^="vertices-"] > button');
  const times = () => rows.evaluateAll(nodes =>
    nodes.map(node => Array.from(node.querySelectorAll('input'), input => input.value).slice(0, 2)));
  for (const [index, duration, temp] of [[1, '1h', '145'], [2, '20m', '145'], [3, '30m', '25']]) {
    if (index > 1) await add.click();
    await field(index, 1).fill(duration);
    await field(index, 2).fill(temp);
  }
  const setRate = async value => {
    await field(1, 3).fill(value);
    await field(1, 3).blur();
  };
  await setRate('1');
  assert.deepEqual(await times(), [
    ['00:00:00', '00:00:00'], ['02:00:00', '02:00:00'],
    ['02:20:00', '00:20:00'], ['02:50:00', '00:30:00'],
  ]);
  await setRate('4');
  const faster = await times();
  assert.deepEqual(faster.slice(1), [
    ['00:30:00', '00:30:00'], ['00:50:00', '00:20:00'], ['01:20:00', '00:30:00'],
  ]);
  await setRate('0.0201'); // The first step fits, but the final vertex exceeds 99:59:59.
  assert.deepEqual(await times(), faster);
}));
