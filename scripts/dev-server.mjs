// Live-reload dev server. Serves the repo root and reloads open pages when any app file changes.
//   npm run dev            -> http://localhost:5173/switchback/
// No dependencies: a tiny static server plus a Server-Sent Events channel.
// <app>/env.js is generated from .env (repo root, then <app>/.env); dotfiles themselves are never served.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { appEnv, browserEnvScript } from './env.mjs';
import { createSocial } from './social.mjs';
import { createLinkCheck } from './links.mjs';
import { createGcal } from './gcal.mjs';
import { createDaily } from './daily.mjs';
import { createTryOn } from './tryon.mjs';
import { createGeminiRelay } from './gemini-relay.mjs';
import { openStore } from './store.mjs';
import { createAccounts } from './account.mjs';
import { createDailyHub } from './daily-hub.mjs';
import { createLimiter, tooMany } from './limits.mjs';

const root = path.resolve(process.argv[2] || '.');
const port = +(process.env.PORT || 5173);
// this machine only, unless HOST says otherwise (HOST=0.0.0.0 to open it on the local network)
const host = process.env.HOST || '127.0.0.1';
// Hosted mode (Render): SEAMLESS_ORIGINS lists the sites that may call /api, e.g. https://seamless.vercel.app. Requests
// that carry another Origin are refused; there is no live reload. Unset, this stays a localhost-only dev server.
const origins = (process.env.SEAMLESS_ORIGINS || '').split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
const hosted = origins.length > 0;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const SNIPPET = `<script>(()=>{const es=new EventSource('/__reload?app='+encodeURIComponent(location.pathname.split('/')[1]||''));es.onmessage=(e)=>{if(e.data==='css'){document.querySelectorAll('link[rel=stylesheet]').forEach((l)=>{const u=new URL(l.href);if(u.origin!==location.origin)return;u.searchParams.set('v',Date.now());l.href=u.href;});}else location.reload();};})();</script>`;
const clients = new Map(); // response -> app folder it was opened from, so an edit only reloads that app
const links = createLinkCheck(); // Seamless: checks the shop links the AI finds
const tryon = createTryOn({ token: () => appEnv(root, 'seam').HF_TOKEN || '', cf: () => { const e = appEnv(root, 'seam'); return { account: e.CF_ACCOUNT_ID, token: e.CF_API_TOKEN }; } }); // Seamless: try-on through one server token (optional; the page calls the Spaces itself)
// Seamless Daily: the agent that wakes on its own, and the Google Calendar it reads (private state stays in dataDir)
// hosted mode: visitors without their own key use the server's (GEMINI_RELAY_PER_HOUR caps each visitor, default 120)
const dataDir = process.env.SEAMLESS_DATA ? path.resolve(process.env.SEAMLESS_DATA) : path.join(root, '.seamless-data');
// Postgres when DATABASE_URL is set (hosted), else files in dataDir
const dbEnv = appEnv(root, 'seam');
const store = await openStore({ url: dbEnv.DATABASE_URL, unpooledUrl: dbEnv.DATABASE_URL_UNPOOLED, dataDir });
console.log(`Data: ${store.kind === 'postgres' ? 'Postgres (DATABASE_URL)' : dataDir}`);
// accounts: sign-in through Neon Auth (NEON_AUTH_BASE_URL), each closet synced encrypted (SEAMLESS_DATA_KEY)
const accounts = createAccounts({ store, baseUrl: () => appEnv(root, 'seam').NEON_AUTH_BASE_URL || '', dataKey: () => appEnv(root, 'seam').SEAMLESS_DATA_KEY || '' });
// signed in: GEMINI_RELAY_PER_HOUR per account (default 120); signed out: GEMINI_RELAY_ANON_PER_HOUR shared (default 60)
const relayModels = (process.env.SEAMLESS_MODELS || '').split(',').map((m) => m.trim()).filter(Boolean);
const relay = createGeminiRelay({ key: () => appEnv(root, 'seam').GEMINI_API_KEY || '', userOf: accounts.userOf, ...(relayModels.length ? { models: relayModels } : {}), perHour: +(process.env.GEMINI_RELAY_PER_HOUR || 120), anonPerHour: +(process.env.GEMINI_RELAY_ANON_PER_HOUR || (hosted ? 60 : 1000)) }); // local: one person, so a roomy shared budget
const social = createSocial(root, store, { userOf: accounts.userOf, requireAccount: () => hosted && accounts.enabled() }); // Seamless People: shared profiles for this demo server
const gcal = createGcal({ dataDir, store, env: () => appEnv(root, 'seam') });
// Daily: one planner per signed-in account when accounts are on; without them (local, no Neon Auth) one for this machine
const perAccount = accounts.enabled();
const hub = perAccount ? createDailyHub({ root, store, sealed: accounts.sealed, env: () => appEnv(root, 'seam') }) : null;
const daily = perAccount ? null : createDaily({ root, dataDir, store, env: () => appEnv(root, 'seam'), gcal });
console.log(`Daily: ${perAccount ? 'one per account' : 'one for this machine'}`);

// the page must be opened by a local name: a DNS-rebinding page arrives from 127.0.0.1 too, but under its own Host
const localName = (h) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(h || '');
// hosted: the Host header is the caller's to set, so only the Origin counts (a browser can't fake it); a request with
// no Origin isn't from another site's page (curl, the phone app) and still meets the limits behind it
const allowedApi = (req) => (hosted ? !req.headers.origin || origins.includes(req.headers.origin) : localName(req.headers.host));
const fail = (res) => (e) => { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); };
// try-on spends the server's Cloudflare / Hugging Face allowance: hosted, only for a signed-in account, 10 looks an hour
const tryonLimits = createLimiter();
// Sent with every response. The pages are served by Vercel when hosted (seam/vercel.json sets the same headers there).
// frame-ancestors / X-Frame-Options: no other site can show Seamless in a frame and trick clicks on it.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(self), payment=()',
  ...(hosted ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
};

