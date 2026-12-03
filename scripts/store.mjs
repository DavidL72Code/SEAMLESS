// Where Seamless's server keeps its data: People profiles, their photos, Daily's state, the Calendar token.
// With DATABASE_URL (hosted, e.g. Neon Postgres) it lives in two tables; without it, in files under the data folder
// as before. Documents are read once at start and kept in memory, so callers read them synchronously; every write
// updates memory at once and reaches the database in order behind it. Photos are read and written on demand.
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA = `
create table if not exists seamless_docs (name text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table if not exists seamless_blobs (name text primary key, type text not null, data bytea not null, updated_at timestamptz not null default now());`;

/** File store: <dir>/<name>.json documents and <dir>/img/<name> photos. Ready at once. */
export function fileStore(dir) {
  const imgDir = path.join(dir, 'img'), doc = (n) => path.join(dir, `${n}.json`);
  return {
    kind: 'files', ready: Promise.resolve(),
    getDoc(name) { try { return JSON.parse(fs.readFileSync(doc(name), 'utf8')); } catch { return null; } },
    putDoc(name, value) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(doc(name), JSON.stringify(value), { mode: 0o600 }); },
    delDoc(name) { fs.rmSync(doc(name), { force: true }); },
    async getBlob(name) { try { return { data: fs.readFileSync(path.join(imgDir, name)) }; } catch { return null; } },
    async putBlob(name, data) { const f = path.join(imgDir, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data, { mode: 0o600 }); },
    async delBlob(name) { fs.rmSync(path.join(imgDir, name), { force: true }); },
    async listBlobs(prefix) { try { return fs.readdirSync(path.join(imgDir, prefix)).map((f) => prefix + f); } catch { return []; } },
    authEmails: async () => [],
    flush: async () => {},
  };
}

/** Postgres store. `query(sql, params)` returns { rows } (a pg Pool's query, or PGlite's in tests); `setup` runs the
 *  schema, over a direct connection when there is one (Neon: DDL goes around the PgBouncer pooler). */
export function pgStore(query, setup = query) {
  const cache = new Map();
  let chain = Promise.resolve(); // writes reach the database in the order they were made
  const queue = (sql, params) => {
    chain = chain.then(() => query(sql, params)).catch((e) => console.error('[store] write failed:', e.message));
    return chain;
  };
  const ready = (async () => {
    for (const s of SCHEMA.split(';').map((x) => x.trim()).filter(Boolean)) await setup(s);
    for (const r of (await query('select name, value from seamless_docs')).rows) cache.set(r.name, r.value);
  })();
  return {
    kind: 'postgres', ready,
    getDoc: (name) => (cache.has(name) ? structuredClone(cache.get(name)) : null),
    putDoc(name, value) {
      cache.set(name, structuredClone(value));
      queue('insert into seamless_docs (name, value) values ($1, $2) on conflict (name) do update set value = excluded.value, updated_at = now()', [name, JSON.stringify(value)]);
    },
    delDoc(name) { cache.delete(name); queue('delete from seamless_docs where name = $1', [name]); },
    async getBlob(name) {
      const r = (await query('select type, data from seamless_blobs where name = $1', [name])).rows[0];
      return r ? { type: r.type, data: Buffer.from(r.data) } : null;
    },
    async putBlob(name, data, type = 'application/octet-stream') {
      await query('insert into seamless_blobs (name, type, data) values ($1, $2, $3) on conflict (name) do update set type = excluded.type, data = excluded.data, updated_at = now()', [name, type, data]);
    },
    async delBlob(name) { await query('delete from seamless_blobs where name = $1', [name]); },
    async listBlobs(prefix) { return (await query("select name from seamless_blobs where name like $1 escape '\\'", [prefix.replace(/[\\%_]/g, '\\$&') + '%'])).rows.map((r) => r.name); },
    /** Every account's email from Neon Auth (its neon_auth schema on this database); [] when Auth lives elsewhere. */
    async authEmails() { try { return (await query('select id, email from neon_auth."user"')).rows.map((r) => ({ id: String(r.id), email: String(r.email || '') })); } catch { return []; } },
    flush: () => chain,
  };
}

/** The store for this server: Postgres when `url` (DATABASE_URL, Neon's pooled string) is set, else files in dataDir.
 *  node-postgres with a small pool, as Neon recommends for a long-running Node server. */
export async function openStore({ url, unpooledUrl, dataDir }) {
  if (!url) return fileStore(dataDir);
  const { default: pg } = await import('pg');
  // Neon (and most hosts) need TLS; a local database usually doesn't
  const tls = (u) => (/@(localhost|127\.0\.0\.1)[:/]/.test(u) ? {} : { ssl: { rejectUnauthorized: true } });
  // Neon's strings say sslmode=require, which pg already treats as verify-full (and warns about); say so outright
  const strict = (u) => u && u.replace(/([?&]sslmode=)(prefer|require|verify-ca)\b/, '$1verify-full');
  url = strict(url); unpooledUrl = strict(unpooledUrl);
  const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 30000, ...tls(url) });
  pool.on('error', (e) => console.error('[store] idle connection dropped:', e.message)); // Neon suspends idle computes
  let setup;
  if (unpooledUrl) setup = async (sql) => { const c = new pg.Client({ connectionString: unpooledUrl, ...tls(unpooledUrl) }); await c.connect(); try { return await c.query(sql); } finally { await c.end(); } };
  const store = pgStore((sql, params) => pool.query(sql, params), setup);
  await store.ready;
  return store;
}
