// Seamless Daily, one per account. Each signed-in person who turns Daily on gets their own planner (scripts/daily.mjs):
// their own closet copy, wake time, city, questions, plans and live update stream. Its state is sealed with that
// account's key like the synced closet (scripts/account.mjs), so the database never holds it in the clear.
// The server keeps a plain list of the account ids that have Daily on, so after a restart it wakes each of them again.
import { createDaily } from './daily.mjs';

const INDEX = 'daily-accounts';
// hosted accounts have no calendar connected: plan from the weather and the closet, not the sample week
const NO_CALENDAR = { events: async () => ({ source: 'none', events: [] }) };

export function createDailyHub({ root, store, sealed, env, gcal = NO_CALENDAR, fetchImpl = fetch, now = () => new Date() }) {
  const planners = new Map(); // account id -> Promise<daily>

  function setEnabled(id, on) {
    const idx = store.getDoc(INDEX) || { ids: [] }, has = idx.ids.includes(id);
    if (on === has) return;
    idx.ids = on ? [...idx.ids, id] : idx.ids.filter((x) => x !== id);
    store.putDoc(INDEX, idx);
  }

  // what createDaily reads and writes as its 'daily' document, sealed per account; writes land in order
  function sealedStore(id, initial) {
    let chain = Promise.resolve();
    return {
      getDoc: (name) => (name === 'daily' ? initial : null),
      putDoc(name, value) {
        if (name !== 'daily') return;
        const body = Buffer.from(JSON.stringify(value));
        chain = chain.then(() => sealed.write(id, 'daily', body)).catch((e) => console.error(`[daily] save failed for an account: ${e.message}`));
        setEnabled(id, !!value.prefs?.enabled);
      },
    };
  }

  function planner(id) {
    if (!planners.has(id)) {
      planners.set(id, (async () => {
        const saved = await sealed.read(id, 'daily');
        return createDaily({ root, store: sealedStore(id, saved ? JSON.parse(saved) : null), env, gcal, fetchImpl, now, desktopNotify: false });
      })().catch((e) => { planners.delete(id); throw e; }));
    }
    return planners.get(id);
  }

  // wake every account that had Daily on before this start
  const ready = Promise.all((store.getDoc(INDEX)?.ids || []).map((id) => planner(id).catch((e) => console.error(`[daily] couldn't wake an account: ${e.message}`))));

  return {
    ready,
    /** Handle /api/daily* for a signed-in account. */
    async handle(req, res, url, user) { return (await planner(user.id)).handle(req, res, url); },
    count: () => planners.size,
    stop: async () => { for (const p of planners.values()) (await p.catch(() => null))?.stop(); },
  };
}
