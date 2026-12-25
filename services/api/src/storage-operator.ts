import Database from 'better-sqlite3';
import { chmodSync, closeSync, constants, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, rmSync, statSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { witnessPath } from './configuration.js';
import { bindLedger, ledgerBindingTable } from './lifecycle/account-deletion.js';
import { openLedger, readWitness, writeWitness, type LedgerRecord } from './lifecycle/deletion-composition.js';
import { inPrivateFolder, publish, syncDirectory } from './runtime-modules/files.js';
import { migrationDigests, runtimeMigrations } from './runtime-modules/migrations.js';
import { backupAndVerify, integrity, migrations, openStorage, type Sqlite } from './storage.js';

// The operator's check, backup and restore. A database counts as good only if the server would start with it and find everything it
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
  if (applied.some(row => row.version > (actual.has(ledgerBindingTable) ? runtimeMigrations : migrations).length)) throw new Error('Module storage requires exclusive runtime-storage custody. If this is a before-9 to before-16 copy, it is from the middle of an upgrade: use the before-8 copy made with it.');
  if (!applied.length || applied.some((row, index) => row.version !== index + 1 || row.checksum !== migrationDigests[index])) throw new Error('Unknown or modified migration history');
  for (const { name, sql } of schemaAfter(applied.length)) if (actual.get(name) !== sql) throw new Error(`This database is not complete: ${name} is missing or changed.`);
  integrity(db);
}

/** Null for a database that account deletion was never set up for. The note counts only when it is beside this same file. */
export function checkStorage(databasePath: string, ledgerPath?: string): LedgerRecord | null {
  const found = inspect(databasePath, ledgerPath);
  if (found && !found.named) throw new Error('This database records no ledger, so nothing shows that this one belongs to it. A copy from before account deletion was turned on is checked without LEDGER.');
  return found && Object.freeze({ ledger: found.ledger, closedAccounts: found.closedAccounts });
}
/** The same for a copy made here, which can be older than account deletion and has no note beside it. */
function inspect(databasePath: string, ledgerPath?: string): LedgerRecord & Readonly<{ named: boolean }> | null {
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
  const { id, ledger, named } = openLedger(ledgerPath, databasePath, readWitness(databasePath));
  try { return { ledger: id, closedAccounts: ledger.currentSequence(), named }; } finally { ledger.close(); }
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
  return inPrivateFolder(dirname(folder), async draft => { const result = await fill(draft); syncDirectory(draft); publish(draft, folder); return result; });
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
    const { ledger, closedAccounts } = inspect(copy.database, copy.ledger)!;
    syncDirectory(dirname(copy.ledger));
    return Object.freeze({ ledger, closedAccounts });
  });
}

/** What the database that was used until now knows about closed accounts: its own closures and the note beside it. Says
 *  whether that was everything. A database that a server has used has a note, and an older copy has none. */
function compareWithPrevious(previousPath: string, ledgerPath: string): boolean {
  const note = readWitness(previousPath);
  let named: boolean;
  try { const opened = openLedger(ledgerPath, previousPath, note); opened.ledger.close(); ({ named } = opened); }
  catch (error) {
    if (error instanceof Database.SqliteError) throw new Error('The previous database cannot be read, so what it knows could not be compared with the ledger. If it is lost, say --previous-gone.');
    throw error;
  }
  if (!named) throw new Error('The file named as the previous database records nothing about account deletion, so it is not the one the server used last. Name that one, or say --previous-gone if it is lost.');
  return note !== null && !note.settingUp;
}

/** Makes a new folder with a checked, upgraded copy of a backup, ready for the server to use with today's ledger. It
 *  replaces no file. After a crash it lets SQLite finish the last write of the previous database and the ledger. Accounts closed since the backup are closed again when the server first starts with the copy. */
export async function restoreToFolder(backupPath: string, folder: string, ledgerPath: string, previousPath: string | null): Promise<LedgerRecord & Readonly<{ database: string; /** False when the previous database could not show every closure. */ compared: boolean }>> {
  const files = [backupPath, ledgerPath, ...(previousPath === null ? [] : [previousPath])].map(path => { const { dev, ino } = statSync(path, { bigint: true }); return `${dev}:${ino}`; });
  if (new Set(files).size < files.length) throw new Error('The backup, the ledger and the previous database must be different files.');
  if (folder.startsWith(dirname(ledgerPath) + sep)) throw new Error('The new folder must be outside the ledger’s folder.');
  // An empty log is only left by whoever last read the backup.
  if (['-wal', '-journal'].some(suffix => existsSync(backupPath + suffix) && statSync(backupPath + suffix).size > 0)) throw new Error('This is a database that was in use, not a finished backup.');
  const compared = previousPath !== null && compareWithPrevious(previousPath, ledgerPath);
  return makeFolder(folder, async draft => {
    const { database } = inFolder(draft);
    copyFileSync(backupPath, database, constants.COPYFILE_EXCL); chmodSync(database, 0o600);
    const { ledger } = inspect(database, ledgerPath)!;
    // Upgraded here, so the server has nothing left to upgrade. The copies made on the way hold closed accounts' data, and the
    // backup itself is still there, so none of them is kept.
    const { db, migrationBackups } = await openStorage(database, runtimeMigrations, undefined, undefined, undefined, undefined, undefined, undefined, true);
    try { bindLedger(db, ledger); } finally { db.close(); }
    for (const copy of new Set(migrationBackups.map(path => dirname(path)))) rmSync(copy, { recursive: true });
    settleFile(database);
    const record = checkStorage(database, ledgerPath)!;
    writeWitness(database, { version: 1, ...record });
    return Object.freeze({ database: inFolder(folder).database, ...record, compared });
  });
}
