import { createHash } from 'node:crypto';
import type { Sqlite } from '../storage.js';
import type { PurchaseOwner } from './reconciliation.types.js';
import { AppleProofError, type VerifiedAppleTransaction } from './types.js';

const operation = 'apple.subscription-billing.v1';
const observed = JSON.stringify({ status: 'observed' });
type Renewal = Readonly<{
  isInBillingRetryPeriod?: boolean | null;
  gracePeriodExpiresDate?: number | null;
}>;

function binding(accountId: string, bundle: string, original: string, transaction: string, product: string, purchaseDate: number) {
  return createHash('sha256').update(JSON.stringify(['Sandbox', bundle, accountId, original, transaction, product, purchaseDate])).digest('hex');
}

// Grace ending stops access but need not end billing retry. Evaluate grace at
// signing, so delayed ingestion and a later wall clock cannot erase a hold.
export function renewalPending(renewal: Renewal | undefined, signedDate: number): boolean {
  return renewal?.isInBillingRetryPeriod === true || (renewal?.gracePeriodExpiresDate ?? 0) > signedDate;
}

type Evidence = { transaction: string; signedDate: number } & (
  | { pending: boolean; renewal?: string }
  | { recoveredUntil: number; notificationId: string }
);

function retain(db: Sqlite, accountId: string, evidence: Evidence, proofDigest: string, now: number) {
  if (!db.inTransaction) throw new Error('apple_billing_binding_required');
  // Only the disposition enters operation history. The key and proof digest stay private.
  const key = JSON.stringify(evidence);
  db.prepare(`INSERT INTO main.command_receipts VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(account_id,operation,key) DO NOTHING`)
    .run(accountId, operation, key, proofDigest, 200, observed, new Date(now).toISOString());
  const saved = db.prepare('SELECT intent_hash FROM main.command_receipts WHERE account_id=? AND operation=? AND key=? AND status=200 AND result=?')
    .get(accountId, operation, key, observed) as { intent_hash: string } | undefined;
  if (!saved || (('renewal' in evidence || 'notificationId' in evidence) && saved.intent_hash !== proofDigest))
    throw new Error('apple_billing_receipt_unknown');
}

// A settings JWS has no transaction ID. Freeze the latest matching installed
// period at signing, including every tie. A replay must never move that hold
// onto a different transaction learned since the original write.
export function retainRenewalHold(db: Sqlite, owner: PurchaseOwner, product: string,
  signedDate: number, proofDigest: string, now: number): void {
  if (db.prepare(`SELECT 1 FROM main.command_receipts
    WHERE account_id=? AND operation=? AND intent_hash=? AND status=200 AND result=?`)
    .get(owner.accountId, operation, proofDigest, observed)) return;
  const periods = db.prepare(`SELECT transaction_id, purchase_date_ms FROM main.apple_purchase_transactions
    WHERE account_id=? AND app_account_token=? AND original_transaction_id=? AND product_id=?
      AND product_type='Auto-Renewable Subscription' AND purchase_date_ms<=?
    ORDER BY purchase_date_ms DESC`).all(owner.accountId, owner.appAccountToken, owner.originalTransactionId,
      product, signedDate) as { transaction_id: string; purchase_date_ms: number }[];
  if (!periods.length) throw new AppleProofError('apple_notification_transaction_mismatch');
  for (const period of periods) {
    if (period.purchase_date_ms !== periods[0]!.purchase_date_ms) break;
    const transaction = binding(owner.accountId, owner.bundleId, owner.originalTransactionId,
      period.transaction_id, product, period.purchase_date_ms);
    retain(db, owner.accountId, { transaction, signedDate, pending: true, renewal: proofDigest }, proofDigest, now);
  }
}

