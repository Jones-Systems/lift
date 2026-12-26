import { DomainError } from '../errors.js';
import { hasCommunityDeletion } from '../community/account-deletion.js';
import type { Sqlite } from '../storage.js';
import { CurrentSuppressionAuthority } from '../runtime-modules/currentness.js';
import { boundSuppressionAuthority, prepareCached, suppressionAuthority } from './guards.js';
import { moduleDeletions } from './coverage.js';
import type { AccountLifecycle } from './service.js';
import type { DisableRecord, SuppressionLedger } from './types.js';

declare const authorityBrand: unique symbol;
export type LocalPurgeAuthority = Readonly<{ [authorityBrand]: true }>;
const qualifiedCategories = Object.freeze(['usage_limits', 'bugIntake', 'activity', 'trainingFeedback', 'progressComparison', 'body',
  'bodyScans', 'movementAssessments', ...moduleDeletions.map(module => module.category)]);
export type LocalPurgeFrame = Readonly<{
  db: Sqlite; requestId: string; accountId: string; authUserId: string; epoch: number; sequence: number;
  operationId: string; qualifiedCategories: readonly string[]; ledger: SuppressionLedger;
}>;
const owners = new WeakMap<AccountLifecycle, Sqlite>();
const issued = new WeakMap<LocalPurgeAuthority, LocalPurgeFrame>();
const live = new WeakMap<Sqlite, { frame: LocalPurgeFrame; category?: string }>();

