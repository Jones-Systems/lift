import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { chmodSync, existsSync, linkSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ServerConfig } from '../server.js';
import { moduleMigrations } from '../runtime-modules/migrations.js';
import { syncDirectory } from '../runtime-modules/files.js';
import { ExistingSuppressionLedger, suppressionLedgerSchema } from './ledger.js';

const ledgerIdentity = 'form-account-deletion-ledger-v1';

type Closure = { accountId: string; epoch: number; sequence: number };
/** The closed accounts the main database knows about, or null when it never had account lifecycle data. */
function recordedClosures(dbPath: string): readonly Closure[] | null {
  if (!existsSync(dbPath)) return null;
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  try {
    if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='account_lifecycle'").get()) return null;
    return db.prepare("SELECT account_id accountId,epoch,suppression_seq sequence FROM account_lifecycle WHERE state='disabled'").all() as Closure[];
  } finally { db.close(); }
}

// Built under a temporary name and linked into place, so an interrupted first start never leaves a half-made ledger.
function createLedger(path: string): void {
  const directory = dirname(path), draft = join(directory, `.ledger-${randomUUID()}`);
  if (!existsSync(directory)) mkdirSync(directory, { mode: 0o700 });
  try {
    const db = new Database(draft);
    try {
      chmodSync(draft, 0o600);
      db.pragma('journal_mode = DELETE'); db.pragma('synchronous = FULL');
      db.transaction(() => { db.exec(suppressionLedgerSchema); db.prepare('INSERT INTO suppression_authority VALUES(?,0)').run(ledgerIdentity); }).immediate();
    } finally { db.close(); }
    linkSync(draft, path);
  } finally { rmSync(draft, { force: true }); }
  syncDirectory(directory);
}

/** Opens what the server needs to delete accounts. Creates the ledger only for a database that never used one. */
export function openAccountDeletion(configuration: Readonly<{ ledgerPath: string; acceptRequests: boolean }>, dbPath: string): Readonly<{
  server: Pick<ServerConfig, 'lifecycle' | 'moduleMigrations' | 'accountDeletion'>; close: () => void }> {
  const closures = recordedClosures(dbPath);
  if (!existsSync(configuration.ledgerPath)) {
    if (closures !== null) throw new Error('The account deletion ledger is missing. Restore it; a new one would reopen closed accounts.');
    createLedger(configuration.ledgerPath);
  }
  const ledger = new ExistingSuppressionLedger(configuration.ledgerPath, ledgerIdentity, 0);
  try {
    ledger.validateSchema();
    // A ledger that is older than the database, or belongs to another one, would reopen closed accounts.
    for (const closure of closures ?? []) {
      const entry = ledger.lookup(closure.accountId);
      if (entry?.epoch !== closure.epoch || entry.sequence !== closure.sequence) throw new Error('The account deletion ledger does not match this database.');
    }
  } catch (error) { ledger.close(); throw error; }
  return Object.freeze({ close: () => ledger.close(), server: { lifecycle: { ledger }, moduleMigrations,
    accountDeletion: { acceptRequests: configuration.acceptRequests } } });
}
