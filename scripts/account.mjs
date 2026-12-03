// Seamless accounts: sign-in through Neon Auth (Managed Better Auth), and each account's closet synced to the server,
// encrypted. The page never talks to Neon Auth directly: /api/auth/* is proxied here so the session cookie is first-party
// on the site's own origin (no third-party cookies), and the Origin the page sent is what Neon Auth checks against its
// trusted domains.
//
// Encryption: every account's data is sealed with AES-256-GCM before it reaches the store (Postgres or files). The key
// for each account is derived (HKDF-SHA256) from one master key, SEAMLESS_DATA_KEY, which lives only in the server's
// environment. The account id and the slot name are bound in as associated data, so a sealed record can't be moved to
// another account or slot. A leaked database or backup is unreadable without the master key; losing the key loses the
// synced data (each device keeps its own copy).
import crypto from 'node:crypto';
import { createLimiter, tooMany } from './limits.mjs';

export const SESSION_COOKIE = '__Secure-neon-auth.session_token';
// verify-email and the email-otp routes are the "Verify email at signup" flow (a code by email; Neon Console → Auth)
const PROXIED = new Set(['sign-up/email', 'sign-in/email', 'sign-out', 'get-session', 'change-password',
  'send-verification-email', 'verify-email', 'email-otp/send-verification-otp', 'email-otp/verify-email']);
// Every request reaches Neon Auth from this server's address, so Neon can't tell callers apart: these limits run here,
// keyed by the email being tried (a password or code guessed for one account) and by one shared bucket per route
// (many accounts made at once). [route, per email, shared, window]
const LIMITS = {
  'sign-in/email': [10, 300, 15 * 60000],
  'sign-up/email': [3, 30, 60 * 60000],
  'send-verification-email': [3, 100, 60 * 60000],
  'email-otp/send-verification-otp': [3, 100, 60 * 60000],
  'email-otp/verify-email': [10, 300, 15 * 60000],
  'change-password': [5, 100, 15 * 60000],
};
const MAX_SNAPSHOT = 8 * 1024 * 1024, MAX_MEDIA = 12 * 1024 * 1024;
const HASH_RE = /^[a-f0-9]{64}$/;

/**
 * The inbox an address delivers to, so one inbox can hold one account: case and spaces don't count, a +tag is dropped
 * (dave+2@x.com is dave@x.com), and Gmail ignores dots and treats googlemail.com as gmail.com.
 */
export function canonicalEmail(email) {
  const e = String(email || '').trim().toLowerCase(), at = e.lastIndexOf('@');
  if (at < 1) return e;
  let local = e.slice(0, at).split('+')[0], domain = e.slice(at + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  if (domain === 'gmail.com') local = local.replace(/\./g, '');
  return `${local}@${domain}`;
}
const EMAILS = 'account-emails'; // keyed hash of each account's canonical email -> account id (no addresses stored)

/** Seal/open with a key per account. `master` is 32 bytes, base64. */
export function createSeal(master) {
  const raw = Buffer.from(String(master || ''), 'base64');
  if (raw.length !== 32) throw new Error('SEAMLESS_DATA_KEY must be 32 random bytes, base64 (openssl rand -base64 32).');
  const keys = new Map();
  const keyFor = (user) => {
    if (!keys.has(user)) keys.set(user, Buffer.from(crypto.hkdfSync('sha256', raw, 'seamless-accounts-v1', `user:${user}`, 32)));
    return keys.get(user);
  };
  return {
    seal(user, slot, data) {
      const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', keyFor(user), iv);
      c.setAAD(Buffer.from(`${user}|${slot}`));
      const ct = Buffer.concat([c.update(data), c.final()]);
      return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), ct]);
    },
    open(user, slot, box) {
      if (box[0] !== 1) throw new Error('unknown sealed format');
      const d = crypto.createDecipheriv('aes-256-gcm', keyFor(user), box.subarray(1, 13));
      d.setAAD(Buffer.from(`${user}|${slot}`)); d.setAuthTag(box.subarray(13, 29));
      return Buffer.concat([d.update(box.subarray(29)), d.final()]);
    },
  };
}

const cookieValue = (header, name) => {
  for (const part of String(header || '').split(';')) { const i = part.indexOf('='); if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim(); }
  return '';
};
// Neon Auth sets its cookie for a cross-site iframe (SameSite=None; Partitioned). Proxied, it's first-party: Lax.
const firstParty = (c) => c.replace(/;\s*Partitioned/gi, '').replace(/;\s*SameSite=None/gi, '; SameSite=Lax').replace(/;\s*Domain=[^;]*/gi, '');

