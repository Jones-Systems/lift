import { createHash } from 'node:crypto';
import type { Sqlite } from '../storage.js';
import type { AppleDeliveryRequest, AppleUndeliveredExpiryHandler } from './types.js';

const operation = 'apple.checkout.undelivered-expiry.v1';
const digest = (values: readonly string[]) => createHash('sha256').update(JSON.stringify(values)).digest('hex');
type Expired = Parameters<AppleUndeliveredExpiryHandler>[0];

function identity(accountId: string, bundleId: string, request: AppleDeliveryRequest) {
  const key = digest([bundleId, request.transactionId]);
  return { key, intent: digest([key, accountId, request.productId, request.jwsRepresentation]) };
}

// Negative evidence only. The authenticated verifier calls this synchronously
// after checking the proof, owner, expiry, revocation and absence of delivery.
export function onUndeliveredExpiry(db: Sqlite, accountId: string, bundleId: string, request: AppleDeliveryRequest,
  resolve: (proof: Expired) => boolean): AppleUndeliveredExpiryHandler {
  const { key, intent } = identity(accountId, bundleId, request);
  return proof => {
    if (!db.inTransaction || accountId !== proof.accountId || proof.transactionId !== request.transactionId
      || proof.productId !== request.productId || proof.expiresDateMs > Date.now() || proof.purchaseDateMs >= proof.expiresDateMs)
      throw new Error('apple_expiry_mismatch');
    // A previous expired purchase cannot release a new dispatch, including
    // same-millisecond retries and re-signings of the original transaction.
    if (db.prepare('SELECT 1 FROM main.command_receipts WHERE operation=? AND key=?').get(operation, key)) return;
    if (!resolve(proof)) return;
    db.prepare(`INSERT INTO main.command_receipts
      (account_id, operation, key, intent_hash, status, result, created_at)
      VALUES (?, ?, ?, ?, 200, ?, ?)`)
      .run(accountId, operation, key, intent, JSON.stringify({ status: 'expired' }), new Date().toISOString());
  };
}

export function hasUndeliveredExpiry(db: Sqlite, accountId: string, bundleId: string, request: AppleDeliveryRequest) {
  const { key, intent } = identity(accountId, bundleId, request);
  return !!db.prepare(`SELECT 1 FROM main.command_receipts
    WHERE account_id=? AND operation=? AND key=? AND intent_hash=? AND status=200 AND result=?
    AND NOT EXISTS (SELECT 1 FROM main.apple_purchase_deliveries WHERE transaction_id=?)`)
    .get(accountId, operation, key, intent, JSON.stringify({ status: 'expired' }), request.transactionId);
}
