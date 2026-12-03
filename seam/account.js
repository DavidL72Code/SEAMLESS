/* Seamless account: sign in with email and password (Neon Auth, through the server at /api/auth/*), and keep this
 * device's closet in sync with the account. The server stores it encrypted (scripts/account.mjs).
 *
 * What syncs: the closet items, size charts and media (avatar, try-on pictures) in IndexedDB, and the localStorage
 * keys in LS_KEYS. Pictures travel separately, named by their SHA-256, so each one uploads once.
 * How: every write here is stamped with its time (_t), and deletions leave a dated tombstone, so two devices merge
 * record by record: the newer write wins, and a deletion beats anything older than it. Signing out removes the synced
 * data from this device (it stays in the account), so the next person on this device can't see it or merge it into
 * their own account.
 * Loaded after db.js and before app.js, so app.js's writes go through the stamps below. */
(function (root) {
  const DB = root.SeamDB;
  if (!DB) return;
  const STORES = { items: 'id', charts: 'key', media: 'key' };
  const LS_KEYS = ['seam_outfits', 'seam_days', 'seam_plans', 'seam_worn', 'seam_swaps', 'seam_audience', 'seam_unit', 'seam_lang', 'seam_theme',
    'seam_cal_view', 'seam_daily_city', 'seam_daily_notify', 'seam_daily_on', 'seam_daily_wake', 'seam_username', 'seam_email', 'seam_public',
    'seam_published_user', 'seam_profile_token', 'seam_avatar', 'seam_me_photo', 'seam_memory'];
  const SYNC = 'seam_sync', TOMBSTONE_DAYS = 90;
  const raw = { put: DB.put, putMany: DB.putMany, del: DB.del, all: DB.all };
  const lsGet = Storage.prototype.getItem, lsSet = Storage.prototype.setItem, lsRem = Storage.prototype.removeItem;
  const ls = () => root.localStorage;

  // ---------- local sync state: { owner, del: { 'items:<id>': t }, lst: { key: t } } ----------
  const st = () => { try { return { owner: '', del: {}, lst: {}, ...JSON.parse(lsGet.call(ls(), SYNC) || '{}') }; } catch { return { owner: '', del: {}, lst: {} }; } };
  const save = (s) => { try { lsSet.call(ls(), SYNC, JSON.stringify(s)); } catch {} };

  let user = null, authOn = false, applying = false, timer = null, busy = false, again = false;
  const changed = () => { if (!user || applying) return; clearTimeout(timer); timer = setTimeout(() => sync(), 2500); };
  const stamp = (v) => { if (v && typeof v === 'object') v._t = Date.now(); return v; };

  DB.put = (store, v) => { if (!applying && STORES[store]) { stamp(v); changed(); } return raw.put(store, v); };
  DB.putMany = (store, vs) => { if (!applying && STORES[store]) { vs.forEach(stamp); changed(); } return raw.putMany(store, vs); };
  DB.del = (store, k) => {
    if (!applying && STORES[store]) { const s = st(); s.del[`${store}:${k}`] = Date.now(); save(s); changed(); }
    return raw.del(store, k);
  };
  const noteKey = (k) => { if (applying || !LS_KEYS.includes(k)) return; const s = st(); s.lst[k] = Date.now(); save(s); changed(); };
  Storage.prototype.setItem = function (k, v) { const r = lsSet.call(this, k, v); if (this === ls()) noteKey(k); return r; };
  Storage.prototype.removeItem = function (k) { const r = lsRem.call(this, k); if (this === ls()) noteKey(k); return r; };

  // ---------- snapshots ----------
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const blobToDataUrl = (b) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  // stable JSON, so the same snapshot always compares equal whatever order IndexedDB returned it in
  const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}` : JSON.stringify(v));

  async function buildLocal() {
    const s = st(), refs = new Map();
    const ref = async (v) => {
      if (v instanceof Blob && /^image\//.test(v.type)) v = await blobToDataUrl(v);
      if (typeof v === 'string' && v.startsWith('data:image/')) { const h = await sha(v); refs.set(h, v); return `sync:${h}`; }
      return v;
    };
    const snap = { stores: {}, del: { ...s.del }, ls: {} };
    for (const name of Object.keys(STORES)) {
      snap.stores[name] = await Promise.all((await raw.all(name)).map(async (r) => {
        const c = {}; for (const [k, v] of Object.entries(r)) c[k] = await ref(v); return c;
      }));
    }
    for (const k of LS_KEYS) {
      const v = lsGet.call(ls(), k);
      if (v != null || s.lst[k]) snap.ls[k] = { v: v == null ? null : await ref(v), t: s.lst[k] || 0 };
    }
    return { snap, refs };
  }

  function merge(a, b) { // a: the account's copy, b: this device's; b wins ties
    const out = { stores: {}, del: {}, ls: {} }, cutoff = Date.now() - TOMBSTONE_DAYS * 864e5;
    for (const d of [a.del, b.del]) for (const [k, t] of Object.entries(d || {})) if (t > cutoff) out.del[k] = Math.max(out.del[k] || 0, t);
    for (const [name, key] of Object.entries(STORES)) {
      const m = new Map();
      for (const r of [...(a.stores?.[name] || []), ...(b.stores?.[name] || [])]) {
        const cur = m.get(r[key]); if (!cur || (r._t || 0) >= (cur._t || 0)) m.set(r[key], r);
      }
      out.stores[name] = [...m.values()].filter((r) => !((out.del[`${name}:${r[key]}`] || 0) > (r._t || 0)));
    }
    for (const src of [a.ls || {}, b.ls || {}]) for (const [k, e] of Object.entries(src)) if (!out.ls[k] || (e.t || 0) >= (out.ls[k].t || 0)) out.ls[k] = e;
    return out;
  }

  const refsIn = (snap) => {
    const hs = new Set(), see = (v) => { if (typeof v === 'string' && v.startsWith('sync:')) hs.add(v.slice(5)); };
    Object.values(snap.stores).forEach((rs) => rs.forEach((r) => Object.values(r).forEach(see)));
    Object.values(snap.ls).forEach((e) => see(e.v));
    return hs;
  };

  // write what the merge decided onto this device; returns how many things changed here
  async function apply(merged, local, refs) {
    const pic = async (v) => {
      if (typeof v !== 'string' || !v.startsWith('sync:')) return v;
      const h = v.slice(5);
      if (!refs.has(h)) { const r = await fetch(`/api/me/media/${h}`, { credentials: 'same-origin' }); if (!r.ok) throw new Error('A picture did not download.'); refs.set(h, await r.text()); }
      return refs.get(h);
    };
    const full = async (r) => { const c = {}; for (const [k, v] of Object.entries(r)) c[k] = await pic(v); return c; };
    let n = 0;
    applying = true;
    try {
      for (const [name, key] of Object.entries(STORES)) {
        const here = new Map(local.stores[name].map((r) => [r[key], r]));
        const keep = new Set();
        for (const r of merged.stores[name]) {
          keep.add(r[key]);
          const mine = here.get(r[key]);
          if (!mine || stable(mine) !== stable(r)) { await raw.put(name, await full(r)); n++; }
        }
        for (const id of here.keys()) if (!keep.has(id)) { await raw.del(name, id); n++; }
      }
      for (const [k, e] of Object.entries(merged.ls)) {
        if (!LS_KEYS.includes(k)) continue;
        const want = e.v == null ? null : await pic(e.v);
        if (lsGet.call(ls(), k) !== want) { if (want == null) lsRem.call(ls(), k); else lsSet.call(ls(), k, want); n++; }
      }
    } finally { applying = false; }
    const s = st(); s.del = merged.del; s.lst = Object.fromEntries(Object.entries(merged.ls).map(([k, e]) => [k, e.t || 0])); save(s);
    return n;
  }

  const json = async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || j.message || `HTTP ${r.status}`), { status: r.status, body: j }); return j; };
  const call = (path, opts = {}) => fetch(path, { credentials: 'same-origin', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });

  async function sync({ boot = false } = {}) {
    if (!user) return;
    if (busy) { again = true; return; }
    busy = true; show('Syncing…');
    try {
      for (let tries = 0; tries < 4; tries++) {
        const remote = await json(await call('/api/me/sync'));
        const { snap: local, refs } = await buildLocal();
        // this device's first sync into an account that already has data: the app wrote fresh defaults here (a new
        // username, units), so the account's settings win; pieces added on this device still join the closet
        if (remote.data && st().owner !== user.id) for (const e of Object.values(local.ls)) e.t = 0;
        const merged = remote.data ? merge(remote.data, local) : local;
        const { missing } = await json(await call('/api/me/media/missing', { method: 'POST', body: JSON.stringify({ hashes: [...refsIn(merged)].filter((h) => refs.has(h)) }) }));
        for (const h of missing) await json(await call(`/api/me/media/${h}`, { method: 'PUT', body: refs.get(h), headers: { 'Content-Type': 'text/plain' } }));
        if (!remote.data || stable(merged) !== stable(remote.data)) {
          const r = await call('/api/me/sync', { method: 'PUT', body: JSON.stringify({ baseRev: remote.rev, data: merged }) });
          if (r.status === 409) continue; // another device saved first: merge with that and try again
          await json(r);
        }
        const n = await apply(merged, local, refs);
        const s = st(); s.owner = user.id; save(s);
        show(`Synced ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`);
        // the app read the closet before this sync; reload once so it shows the account's copy
        if (n && boot && !sessionStorage.getItem('seam_sync_reload')) { sessionStorage.setItem('seam_sync_reload', '1'); location.reload(); }
        return;
      }
      throw new Error('Another device kept saving at the same time. Try again.');
    } catch (e) {
      show(e.status === 401 ? 'Signed out' : `Not synced: ${e.message}`, true);
      if (e.status === 401) setUser(null);
    } finally {
      busy = false;
      if (again) { again = false; changed(); }
    }
  }

  async function wipeDevice() {
    applying = true;
    try {
      for (const name of Object.keys(STORES)) for (const r of await raw.all(name)) await raw.del(name, r[STORES[name]]);
      for (const k of LS_KEYS) lsRem.call(ls(), k);
      lsRem.call(ls(), SYNC);
    } finally { applying = false; }
  }

  // ---------- UI (Settings, Account) ----------
  const $ = (id) => document.getElementById(id);
  let mode = 'in';
  function show(text, bad = false) { const el = $('syncState'); if (el) { el.textContent = text; el.classList.toggle('bad', bad); } }
  const err = (t) => { const el = $('authErr'); if (el) el.textContent = t || ''; };
  const MESSAGES = {
    INVALID_EMAIL_OR_PASSWORD: 'Wrong email or password.',
    USER_ALREADY_EXISTS: 'That email already has an account. Sign in instead.',
    USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'That email already has an account. Sign in instead.',
    PASSWORD_TOO_SHORT: 'Use at least 8 characters.',
    PASSWORD_TOO_LONG: 'That password is too long.',
    INVALID_EMAIL: 'That email doesn\'t look right.',
    INVALID_ORIGIN: 'This site isn\'t allowed to sign in yet. Add it to Neon Auth\'s trusted domains.',
  };
  function setUser(u) {
    user = u;
    if (!$('accountGroup')) return;
    $('authForm').hidden = !!u; $('authActions').hidden = !!u;
    $('authSignedIn').hidden = !u; $('authOutRow').hidden = !u;
    $('authWho').textContent = u ? u.email : '';
    // Daily runs per account on the server: signed out, its switches can't do anything
    if ($('dailySignIn')) {
      const off = authOn && !u;
      $('dailySignIn').hidden = !off;
      ['dailyOn', 'dailyWake', 'dailyCity', 'dailyNotify'].forEach((id) => { if ($(id)) $(id).disabled = off; });
    }
    $('authHint').textContent = u ? 'Your closet syncs to this account, encrypted on the server.' : 'Sign in to keep your closet on every device. It\'s stored encrypted.';
  }
  function setMode(m) {
    mode = m; err('');
    $('authGo').textContent = m === 'in' ? 'Sign in' : 'Create account';
    $('authMode').textContent = m === 'in' ? 'Create an account' : 'I have an account';
    $('authPass').autocomplete = m === 'in' ? 'current-password' : 'new-password';
  }
  async function submit(e) {
    e.preventDefault();
    const email = $('authEmail').value.trim(), password = $('authPass').value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return err('Enter your email.');
    if (password.length < 8) return err('Use at least 8 characters.');
    const go = $('authGo'); go.disabled = true; go.setAttribute('aria-busy', 'true'); err('');
    try {
      const path = mode === 'in' ? 'sign-in/email' : 'sign-up/email';
      const body = mode === 'in' ? { email, password } : { email, password, name: email.split('@')[0] };
      const r = await call(`/api/auth/${path}`, { method: 'POST', body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.user) return err(MESSAGES[j.code] || j.message || 'Couldn\'t sign in. Try again.');
      $('authPass').value = '';
      const s = st();
      // someone else's synced closet is on this device: clear it rather than merge it into this account
      if (s.owner && s.owner !== j.user.id) await wipeDevice();
      setUser({ id: j.user.id, email: j.user.email, name: j.user.name });
      await sync();
      location.reload(); // so everything (Daily included) loads for this account
    } catch { err('Couldn\'t reach the server. Check your connection.'); }
    finally { go.disabled = false; go.removeAttribute('aria-busy'); }
  }
  async function signOut() {
    if (!confirm('Sign out? Your closet stays in your account and is removed from this device.')) return;
    clearTimeout(timer);
    if (user) await sync(); // send the last changes first
    await call('/api/auth/sign-out', { method: 'POST', body: '{}' }).catch(() => {});
    await wipeDevice();
    location.reload();
  }

  async function boot() {
    if ($('accountGroup')) {
      $('authForm').addEventListener('submit', submit);
      $('authMode').addEventListener('click', () => setMode(mode === 'in' ? 'up' : 'in'));
      $('authOut').addEventListener('click', signOut);
      setMode('in');
    }
    let me = null;
    try { me = await json(await call('/api/me')); } catch { /* no server (a static preview): sign-in hidden */ }
    if (!me) { if ($('accountGroup')) $('accountGroup').hidden = true; return; }
    authOn = !!me.auth;
    const s = st();
    if (!me.user && s.owner) show('Signed out. Sign in to keep syncing.', true); // the session ended; the closet stays until someone signs in
    setUser(me.user);
    if (me.user) {
      if (s.owner && s.owner !== me.user.id) await wipeDevice();
      setTimeout(() => sessionStorage.removeItem('seam_sync_reload'), 10000);
      await sync({ boot: true });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
      setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 5 * 60000);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  root.SeamAccount = { get user() { return user; }, sync, merge, stable };
})(window);
