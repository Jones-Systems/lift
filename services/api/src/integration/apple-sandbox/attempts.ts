import { applePreparationLifetimeMs } from '../../checkout/migration.js';
import { DomainError } from '../../errors.js';
import type { AppleUndeliveredExpiryHandler } from '../../purchases/types.js';
import type { AccountContext } from '../../lifecycle/types.js';
import { hash, type Sqlite } from '../../storage.js';
import type { AppleAttemptResult, parseAttempt } from '../commerce/attempts.js';

type Attempt = ReturnType<typeof parseAttempt>;
export type AttemptStatus = 'reserved' | 'dispatched' | 'cancelled';
const reserve = 'apple.checkout.reserve.v1';
const dispatch = 'apple.checkout.dispatch.v1';
const close = 'apple.checkout.close.v1';

function conflict(): never { throw new DomainError(409, 'apple_attempt_conflict'); }
function unavailable(): never { throw new DomainError(503, 'commerce_store_unavailable'); }

// Count distinct verified transactions, never deliveries or re-signings. A restore
// of an older purchase cannot explain this dispatch. The baseline also excludes
// transactions already present in the same millisecond as the dispatch.
function matchingTransactions(db: Sqlite, accountId: string, bundleId: string, productId: string, since: number) {
  return (db.prepare(`SELECT count(*) AS n FROM main.apple_purchase_transactions t
    JOIN main.apple_purchase_owners o ON o.original_transaction_id=t.original_transaction_id AND o.account_id=t.account_id
    WHERE t.account_id=? AND t.app_account_token=t.account_id AND o.bundle_id=? AND o.environment='Sandbox'
      AND t.product_id=? AND t.product_type='Auto-Renewable Subscription' AND t.purchase_date_ms>=?
      AND t.purchase_date_ms<=(SELECT min(p.observed_at_ms) FROM main.apple_purchase_observations p
        WHERE p.transaction_id=t.transaction_id)`).get(accountId, bundleId, productId, since) as { n: number }).n;
}

type OpenReceipt = {
  key: string; intent_hash: string; status: number; created_at: string; result: string;
  dispatchTime: string | null; dispatchHash: string | null; dispatchStatus: number | null; dispatchResult: string | null;
};

function timestamp(value: string) {
  const ms = Date.parse(value);
  if (!Number.isSafeInteger(ms) || ms < 0 || new Date(ms).toISOString() !== value) unavailable();
  return ms;
}

// The immediate writer serializes the account-wide check and the next insert.
// Keep every request key spent, including cancelled and superseded preparations.
function openAttempt(db: Sqlite, accountId: string, now: number) {
  const rows = db.prepare(`SELECT r.key,r.intent_hash,r.status,r.created_at,r.result,
      d.created_at dispatchTime,d.intent_hash dispatchHash,d.status dispatchStatus,d.result dispatchResult
    FROM main.command_receipts r
    LEFT JOIN main.command_receipts d ON d.account_id=r.account_id AND d.operation=? AND d.key=r.key
    LEFT JOIN main.command_receipts c ON c.account_id=r.account_id AND c.operation=? AND c.key=r.key
      AND c.intent_hash=r.intent_hash AND c.status=200
      AND json_extract(c.result,'$.status') IN ('cancelled', CASE WHEN d.key IS NULL THEN 'superseded' ELSE 'settled' END,
         CASE WHEN d.key IS NOT NULL THEN 'expired' END)
    WHERE r.account_id=? AND r.operation=? AND c.key IS NULL LIMIT 2`).all(dispatch, close, accountId, reserve) as OpenReceipt[];
  if (rows.length > 1) unavailable();
  const row = rows[0];
  if (!row) return null;
  const prepared = JSON.parse(row.result) as Partial<Attempt> & { bundleId?: string; status?: string };
  if (row.status !== 200 || prepared?.status !== 'reserved' || typeof prepared.productId !== 'string'
    || typeof prepared.bundleId !== 'string') unavailable();
  const reservedAt = timestamp(row.created_at);
  if (row.dispatchTime === null) {
    return { row, reservedAt, state: now - reservedAt >= applePreparationLifetimeMs ? 'superseded' : 'prepared' } as const;
  }
  const at = timestamp(row.dispatchTime);
  const sent = JSON.parse(row.dispatchResult ?? 'null') as { status: string; baseline: number };
  if (at < reservedAt || at - reservedAt >= applePreparationLifetimeMs || row.dispatchHash !== row.intent_hash
    || row.dispatchStatus !== 200 || sent?.status !== 'dispatched' || !Number.isSafeInteger(sent.baseline) || sent.baseline < 0)
    unavailable();
  const settled = matchingTransactions(db, accountId, prepared.bundleId, prepared.productId, at) > sent.baseline;
  return { row, reservedAt, state: settled ? 'settled' : 'dispatched' } as const;
}