http.createServer((req, res) => {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end('Bad URL'); }
  if (url === '/__reload' && !hosted) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': connected\n\n');
    clients.set(res, new URL(req.url, 'http://x').searchParams.get('app') || ''); req.on('close', () => clients.delete(res));
    return;
  }
  if (url.startsWith('/api/') && !allowedApi(req)) { res.writeHead(403); return res.end(); }
  if (['/api/links', '/api/resale', '/api/stores', '/api/photos', '/api/sizeguide', '/api/sizechart', '/api/brandsite', '/api/sitemap'].includes(url)) {
    // the link checker fetches pages on the caller's behalf: on this machine only. Hosted, every request reaches this
    // process from Render's proxy on 127.0.0.1, so its own "this computer" check can't tell; refuse it here instead.
    if (hosted) { res.writeHead(403, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'Link checks run only on the local app.' })); }
    Promise.resolve(links(req, res, url)).catch(fail(res)); return;
  }
  // Seamless calls Gemini only through this relay, on this machine too: the key never reaches a page
  if (url.startsWith('/api/gemini/')) { Promise.resolve(relay(req, res, url)).catch(fail(res)); return; }
  if (url.startsWith('/api/auth/') || url === '/api/me' || url.startsWith('/api/me/')) { Promise.resolve(accounts.handle(req, res, url)).catch(fail(res)); return; }
  if (url.startsWith('/api/tryon/')) {
    if (!hosted) { Promise.resolve(tryon.handle(req, res, url)).catch(fail(res)); return; }
    accounts.userOf(req).then((user) => {
      if (!user) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'Sign in to try looks on.' })); }
      const slot = tryonLimits.hit(user.id, 10, 3600000);
      if (!slot.ok) return tooMany(res, slot.retryAfter, 'Ten try-ons an hour. Try again later.');
      return tryon.handle(req, res, url);
    }).catch(fail(res));
    return;
  }
  // one Google Calendar for this machine: local only (hosted accounts plan without a calendar, scripts/daily-hub.mjs)
  if (url.startsWith('/api/gcal/')) {
    if (hosted || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) { res.writeHead(404); return res.end(); }
    Promise.resolve(gcal.handle(req, res, url)).catch(fail(res)); return;
  }
  if (url === '/api/daily' || url.startsWith('/api/daily/')) {
    if (!hub) { Promise.resolve(daily.handle(req, res, url)).catch(fail(res)); return; }
    accounts.userOf(req).then((user) => {
      if (!user) { res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'Sign in to use Daily.' })); }
      return hub.handle(req, res, url, user);
    }).catch(fail(res));
    return;
  }
  if (url.startsWith('/api/')) { Promise.resolve(social(req, res, url)).catch(fail(res)); return; }
  if (url.split('/').some((seg) => seg.startsWith('.'))) { res.writeHead(404); return res.end('Not found'); }
  const envMatch = /^\/([^/]+)\/env\.js$/.exec(url);
  if (envMatch && fs.existsSync(path.join(root, envMatch[1], 'index.html'))) {
    // the API key only goes to pages opened on this machine, never to other devices on the network
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && localName(req.headers.host);
    res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
    // Seamless never gets the key, even here (it goes through /api/gemini/); the other apps still read it locally
    const keyless = envMatch[1] === 'seam';
    return res.end(browserEnvScript(appEnv(root, envMatch[1]), { includeSecrets: local && !keyless, relay: hosted || keyless }));
  }
  // hosted, Vercel serves the site: this server answers only /api and env.js, never its own files (code, node_modules)
  if (hosted) { res.writeHead(404); return res.end('Not found'); }
  let p = path.join(root, url);
  if (p !== root && !p.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
    if (!url.endsWith('/')) { res.writeHead(302, { Location: url + '/' }); return res.end(); }
    p = path.join(p, 'index.html');
  }
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end('Not found'); }
  const ext = path.extname(p);
  let body = fs.readFileSync(p);
  if (ext === '.html' && !hosted) body = body.toString().replace('</body>', `${SNIPPET}</body>`);
  res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(body);
}).listen(port, host, () => console.log(hosted ? `Hosted API on ${host}:${port} for ${origins.join(', ')}` : `Dev server with live reload: http://localhost:${port}/switchback/  (also /seam/ and /spotter/)`));

let t;
// SEAMLESS_NO_RELOAD=1: no live reload (a long test run in the page survives other edits to the repo)
if (!hosted && !process.env.SEAMLESS_NO_RELOAD) fs.watch(root, { recursive: true }, (_, file) => {
  if (!file || /(^|\/)(node_modules|tests|scripts|\.git)\//.test(file) || !/(\.(html|css|js)|(^|\/)\.env)$/.test(file)) return;
  clearTimeout(t);
  t = setTimeout(() => {
    const kind = file.endsWith('.css') ? 'css' : 'reload', app = file.split('/')[0];
    console.log(`changed ${file} -> ${kind}`);
    // files outside an app folder (shared/, the root .env) reload everything
    clients.forEach((a, c) => { if (!file.includes('/') || app === 'shared' || a === app) c.write(`data: ${kind}\n\n`); });
  }, 60);
});
