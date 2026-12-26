import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { chmodSync, closeSync, existsSync, fsyncSync, linkSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import type { ServerConfig } from '../server.js';
import { moduleMigrations } from '../runtime-modules/migrations.js';
import { syncDirectory } from '../runtime-modules/files.js';
import { witnessPath } from '../configuration.js';
import { operatorReason, writeLine } from '../safe-output.js';
import { openToRead } from '../storage.js';
import { ledgerBindingTable } from './account-deletion.js';
import { assertLedgerChangeable, assertLedgerCustody, assertLedgerFolder, ExistingSuppressionLedger, suppressionLedgerSchema } from './ledger.js';
import type { SuppressionLedger } from './types.js';

type Configuration = Readonly<{ ledgerPath: string; acceptRequests: boolean }>;
/** A ledger's ID and how many closed accounts it lists. */
export type LedgerRecord = Readonly<{ ledger: string; closedAccounts: number }>;
export type LedgerSetUp = 'first-time' | LedgerRecord | undefined;
type Closure = { authUserId: string; epoch: number; sequence: number };
const setUpFirst = 'Account deletion is not set up for this database. Read "Account deletion" in the API README, then run --set-up-account-deletion.';
const sayWhich = 'Nothing here shows whether accounts were ever deleted. If deletion was never turned on for these accounts, add --first-time. Otherwise put the newest ledger in place and add --ledger ID --closed-accounts NUMBER, from the last line the server printed about it.';
const ledgerMissing = 'The account deletion ledger is missing. Restore it; a new one would reopen closed accounts.';

// Three files have to agree: the database names its ledger, the ledger lists closed accounts, and this note beside the
// database says which ledger is in use and how long it has been. A restored database or ledger replaces neither of the
// other two, so an old copy of either is noticed.
const witnessSchema = z.object({ version: z.literal(1), ledger: z.uuid(), closedAccounts: z.number().int().nonnegative(),
  /** Only while the first set-up is not finished: the ledger that this one database is about to get. */
  settingUp: z.literal(true).optional() }).strict();
type Witness = z.infer<typeof witnessSchema>;
export function readWitness(dbPath: string): Witness | null {
  if (!existsSync(witnessPath(dbPath))) return null;
  try { return witnessSchema.parse(JSON.parse(readFileSync(witnessPath(dbPath), 'utf8'))); }
  catch { throw new Error('The account deletion note beside the database cannot be read.'); }
}
export function writeWitness(dbPath: string, witness: Witness, place: (draft: string, path: string) => void = renameSync): void {
  const path = witnessPath(dbPath), draft = `${path}.${randomUUID()}`;
  try {
    writeFileSync(draft, JSON.stringify(witness), { mode: 0o600, flag: 'wx' });
    const file = openSync(draft, 'r'); try { fsyncSync(file); } finally { closeSync(file); }
    place(draft, path);
  } finally { rmSync(draft, { force: true }); }
  syncDirectory(dirname(path));
}

/** What the main database already knows about deletion. */
function recorded(dbPath: string, readonly = false): Readonly<{ ledger: string | null; closures: readonly Closure[] }> {
  if (!existsSync(dbPath)) return { ledger: null, closures: [] };
  // Writable for the server, although nothing is written here: SQLite can then finish or undo a write that a crash interrupted.
  const db = readonly ? openToRead(dbPath) : new Database(dbPath, { fileMustExist: true });
  try {
    const has = (table: string) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
    return { ledger: has(ledgerBindingTable) ? db.prepare(`SELECT ledger FROM ${ledgerBindingTable}`).pluck().get() as string | undefined ?? null : null,
      closures: has('account_lifecycle')
        ? db.prepare("SELECT f.auth_user_id authUserId,l.epoch,l.suppression_seq sequence FROM account_lifecycle l JOIN form_accounts f ON f.id=l.account_id WHERE l.state='disabled'").all() as Closure[] : [] };
  } finally { db.close(); }
}

// Built under a temporary name and linked into place, so an interrupted setup never leaves a half-made ledger.
function createLedger(path: string, id: string): void {
  const directory = dirname(path), draft = join(directory, `.ledger-${randomUUID()}`);
  if (!existsSync(directory)) mkdirSync(directory, { mode: 0o700 });
  try {
    const db = new Database(draft);
    try {
      chmodSync(draft, 0o600);
      db.pragma('journal_mode = DELETE'); db.pragma('synchronous = EXTRA');
      db.transaction(() => { db.exec(suppressionLedgerSchema); db.prepare('INSERT INTO suppression_authority VALUES(?,0)').run(id); }).immediate();
    } finally { db.close(); }
    linkSync(draft, path);
  } finally { rmSync(draft, { force: true }); }
  syncDirectory(directory);
}
function ledgerIdentity(path: string, readonly: boolean): string {
  assertLedgerCustody(path);
  // Writable for the same reason. A read-only connection cannot open a ledger whose last write was interrupted.
  const db = new Database(path, { fileMustExist: true, readonly });
  try { return z.uuid().parse(db.prepare('SELECT identity FROM suppression_authority').pluck().get()); }
  catch {
    if (readonly && existsSync(`${path}-journal`)) throw new Error('The last write to the account deletion ledger is not finished. Only the server can finish it, so this check cannot tell. Start the server.');
    throw new Error('The account deletion ledger cannot be read.');
  }
  finally { db.close(); }
}

/** Opens the ledger only if it belongs to this database and is not older than the database or the note say it is. */
export function openLedger(ledgerPath: string, dbPath: string, witness: Witness | null, readonly = false): Readonly<{ id: string; ledger: ExistingSuppressionLedger;
  /** False when neither the database nor the note names a ledger, so nothing shows that this one belongs to it. */ named: boolean }> {
  const id = ledgerIdentity(ledgerPath, readonly), mismatch = 'The account deletion ledger does not match this database.';
  if (witness && witness.ledger !== id) throw new Error(mismatch);
  const ledger = new ExistingSuppressionLedger(ledgerPath, id, 0, readonly);
  try {
    ledger.validateSchema();
    if (witness && ledger.currentSequence() < witness.closedAccounts)
      throw new Error(`The account deletion ledger is an old copy: it lists ${ledger.currentSequence()} closed accounts and ${witness.closedAccounts} are known.`);
    // After the note, which can still be read when the database is damaged.
    const known = recorded(dbPath, readonly);
    if (known.ledger !== null && known.ledger !== id) throw new Error(mismatch);
    for (const closure of known.closures) {
      // By sign-in ID, because this database can hold another account ID for the same person than the ledger lists.
      const entry = ledger.lookupUser(closure.authUserId);
      if (entry?.epoch !== closure.epoch || entry.sequence !== closure.sequence) throw new Error(mismatch);
    }
    return { id, ledger, named: known.ledger !== null || witness !== null };
  } catch (error) { ledger.close(); throw error; }
}

/** The operator's explicit first step. The operator says which of two things it is, because a database from before deletion
 *  was turned on looks the same in both.
 *
 *  The first time makes an empty ledger for this one database. Its ID is written beside the database before the ledger
 *  exists, so an interrupted set-up goes on with that ledger only, and no other database can take an empty one that it finds.
 *  Otherwise it connects the ledger that is there, and only if that lists everything the operator's own record says. */
export function setUpAccountDeletion(configuration: Pick<Configuration, 'ledgerPath'>, dbPath: string, setUp: LedgerSetUp): Readonly<{ created: boolean } & LedgerRecord> {
  const folder = dirname(configuration.ledgerPath);
  if (existsSync(folder)) assertLedgerFolder(folder);
  const noted = readWitness(dbPath), known = recorded(dbPath), created = !existsSync(configuration.ledgerPath);
  const used = known.ledger !== null || known.closures.length > 0, recovery = typeof setUp === 'object' ? setUp : null;
  // A first set-up that never finished proves nothing about a ledger the operator names instead.
  let witness = noted?.settingUp && recovery ? null : noted;
  if (created && (recovery || used || (witness && !witness.settingUp))) throw new Error(ledgerMissing);
  if (!witness && !recovery) {
    if (setUp !== 'first-time') throw new Error(sayWhich);
    if (used || !created) throw new Error('This ledger or database has been used before, so this is not the first time. Use --ledger and --closed-accounts, or give another database a ledger path of its own.');
    mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
    witness = { version: 1, ledger: randomUUID(), closedAccounts: 0, settingUp: true };
    writeWitness(dbPath, witness, linkSync);
  } else if (witness?.settingUp) syncDirectory(dirname(dbPath));
  if (created) createLedger(configuration.ledgerPath, witness!.ledger);
  const { id, ledger } = openLedger(configuration.ledgerPath, dbPath, witness);
  try {
    const closedAccounts = ledger.currentSequence();
    if (witness?.settingUp && closedAccounts > 0) throw new Error('This ledger has been used by another database.');
    if (recovery && recovery.ledger !== id) throw new Error('This is not the account deletion ledger in your record.');
    if (recovery && closedAccounts < recovery.closedAccounts) throw new Error(`The account deletion ledger is an old copy: it lists ${closedAccounts} closed accounts and your record says ${recovery.closedAccounts}.`);
    // An earlier set-up may have stopped before the new ledger's name was safely on disk.
    syncDirectory(dirname(configuration.ledgerPath));
    mkdirSync(dirname(dbPath), { recursive: true, mode: 0o700 });
    writeWitness(dbPath, { version: 1, ledger: id, closedAccounts });
    return Object.freeze({ created, ledger: id, closedAccounts });
  } finally { ledger.close(); }
}

/** Every request needs the ledger, and without it everyone is refused. The log says so once, and once more when it works again. */
function watched(ledger: ExistingSuppressionLedger): SuppressionLedger {
  let usable = true, changeable = true;
  const lost = (error: unknown) => {
    if (usable) writeLine(`The account deletion ledger cannot be used, so the server refuses everyone. Restart it to see what to change. (${operatorReason(error)})`);
    usable = false;
  };
  const back = () => { if (!usable) writeLine('The account deletion ledger can be used again.'); usable = true; };
  const read = <T>(effect: () => T): T => {
    let result: T;
    try { result = effect(); } catch (error) { lost(error); throw error; }
    back(); return result;
  };
  // These two also fail for reasons of their own, so the ledger itself is asked.
  const change = <T>(effect: () => T, failed: (error: unknown) => void = () => {}): T => {
    try { return effect(); } catch (error) {
      try { ledger.currentSequence(); } catch (reason) { lost(reason); throw error; }
      failed(error); throw error;
    }
  };
  const recordDisable: SuppressionLedger['recordDisable'] = input => {
    const entry = change(() => ledger.recordDisable(input), error => {
      if (changeable && error instanceof Database.SqliteError) { changeable = false; writeLine(`The account deletion ledger cannot be changed, so accounts cannot be deleted now. (${operatorReason(error)})`); }
    });
    if (!changeable) { changeable = true; writeLine('The account deletion ledger can be changed again.'); }
    return entry;
  };
  return Object.freeze({ currentSequence: () => read(() => ledger.currentSequence()), lookup: id => read(() => ledger.lookup(id)),
    lookupUser: id => read(() => ledger.lookupUser(id)), recordDisable,
    reconcileRestore: apply => change(() => ledger.reconcileRestore(apply)) } satisfies SuppressionLedger);
}

/** Opens what the server needs to delete accounts. It never creates or replaces a ledger. The operator's check opens the same
 *  read-only, so whatever it accepts the server accepts too. */
export function openAccountDeletion(configuration: Configuration, dbPath: string, readonly = false): Readonly<{
  server: Pick<ServerConfig, 'lifecycle' | 'moduleMigrations'> & Required<Pick<ServerConfig, 'accountDeletion'>>; close: () => void }> {
  const witness = readWitness(dbPath);
  if (witness?.settingUp) throw new Error('Setting up account deletion was interrupted. Run --set-up-account-deletion again.');
  if (!existsSync(configuration.ledgerPath)) {
    const known = recorded(dbPath, readonly);
    throw new Error(witness || known.ledger !== null || known.closures.length ? ledgerMissing : setUpFirst);
  }
  if (!witness) throw new Error(setUpFirst);
  assertLedgerChangeable(configuration.ledgerPath);
  const { id, ledger: file } = openLedger(configuration.ledgerPath, dbPath, witness, readonly), ledger = watched(file);
  // Before the first start there is no database yet. Once somebody is closed there was one.
  const closed = file.currentSequence();
  if (closed > 0 && !existsSync(dbPath)) {
    file.close();
    throw new Error(`The database is missing, although its account deletion ledger lists ${closed} closed ${closed === 1 ? 'account' : 'accounts'}. Put it back or restore a backup. To start with an empty database, use a new FORM_DATABASE_PATH and ledgerPath.`);
  }
  let said = -1;
  const witnessLedger = () => {
    const closedAccounts = ledger.currentSequence(), noted = readWitness(dbPath);
    if (noted && noted.ledger !== id) throw new Error('The account deletion ledger does not match this database.');
    // The note can be there because an earlier attempt failed after writing it. It counts only once its name is on disk.
    if (noted && noted.closedAccounts >= closedAccounts) syncDirectory(dirname(dbPath));
    else writeWitness(dbPath, { version: 1, ledger: id, closedAccounts });
    // The operator's own record, kept away from the three files. Said at every start too, because the server may have stopped
    // between saving the note and saying so.
    if (said === closedAccounts) return;
    said = closedAccounts;
    writeLine(`Account deletion ledger ${id} lists ${closedAccounts} closed ${closedAccounts === 1 ? 'account' : 'accounts'}. Keep this line and a new copy of the ledger somewhere else.`);
  };
  return Object.freeze({ close: () => file.close(), server: { lifecycle: { ledger }, moduleMigrations,
    accountDeletion: { acceptRequests: configuration.acceptRequests, ledgerId: id, witnessLedger } } });
}
