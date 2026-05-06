import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import { MIGRATIONS } from './schema';

/**
 * Tirea client database — sql.js (SQLite compiled to WebAssembly).
 *
 * The database lives in memory and is persisted as a binary blob in
 * IndexedDB. We re-load the blob at startup and write it back on every
 * commit. For a journal app the entire database is small (≤ tens of MB
 * even after years of writing), so this trades a bit of CPU for
 * extreme operational simplicity vs. wa-sqlite's OPFS-backed VFS.
 */

const IDB_NAME = 'tirea-db';
const IDB_STORE = 'sqlite';
const IDB_KEY = 'main';

let SQL: SqlJsStatic | null = null;
let db: Database | null = null;

async function getSqlJs(): Promise<SqlJsStatic> {
  if (SQL) return SQL;
  SQL = await initSqlJs({
    // sql.js loads its wasm relative to the served URL. In Vite, the
    // wasm file is fetched from /node_modules/sql.js/dist/sql-wasm.wasm
    // via Vite's asset pipeline.
    locateFile: (file) => `/node_modules/sql.js/dist/${file}`,
  });
  return SQL;
}

async function loadFromIDB(): Promise<Uint8Array | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    const open = indexedDB.open(IDB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(IDB_STORE);
    open.onerror = () => resolve(null);
    open.onsuccess = () => {
      const tx = open.result.transaction(IDB_STORE, 'readonly');
      const get = tx.objectStore(IDB_STORE).get(IDB_KEY);
      get.onsuccess = () => resolve((get.result as Uint8Array | undefined) ?? null);
      get.onerror = () => resolve(null);
    };
  });
}

async function saveToIDB(bytes: Uint8Array): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return resolve();
    const open = indexedDB.open(IDB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(IDB_STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(bytes, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    };
  });
}

/** Open (or create) the user's local database and apply pending migrations. */
export async function openDatabase(): Promise<Database> {
  if (db) return db;
  const sql = await getSqlJs();
  const existing = await loadFromIDB();
  db = existing ? new sql.Database(existing) : new sql.Database();

  // Apply migrations.
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (v INTEGER PRIMARY KEY)');
  const versionRow = db.exec('SELECT MAX(v) as v FROM schema_version');
  const currentVersion = (versionRow[0]?.values?.[0]?.[0] as number | null) ?? 0;
  for (const migration of MIGRATIONS) {
    if (migration.version > currentVersion) {
      db.exec(migration.sql);
      db.run('INSERT INTO schema_version (v) VALUES (?)', [migration.version]);
    }
  }
  await persist();
  return db;
}

/** Persist the in-memory database back to IndexedDB. */
export async function persist(): Promise<void> {
  if (!db) return;
  await saveToIDB(db.export());
}

/** Close the handle (drops references; doesn't wipe IndexedDB). */
export function close(): void {
  if (db) {
    db.close();
    db = null;
  }
}

/** Wipe the local database — used for sign-out / "forget this device". */
export async function wipeLocal(): Promise<void> {
  close();
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve();
    const req = indexedDB.deleteDatabase(IDB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
  });
}
