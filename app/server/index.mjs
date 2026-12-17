import { openSamples } from './samples.mjs';
import { createReadStream, mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openAuthentication } from './auth.mjs';
import { identifyChemical, PubChemError, resolvePubChemReagent, searchPubChemReagents } from './pubchem.mjs';
import { verifiedReagents } from './reagent-catalog.mjs';

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.woff2': 'font/woff2',
};
const publicPages = new Set(['/login']);
const authActions = new Set(['setup', 'login', 'login-passkey-options', 'login-passkey', 'logout']);
const securityActions = new Set(['author-name', 'passkey-registration-auth', 'passkey-options', 'passkey-verify', 'passkey-remove', 'totp-options', 'totp-start', 'totp-confirm', 'totp-disable', 'password-change-options', 'password-change']);

export function createMySampleServer({ directory, webRoot, publicOrigin, localOrigin, pubchem = {
  search: searchPubChemReagents,
  resolve: resolvePubChemReagent,
  identify: identifyChemical,
} }) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const auth = openAuthentication(directory);
  const samples = openSamples(directory);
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
      const sampleRoute = pathname.match(/^\/api\/samples(?:\/([0-9A-HJKMNP-TV-Z]{16}))?$/);
      const groupRoute = pathname === '/api/groups';
      const templateRoute = pathname === '/api/templates';
      if (sampleRoute || groupRoute || templateRoute) {
        const user = auth.currentUser(request);
        if (!user) return json(response, 401, { error: 'authentication-required' });
        const uid = sampleRoute?.[1];
        if (request.method === 'GET') {
          if (templateRoute) {
            const template = samples.groups.load(url.searchParams.get('id'));
            return json(response, template ? 200 : 404, { template });
          }
          if (groupRoute) return json(response, 200, { groups: samples.groups.list(), templates: samples.groups.templates() });
          if (!uid) return json(response, 200, { samples: samples.list(url.searchParams.get('archived') === '1') });
          const sample = samples.record(uid);
          return json(response, sample ? 200 : 404, { sample });
        }
        if (!(uid ? ['PUT', 'PATCH', 'DELETE'] : ['POST']).includes(request.method)) return json(response, 405, { error: 'method-not-allowed' });
        const origin = request.headers.origin;
        if (!origins.has(origin) || new URL(origin).host !== request.headers.host ||
            !request.headers['content-type']?.match(/^application\/json(?:;|$)/i)) {
          return json(response, 403, { error: 'invalid-origin' });
        }
        const chunks = [];
        let size = 0;
        for await (const chunk of request) {
          size += chunk.length;
          if (size > 8_000_000) return json(response, 413, { error: 'invalid-input' });
          chunks.push(chunk);
        }
        const data = JSON.parse(Buffer.concat(chunks).toString());
        if (!data || typeof data !== 'object' || Array.isArray(data)) return json(response, 400, { error: 'invalid-input' });
        if (templateRoute) {
          const result = samples.createTemplate(data);
          return typeof result === 'string' ? json(response, 201, { id: result }) : json(response, result, {});
        }
        if (groupRoute) {
          const result = samples.groups.save(data);
          return json(response, result.status, {});
        }
        if (request.method === 'PATCH') {
          const result = samples.change(uid, data, user.username);
          return json(response, result.status, { error: result.error });
        }
        if (request.method === 'DELETE') {
          const result = samples.remove(uid, data.confirmation);
          return json(response, result.status, { error: result.error });
        }
        const result = samples.save(data, user.username, uid);
        return json(response, result.status, { sample: result.sample, error: result.error });
      }
      if (pathname.startsWith('/api/')) {
        if (request.method === 'GET' && pathname === '/api/auth/status') return json(response, 200, auth.status(request));
        if (request.method === 'GET' && pathname === '/api/account/security') {
          const security = auth.securityStatus(request);
          return security ? json(response, 200, security) : json(response, 401, { error: 'unauthorized' });
        }
        if (request.method === 'GET' && pathname === '/api/reagents/identify') {
          if (!auth.currentUser(request)) return json(response, 401, { error: 'unauthorized' });
          const query = url.searchParams.get('q');
          const direction = url.searchParams.get('direction');
          const minLength = direction === 'formula' ? 1 : 3;
          if (typeof query !== 'string' || query.trim().length < minLength || query.trim().length > 120 || /[\u0000-\u001f\u007f]/u.test(query) || !['name', 'formula'].includes(direction)) {
            return json(response, 400, { error: direction === 'formula' ? 'invalid-formula' : 'invalid-query' });
          }
          try {
            const cached = auth.cachedChemicalLookup(query, direction);
            if (cached) return json(response, 200, cached);
            const remote = await (pubchem.identify ?? identifyChemical)(query, direction, verifiedReagents);
            if (remote.candidates.length) {
              for (const candidate of remote.candidates) {
                if (!candidate.cid || !candidate.molarMass) continue;
                auth.saveReagent({ pubchemCid: candidate.cid, title: candidate.canonicalTitle ?? candidate.title, formula: candidate.formula,
                  molecularFormula: candidate.molecularFormula, cas: candidate.cas, molarMass: candidate.molarMass,
                  aliases: [...(candidate.aliases ?? []), candidate.title], source: candidate.evidence === 'verified-identifier' ? 'catalog' : 'pubchem' }, [query]);
              }
            }
            const result = { ...remote, query, direction };
            if (result.status !== 'unavailable') auth.saveChemicalLookup(query, direction, result);
            return json(response, 200, result);
          } catch (error) {
            if (error instanceof PubChemError) return json(response, error.status, { error: error.code });
            throw error;
          }
        }
        if (request.method === 'GET' && ['/api/reagents/search', '/api/reagents/resolve'].includes(pathname)) {
          if (!auth.currentUser(request)) return json(response, 401, { error: 'unauthorized' });
          try {
            const query = url.searchParams.get(pathname.endsWith('/search') ? 'q' : 'name');
            if (typeof query !== 'string' || query.trim().length < 3 || query.trim().length > 120 || /[\u0000-\u001f\u007f]/u.test(query)) {
              return json(response, 400, { error: 'invalid-query' });
            }
            if (pathname.endsWith('/search')) {
              const exactCached = auth.findReagents(query);
              const cached = (exactCached.length ? exactCached : auth.searchReagents(query))
                .flatMap(reagent => [reagent.title, ...reagent.aliases]);
              const searchCache = auth.cachedPubChemSearch(query);
              let remote = null;
              try {
                if (!exactCached.length && !searchCache.fresh) {
                  remote = await pubchem.search(query);
                  auth.savePubChemSearch(query, remote);
                }
              } catch (error) {
                if (!cached.length && !searchCache.terms.length) throw error;
              }
              const terms = [...new Set([...cached, ...(remote ?? searchCache.terms)])].slice(0, 8);
              return json(response, 200, { terms });
            }
            const cached = auth.findReagents(query);
            if (cached.length) return json(response, 200, { matches: cached });
            const matches = await pubchem.resolve(query);
            for (const match of matches) {
              auth.saveReagent({
                pubchemCid: match.cid,
                title: match.title,
                formula: match.formula,
                molarMass: match.molarMass,
                aliases: [match.title],
                source: 'pubchem',
              }, [query]);
            }
            return json(response, 200, { matches });
          } catch (error) {
            if (error instanceof PubChemError) return json(response, error.status, { error: error.code });
            throw error;
          }
        }
        const pubchemSettings = pathname === '/api/settings/pubchem';
        if (pubchemSettings && !auth.currentUser(request)) return json(response, 401, { error: 'unauthorized' });
        if (pubchemSettings && request.method === 'GET') return json(response, 200, { days: auth.pubchemDays() });
        const action = pathname.slice('/api/auth/'.length);
        if (request.method !== 'POST' || (!pubchemSettings && (!pathname.startsWith('/api/auth/') || (!authActions.has(action) && !securityActions.has(action))))) {
          return json(response, 404, { error: 'not-found' });
        }
        const origin = request.headers.origin;
        if (!origins.has(origin) || new URL(origin).host !== request.headers.host ||
            !request.headers['content-type']?.match(/^application\/json(?:;|$)/i)) {
          return json(response, 403, { error: 'invalid-origin' });
        }
        if (!pubchemSettings && action !== 'logout') {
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
            if (size > ((securityActions.has(action) || action === 'login-passkey') ? 16384 : 4096)) return json(response, 413, { error: 'invalid-input' });
            chunks.push(chunk);
          }
          const data = JSON.parse(Buffer.concat(chunks).toString());
          if (!data || typeof data !== 'object' || Array.isArray(data)) return json(response, 400, { error: 'invalid-input' });
          if (pubchemSettings) {
            if (!Number.isInteger(data.days) || data.days < 1 || data.days > 365) return json(response, 400, { error: 'invalid-input' });
            auth.setPubChemDays(data.days);
            return json(response, 200, { days: data.days });
          }
          if (securityActions.has(action)) {
            if (!auth.currentUser(request)) return json(response, 401, { error: 'unauthorized' });
            const result = await auth.securityAction(action, data, request, origin);
            return json(response, result.status, result.body, result.cookie);
          }
          const result = await auth.submit(action, data, request, origin);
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
  server.on('close', () => { auth.close(); samples.close(); });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.umask(0o077);
  const server = createMySampleServer({
    directory: process.env.MYSAMPLE_DATA_DIR ?? '/data',
    webRoot: process.env.MYSAMPLE_WEB_ROOT ?? '/app/dist',
    publicOrigin: process.env.MYSAMPLE_ORIGIN ?? 'https://mysample.marciobulla.com',
    localOrigin: process.env.MYSAMPLE_LOCAL_ORIGIN ?? 'http://127.0.0.1:18085',
  });
  server.listen(8080, '0.0.0.0');
}
