import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { chmodSync, closeSync, existsSync, fsyncSync, linkSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import type { ServerConfig } from '../server.js';
import { moduleMigrations } from '../runtime-modules/migrations.js';
import { syncDirectory } from '../runtime-modules/files.js';
import { witnessPath } from '../configuration.js';
import { ledgerBindingTable } from './account-deletion.js';
import { assertLedgerCustody, ExistingSuppressionLedger, suppressionLedgerSchema } from './ledger.js';

type Configuration = Readonly<{ ledgerPath: string; acceptRequests: boolean }>;
/** A ledger's ID and how many closed accounts it lists. */
export type LedgerRecord = Readonly<{ ledger: string; closedAccounts: number }>;
type Closure = { authUserId: string; epoch: number; sequence: number };
const setUpFirst = 'Account deletion is not set up for this database. Run the server command with --set-up-account-deletion.';
const ledgerMissing = 'The account deletion ledger is missing. Restore it; a new one would reopen closed accounts.';

// Three files have to agree: the database names its ledger, the ledger lists closed accounts, and this note beside the
// database says which ledger is in use and how long it has been. A restored database or ledger replaces neither of the
// other two, so an old copy of either is noticed.
const witnessSchema = z.object({ version: z.literal(1), ledger: z.uuid(), closedAccounts: z.number().int().nonnegative() }).strict();
type Witness = z.infer<typeof witnessSchema>;
export function readWitness(dbPath: string): Witness | null {
  if (!existsSync(witnessPath(dbPath))) return null;
  try { return witnessSchema.parse(JSON.parse(readFileSync(witnessPath(dbPath), 'utf8'))); }
  catch { throw new Error('The account deletion note beside the database cannot be read.'); }
}
export function writeWitness(dbPath: string, witness: Witness): void {
  const path = witnessPath(dbPath), draft = `${path}.${randomUUID()}`;
  try {
    writeFileSync(draft, JSON.stringify(witness), { mode: 0o600, flag: 'wx' });
    const file = openSync(draft, 'r'); try { fsyncSync(file); } finally { closeSync(file); }
    renameSync(draft, path);
  } finally { rmSync(draft, { force: true }); }
  syncDirectory(dirname(path));
}

/** What the main database already knows about deletion. */
function recorded(dbPath: string): Readonly<{ ledger: string | null; closures: readonly Closure[] }> {
  if (!existsSync(dbPath)) return { ledger: null, closures: [] };
  // Writable, although nothing is written here: SQLite can then finish or undo a write that a crash interrupted.
  const db = new Database(dbPath, { fileMustExist: true });
  try {
    const has = (table: string) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
    return { ledger: has(ledgerBindingTable) ? db.prepare(`SELECT ledger FROM ${ledgerBindingTable}`).pluck().get() as string | undefined ?? null : null,
      closures: has('account_lifecycle')
        ? db.prepare("SELECT f.auth_user_id authUserId,l.epoch,l.suppression_seq sequence FROM account_lifecycle l JOIN form_accounts f ON f.id=l.account_id WHERE l.state='disabled'").all() as Closure[] : [] };
  } finally { db.close(); }
}

// Built under a temporary name and linked into place, so an interrupted setup never leaves a half-made ledger.
function createLedger(path: string): void {
  const directory = dirname(path), draft = join(directory, `.ledger-${randomUUID()}`);
  if (!existsSync(directory)) mkdirSync(directory, { mode: 0o700 });
  try {
    const db = new Database(draft);
    try {
      chmodSync(draft, 0o600);
      db.pragma('journal_mode = DELETE'); db.pragma('synchronous = EXTRA');
      db.transaction(() => { db.exec(suppressionLedgerSchema); db.prepare('INSERT INTO suppression_authority VALUES(?,0)').run(randomUUID()); }).immediate();
    } finally { db.close(); }
    linkSync(draft, path);
  } finally { rmSync(draft, { force: true }); }
  syncDirectory(directory);
}
function ledgerIdentity(path: string): string {
  assertLedgerCustody(path);
  // Writable for the same reason. A read-only connection cannot open a ledger whose last write was interrupted.
  const db = new Database(path, { fileMustExist: true });
  try { return z.uuid().parse(db.prepare('SELECT identity FROM suppression_authority').pluck().get()); }
  catch { throw new Error('The account deletion ledger cannot be read.'); }
  finally { db.close(); }
}

/** Opens the ledger only if it belongs to this database and is not older than the database or the note say it is. */
export function openLedger(ledgerPath: string, dbPath: string, witness: Witness | null): Readonly<{ id: string; ledger: ExistingSuppressionLedger;
  /** False when neither the database nor the note names a ledger, so nothing shows that this one belongs to it. */ named: boolean }> {
  const id = ledgerIdentity(ledgerPath), mismatch = 'The account deletion ledger does not match this database.';
  if (witness && witness.ledger !== id) throw new Error(mismatch);
  const ledger = new ExistingSuppressionLedger(ledgerPath, id, 0);
  try {
    ledger.validateSchema();
    if (witness && ledger.currentSequence() < witness.closedAccounts)
      throw new Error(`The account deletion ledger is an old copy: it lists ${ledger.currentSequence()} closed accounts and ${witness.closedAccounts} are known.`);
    // After the note, which can still be read when the database is damaged.
    const known = recorded(dbPath);
    if (known.ledger !== null && known.ledger !== id) throw new Error(mismatch);
    for (const closure of known.closures) {
      // By sign-in ID, because this database can hold another account ID for the same person than the ledger lists.
      const entry = ledger.lookupUser(closure.authUserId);
      if (entry?.epoch !== closure.epoch || entry.sequence !== closure.sequence) throw new Error(mismatch);
    }
    return { id, ledger, named: known.ledger !== null || witness !== null };
  } catch (error) { ledger.close(); throw error; }
}

/** The operator's explicit first step. It makes a ledger only when nothing suggests one was ever used, and otherwise
 *  connects an existing ledger, for example after moving the database and its ledger to another computer. */
export function setUpAccountDeletion(configuration: Pick<Configuration, 'ledgerPath'>, dbPath: string): Readonly<{ created: boolean; closedAccounts: number }> {
  const witness = readWitness(dbPath), known = recorded(dbPath), created = !existsSync(configuration.ledgerPath);
  if (created) {
    if (witness || known.ledger !== null || known.closures.length) throw new Error(ledgerMissing);
    createLedger(configuration.ledgerPath);
  }
  const { id, ledger } = openLedger(configuration.ledgerPath, dbPath, witness);
  try {
    const closedAccounts = ledger.currentSequence();
    // An earlier set-up may have stopped before the new ledger's name was safely on disk.
    syncDirectory(dirname(configuration.ledgerPath));
    mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
    writeWitness(dbPath, { version: 1, ledger: id, closedAccounts });
    return Object.freeze({ created, closedAccounts });
  } finally { ledger.close(); }
}

/** Opens what the server needs to delete accounts. It never creates or replaces a ledger. */
export function openAccountDeletion(configuration: Configuration, dbPath: string): Readonly<{
  server: Pick<ServerConfig, 'lifecycle' | 'moduleMigrations'> & Required<Pick<ServerConfig, 'accountDeletion'>>; close: () => void }> {
  const witness = readWitness(dbPath);
  if (!existsSync(configuration.ledgerPath)) {
    const known = recorded(dbPath);
    throw new Error(witness || known.ledger !== null || known.closures.length ? ledgerMissing : setUpFirst);
  }
  if (!witness) throw new Error(setUpFirst);
  const { id, ledger } = openLedger(configuration.ledgerPath, dbPath, witness);
  const witnessLedger = () => {
    const closedAccounts = ledger.currentSequence(), noted = readWitness(dbPath);
    if (noted && noted.ledger !== id) throw new Error('The account deletion ledger does not match this database.');
    // The note can be there because an earlier attempt failed after writing it. It counts only once its name is on disk.
    if (noted && noted.closedAccounts >= closedAccounts) return syncDirectory(dirname(dbPath));
    writeWitness(dbPath, { version: 1, ledger: id, closedAccounts });
  };
  return Object.freeze({ close: () => ledger.close(), server: { lifecycle: { ledger }, moduleMigrations,
    accountDeletion: { acceptRequests: configuration.acceptRequests, ledgerId: id, witnessLedger } } });
}