export function createAccounts({ baseUrl, dataKey, store, fetchImpl = (...a) => fetch(...a), now = () => Date.now() }) {
  const sessions = new Map(); // sha256(session cookie) -> { user, until }
  const limits = createLimiter({ now });
  // which inboxes already have an account: kept as keyed hashes, filled from Neon Auth's users once, then from every
  // sign-up and sign-in that succeeds
  const emailKey = (email) => crypto.createHmac('sha256', String(dataKey() || 'seamless')).update(`email:${canonicalEmail(email)}`).digest('hex');
  let emailsReady = null;
  const emailIndex = async () => {
    emailsReady ||= (async () => {
      const idx = store.getDoc(EMAILS) || {};
      for (const u of await (store.authEmails?.() || [])) if (u.email) idx[emailKey(u.email)] ||= u.id;
      store.putDoc(EMAILS, idx);
    })().catch((e) => { emailsReady = null; throw e; });
    await emailsReady;
    return store.getDoc(EMAILS) || {};
  };
  const remember = (email, id) => { if (!email || !id) return; const idx = store.getDoc(EMAILS) || {}; const k = emailKey(email); if (idx[k] !== id) { idx[k] ||= id; store.putDoc(EMAILS, idx); } };
  const locks = new Map(); // user -> promise chain, so two devices' writes don't interleave
  let seal = null, sealFor = '';
  const sealer = () => { const k = dataKey(); if (!k) return null; if (k !== sealFor) { seal = createSeal(k); sealFor = k; } return seal; };
  const send = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
  const readRaw = async (req, max) => { const chunks = []; let n = 0; for await (const c of req) { n += c.length; if (n > max) throw Object.assign(new Error('too large'), { status: 413 }); chunks.push(c); } return Buffer.concat(chunks); };
  const tokenKey = (t) => crypto.createHash('sha256').update(t).digest('hex');
  const locked = (user, fn) => { const p = (locks.get(user) || Promise.resolve()).then(fn, fn); locks.set(user, p.catch(() => {})); return p; };

  /** The signed-in user for a request ({ id, email, name }), or null. Asks Neon Auth, cached for a minute. */
  async function userOf(req) {
    const base = baseUrl(), token = cookieValue(req.headers.cookie, SESSION_COOKIE);
    if (!base || !token) return null;
    const k = tokenKey(token), hit = sessions.get(k);
    if (hit && hit.until > now()) return hit.user;
    const r = await fetchImpl(`${base}/get-session`, { headers: { Cookie: `${SESSION_COOKIE}=${token}` } });
    const j = r.ok ? await r.json().catch(() => null) : null;
    const user = j?.user?.id ? { id: String(j.user.id), email: j.user.email || '', name: j.user.name || '' } : null;
    sessions.set(k, { user, until: now() + (user ? 60000 : 10000) });
    if (sessions.size > 5000) sessions.delete(sessions.keys().next().value);
    return user;
  }

  async function proxy(req, res, path) {
    const base = baseUrl();
    if (!base) return send(res, 503, { message: 'Sign-in is not set up on this server (NEON_AUTH_BASE_URL).' });
    if (!PROXIED.has(path)) return send(res, 404, { message: 'Not found' });
    const headers = { Accept: 'application/json' };
    const token = cookieValue(req.headers.cookie, SESSION_COOKIE);
    if (token) headers.Cookie = `${SESSION_COOKIE}=${token}`;
    if (req.headers.origin) headers.Origin = req.headers.origin;
    if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];
    if (req.headers['user-agent']) headers['User-Agent'] = req.headers['user-agent'];
    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readRaw(req, 64 * 1024);
    let email = '';
    try { email = String(JSON.parse(body?.toString('utf8') || '{}').email || ''); } catch {}
    const rule = LIMITS[path];
    if (rule) {
      const [perEmail, shared, windowMs] = rule;
      // by inbox, so dave+1@ and dave+2@ share one count; change-password has no email: the session is the key
      const who = email ? canonicalEmail(email) : token ? `session:${tokenKey(token)}` : '';
      // the per-email count first, so hammering one address doesn't also use up everyone's shared allowance
      const b = who ? limits.hit(`${path}|${who}`, perEmail, windowMs) : { ok: true };
      const a = b.ok ? limits.hit(`${path}|all`, shared, windowMs) : { ok: true };
      const blocked = !b.ok ? b : !a.ok ? a : null;
      if (blocked) return tooMany(res, blocked.retryAfter, 'Too many tries. Wait a few minutes and try again.');
    }
    // one account per inbox: a sign-up whose address reaches an inbox that already has an account is refused here,
    // before Neon Auth (which only refuses the exact same address)
    if (path === 'sign-up/email' && email) {
      return locked(`email:${emailKey(email)}`, async () => {
        if ((await emailIndex())[emailKey(email)]) return send(res, 409, { code: 'EMAIL_IN_USE', message: 'An account already uses this email address. Sign in instead.' });
        return forward(req, res, path, { headers, body, token, email });
      });
    }
    return forward(req, res, path, { headers, body, token, email });
  }

  async function forward(req, res, path, { headers, body, token, email }) {
    const r = await fetchImpl(`${baseUrl()}/${path}`, { method: req.method, headers, body, redirect: 'manual' });
    if (path === 'sign-out' && token) sessions.delete(tokenKey(token));
    const out = { 'Content-Type': r.headers.get('content-type') || 'application/json', 'Cache-Control': 'no-store' };
    const cookies = (r.headers.getSetCookie?.() || []).map(firstParty);
    if (cookies.length) out['Set-Cookie'] = cookies;
    const buf = Buffer.from(await r.arrayBuffer());
    if (r.ok && (path === 'sign-up/email' || path === 'sign-in/email')) { try { remember(email, JSON.parse(buf.toString('utf8'))?.user?.id); } catch {} }
    res.writeHead(r.status, out);
    res.end(buf);
  }

  const slotName = (user, slot) => `acct/${user}/${slot}`;
  async function readSealed(user, slot) {
    const b = await store.getBlob(slotName(user, slot));
    return b ? sealer().open(user, slot, b.data) : null;
  }
  const writeSealed = (user, slot, data) => store.putBlob(slotName(user, slot), sealer().seal(user, slot, data), 'application/octet-stream');

  async function handle(req, res, url) {
    if (url.startsWith('/api/auth/')) return proxy(req, res, url.slice('/api/auth/'.length));
    const user = await userOf(req);
    if (url === '/api/me' && req.method === 'GET') return send(res, 200, { user, sync: !!sealer(), auth: !!baseUrl() });
    if (!user) return send(res, 401, { error: 'Sign in first.' });
    if (!sealer()) return send(res, 503, { error: 'Sync is not set up on this server (SEAMLESS_DATA_KEY).' });
    try {
      if (url === '/api/me/sync') {
        if (req.method === 'GET') { const b = await readSealed(user.id, 'snapshot'); return send(res, 200, b ? JSON.parse(b) : { rev: 0, data: null }); }
        if (req.method === 'PUT') {
          const body = JSON.parse((await readRaw(req, MAX_SNAPSHOT)).toString('utf8') || '{}');
          if (!body.data || typeof body.data !== 'object') return send(res, 400, { error: 'No data.' });
          return locked(user.id, async () => {
            const cur = JSON.parse((await readSealed(user.id, 'snapshot')) || '{"rev":0,"data":null}');
            if ((body.baseRev | 0) !== cur.rev) return send(res, 409, cur); // another device wrote first: merge and retry
            const next = { rev: cur.rev + 1, at: now(), data: body.data };
            await writeSealed(user.id, 'snapshot', Buffer.from(JSON.stringify(next)));
            return send(res, 200, { rev: next.rev });
          });
        }
      }
      if (url === '/api/me/media/missing' && req.method === 'POST') {
        const { hashes = [] } = JSON.parse((await readRaw(req, 1024 * 1024)).toString('utf8') || '{}');
        const want = [...new Set(hashes)].filter((h) => HASH_RE.test(h)).slice(0, 5000);
        const have = new Set((await store.listBlobs(`acct/${user.id}/m/`)).map((n) => n.split('/').pop()));
        return send(res, 200, { missing: want.filter((h) => !have.has(h)) });
      }
      const m = /^\/api\/me\/media\/([a-f0-9]{64})$/.exec(url);
      if (m) {
        const slot = `m/${m[1]}`;
        if (req.method === 'GET') {
          const b = await readSealed(user.id, slot).catch(() => null);
          if (!b) return send(res, 404, { error: 'Not found' });
          res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, max-age=31536000, immutable' });
          return res.end(b);
        }
        if (req.method === 'PUT') {
          const body = await readRaw(req, MAX_MEDIA);
          // the name is the content's own hash, so a picture can't be stored under another picture's name
          if (crypto.createHash('sha256').update(body).digest('hex') !== m[1]) return send(res, 400, { error: 'Hash does not match.' });
          if (!/^data:image\/[a-z+.-]+;base64,/.test(body.subarray(0, 40).toString('utf8'))) return send(res, 400, { error: 'Pictures only.' });
          await writeSealed(user.id, slot, body);
          return send(res, 200, { ok: true });
        }
      }
      return send(res, 404, { error: 'Not found' });
    } catch (e) {
      if (e.status === 413) return send(res, 413, { error: 'Too large to sync.' });
      if (e instanceof SyntaxError) return send(res, 400, { error: 'Bad request' });
      throw e;
    }
  }

  /** Accounts are on: sign-in configured and a data key to seal with. */
  const enabled = () => !!(baseUrl() && sealer());
  // sealed storage for other per-account features (Daily)
  const sealed = { read: (user, slot) => readSealed(user, slot), write: (user, slot, data) => writeSealed(user, slot, data) };
  return { userOf, handle, enabled, sealed };
}