// Internal composition binding; neither request input nor serialized data can create authority.
export function bindLocalPurgeExecutor(owner: AccountLifecycle, db: Sqlite): void {
  if (owners.has(owner)) throw new DomainError(503, 'purge_executor_already_bound');
  owners.set(owner, db);
}
function synchronous<T>(value: T): T {
  if (value !== null && (typeof value === 'object' || typeof value === 'function') &&
      typeof (value as { then?: unknown }).then === 'function') throw new DomainError(503, 'purge_requires_synchronous_effect');
  return value;
}
function inspect(db: Sqlite, requestId: string, operationId: string): LocalPurgeFrame {
  if (!db.open || !db.inTransaction) throw new DomainError(503, 'purge_transaction_required');
  const ledger = boundSuppressionAuthority(db);
  const row = prepareCached(db, 'SELECT id,account_id,phase FROM account_deletion_requests WHERE id=?').get(requestId) as
    { id: string; account_id: string; phase: string } | undefined;
  if (!row) {
    suppressionAuthority(db);
    let restoredIntentMissing = false;
    try { ledger.reconcileRestore(record => { if (record.requestId === requestId) restoredIntentMissing = true; }); }
    catch { throw new DomainError(503, 'suppression_authority_unavailable'); }
    if (restoredIntentMissing) throw new DomainError(409, 'deletion_request_absent_restore_held');
    throw new DomainError(404, 'not_found');
  }
  let record: DisableRecord | null;
  let currentSequence: number;
  try {
    if (ledger instanceof CurrentSuppressionAuthority) {
      const result = ledger.lookupWithCheckpoint(row.account_id);
      record = result.record;
      currentSequence = result.checkpoint.committedSequence;
    } else {
      record = ledger.lookup(row.account_id);
      currentSequence = ledger.currentSequence();
    }
  } catch { throw new DomainError(503, 'suppression_authority_unavailable'); }
  if (!record || !['disabled_pending_purge', 'pending_external'].includes(row.phase)) throw new DomainError(409, 'suppression_required');
  if (record.requestId !== row.id || record.accountId !== row.account_id) throw new DomainError(409, 'deletion_request_mismatch');
  const accountState = prepareCached(db, `SELECT f.auth_user_id,l.state,l.epoch,l.suppression_seq
    FROM form_accounts f LEFT JOIN account_lifecycle l ON l.account_id=f.id WHERE f.id=?`).get(row.account_id) as
    { auth_user_id: string; state: string | null; epoch: number | null; suppression_seq: number | null } | undefined;
  if (accountState?.auth_user_id !== record.authUserId || accountState.state !== 'disabled' || accountState.epoch !== record.epoch ||
      accountState.suppression_seq !== record.sequence || !Number.isSafeInteger(record.epoch) || record.epoch < 1 ||
      !Number.isSafeInteger(record.sequence) || record.sequence < 1 || !Number.isSafeInteger(currentSequence) || currentSequence < record.sequence)
    throw new DomainError(409, 'suppression_required');
  return Object.freeze({ db, requestId, accountId: row.account_id, authUserId: record.authUserId, epoch: record.epoch,
    sequence: record.sequence, operationId, qualifiedCategories, ledger });
}
function recheck(frame: LocalPurgeFrame): void {
  const current = inspect(frame.db, frame.requestId, frame.operationId);
  if (current.ledger !== frame.ledger || current.accountId !== frame.accountId || current.authUserId !== frame.authUserId ||
      current.epoch !== frame.epoch || current.sequence !== frame.sequence) throw new DomainError(409, 'purge_authority_stale');
}
export function issueLocalPurgeAuthority(owner: AccountLifecycle, input: Readonly<{ requestId: string; operationId: string }>): LocalPurgeAuthority {
  const db = owners.get(owner);
  if (!db) throw new DomainError(503, 'purge_executor_unbound');
  if (!/^[A-Za-z0-9_.:-]{1,128}$/.test(input.operationId)) throw new DomainError(400, 'purge_operation_id_invalid');
  // Own the immediate transaction; never mint from a caller's uncommitted state.
  if (db.inTransaction) throw new DomainError(503, 'purge_issuer_transaction_required');
  const inspected = db.transaction(() => inspect(db, input.requestId, input.operationId)).immediate();
  const frame = hasCommunityDeletion(db, owner.adapters)
    ? Object.freeze({ ...inspected, qualifiedCategories: Object.freeze([...qualifiedCategories, 'community']) })
    : inspected;
  const capability = Object.freeze(Object.defineProperty(Object.create(null), 'toJSON', {
    value: () => { throw new DomainError(409, 'purge_authority_not_serializable'); },
  })) as LocalPurgeAuthority;
  issued.set(capability, frame);
  return capability;
}
export function withLocalPurgeAuthority<T>(db: Sqlite, capability: LocalPurgeAuthority, effect: (frame: LocalPurgeFrame) => T): T {
  const frame = issued.get(capability);
  issued.delete(capability); // Every attempt consumes authority, including a foreign-db or failed attempt.
  if (!frame || frame.db !== db) throw new DomainError(409, 'purge_authority_invalid');
  if (db.inTransaction || live.has(db)) throw new DomainError(503, 'purge_executor_transaction_required');
  return db.transaction(() => {
    recheck(frame); live.set(db, { frame });
    try {
      const result = synchronous(effect(frame));
      recheck(frame);
      const foreignKeys = db.pragma('foreign_key_check');
      if (!Array.isArray(foreignKeys) || foreignKeys.length !== 0) throw new DomainError(503, 'local_purge_foreign_key_check_failed');
      return result;
    } finally { live.delete(db); }
  }).immediate();
}
export function currentLocalPurgeFrame(db: Sqlite): LocalPurgeFrame | undefined {
  const current = live.get(db);
  if (!current || !db.open || !db.inTransaction) return undefined;
  recheck(current.frame);
  return current.frame;
}
export function currentLocalPurgeCategory(db: Sqlite): string | undefined { return live.get(db)?.category; }
export function withLocalPurgeCategory<T>(db: Sqlite, category: string, effect: () => T): T {
  const frame = currentLocalPurgeFrame(db), current = live.get(db);
  if (!frame || !current || !frame.qualifiedCategories.includes(category) ||
      (current.category !== undefined && current.category !== category)) throw new DomainError(503, 'purge_category_unqualified');
  const previous = current.category;
  current.category = category;
  try { const result = synchronous(effect()); recheck(frame); return result; }
  finally { if (previous === undefined) delete current.category; else current.category = previous; }
}
