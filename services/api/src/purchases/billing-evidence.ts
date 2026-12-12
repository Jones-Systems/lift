import { createHash } from 'node:crypto';
import type { Sqlite } from '../storage.js';
import type { VerifiedAppleTransaction } from './types.js';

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

/** Called only within the verified runtime status or provider write, after owner and transaction checks. */
export function retainBillingEvidence(db: Sqlite, accountId: string, tx: VerifiedAppleTransaction,
  signedDate: number, pending: boolean, proofDigest: string, now: number): void {
  if (!db.inTransaction || tx.type !== 'Auto-Renewable Subscription') throw new Error('apple_billing_binding_required');
  const transaction = binding(accountId, tx.bundleId, tx.originalTransactionId, tx.transactionId, tx.productId, tx.purchaseDate);
  // Keep terminal evidence even when it arrives first. Only the disposition
  // enters operation history, never identifiers, signed payloads or billing details.
  const key = JSON.stringify({ transaction, signedDate, pending });
  db.prepare(`INSERT INTO main.command_receipts VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(account_id,operation,key) DO NOTHING`)
    .run(accountId, operation, key, proofDigest, 200, observed, new Date(now).toISOString());
  if (!db.prepare('SELECT 1 FROM main.command_receipts WHERE account_id=? AND operation=? AND key=? AND status=200 AND result=?')
    .get(accountId, operation, key, observed)) throw new Error('apple_billing_receipt_unknown');
}

/**
 * Checkout veto only. Call from the admitted account's checkout snapshot/write.
 * Treat true as an unresolved channel and propagate storage errors. False leaves
 * the separate active grant, transaction and reservation checks in force.
 */
export function appleBillingPending(db: Sqlite, accountId: string): boolean {
  // A tie is unresolved. Only strictly newer terminal evidence for the same
  // transaction, or its permanent ledger revocation, can clear a retry.
  const rows = db.prepare(`WITH evidence AS (
    SELECT json_extract(key,'$.transaction') AS tx, json_extract(key,'$.signedDate') AS signed,
      CASE WHEN status=200 AND result=? THEN json_extract(key,'$.pending') ELSE 1 END AS pending
    FROM main.command_receipts WHERE account_id=? AND operation=?
    ) SELECT tx FROM evidence GROUP BY tx
    HAVING max(CASE WHEN pending=1 THEN signed END) >= coalesce(max(CASE WHEN pending=0 THEN signed END),-1)`)
    .all(observed, accountId, operation) as { tx: string }[];
  if (!rows.length) return false;
  const unresolved = new Set(rows.map(row => row.tx));
  const revoked = db.prepare(`SELECT o.bundle_id, t.original_transaction_id, t.transaction_id, t.product_id, t.purchase_date_ms
    FROM main.apple_purchase_transactions t JOIN main.apple_purchase_owners o
      ON o.account_id=t.account_id AND o.original_transaction_id=t.original_transaction_id
    WHERE t.account_id=? AND t.app_account_token=t.account_id AND o.environment='Sandbox'
      AND t.product_type='Auto-Renewable Subscription' AND t.revocation_date_ms IS NOT NULL`).all(accountId) as
    { bundle_id: string; original_transaction_id: string; transaction_id: string; product_id: string; purchase_date_ms: number }[];
  for (const tx of revoked) unresolved.delete(binding(accountId, tx.bundle_id, tx.original_transaction_id,
    tx.transaction_id, tx.product_id, tx.purchase_date_ms));
  return unresolved.size > 0;
}
