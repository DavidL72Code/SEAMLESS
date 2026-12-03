// Demo social API for Seamless, served by the dev server. Profiles are shared with anyone who can reach this
// server (your machine, your Wi-Fi, or the hosted site). A profile belongs to the account that published it (signed in),
// or, signed out, to whoever holds the secret token its first publish returned. Data lives in the store (scripts/store.mjs): Postgres when
// hosted, else <repo>/.seamless-data/, which the static server never serves. No accounts: the first publish of a username returns a secret token, and only
// that token can update or delete it. Sample profiles are read-only and marked sample: true.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileStore } from './store.mjs';
import { createLimiter } from './limits.mjs';

const USER_RE = /^[a-z0-9_.]{2,30}$/;
const MAX_BODY = 40 * 1024 * 1024;
const MAX_PIECES = 300, MAX_OUTFITS = 100;

// requireAccount: on the hosted server (sign-in set up), a new profile needs a signed-in account, so a script can't
// fill the store or claim names. A profile made earlier with its secret token can still be updated with that token.
export function createSocial(root, store = fileStore(process.env.SEAMLESS_DATA ? path.resolve(process.env.SEAMLESS_DATA) : path.join(root, '.seamless-data')), { userOf = async () => null, requireAccount = () => false, now = () => Date.now() } = {}) {
  const limits = createLimiter({ now });
  const db = store.getDoc('profiles') || { profiles: {} };
  db.profiles ||= {};
  const save = () => store.putDoc('profiles', db);
  const hash = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

  // sample profiles ship with the repo (seam/samples/samples.json) and are refreshed on every start
  try {
    const samples = JSON.parse(fs.readFileSync(path.join(root, 'seam/samples/samples.json'), 'utf8'));
    for (const p of samples) db.profiles[p.username] = { ...p, sample: true, updatedAt: Date.now() };
    save();
  } catch {}

  const send = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
  const publicView = (p) => ({ // never the owner id or token hash
     username: p.username, displayName: p.displayName || '', bio: p.bio || '', sample: !!p.sample, updatedAt: p.updatedAt, pieces: p.pieces || [], outfits: p.outfits || [] });
  const summary = (p, q) => {
    const pieces = p.pieces || [];
    const brands = [...new Set(pieces.map((x) => x.brand).filter(Boolean))].slice(0, 3);
    const matches = q ? pieces.filter((x) => hay(x).includes(q)).slice(0, 4) : [];
    return { username: p.username, displayName: p.displayName || '', sample: !!p.sample, pieces: pieces.length, outfits: (p.outfits || []).length, brands, preview: (matches.length ? matches : pieces).slice(0, 4).map((x) => ({ id: x.id, name: x.name, image: x.image })), matched: matches.map((x) => x.name) };
  };
  const hay = (x) => [x.name, x.brand, x.type, x.category, x.source, x.styleNo, ...(x.colors || [])].join(' ').toLowerCase();

  function readBody(req) {
    return new Promise((ok, no) => {
      let size = 0; const chunks = [];
      req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { no(new Error('too large')); req.destroy(); } else chunks.push(c); });
      req.on('end', () => { try { ok(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { no(new Error('bad json')); } });
      req.on('error', no);
    });
  }
  // store an uploaded data: URL as a photo and return its API path; keep the old image when none is sent
  async function storeImage(username, id, dataUrl, previous) {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return previous || '';
    const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(dataUrl); if (!m) return previous || '';
    const name = `${username}-${String(id).replace(/[^a-zA-Z0-9-]/g, '').slice(0, 40)}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    await store.putBlob(name, Buffer.from(m[2], 'base64'), `image/${m[1]}`);
    return `/api/img/${name}?v=${Date.now().toString(36)}`;
  }
  // every field is capped, and control and invisible/bidi characters are dropped, so a profile can't hide text from people
  const str = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').slice(0, n);

  return async function handle(req, res, url) {
    if (!url.startsWith('/api/')) return false;
    try {
      const img = /^\/api\/img\/([a-z0-9_.-]+\.(png|jpg|webp))$/.exec(url);
      if (img && req.method === 'GET') {
        const blob = await store.getBlob(img[1]);
        if (!blob) { res.writeHead(404); res.end(); return true; }
        res.writeHead(200, { 'Content-Type': { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[img[2]], 'Cache-Control': 'public, max-age=31536000' });
        res.end(blob.data); return true;
      }
      if (url === '/api/people' && req.method === 'GET') {
        const q = (new URL(req.url, 'http://x').searchParams.get('q') || '').trim().toLowerCase();
        let list = Object.values(db.profiles);
        if (q) list = list.filter((p) => p.username.includes(q) || (p.displayName || '').toLowerCase().includes(q) || (p.pieces || []).some((x) => hay(x).includes(q)));
        list.sort((a, b) => (a.sample - b.sample) || (b.updatedAt - a.updatedAt)); // real people first, newest first
        return send(res, 200, { people: list.slice(0, 60).map((p) => summary(p, q)) }), true;
      }
      const m = /^\/api\/people\/([^/]+)$/.exec(url);
      if (m) {
        const u = decodeURIComponent(m[1]).toLowerCase();
        if (!USER_RE.test(u)) return send(res, 400, { error: 'Usernames are 2 to 30 letters, numbers, dots, or underscores.' }), true;
        const existing = db.profiles[u];
        if (req.method === 'GET') return existing ? send(res, 200, publicView(existing)) : send(res, 404, { error: 'No public profile with that name.' }), true;
        const body = await readBody(req);
        if (existing?.sample) return send(res, 409, { error: 'That name belongs to a sample profile.' }), true;
        const me = await userOf(req).catch(() => null);
        const owns = existing && ((existing.ownerId && me && existing.ownerId === me.id) || (body.token && existing.tokenHash === hash(body.token)));
        if (existing && !owns) return send(res, 403, { error: 'That username is taken on this server.' }), true;
        if (!existing && requireAccount() && !me) return send(res, 401, { error: 'Sign in to publish a profile.' }), true;
        // publishing re-uploads every photo: 20 an hour per owner is plenty for edits and stops a write loop
        const pub = limits.hit(`publish:${me?.id || existing?.tokenHash || u}`, 20, 3600000);
        if (!pub.ok) return send(res, 429, { error: 'Too many publishes this hour. Try again later.' }), true;
        if (req.method === 'DELETE') {
          if (existing) { (existing.pieces || []).forEach((x) => { const f = /\/api\/img\/([^?]+)/.exec(x.image || ''); if (f) store.delBlob(f[1]).catch(() => {}); }); delete db.profiles[u]; save(); }
          return send(res, 200, { ok: true }), true;
        }
        if (req.method === 'PUT') {
          const token = existing ? null : crypto.randomBytes(24).toString('hex');
          const oldImg = new Map((existing?.pieces || []).map((x) => [x.id, x.image]));
          const pieces = (await Promise.all((Array.isArray(body.pieces) ? body.pieces : []).slice(0, MAX_PIECES).map(async (x) => ({
            id: str(x.id, 60), name: str(x.name, 80), category: str(x.category, 20), type: str(x.type, 40), brand: str(x.brand, 60), sizeLabel: str(x.sizeLabel, 20),
            source: str(x.source, 120), styleNo: str(x.styleNo, 40), link: /^https?:\/\/\S+$/.test(String(x.link || '')) ? str(x.link, 400) : '', colors: (Array.isArray(x.colors) ? x.colors : []).slice(0, 5).map((c) => str(c, 20)), pattern: str(x.pattern, 20),
            image: await storeImage(u, x.id, x.image, oldImg.get(str(x.id, 60))),
          })))).filter((x) => x.id && x.image);
          const ids = new Set(pieces.map((x) => x.id));
          const outfits = (Array.isArray(body.outfits) ? body.outfits : []).slice(0, MAX_OUTFITS).map((o) => ({ id: str(o.id, 60), name: str(o.name, 80), why: str(o.why, 300), itemIds: (o.itemIds || []).map((i) => str(i, 60)).filter((i) => ids.has(i)) })).filter((o) => o.itemIds.length >= 2);
          db.profiles[u] = { username: u, displayName: str(body.displayName, 60), bio: str(body.bio, 160), sample: false, tokenHash: existing ? existing.tokenHash : hash(token), ownerId: existing?.ownerId || me?.id || undefined, updatedAt: Date.now(), pieces, outfits };
          save();
          return send(res, 200, { ok: true, token: existing ? undefined : token, pieces: pieces.length, outfits: outfits.length }), true;
        }
      }
      return send(res, 404, { error: 'Not found' }), true;
    } catch (e) {
      return send(res, e.message === 'too large' ? 413 : 400, { error: e.message === 'too large' ? 'That closet is too big to publish at once.' : 'Bad request' }), true;
    }
  };
}
