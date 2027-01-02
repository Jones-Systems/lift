import type Database from 'better-sqlite3';
import { DomainError } from '../errors.js';
import type { Sqlite } from '../storage.js';
import type { AccountContext, AdultEligibility, DisableRecord, SuppressionLedger } from './types.js';

const authorities = new WeakMap<Sqlite, SuppressionLedger>();
const stmtCaches = new WeakMap<Sqlite, Map<string, Database.Statement<unknown[], unknown>>>();
const lifecycleSchemaCache = new WeakMap<Sqlite, { schemaVersion: number; present: boolean }>();
export function prepareCached(db: Sqlite, sql: string): Database.Statement<unknown[], unknown> {
  if (Object.hasOwn(db, 'prepare')) return db.prepare<unknown[], unknown>(sql);
  let cache = stmtCaches.get(db);
  if (!cache) {
    cache = new Map();
    stmtCaches.set(db, cache);
  }
  let stmt = cache.get(sql);
  if (!stmt) {
    stmt = db.prepare<unknown[], unknown>(sql);
    cache.set(sql, stmt);
  }
  return stmt;
}
export function hasLifecycleSchema(db: Sqlite): boolean {
  if (Object.hasOwn(db, 'prepare')) {
    return !!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='account_lifecycle'").get();
  }
  const sv = (prepareCached(db, 'SELECT (SELECT * FROM pragma_schema_version) AS sv').get() as { sv: number }).sv;
  const cached = lifecycleSchemaCache.get(db);
  if (cached && cached.schemaVersion === sv) return cached.present;
  const present = !!prepareCached(db, "SELECT name FROM sqlite_master WHERE type='table' AND name='account_lifecycle'").get();
  lifecycleSchemaCache.set(db, { schemaVersion: sv, present });
  return present;
}
export function bindSuppressionAuthority(db: Sqlite, ledger: SuppressionLedger): void {
  ledger.currentSequence(); authorities.set(db, ledger);
}
/** Reads the ledger by both permanent IDs, and answers with the account ID this database uses. The ledger lists one account ID
 *  per person, but a backup from before first use makes a new one when the person comes back.
 *
 *  If the ledger and the database disagree about whose account is whose, nobody can say which person asked. Everyone
 *  concerned is then refused, and the record keeps the ledger's own IDs. Those never fit the account that was asked about,
 *  so nothing that closes or removes data accepts the record. */
