import Database from 'better-sqlite3';
import { closeSync, existsSync, fsyncSync, mkdirSync, mkdtempSync, openSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { witnessPath } from './configuration.js';
import { ledgerBindingTable } from './lifecycle/account-deletion.js';
import { openLedger, readWitness, type LedgerRecord } from './lifecycle/deletion-composition.js';
import { publish, syncDirectory } from './runtime-modules/files.js';
import { migrationDigests, runtimeMigrations } from './runtime-modules/migrations.js';
import { backupAndVerify, integrity, migrations, type Sqlite } from './storage.js';

// The operator's check and backup. A database counts as good only if the server would start with it and find everything it
// needs: the exact migration history, every table, index and trigger those migrations make, and, once account deletion has
// been on, a ledger that belongs to it and knows every closure it knows.
type Entry = { name: string; sql: string };
const schema = (db: Sqlite) => (db.prepare('SELECT name,sql FROM sqlite_master WHERE sql IS NOT NULL').all() as Entry[])
  .map(entry => ({ name: entry.name, sql: entry.sql.replace(/\s+/g, ' ') }));
/** What a new database holds after the first migrations. */
function schemaAfter(count: number): readonly Entry[] {
  const db = new Database(':memory:');
  try { for (const { sql } of runtimeMigrations.slice(0, count)) db.exec(sql); return schema(db); } finally { db.close(); }
}
function assertComplete(db: Sqlite): void {
  const actual = new Map(schema(db).map(entry => [entry.name, entry.sql]));
  if (!actual.has('form_migrations')) throw new Error('This is not a Form database.');
  const applied = db.prepare('SELECT version,checksum FROM form_migrations ORDER BY version').all() as { version: number; checksum: string }[];
  // Only account deletion takes an ordinary database past its own last version.
  if (applied.some(row => row.version > (actual.has(ledgerBindingTable) ? runtimeMigrations : migrations).length)) throw new Error('Module storage requires exclusive runtime-storage custody');
  if (!applied.length || applied.some((row, index) => row.version !== index + 1 || row.checksum !== migrationDigests[index])) throw new Error('Unknown or modified migration history');
  for (const { name, sql } of schemaAfter(applied.length)) if (actual.get(name) !== sql) throw new Error(`This database is not complete: ${name} is missing or changed.`);
  integrity(db);
}

/** Null for a database that account deletion was never set up for. The note counts only when it is beside this same file. */
export function checkStorage(databasePath: string, ledgerPath?: string): LedgerRecord | null {
  const db = new Database(databasePath, { readonly: true, fileMustExist: true });
  let deletion: boolean;
  try {
    db.pragma('foreign_keys = ON'); db.pragma('busy_timeout = 5000'); assertComplete(db);
    deletion = !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(ledgerBindingTable) || existsSync(witnessPath(databasePath));
  } finally { db.close(); }
  if (!ledgerPath) {
    if (deletion) throw new Error('Account deletion is on for this database, so this needs its ledger too. Add LEDGER.');
    return null;
  }
  const { id, ledger } = openLedger(ledgerPath, databasePath, readWitness(databasePath));
  try { return Object.freeze({ ledger: id, closedAccounts: ledger.currentSequence() }); } finally { ledger.close(); }
}

/** Where a folder made here keeps its two files. The server wants the ledger in a directory of its own. */
export const inFolder = (folder: string) => ({ database: join(folder, 'database.sqlite'), ledger: join(folder, 'ledger', 'closed-accounts.sqlite') });
/** Leaves one plain file, which can be read from anywhere without making others beside it, safely on disk. */
export function settleFile(path: string): void {
  const db = new Database(path, { fileMustExist: true });
  try { if (db.pragma('journal_mode = DELETE', { simple: true }) !== 'delete') throw new Error('The copy is still in use.'); } finally { db.close(); }
  const file = openSync(path, 'r'); try { fsyncSync(file); } finally { closeSync(file); }
}
/** Fills a private folder beside the new one, and gives it its name only when everything in it is good. */
export async function makeFolder<T>(folder: string, fill: (draft: string) => Promise<T>): Promise<T> {
  if (existsSync(folder)) throw new Error('This needs the name of a new folder. Nothing that exists is ever replaced.');
  mkdirSync(dirname(folder), { recursive: true, mode: 0o700 });
  const draft = mkdtempSync(join(dirname(folder), '.unfinished-'));
  try { const result = await fill(draft); syncDirectory(draft); publish(draft, folder); return result; }
  finally { rmSync(draft, { recursive: true, force: true }); }
}

/** Copies a database and then its ledger, so the ledger copy is never the older of the two. Works while the server runs. */
export async function backupWithLedger(databasePath: string, folder: string, ledgerPath: string): Promise<LedgerRecord> {
  checkStorage(databasePath, ledgerPath);
  return makeFolder(folder, async draft => {
    const copy = inFolder(draft); mkdirSync(dirname(copy.ledger), { mode: 0o700 });
    for (const [source, destination] of [[databasePath, copy.database], [ledgerPath, copy.ledger]] as const) {
      const db = new Database(source, { readonly: true, fileMustExist: true });
      try { db.pragma('busy_timeout = 5000'); await backupAndVerify(db, destination); } finally { db.close(); }
      settleFile(destination);
    }
    const record = checkStorage(copy.database, copy.ledger)!;
    syncDirectory(dirname(copy.ledger));
    return record;
  });
}
