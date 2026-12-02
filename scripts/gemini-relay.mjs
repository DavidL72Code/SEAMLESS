// Seamless hosted mode: lets visitors without their own key use the server's Gemini key. The page posts the same body
// it would send Google to /api/gemini/<model>; the key is added here and never reaches the browser. A per-visitor hourly
// cap keeps one person from spending the whole daily quota.
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';
const MAX_BODY = 25 * 1024 * 1024; // a few inline photos

export function createGeminiRelay({ key, perHour = 120, fetchImpl = (...a) => fetch(...a), now = () => Date.now() }) {
  const used = new Map(); // visitor -> { n, until }
  const send = (res, status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  // behind Vercel and Render the visitor is the first x-forwarded-for entry
  const visitor = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

  return async function handle(req, res, url) {
    const model = url.slice('/api/gemini/'.length);
    if (req.method !== 'POST' || !/^[a-z0-9][a-z0-9.-]{0,63}$/.test(model)) return send(res, 404, { error: { message: 'Not found' } });
    const k = key();
    if (!k) return send(res, 503, { error: { message: 'This server has no Gemini key. Add your own in Settings.' } });
    const who = visitor(req), t = now(), u = used.get(who);
    const slot = u && u.until > t ? u : { n: 0, until: t + 3600000 };
    if (slot.n >= perHour) return send(res, 429, { error: { message: `Hourly limit reached (${perHour} requests). Add your own key in Settings, or try again later.` } });
    slot.n++; used.set(who, slot);
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > MAX_BODY) return send(res, 413, { error: { message: 'Request too large.' } }); chunks.push(c); }
    const r = await fetchImpl(API + model + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k }, body: Buffer.concat(chunks) });
    res.writeHead(r.status, { 'Content-Type': 'application/json' });
    res.end(await r.text());
  };
}
