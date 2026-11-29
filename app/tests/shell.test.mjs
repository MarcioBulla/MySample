import { fileURLToPath } from "node:url";
import { mkdir, readdir } from 'node:fs/promises';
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
  assert.equal(routes.length, 114);
  for (const route of routes) {
    await visit(page, route);
    assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1, route);
  }
}));

test('workspace, mobile header and catalog share the SVG logo and favicon', () => usePage(async page => {
  for (const [path, selector] of [['/', '.sidebar .brand-mark'], ['/', '.mobile-brand img'], ['/catalog', '.public-brand .brand-mark']]) {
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

test('workspace navigation and demonstration group filters', () => usePage(async page => {
  await visit(page, '/');
  await screenshot(page, 'overview-desktop');
  const sidebar = page.getByRole('navigation', { name: 'Navegação principal' });
  await sidebar.getByRole('link', { name: 'Grupos', exact: true }).click();
  assert.equal(await sidebar.getByRole('link', { name: 'Grupos', exact: true }).getAttribute('aria-current'), 'page');
  await page.getByRole('main').getByLabel('Visibilidade').selectOption('public');
  assert.ok(await page.getByText('Nenhum registro corresponde aos filtros.').isVisible());
  await page.getByRole('main').getByLabel('Visibilidade').selectOption('private');
  await page.getByRole('link', { name: 'Test', exact: true }).click();
  await page.getByRole('link', { name: 'Sample01', exact: true }).click();
  assert.equal(await page.getByRole('textbox', { name: 'Documento científico' }).inputValue(), '');
  assert.ok(await page.getByText('0123456789ABCDEF', { exact: true }).isVisible());
  await screenshot(page, 'sample-record');
  await page.getByRole('link', { name: 'Cálculos', exact: true }).last().click();
  assert.ok(await page.getByText('Contexto da amostra de demonstração').isVisible());
  await screenshot(page, 'calculations');
}));

test('primary actions, dialog focus and private defaults', () => usePage(async page => {
  await visit(page, '/');
  const top = page.getByRole('banner');
  for (const [label, title] of [['Escanear', 'Escanear amostra'], ['Novo grupo', 'Novo grupo'], ['Nova amostra', 'Nova amostra']]) {
    const trigger = top.getByRole('button', { name: label, exact: true });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: title });
    assert.ok(await dialog.isVisible());
    if (label === 'Novo grupo') {
      assert.equal(await dialog.getByLabel('Visibilidade').inputValue(), 'private');
      assert.ok(await dialog.getByRole('button', { name: 'Criar grupo' }).isDisabled());
    }
    if (label === 'Nova amostra') {
      assert.ok(await dialog.getByLabel('Nome da amostra').isDisabled());
      await dialog.getByRole('button', { name: 'Criar um grupo' }).click();
      assert.ok(await page.getByRole('dialog', { name: 'Novo grupo' }).isVisible());
      await page.keyboard.press('Escape');
      await trigger.click();
      await dialog.getByLabel('Grupo', { exact: true }).selectOption('test');
      assert.ok(await dialog.getByLabel('Nome da amostra').isEnabled());
      assert.equal(await dialog.getByLabel('Visibilidade').inputValue(), 'private');
      assert.ok(await dialog.getByRole('button', { name: 'Criar amostra' }).isDisabled());
      await screenshot(page, 'new-sample-dialog');
      await dialog.getByLabel('Grupo', { exact: true }).selectOption('');
      assert.ok(await dialog.getByLabel('Nome da amostra').isDisabled());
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
  assert.ok(page.url().endsWith('/samples/sample01'));
  await page.getByLabel('Menu da conta').click();
  await page.getByRole('link', { name: 'Sessão necessária' }).click();
  assert.ok(await page.getByRole('heading', { name: 'Sessão necessária' }).isVisible());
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
  await screenshot(page, 'overview-dark');
  await page.getByLabel('Tema', { exact: true }).click();
  await page.getByRole('button', { name: 'Sistema', exact: true }).click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), null);
}));

test('mobile and tablet layouts keep actions available without horizontal overflow', () => usePage(async page => {
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ['/', '/samples/sample01', '/calculations', '/labels', '/print', '/guide', '/catalog', '/settings']) {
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

test('bench handoff, planned integrations and separation of test data from public pages', () => usePage(async page => {
  await visit(page, '/labels?sample=sample01');
  await page.getByLabel('Orientação').selectOption('vertical');
  assert.match(await page.locator('[data-tube]').getAttribute('class'), /vertical/);
  await page.getByLabel('Comprimento do estoque').selectOption('40');
  assert.equal(await page.locator('[data-label-length]').textContent(), '40');
  await page.getByLabel('Autor abreviado').fill('P. Teste');
  assert.equal(await page.locator('[data-label-meta]').textContent(), 'P. Teste');
  await screenshot(page, 'label');
  await page.getByRole('link', { name: 'Ir para impressão' }).click();
  assert.ok(await page.getByText('Contexto da amostra de demonstração').isVisible());
  assert.ok(await page.getByRole('button', { name: 'Conectar via Bluetooth' }).isDisabled());
  await screenshot(page, 'print');
  await page.getByRole('button', { name: 'Revisar confirmação' }).click();
  assert.ok(await page.getByRole('button', { name: 'Confirmar impressão' }).isDisabled());
  await visit(page, '/settings/integrations');
  await page.getByRole('row', { name: /MCP/ }).getByRole('button', { name: 'Abrir' }).click();
  assert.ok(await page.getByRole('dialog', { name: 'MCP' }).isVisible());
  await visit(page, '/catalog');
  assert.ok(await page.getByText('Nenhuma ficha publicada').isVisible());
  await screenshot(page, 'catalog');
  await page.getByRole('link', { name: 'Ver layout de ficha pública' }).click();
  assert.doesNotMatch(await page.getByRole('main').innerText(), /Sample01|TEST-001|0123456789ABCDEF/);
  assert.ok(await page.getByText('Público', { exact: true }).isVisible());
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
      assert.equal(['en', 'es'].includes(prefix) ? prefix : 'pt-BR', locale, `${route} → ${path}`);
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
  for (const path of ['/', '/samples/sample01', '/guide', '/catalog', '/settings/integrations']) {
    await visit(page, path);
    await audit(path);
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
    ['/en/guide', 'en', 'Español', '/es/guide'],
    ['/es/labels?sample=sample01#main', 'es', 'English', '/en/labels?sample=sample01#main'],
  ]) {
    await visit(page, path);
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    assert.equal(await page.locator(`.language-menu a[lang="${lang}"]`).getAttribute('aria-current'), 'page');
    await page.locator('.language-menu summary').click();
    await page.getByRole('link', { name: choice, exact: true }).click();
    await page.waitForURL(`**${expected}`);
    assert.equal(await page.locator('html').getAttribute('lang'), choice === 'English' ? 'en' : 'es');
  }
  await page.getByLabel('Abbreviated author').fill('Demo researcher');
  await page.getByLabel('Abbreviated author').clear();
  assert.equal(await page.locator('[data-label-meta]').textContent(), 'Illustrative example');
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
    ['', 'Área de trabalho', 'Ferramentas', 'Guia', 'Configurações'],
    ['/en', 'Workspace', 'Tools', 'Guide', 'Settings'],
    ['/es', 'Espacio de trabajo', 'Herramientas', 'Guía', 'Configuración'],
  ]) {
    await visit(page, prefix + '/');
    const sidebar = page.locator('.sidebar nav');
    assert.deepEqual(await sidebar.locator('.nav-section > p').allTextContents(), [workspace, tools]);
    assert.ok(await sidebar.locator('.nav-section').first().getByRole('link', { name: guide, exact: true }).isVisible());
    for (const path of ['/hermes', '/catalog', '/settings']) {
      assert.equal(await sidebar.locator(`a[href="${prefix}${path}"]`).count(), 0);
    }
    await page.locator('.user-menu summary').click();
    await page.locator('.user-menu').getByRole('link', { name: settings, exact: true }).click();
    assert.equal(new URL(page.url()).pathname.replace(/\/$/, ''), prefix + '/settings');
    assert.ok(await page.getByRole('heading', { level: 1, name: settings, exact: true }).isVisible());
  }
}));
