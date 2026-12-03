// Seamless hosted mode: lets visitors without their own key use the server's Gemini key. The page posts the same body
// it would send Google to /api/gemini/<model>; the key is added here and never reaches the browser.
// Limits can't be dodged by changing headers: a signed-in account gets its own hourly budget, and everyone signed out
// shares one smaller budget (client IPs are not trusted; see limits.mjs). Which models may run is decided here, not by
// the page: only the exact models Seamless uses (SEAMLESS_MODELS on the server can change the list), so nobody can
// point the key at another model.
import { createLimiter, tooMany } from './limits.mjs';

const API = 'https://generativelanguage.googleapis.com/v1beta/models/';
const MAX_BODY = 25 * 1024 * 1024; // a few inline photos
// the models the app falls back through, in seam/gemini.js: FALLBACK_MODELS, then SEARCH_MODELS
export const RELAY_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash'];

export function createGeminiRelay({ key, perHour = 120, anonPerHour = 60, models = RELAY_MODELS, userOf = async () => null, fetchImpl = (...a) => fetch(...a), now = () => Date.now() }) {
  const limits = createLimiter({ now }), allowed = new Set(models);
  const send = (res, status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

  return async function handle(req, res, url) {
    const model = url.slice('/api/gemini/'.length);
    if (req.method !== 'POST' || !allowed.has(model)) return send(res, 404, { error: { message: 'Not found' } });
    const k = key();
    if (!k) return send(res, 503, { error: { message: 'AI is not set up on this server.' } });
    const user = await userOf(req).catch(() => null);
    const slot = user ? limits.hit(`user:${user.id}`, perHour, 3600000) : limits.hit('anon', anonPerHour, 3600000);
    if (!slot.ok) return tooMany(res, slot.retryAfter, user
      ? `Hourly limit reached (${perHour} requests). Try again later.`
      : 'The shared free allowance is used up for this hour. Sign in for your own allowance, or try again later.');
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > MAX_BODY) return send(res, 413, { error: { message: 'Request too large.' } }); chunks.push(c); }
    const r = await fetchImpl(API + model + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k }, body: Buffer.concat(chunks) });
    res.writeHead(r.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(await r.text());
  };
}
