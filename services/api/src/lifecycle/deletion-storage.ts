import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { chmodSync, closeSync, constants, copyFileSync, existsSync, fsyncSync, linkSync, openSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { runtimeMigrations } from '../runtime-modules/migrations.js';
import { syncDirectory } from '../runtime-modules/files.js';
import { backupAndVerify, integrity, type Sqlite } from '../storage.js';
import { ledgerBindingTable } from './account-deletion.js';
import { openLedger, readWitness, type LedgerRecord } from './deletion-composition.js';

// The operator's check, backup and restore for a database that is used with account deletion. The rule for a restore is
// the server's own: today's ledger must match the database, and it must list everything the database and the note know.
const sidecars = ['-wal', '-shm', '-journal'];
const newest = Math.max(...runtimeMigrations.map(migration => migration.version));

/** Whether account deletion has been on for this database. Only such a database may be newer than version 7 here. */
export function usesAccountDeletion(db: Sqlite): boolean {
  return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(ledgerBindingTable);
}
export function assertOrdinaryStorage(db: Sqlite): void {
  const { version } = db.prepare('SELECT MAX(version) version FROM form_migrations').get() as { version: number };
  if (version > (usesAccountDeletion(db) ? newest : 7)) throw new Error('Module storage requires exclusive runtime-storage custody');
}
function verifyFile(path: string): void {
  const db = new Database(path, { fileMustExist: true });
  try { db.pragma('foreign_keys = ON'); assertOrdinaryStorage(db); integrity(db); } finally { db.close(); }
}

/** Compares a database or a backup with the ledger. The note is read only when it is beside that same file. */
export function checkWithLedger(databasePath: string, ledgerPath: string, notedBeside = databasePath): LedgerRecord {
  const { id, ledger } = openLedger(ledgerPath, databasePath, readWitness(notedBeside));
  try { return Object.freeze({ ledger: id, closedAccounts: ledger.currentSequence() }); } finally { ledger.close(); }
}

/** Copies the database and then the ledger, so the ledger copy is never the older of the two. */
export async function backupWithLedger(db: Sqlite, databasePath: string, backupPath: string, ledgerPath: string, ledgerCopy: string): Promise<LedgerRecord> {
  if (existsSync(ledgerCopy) || dirname(ledgerCopy) === dirname(backupPath)) throw new Error('The ledger copy needs a new name in a different directory from the database backup.');
  checkWithLedger(databasePath, ledgerPath);
  await backupAndVerify(db, backupPath);
  const source = new Database(ledgerPath, { readonly: true, fileMustExist: true });
  try { await backupAndVerify(source, ledgerCopy); } finally { source.close(); }
  return checkWithLedger(backupPath, ledgerCopy);
}

/** Fails while a server still has the database open. A damaged file cannot be asked, and is the reason to restore. */
function assertNotInUse(databasePath: string): void {
  let db: Sqlite | undefined;
  try {
    db = new Database(databasePath, { fileMustExist: true, timeout: 1000 });
    if (db.pragma('journal_mode = DELETE', { simple: true }) !== 'delete') throw new Error('Stop the server first.');
  } catch (error) {
    const code = error instanceof Database.SqliteError ? error.code : '';
    if (code.startsWith('SQLITE_CORRUPT') || code === 'SQLITE_NOTADB') return;
    throw code.startsWith('SQLITE_BUSY') || code.startsWith('SQLITE_LOCKED') ? new Error('Stop the server first.') : error;
  } finally { db?.close(); }
}

/** Puts a checked backup in place of the database. Nothing changes unless today's ledger fits it. The file that was there
 *  is kept under a new name. Accounts closed since the backup are closed again when the server next starts. */
export function restoreWithLedger(backupPath: string, databasePath: string, ledgerPath: string): LedgerRecord & Readonly<{ replaced: string | null }> {
  if (backupPath === databasePath) throw new Error('The backup and the database must be different files.');
  // An empty log is only left by whoever last read the backup.
  if (sidecars.some(suffix => suffix !== '-shm' && existsSync(backupPath + suffix) && statSync(backupPath + suffix).size > 0)) throw new Error('This is a database that was in use, not a finished backup.');
  const id = randomUUID(), draft = join(dirname(databasePath), `.restore-${id}`), present = existsSync(databasePath);
  try {
    copyFileSync(backupPath, draft, constants.COPYFILE_EXCL); chmodSync(draft, 0o600);
    verifyFile(draft);
    const record = checkWithLedger(draft, ledgerPath, databasePath);
    if (sidecars.some(suffix => existsSync(draft + suffix))) throw new Error('The restored copy did not close cleanly.');
    const file = openSync(draft, 'r'); try { fsyncSync(file); } finally { closeSync(file); }
    if (present) assertNotInUse(databasePath);
    const replaced = present ? `${databasePath}.replaced-${id}` : null;
    // SQLite would add a log left by the old file to the new one, so the log moves aside first.
    for (const suffix of sidecars) if (existsSync(databasePath + suffix)) renameSync(databasePath + suffix, `${databasePath}.replaced-${id}${suffix}`);
    if (replaced) linkSync(databasePath, replaced);
    renameSync(draft, databasePath);
    syncDirectory(dirname(databasePath));
    return Object.freeze({ ...record, replaced });
  } finally { for (const suffix of ['', ...sidecars]) rmSync(draft + suffix, { force: true }); }
}
