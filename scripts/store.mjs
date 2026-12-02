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
    async putBlob(name, data) { fs.mkdirSync(imgDir, { recursive: true }); fs.writeFileSync(path.join(imgDir, name), data); },
    async delBlob(name) { fs.rmSync(path.join(imgDir, name), { force: true }); },
    flush: async () => {},
  };
}

/** Postgres store. `query(sql, params)` returns { rows } (a pg Pool's query, or PGlite's in tests). */
export function pgStore(query) {
  const cache = new Map();
  let chain = Promise.resolve(); // writes reach the database in the order they were made
  const queue = (sql, params) => {
    chain = chain.then(() => query(sql, params)).catch((e) => console.error('[store] write failed:', e.message));
    return chain;
  };
  const ready = (async () => {
    for (const s of SCHEMA.split(';').map((x) => x.trim()).filter(Boolean)) await query(s);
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
    flush: () => chain,
  };
}

/** The store for this server: Postgres when DATABASE_URL is set, else files in dataDir. */
export async function openStore({ url = process.env.DATABASE_URL, dataDir }) {
  if (!url) return fileStore(dataDir);
  const { default: pg } = await import('pg');
  // Neon (and most hosts) need TLS; a local database usually doesn't
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 30000, ...(local ? {} : { ssl: { rejectUnauthorized: true } }) });
  pool.on('error', (e) => console.error('[store] idle connection dropped:', e.message)); // Neon suspends idle computes
  const store = pgStore((sql, params) => pool.query(sql, params));
  await store.ready;
  return store;
}
