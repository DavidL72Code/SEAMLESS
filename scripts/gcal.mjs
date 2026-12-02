// Google Calendar for Seamless's daily agent: read-only, connected once with OAuth, then read by the dev server on its
// own (the agent wakes without the page open, so the token lives here, not in the browser).
//   GET  /api/gcal/status      { configured, connected, source }
//   GET  /api/gcal/connect     -> Google's consent page (scope calendar.readonly, offline access)
//   GET  /api/gcal/callback    <- Google, with a one-time code; the refresh token is saved to the data folder
//   POST /api/gcal/disconnect  revokes the token and deletes it
// The client id and secret come from seam/.env (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) and never reach the page.
import crypto from 'node:crypto';
import { fileStore } from './store.mjs';

const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth', TOKEN = 'https://oauth2.googleapis.com/token', REVOKE = 'https://oauth2.googleapis.com/revoke';
const EVENTS = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
// only these hosts can be a redirect: they must also be listed in the Google Cloud OAuth client
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/i;

/** One event as the agent sees it. Text fields are trimmed; the agent wraps them as untrusted data. */
export function normalizeEvent(e) {
  const allDay = !e.start?.dateTime;
  return {
    id: String(e.id || ''), title: String(e.summary || '(no title)').slice(0, 140),
    start: e.start?.dateTime || e.start?.date || '', end: e.end?.dateTime || e.end?.date || '', allDay,
    location: String(e.location || '').slice(0, 160), notes: String(e.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300),
  };
}

/**
 * Two sample weeks for trying the daily agent with no Google account: each event is days and a time from today, so the
 * demo always has something coming up. TEST DATA, labeled as a sample in the app.
 */
export function sampleEvents(now = new Date(), tzOffsetMin = now.getTimezoneOffset()) {
  const at = (days, hh, mm = 0) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(hh, mm, 0, 0); return d.toISOString(); };
  const S = [
    [0, 9, 0, 10, 0, 'Interview at Fidelity', 'Back Bay, Boston', 'Final round, on site'],
    [0, 19, 0, 21, 0, 'Climbing with Sam', 'Brooklyn Boulders, Somerville', ''],
    [1, 12, 30, 13, 30, 'Lunch with Priya', 'Boston', ''],
    [2, 18, 30, 21, 0, "Dinner with Priya's parents", 'Boston', ''],
    [4, 18, 0, 20, 0, 'Flight to Montreal', 'Logan Airport', 'Carry-on only'],
    [5, 16, 0, 23, 0, "Jess & Tom's wedding", 'Montreal', 'Garden ceremony, cocktail attire'],
    [8, 9, 0, 17, 0, 'Team offsite', 'Kendall Square, Cambridge', 'Business casual'],
    [10, 19, 0, 22, 0, 'Holiday party', 'Back Bay, Boston', 'Cocktail attire'],
    [12, 11, 0, 13, 0, 'Brunch with Sam', 'South End, Boston', ''],
  ];
  return S.map(([d, h, m, h2, m2, title, location, notes], k) => ({ id: `sample-${k}`, title, start: at(d, h, m), end: at(d, h2, m2), allDay: false, location, notes, sample: true }));
}

export function createGcal({ dataDir, store = fileStore(dataDir), env = () => ({}), fetchImpl = fetch } = {}) {
  const states = new Map(); // CSRF state -> expiry, for one connect at a time
  let access = null; // { token, until }
  const creds = () => { const e = env(); return e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET ? { id: e.GOOGLE_CLIENT_ID, secret: e.GOOGLE_CLIENT_SECRET } : null; };
  const saved = () => store.getDoc('gcal');
  const save = (v) => store.putDoc('gcal', v);
  const send = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };

  async function token() {
    if (access && access.until > Date.now() + 60000) return access.token;
    const c = creds(), s = saved();
    if (!c || !s?.refresh) throw new Error('Google Calendar is not connected.');
    const r = await fetchImpl(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, refresh_token: s.refresh, grant_type: 'refresh_token' }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { if (j.error === 'invalid_grant') store.delDoc('gcal'); throw new Error(`Google Calendar refused the token (${j.error || r.status}). Connect it again.`); }
    access = { token: j.access_token, until: Date.now() + (j.expires_in || 3600) * 1000 };
    return access.token;
  }

  /** Events between two Dates: Google's when connected, else the sample week. */
  async function events(from, to) {
    if (!saved()?.refresh || !creds()) return { source: 'sample', events: sampleEvents().filter((e) => new Date(e.end) >= from && new Date(e.start) <= to) };
    const q = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '50' });
    const r = await fetchImpl(`${EVENTS}?${q}`, { headers: { Authorization: `Bearer ${await token()}` } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`Google Calendar didn't answer (${j.error?.message || r.status}).`);
    return { source: 'google', events: (j.items || []).filter((e) => e.status !== 'cancelled').map(normalizeEvent) };
  }

  async function handle(req, res, url) {
    const host = req.headers.host || '';
    if (url === '/api/gcal/status') return send(res, 200, { configured: !!creds(), connected: !!(creds() && saved()?.refresh), source: creds() && saved()?.refresh ? 'google' : 'sample' });
    if (url === '/api/gcal/connect') {
      const c = creds();
      if (!c) return send(res, 400, { error: 'Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to seam/.env first.' });
      if (!LOCAL_HOST.test(host)) return send(res, 403, { error: 'Connect from this computer.' });
      const state = crypto.randomBytes(16).toString('hex'); states.set(state, Date.now() + 10 * 60000);
      const q = new URLSearchParams({ client_id: c.id, redirect_uri: `http://${host}/api/gcal/callback`, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', state, include_granted_scopes: 'true' });
      res.writeHead(302, { Location: `${AUTH}?${q}` }); return res.end();
    }
    if (url === '/api/gcal/callback') {
      const q = new URL(req.url, 'http://x').searchParams, state = q.get('state'), c = creds();
      const back = (msg) => { res.writeHead(302, { Location: `/seam/?gcal=${encodeURIComponent(msg)}#settings` }); res.end(); };
      if (!state || !(states.get(state) > Date.now())) return back('expired');
      states.delete(state);
      if (q.get('error') || !q.get('code') || !c) return back(q.get('error') || 'denied');
      const r = await fetchImpl(TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code: q.get('code'), client_id: c.id, client_secret: c.secret, redirect_uri: `http://${host}/api/gcal/callback`, grant_type: 'authorization_code' }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.refresh_token) return back(j.error || 'no-token');
      save({ refresh: j.refresh_token, scope: j.scope, at: Date.now() });
      access = { token: j.access_token, until: Date.now() + (j.expires_in || 3600) * 1000 };
      return back('connected');
    }
    // events in a window the page asks for (its own today, in its own time zone): Google's when connected, else the sample week
    if (url === '/api/gcal/events') {
      const q = new URL(req.url, 'http://x').searchParams, from = new Date(q.get('from') || ''), to = new Date(q.get('to') || '');
      if (Number.isNaN(+from) || Number.isNaN(+to) || to <= from || to - from > 8 * 864e5) return send(res, 400, { error: 'from and to: ISO times, at most 8 days apart' });
      return send(res, 200, await events(from, to));
    }
    if (url === '/api/gcal/disconnect' && req.method === 'POST') {
      const s = saved();
      if (s?.refresh) await fetchImpl(`${REVOKE}?token=${encodeURIComponent(s.refresh)}`, { method: 'POST' }).catch(() => {});
      store.delDoc('gcal'); access = null;
      return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'Not found' });
  }
  return { handle, events };
}
