// Seamless try-on on the dev server: the same engine the page runs in the browser (seam/tryon.mjs), behind
// POST /api/tryon/step and /api/tryon/avatar. The page calls the Spaces itself, so these are for a deployment that
// wants one server-side Hugging Face token (HF_TOKEN in seam/.env) to raise the shared free quota, and for tests.
// Loopback only: the dev server refuses /api/ from any other host.
import { Client, handle_file } from '@gradio/client';
import { createTryOn as engine, imageUrlOf } from '../seam/tryon.mjs';

export { imageUrlOf };
const MAX_BODY = 15e6;

// The whole look on Cloudflare Workers AI, FLUX.2 [klein] 9B: the person and up to three pieces as separate reference
// images (each under 512x512), 4 steps, a few seconds. The account's token stays here on the server (CF_ACCOUNT_ID and
// CF_API_TOKEN in seam/.env, never in env.js). The free plan allows about 6 looks a day (10,000 neurons).
export const KLEIN_MODEL = '@cf/black-forest-labs/flux-2-klein-9b';

export function createTryOn({ fetchImpl = (...a) => fetch(...a), connect, token = () => '', cf = () => ({}) } = {}) {
  const tryon = engine({ connect: connect || ((s) => Client.connect(s, token() ? { hf_token: token() } : undefined)), handleFile: handle_file, fetchImpl });
  const readJson = (req) => new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new Error('bad json')); } });
    req.on('error', reject);
  });
  const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  /** refs: data URLs, the person first, then the pieces (4 at most). Returns { image (data URL), engine, ms }. */
  async function look({ refs = [], prompt = '', seed = 42, width = 768, height = 1024 }) {
    const { account, token: cfToken } = cf() || {};
    if (!account || !cfToken) { const e = new Error('Cloudflare try-on is not set up (CF_ACCOUNT_ID and CF_API_TOKEN in seam/.env).'); e.setup = true; throw e; }
    if (!String(prompt).trim() || !Array.isArray(refs) || refs.length < 2 || refs.length > 4) throw new Error('A look needs the person and one to three pieces.');
    const form = new FormData(), t0 = Date.now();
    form.append('prompt', String(prompt).slice(0, 2000));
    refs.forEach((d, k) => {
      const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(d || ''));
      if (!m) throw new Error('A picture is missing.');
      form.append(`input_image_${k}`, new Blob([Buffer.from(m[2], 'base64')], { type: m[1] }), `ref${k}`);
    });
    const clamp = (v, d) => String(Math.max(256, Math.min(1920, Math.round(+v || d))));
    form.append('width', clamp(width, 768)); form.append('height', clamp(height, 1024)); form.append('seed', String(Math.round(+seed) || 42));
    const r = await fetchImpl(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/run/${KLEIN_MODEL}`, { method: 'POST', headers: { Authorization: `Bearer ${cfToken}` }, body: form });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      const e = new Error(r.status === 429 || /neuron|daily|quota|exceed|limit/i.test(t) ? "today's free try-on allowance is used up" : `the try-on service answered ${r.status}`);
      e.quota = r.status === 429 || /neuron|daily|quota|exceed|limit/i.test(t); throw e;
    }
    let b64, type = r.headers.get('content-type') || '';
    if (type.startsWith('image/')) b64 = Buffer.from(await r.arrayBuffer()).toString('base64');
    else { const j = await r.json(); b64 = j?.result?.image || j?.image; type = 'image/jpeg'; if (!b64) throw new Error('no picture came back'); }
    return { image: `data:${type.split(';')[0]};base64,${b64}`, engine: 'klein', ms: Date.now() - t0 };
  }
  async function handle(req, res, url) {
    if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
    let body; try { body = await readJson(req); } catch (e) { return send(res, 400, { error: e.message }); }
    try {
      if (url === '/api/tryon/step') return send(res, 200, await tryon.step(body));
      if (url === '/api/tryon/avatar') return send(res, 200, await tryon.standIn(body));
      if (url === '/api/tryon/look') return send(res, 200, await look(body));
      return send(res, 404, { error: 'not found' });
    } catch (e) { return send(res, e.setup ? 503 : 502, { error: e.message, quota: !!e.quota, setup: !!e.setup }); }
  }
  return { handle, look, step: tryon.step, standIn: tryon.standIn };
}