/** Called only within the verified runtime status or provider write, after owner and transaction checks. */
export function retainBillingEvidence(db: Sqlite, accountId: string, tx: VerifiedAppleTransaction,
  signedDate: number, pending: boolean, proofDigest: string, now: number): void {
  if (!db.inTransaction || tx.type !== 'Auto-Renewable Subscription') throw new Error('apple_billing_binding_required');
  const transaction = binding(accountId, tx.bundleId, tx.originalTransactionId, tx.transactionId, tx.productId, tx.purchaseDate);
  // Observing an inactive or stale proof can succeed without replacing the
  // ledger's current transaction. Never use a conflicting expiry to release a hold.
  if (!pending && (tx.revocationDate !== undefined || tx.isUpgraded || tx.expiresDate === undefined
    || tx.purchaseDate > tx.signedDate || tx.signedDate > signedDate || tx.expiresDate > signedDate
    || !db.prepare(`SELECT 1 FROM main.apple_purchase_transactions t JOIN main.apple_purchase_observations a
      ON a.transaction_id=t.transaction_id AND a.proof_hash=t.proof_hash
      WHERE t.account_id=? AND t.transaction_id=? AND t.expires_date_ms=? AND t.signed_date_ms=?
        AND t.revocation_date_ms IS NULL AND t.is_upgraded=0`)
      .get(accountId, tx.transactionId, tx.expiresDate, tx.signedDate))) return;
  retain(db, accountId, { transaction, signedDate, pending }, proofDigest, now);
}

// A delayed recovery can follow the expiry in storage. Require its exact
// verified observation and a live period at signing, independent of arrival.
export function retainBillingRecovery(db: Sqlite, owner: PurchaseOwner, tx: VerifiedAppleTransaction,
  transactionDigest: string, signedDate: number, notificationId: string, proofDigest: string, now: number): void {
  if (tx.isUpgraded || tx.revocationDate !== undefined || tx.expiresDate === undefined
    || tx.purchaseDate > tx.signedDate || tx.signedDate > signedDate || tx.expiresDate <= signedDate) return;
  if (!db.prepare(`SELECT 1 FROM main.apple_purchase_transactions t JOIN main.apple_purchase_observations a
    ON a.transaction_id=t.transaction_id AND a.proof_hash=?
    WHERE t.account_id=? AND t.app_account_token=? AND t.original_transaction_id=? AND t.transaction_id=?
      AND t.product_id=? AND t.product_type='Auto-Renewable Subscription' AND t.purchase_date_ms=?
      AND t.expires_date_ms=? AND t.revocation_date_ms IS NULL AND t.is_upgraded=0`)
    .get(transactionDigest, owner.accountId, owner.appAccountToken, owner.originalTransactionId, tx.transactionId,
      tx.productId, tx.purchaseDate, tx.expiresDate)) return;
  const transaction = binding(owner.accountId, owner.bundleId, owner.originalTransactionId, tx.transactionId, tx.productId, tx.purchaseDate);
  retain(db, owner.accountId, { transaction, signedDate, recoveredUntil: tx.expiresDate, notificationId }, proofDigest, now);
}

type Timeline = {
  pending: number;
  settings: number;
  terminal: number;
  recovery?: { signedDate: number; expiresDate: number };
};
type Period = {
  bundle_id: string; original_transaction_id: string; transaction_id: string; product_id: string;
  purchase_date_ms: number; expires_date_ms: number; revocation_date_ms: number | null;
  is_upgraded: number; period_count: number; proof_conflict: number;
};
const digest = /^[a-f0-9]{64}$/;

function timeline(db: Sqlite, accountId: string) {
  const byTransaction = new Map<string, Timeline>();
  const receipts = db.prepare(`SELECT key, intent_hash, status, result FROM main.command_receipts
    WHERE account_id=? AND operation=?`).all(accountId, operation) as
    { key: string; intent_hash: string; status: number; result: string }[];
  for (const receipt of receipts) {
    if (receipt.status !== 200 || receipt.result !== observed || !digest.test(receipt.intent_hash)) return;
    let event: Evidence;
    try { event = JSON.parse(receipt.key); } catch { return; }
    if (!event || JSON.stringify(event) !== receipt.key || typeof event.transaction !== 'string' || !digest.test(event.transaction)
      || !Number.isSafeInteger(event.signedDate) || event.signedDate < 0) return;
    const state: Timeline = byTransaction.get(event.transaction) ?? { pending: -1, settings: -1, terminal: -1 };
    if ('recoveredUntil' in event) {
      if (Object.keys(event).length !== 4 || typeof event.notificationId !== 'string'
        || !Number.isSafeInteger(event.recoveredUntil) || event.recoveredUntil <= event.signedDate
        || state.recovery && state.recovery.expiresDate !== event.recoveredUntil
        || !db.prepare(`SELECT 1 FROM main.command_receipts WHERE account_id=? AND operation='apple.notification.v2'
          AND key=? AND intent_hash=? AND status=200 AND result=?`)
          .get(accountId, event.notificationId, receipt.intent_hash, observed)) return;
      if (!state.recovery || event.signedDate > state.recovery.signedDate)
        state.recovery = { signedDate: event.signedDate, expiresDate: event.recoveredUntil };
    } else {
      if (Object.keys(event).length !== (event.renewal === undefined ? 3 : 4)
        || typeof event.pending !== 'boolean' || event.renewal !== undefined
        && (!event.pending || event.renewal !== receipt.intent_hash)) return;
      if (event.renewal) state.settings = Math.max(state.settings, event.signedDate);
      if (event.pending) state.pending = Math.max(state.pending, event.signedDate);
      else state.terminal = Math.max(state.terminal, event.signedDate);
    }
    byTransaction.set(event.transaction, state);
  }
  return byTransaction;
}