function pending(attempt: ReturnType<typeof openAttempt>) {
  return attempt?.state === 'prepared' || attempt?.state === 'dispatched';
}

/** Called only after validating a device recovery proof in this write. */
export function recoverDispatch(db: Sqlite, bundleId: string, actor: AccountContext, attempt: Attempt) {
  if (!db.inTransaction) unavailable();
  const now = Date.now();
  const active = openAttempt(db, actor.accountId, now);
  if (active?.state !== 'dispatched' || active.row.key !== attempt.requestId.toLowerCase()) return false;
  const prepared = JSON.parse(active.row.result);
  if (prepared.productId !== attempt.productId || prepared.bundleId !== bundleId) return false;
  return db.prepare(`INSERT INTO main.command_receipts (account_id,operation,key,intent_hash,status,result,created_at)
    VALUES (?,?,?,?,200,?,?)`).run(actor.accountId, close, active.row.key, active.row.intent_hash,
      JSON.stringify({ status: 'cancelled' }), new Date(now).toISOString()).changes === 1;
}

/** Called by the verified expiry or revocation handler inside its write transaction. */
export function closeExpiredDispatch(db: Sqlite, bundleId: string, proof: Parameters<AppleUndeliveredExpiryHandler>[0]) {
  if (!db.inTransaction) unavailable();
  const now = Date.now();
  const active = openAttempt(db, proof.accountId, now);
  if (active?.state !== 'dispatched' || !active.row.dispatchTime || timestamp(active.row.dispatchTime) > proof.purchaseDateMs)
    return false;
  const prepared = JSON.parse(active.row.result);
  if (prepared.productId !== proof.productId || prepared.bundleId !== bundleId) return false;
  db.prepare(`INSERT INTO main.command_receipts (account_id,operation,key,intent_hash,status,result,created_at)
    VALUES (?,?,?,?,200,?,?)`).run(proof.accountId, close, active.row.key, active.row.intent_hash,
      JSON.stringify({ status: 'expired' }), new Date(now).toISOString());
  return true;
}

export function hasPendingAttempt(db: Sqlite, accountId: string) {
  return pending(openAttempt(db, accountId, Date.now()));
}

export function transition<S extends AttemptStatus>(db: Sqlite, bundleId: string, actor: AccountContext,
  attempt: Attempt, status: S): AppleAttemptResult<S> {
  const { accountId, authUserId, sessionId, epoch } = actor;
  const { productId, requestId } = attempt;
  const key = requestId.toLowerCase();
  const intent = hash(JSON.stringify(['Sandbox', bundleId, accountId, authUserId, sessionId, epoch, productId, key]));
  const now = Date.now();
  const active = openAttempt(db, accountId, now);
  function record(operation: string, result: object, id = key, digest = intent) {
    // Generic command replay would return an earlier successful dispatch twice.
    const saved = db.prepare(`INSERT INTO main.command_receipts
      (account_id,operation,key,intent_hash,status,result,created_at) VALUES (?,?,?,?,200,?,?)
      ON CONFLICT(account_id,operation,key) DO NOTHING`)
      .run(accountId, operation, id, digest, JSON.stringify(result), new Date(now).toISOString());
    if (saved.changes !== 1) conflict();
  }
  if (status === 'reserved') {
    if (pending(active)) throw new DomainError(409, 'apple_purchase_blocked');
    if (active) record(close, { status: active.state }, active.row.key, active.row.intent_hash);
    record(reserve, { status, bundleId, productId });
  } else {
    if (!active || active.row.key !== key || active.row.intent_hash !== intent || active.state === 'settled') conflict();
    if (status === 'dispatched') {
      if (active.state !== 'prepared' || now < active.reservedAt) conflict();
      record(dispatch, { status, baseline: matchingTransactions(db, accountId, bundleId, productId, now) });
    } else {
      record(close, { status });
    }
  }
  return { accountId, productId, requestId, status };
}
