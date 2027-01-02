import { createHash } from 'node:crypto';
import type { Sqlite } from '../storage.js';
import type { AppleDeliveryRequest, AppleUndeliveredExpiryHandler, AppleUndeliveredRevocationHandler } from './types.js';

const operation = 'apple.checkout.undelivered-expiry.v1';
const revocation = 'apple.checkout.undelivered-revocation.v1';
const digest = (values: readonly string[]) => createHash('sha256').update(JSON.stringify(values)).digest('hex');
type Expired = Parameters<AppleUndeliveredExpiryHandler>[0];
type Revoked = Parameters<AppleUndeliveredRevocationHandler>[0];

function identity(accountId: string, bundleId: string, request: AppleDeliveryRequest) {
  const key = digest([bundleId, request.transactionId]);
  return { key, intent: digest([key, accountId, request.productId, request.jwsRepresentation]) };
}

// Negative evidence only. The authenticated verifier calls this synchronously
// after checking the proof, owner, expiry, revocation and absence of delivery.
export function onUndeliveredExpiry(db: Sqlite, accountId: string, bundleId: string, request: AppleDeliveryRequest,
  resolve: (proof: Expired) => boolean, clock: () => number = Date.now): AppleUndeliveredExpiryHandler {
  return terminalHandler(db, accountId, bundleId, request, 'expired', resolve, clock);
}

/** Fifth argument to deliver. Resolve only the matching dispatch in this write and return true iff it closed. */
export function onUndeliveredRevocation(db: Sqlite, accountId: string, bundleId: string, request: AppleDeliveryRequest,
  resolve: (proof: Revoked) => boolean, clock: () => number = Date.now): AppleUndeliveredRevocationHandler {
  return terminalHandler(db, accountId, bundleId, request, 'revoked', resolve, clock);
}

function terminalHandler<T extends Expired>(db: Sqlite, accountId: string, bundleId: string, request: AppleDeliveryRequest,
  status: 'expired' | 'revoked', resolve: (proof: T) => boolean, clock: () => number): (proof: T) => void {
  const { key, intent } = identity(accountId, bundleId, request);
  const { transactionId, productId } = request;
  return proof => {
    const now = clock();
    if (!db.inTransaction || !Number.isSafeInteger(now) || now < 0
      || accountId !== proof.accountId || transactionId !== proof.transactionId || productId !== proof.productId
      || !Number.isSafeInteger(proof.purchaseDateMs) || proof.purchaseDateMs < 0
      || !Number.isSafeInteger(proof.expiresDateMs) || proof.expiresDateMs < 0
      || proof.purchaseDateMs >= proof.expiresDateMs || proof.purchaseDateMs > now
      || (status === 'expired' ? proof.expiresDateMs > now : !('reason' in proof) || proof.reason !== 'apple_revoked'))
      throw new Error('apple_terminal_proof_mismatch');
    // Neither a re-signing nor a subsequent refund of an already closed
    // expired transaction can release a second dispatch.
    if (db.prepare('SELECT 1 FROM main.command_receipts WHERE operation IN (?,?) AND key=?').get(operation, revocation, key)) return;
    const closed = resolve(proof);
    if (closed === false) return;
    if (closed !== true) throw new Error('apple_terminal_requires_synchronous_result');
    const saved = db.prepare(`INSERT INTO main.command_receipts
      (account_id, operation, key, intent_hash, status, result, created_at)
      VALUES (?, ?, ?, ?, 200, ?, ?)`)
      .run(accountId, status === 'expired' ? operation : revocation, key, intent, JSON.stringify({ status }), new Date(now).toISOString());
    if (saved.changes !== 1) throw new Error('apple_terminal_receipt_unknown');
  };
}

export function hasUndeliveredExpiry(db: Sqlite, accountId: string, bundleId: string, request: AppleDeliveryRequest) {
  const { key, intent } = identity(accountId, bundleId, request);
  return !!db.prepare(`SELECT 1 FROM main.command_receipts
    WHERE account_id=? AND operation=? AND key=? AND intent_hash=? AND status=200 AND result=?
    AND NOT EXISTS (SELECT 1 FROM main.apple_purchase_deliveries WHERE transaction_id=?)`)
    .get(accountId, operation, key, intent, JSON.stringify({ status: 'expired' }), request.transactionId);
}