/**
 * Checkout veto only. Call from the admitted account's checkout snapshot/write.
 * Treat true as an unresolved channel and propagate storage errors. False leaves
 * the separate active grant, transaction and reservation checks in force.
 */
export function appleBillingPending(db: Sqlite, accountId: string): boolean {
  const events = timeline(db, accountId);
  if (!events) return true;
  if (![...events.values()].some(event => event.pending >= 0)) return false;
  const periods = db.prepare(`SELECT o.bundle_id, t.original_transaction_id, t.transaction_id, t.product_id,
      t.purchase_date_ms, t.expires_date_ms, t.revocation_date_ms, t.is_upgraded,
      count(*) OVER (PARTITION BY t.original_transaction_id,t.purchase_date_ms) AS period_count,
      EXISTS (SELECT 1 FROM main.apple_purchase_observations a WHERE a.transaction_id=t.transaction_id
        AND json_extract(a.claims,'$.signedDate')=t.signed_date_ms
        AND json_extract(a.claims,'$.expiresDate') IS NOT t.expires_date_ms) AS proof_conflict
    FROM main.apple_purchase_transactions t JOIN main.apple_purchase_owners o
      ON o.account_id=t.account_id AND o.original_transaction_id=t.original_transaction_id
    WHERE t.account_id=? AND t.app_account_token=t.account_id AND o.environment='Sandbox'
      AND t.product_type='Auto-Renewable Subscription'`).all(accountId) as Period[];
  type TimedPeriod = { period: Period; signedDate: number };
  const unresolved: TimedPeriod[] = [];
  const recoveries = new Map<string, TimedPeriod | null>();
  for (const period of periods) {
    const key = binding(accountId, period.bundle_id, period.original_transaction_id,
      period.transaction_id, period.product_id, period.purchase_date_ms);
    const state = events.get(key);
    if (!state) continue;
    events.delete(key);
    // A pre-existing transaction veto cannot dismiss a later lineage-only retry.
    if (period.revocation_date_ms !== null && period.revocation_date_ms > state.settings) continue;
    const expired = !period.proof_conflict && !period.is_upgraded && state.terminal > state.pending
      && state.terminal >= period.expires_date_ms;
    if (state.pending >= 0 && !expired) unresolved.push({ period, signedDate: state.pending });
    const recovery = state.recovery;
    if (!recovery) continue;
    // Two different transactions cannot both be the recovery at the same instant.
    const instant = JSON.stringify([period.original_transaction_id, recovery.signedDate]);
    const confirmed = !recoveries.has(instant) && expired && period.period_count === 1 && recovery.signedDate !== state.pending
      && recovery.expiresDate === period.expires_date_ms && state.terminal > recovery.signedDate;
    recoveries.set(instant, confirmed ? { period, signedDate: recovery.signedDate } : null);
  }
  // A different period cannot retire a retry without a strictly ordered
  // BILLING_RECOVERY and a verified expiry of that exact successor.
  const recovered = [...recoveries.values()].filter(next => next !== null);
  return events.size > 0 || unresolved.some(hold => !recovered.some(next =>
    hold.period.period_count === 1 && !hold.period.proof_conflict && next.period.bundle_id === hold.period.bundle_id
    && next.period.original_transaction_id === hold.period.original_transaction_id
    && next.period.product_id === hold.period.product_id && next.period.purchase_date_ms > hold.period.purchase_date_ms
    && next.signedDate > hold.signedDate && next.period.purchase_date_ms >= hold.period.expires_date_ms));
}
