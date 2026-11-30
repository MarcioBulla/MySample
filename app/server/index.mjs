import { createReadStream, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openAuthentication } from './auth.mjs';

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};
const publicPages = new Set(['/login', '/catalog', '/catalog/sample-preview']);
const authActions = new Set(['setup', 'login', 'logout']);

export function createMySampleServer({ directory, webRoot, publicOrigin, localOrigin }) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const auth = openAuthentication(directory);
  const root = resolve(webRoot);
  const origins = new Set([publicOrigin, localOrigin]);
  let attempts = 0;
  let windowEnd = 0;
  let inFlight = 0;

  function json(response, status, body, cookie) {
    if (cookie) response.setHeader('Set-Cookie', cookie);
    response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(body));
  }

  const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Frame-Options', 'DENY');
    try {
      const url = new URL(request.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      if (!pathname.startsWith('/') || pathname.includes('\\') || pathname.includes('\0') || pathname.includes('//') || pathname.split('/').some(segment => segment === '.' || segment === '..')) {
        return json(response, 400, { error: 'invalid-input' });
      }
      if (pathname.startsWith('/api/')) {
        if (request.method === 'GET' && pathname === '/api/auth/status') return json(response, 200, auth.status(request));
        const action = pathname.slice('/api/auth/'.length);
        if (!pathname.startsWith('/api/auth/') || !authActions.has(action) || request.method !== 'POST') {
          return json(response, 404, { error: 'not-found' });
        }
        const origin = request.headers.origin;
        if (!origins.has(origin) || new URL(origin).host !== request.headers.host ||
            !request.headers['content-type']?.match(/^application\/json(?:;|$)/i)) {
          return json(response, 403, { error: 'invalid-origin' });
        }
        if (action !== 'logout') {
          if (Date.now() >= windowEnd) {
            windowEnd = Date.now() + 60000;
            attempts = 0;
          }
          if (++attempts > 20 || inFlight >= 4) return json(response, 429, { error: 'too-many-attempts' });
        }
        inFlight += 1;
        try {
          let size = 0;
          const chunks = [];
          for await (const chunk of request) {
            size += chunk.length;
            if (size > 4096) return json(response, 413, { error: 'invalid-input' });
            chunks.push(chunk);
          }
          const data = JSON.parse(Buffer.concat(chunks).toString());
          if (!data || typeof data !== 'object' || Array.isArray(data)) return json(response, 400, { error: 'invalid-input' });
          const result = await auth.submit(action, data, request, origin.startsWith('https:'));
          return json(response, result.status, result.body, result.cookie);
        } finally {
          inFlight -= 1;
        }
      }
      if (!['GET', 'HEAD'].includes(request.method)) return json(response, 405, { error: 'method-not-allowed' });
      const locale = pathname.match(/^\/(en|es)(?=\/|$)/)?.[0] ?? '';
      const publicPath = pathname.slice(locale.length).replace(/(?:\/index\.html|\/)$/, '');
      const publicAsset = pathname.startsWith('/_astro/') || ['/mysample-mark.svg', '/release.json'].includes(pathname);
      if (!publicAsset && !publicPages.has(publicPath) && !auth.currentUser(request)) {
        const next = new URLSearchParams({ next: pathname + url.search });
        response.writeHead(303, { Location: `${locale}/login?${next}` });
        return response.end();
      }
      const relative = extname(pathname) ? pathname : pathname.replace(/\/$/, '') + '/index.html';
      const file = resolve(root, '.' + relative);
      if (!file.startsWith(root + sep)) return json(response, 404, { error: 'not-found' });
      let info;
      try {
        info = statSync(file);
      } catch (error) {
        if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
      }
      if (!info?.isFile()) return json(response, 404, { error: 'not-found' });
      response.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Content-Length': info.size });
      if (request.method === 'HEAD') return response.end();
      const stream = createReadStream(file);
      stream.on('error', () => response.destroy());
      response.on('close', () => stream.destroy());
      stream.pipe(response);
    } catch (error) {
      if (response.headersSent || response.destroyed) return response.destroy();
      if (error instanceof SyntaxError || error instanceof URIError) return json(response, 400, { error: 'invalid-input' });
      console.error('MySample request failed:', error.code ?? error.name);
      json(response, 500, { error: 'unavailable' });
    }
  });
  server.on('close', auth.close);
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.umask(0o077);
  const server = createMySampleServer({
    directory: process.env.MYSAMPLE_DATA_DIR ?? '/data',
    webRoot: process.env.MYSAMPLE_WEB_ROOT ?? '/app/dist',
    publicOrigin: process.env.MYSAMPLE_ORIGIN ?? 'https://mysample.marciobulla.com',
    localOrigin: process.env.MYSAMPLE_LOCAL_ORIGIN ?? 'http://127.0.0.1:18084',
  });
  server.listen(8080, '0.0.0.0');
}