export function ledgerForDatabase(db: Sqlite, ledger: SuppressionLedger): SuppressionLedger {
  const byUser = (authUserId: string) => ledger.lookupUser?.(authUserId) ?? null;
  /** The account here that a record is about, or null for a disagreement. */
  const accountOf = (entry: DisableRecord): string | null => {
    const [row, other] = prepareCached(db, 'SELECT id,auth_user_id FROM form_accounts WHERE id=? OR auth_user_id=?')
      .all(entry.accountId, entry.authUserId) as { id: string; auth_user_id: string }[];
    if (!row) return entry.accountId;
    if (other || row.auth_user_id !== entry.authUserId) return null;
    return row.id === entry.accountId || !ledger.lookup(row.id) ? row.id : null;
  };
  return Object.freeze({ recordDisable: input => ledger.recordDisable(input), currentSequence: () => ledger.currentSequence(), lookupUser: byUser,
    lookup: accountId => {
      const listed = ledger.lookup(accountId);
      if (listed) return listed;
      const mapping = prepareCached(db, 'SELECT auth_user_id FROM form_accounts WHERE id=?').get(accountId) as { auth_user_id: string } | undefined;
      const person = mapping ? byUser(mapping.auth_user_id) : null;
      return person && accountOf(person) === accountId ? Object.freeze({ ...person, accountId }) : person;
    },
    reconcileRestore: (apply, conflict = apply) => ledger.reconcileRestore(entry => {
      const accountId = accountOf(entry);
      if (accountId === null) conflict(entry);
      else apply(accountId === entry.accountId ? entry : Object.freeze({ ...entry, accountId }));
    }, conflict),
  } satisfies SuppressionLedger);
}
export function boundSuppressionAuthority(db: Sqlite): SuppressionLedger {
  const ledger = authorities.get(db);
  if (!ledger) throw new DomainError(503, 'suppression_authority_required');
  return ledger;
}
export function suppressionAuthority(db: Sqlite): SuppressionLedger {
  const ledger = boundSuppressionAuthority(db);
  try { ledger.currentSequence(); } catch { throw new DomainError(503, 'suppression_authority_unavailable'); }
  return ledger;
}
export function assertPrincipalActive(db: Sqlite, authUserId: string): void {
  const mapping = prepareCached(db, 'SELECT id FROM form_accounts WHERE auth_user_id=?').get(authUserId) as { id: string } | undefined;
  if (mapping) assertAccountActive(db, mapping.id);
  else if (hasLifecycleSchema(db)) {
    const ledger = suppressionAuthority(db);
    let suppressed = false;
    ledger.reconcileRestore(record => { if (record.authUserId === authUserId) suppressed = true; });
    if (suppressed) throw new DomainError(403, 'account_disabled');
  }
}
export function assertAccountActive(db: Sqlite, accountId: string): number {
  if (!hasLifecycleSchema(db)) return 0;
  const ledger = boundSuppressionAuthority(db);
  try { if (ledger.lookup(accountId)) throw new DomainError(403, 'account_disabled'); }
  catch (error) { if (error instanceof DomainError) throw error; throw new DomainError(503, 'suppression_authority_unavailable'); }
  const row = prepareCached(db, 'SELECT state,epoch FROM account_lifecycle WHERE account_id=?').get(accountId) as { state: string; epoch: number } | undefined;
  if (!row || row.state !== 'active') throw new DomainError(403, 'account_disabled');
  return row.epoch;
}
export function assertActive(db: Sqlite, context: AccountContext): void {
  const session = prepareCached(db, 'SELECT userId,expiresAt FROM session WHERE id=?').get(context.sessionId) as { userId: string; expiresAt: number } | undefined;
  const mapping = prepareCached(db, 'SELECT auth_user_id FROM form_accounts WHERE id=?').get(context.accountId) as { auth_user_id: string } | undefined;
  if (!session || session.userId !== context.authUserId || session.expiresAt <= Date.now() || mapping?.auth_user_id !== context.authUserId)
    throw new DomainError(401, 'account_session_invalid');
  if (assertAccountActive(db, context.accountId) !== context.epoch) throw new DomainError(403, 'account_epoch_changed');
}
export function withActiveWrite<T>(db: Sqlite, context: AccountContext, effect: () => T): T {
  return db.transaction(() => { assertActive(db, context); const result = effect(); assertActive(db, context); return result; }).immediate();
}
export function adultEligibility(db: Sqlite, context: AccountContext): AdultEligibility {
  return withActiveWrite(db, context, () => {
    return readEligibility(db, context.accountId);
  });
}

function readEligibility(db: Sqlite, accountId: string): AdultEligibility {
  const row = prepareCached(db, "SELECT revision,data FROM documents WHERE account_id=? AND kind='profile'").get(accountId) as { revision: number; data: string } | undefined;
  let age: unknown = null;
  if (row) {
    try { age = (JSON.parse(row.data) as { age?: unknown } | null)?.age; } catch { /* Invalid persisted data grants no eligibility. */ }
  }
  const status = typeof age === 'number' && Number.isInteger(age) && age >= 18 && age <= 120 ? 'eligible'
    : typeof age === 'number' && Number.isInteger(age) && age >= 13 && age <= 17 ? 'not_adult' : 'unknown';
  return { policy: 'self_reported_adult_v1', status, profileRevision: row?.revision ?? null };
}

// Community resolves the subject from membership. An unknown age is never proof of a live account.
function activeSubject(db: Sqlite, subjectAccountId: string): boolean {
  if (!hasLifecycleSchema(db)) return false;
  suppressionAuthority(db);
  const subject = prepareCached(db, 'SELECT f.auth_user_id FROM form_accounts f JOIN "user" u ON u.id=f.auth_user_id WHERE f.id=?')
    .get(subjectAccountId) as { auth_user_id: string } | undefined;
  if (!subject) return false;
  try { assertAccountActive(db, subjectAccountId); assertPrincipalActive(db, subject.auth_user_id); }
  catch (error) { if (error instanceof DomainError && error.code === 'account_disabled') return false; throw error; }
  return true;
}
export function subjectAccountActive(db: Sqlite, actor: AccountContext, subjectAccountId: string): boolean {
  if (!db.inTransaction) throw new DomainError(503, 'subject_authorization_transaction_required');
  return withActiveWrite(db, actor, () => activeSubject(db, subjectAccountId));
}
// Internal module callback: Community must resolve and authorize the subject before invoking it.
export function subjectEligibility(db: Sqlite, actor: AccountContext, subjectAccountId: string): AdultEligibility {
  if (!db.inTransaction) throw new DomainError(503, 'subject_authorization_transaction_required');
  return withActiveWrite(db, actor, (): AdultEligibility => activeSubject(db, subjectAccountId)
    ? readEligibility(db, subjectAccountId)
    : { policy: 'self_reported_adult_v1', status: 'unknown', profileRevision: null });
}
