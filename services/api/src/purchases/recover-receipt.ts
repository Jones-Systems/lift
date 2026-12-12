import { hasUndeliveredExpiry } from './undelivered-expiry.js';
import { createHash } from 'node:crypto';
import { DomainError } from '../errors.js';
import { assertActive, hasLifecycleSchema, suppressionAuthority } from '../lifecycle/guards.js';
import type { AccountContext } from '../lifecycle/types.js';
import type { Sqlite } from '../storage.js';
import { accountUuid, appleTransactionId, parseAppleDeliveryRequest } from './configuration.js';
import type { AppleDeliveryDecision } from './types.js';

/** Read back a committed native delivery. Only the entitlement projection can establish current access. */
export function recoverAppleReceipt(db: Sqlite, accountContext: AccountContext, input: unknown, bundleId: string): AppleDeliveryDecision {
  try {
    const actor = Object.freeze({ ...accountContext });
    const { accountId } = actor;
    if (typeof accountId !== 'string' || !accountUuid.test(accountId)
      || typeof actor.authUserId !== 'string' || !actor.authUserId || typeof actor.sessionId !== 'string' || !actor.sessionId
      || !Number.isSafeInteger(actor.epoch) || actor.epoch < 0) return { status: 'rejected', code: 'authentication_required' };
    const request = parseAppleDeliveryRequest(input);
    if (!request) return { status: 'rejected', code: 'invalid_purchase_request' };

    // A nested read could see the caller's delivery before the enclosing commit (or rollback).
    if (!db.open || db.inTransaction || db.memory || !db.name || !hasLifecycleSchema(db)
      || db.pragma('foreign_keys', { simple: true }) !== 1 || db.pragma('synchronous', { simple: true }) !== 2
      || db.pragma('read_uncommitted', { simple: true }) !== 0
      || !['wal', 'delete', 'truncate', 'persist'].includes(String(db.pragma('journal_mode', { simple: true }))))
      return { status: 'unknown', code: 'purchase_storage_unavailable' };
    // A delivery acknowledgement lets the device finish a transaction. An
    // account lookup alone cannot prove the independent ledger is readable.
    const authority = suppressionAuthority(db);
    assertActive(db, actor);
    const { transactionId, productId, jwsRepresentation, idempotencyKey } = request;
    const proofHash = createHash('sha256').update(jwsRepresentation).digest('hex');

    // The transaction's latest JWS can change. Match the immutable observation and delivery for these exact bytes.
    const receipt = db.prepare(`SELECT d.server_delivery_id, t.original_transaction_id
      FROM main.apple_purchase_deliveries d
      JOIN main.apple_purchase_commands c ON c.account_id=d.account_id AND c.idempotency_key=?
        AND c.transaction_id=d.transaction_id AND c.product_id=d.product_id
      JOIN main.apple_purchase_transactions t ON t.transaction_id=d.transaction_id
        AND t.account_id=d.account_id AND t.product_id=d.product_id AND t.app_account_token=d.account_id
      JOIN main.apple_purchase_owners o ON o.original_transaction_id=t.original_transaction_id
        AND o.account_id=t.account_id AND o.environment='Sandbox' AND o.bundle_id=?
      JOIN main.apple_purchase_observations p ON p.transaction_id=d.transaction_id
        AND p.proof_hash=d.proof_hash AND p.exact_jws=d.exact_jws
      JOIN main.apple_purchase_grants g ON g.transaction_id=d.transaction_id AND g.account_id=d.account_id
        AND g.entitlement='form_plus'
      WHERE d.account_id=? AND d.transaction_id=? AND d.product_id=? AND d.proof_hash=? AND d.exact_jws=?
        AND t.revocation_date_ms IS NULL AND t.is_upgraded=0`)
      .get(idempotencyKey, bundleId, accountId, transactionId, productId, proofHash, jwsRepresentation) as
        { server_delivery_id: string; original_transaction_id: string } | undefined;
    const expired = !receipt && hasUndeliveredExpiry(db, accountId, bundleId, request);
    assertActive(db, actor);
    if (suppressionAuthority(db) !== authority) return { status: 'unknown', code: 'purchase_storage_unavailable' };
    if (!receipt) {
      return { status: 'rejected', code: expired ? 'apple_expired_undelivered' : 'purchase_receipt_not_found' };
    }
    if (typeof receipt.original_transaction_id !== 'string' || !appleTransactionId.test(receipt.original_transaction_id)
      || typeof receipt.server_delivery_id !== 'string' || !accountUuid.test(receipt.server_delivery_id))
      return { status: 'unknown', code: 'purchase_receipt_mismatch' };
    return { status: 'delivered', accountId, transactionId, productId, serverDeliveryId: receipt.server_delivery_id };
  } catch (error) {
    if (error instanceof DomainError && (error.status === 401 || error.status === 403))
      return { status: 'rejected', code: 'account_disabled' };
    return { status: 'unknown', code: 'purchase_storage_unavailable' };
  }
}
