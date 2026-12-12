import { prepareCached } from '../lifecycle/guards.js';
import { createHash } from 'node:crypto';
import { Status, type JWSRenewalInfoDecodedPayload, type ResponseBodyV2DecodedPayload } from '@apple/app-store-server-library';
import { DomainError } from '../errors.js';
import type { Sqlite } from '../storage.js';
import { renewalPending, retainBillingEvidence, retainBillingRecovery, retainRenewalHold } from './billing-evidence.js';
import { accountUuid, appleTransactionId } from './configuration.js';
import { matchesRevokedPeriod, retainUnownedPeriod } from './period-evidence.js';
import type { AppleReconciliationVerifier, NotificationOutcome, PurchaseBackgroundWriter, PurchaseOwner,
  SourceStatusLedgerHooks, SourceStatusReconciliationHooks } from './reconciliation.types.js';
import type { ApplePurchaseService } from './service.js';
import { AppleProofError, type AppleSandboxConfiguration, type VerifiedAppleTransaction } from './types.js';

type Transaction = Readonly<{ jws: string; proof: VerifiedAppleTransaction }>;
type Dependencies = Readonly<{
  db: Sqlite; config: AppleSandboxConfiguration; ledger: ApplePurchaseService;
  verifier: AppleReconciliationVerifier; clock: () => number; background: PurchaseBackgroundWriter;
}> & (Readonly<{ storage: 'retained'; sourceStatus: SourceStatusReconciliationHooks | undefined }>
  | Readonly<{ storage: 'runtime'; appAppleId: number | undefined }>);

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const inactive = new Set(['apple_revoked', 'apple_upgraded', 'apple_expired', 'apple_stale_proof']);
const sha = (value: string) => createHash('sha256').update(value).digest('hex');
const bounded = (value: unknown, limit: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= limit;
function fail(code: string): never { throw new AppleProofError(code); }

export function installedOwner(db: Sqlite, config: AppleSandboxConfiguration, original: string): PurchaseOwner | null {
  const row = prepareCached(db, `SELECT o.account_id, t.app_account_token FROM apple_purchase_owners o
    JOIN apple_purchase_transactions t ON t.original_transaction_id=o.original_transaction_id AND t.account_id=o.account_id
    WHERE o.original_transaction_id=? AND o.bundle_id=? AND o.environment='Sandbox' LIMIT 1`)
    .get(original, config.bundleId) as { account_id: string; app_account_token: string } | undefined;
  if (!row || !accountUuid.test(row.account_id) || row.app_account_token !== row.account_id) return null;
  return Object.freeze({ accountId: row.account_id, appAccountToken: row.app_account_token,
    originalTransactionId: original, bundleId: config.bundleId, environment: 'Sandbox' });
}

export function assertInstalledOwner(db: Sqlite, config: AppleSandboxConfiguration, owner: PurchaseOwner): void {
  const installed = installedOwner(db, config, owner.originalTransactionId);
  if (!installed || installed.accountId !== owner.accountId || installed.appAccountToken !== owner.appAccountToken
    || owner.bundleId !== config.bundleId || owner.environment !== 'Sandbox') fail('apple_owner_mismatch');
}

export function observeTransaction(ledger: ApplePurchaseService, owner: PurchaseOwner, item: Transaction, assertWriter: () => void): void {
  if (item.proof.originalTransactionId !== owner.originalTransactionId) fail('apple_history_owner_mismatch');
  const decision = ledger.observeVerified(owner.accountId, item.jws, item.proof, assertWriter);
  // Denials can carry sticky revocation or upgrade evidence that must commit with the receipt.
  if (decision.status !== 'observed' && !inactive.has(decision.code))
    throw new AppleProofError(decision.code, decision.status === 'unknown');
}

// Only explicitly supported V2 events can reach the ledger. Renewal settings never extend access.
const subtypes = new Map<string, readonly (string | undefined)[]>([
  ['SUBSCRIBED', ['INITIAL_BUY', 'RESUBSCRIBE']],
  ['DID_RENEW', [undefined, 'BILLING_RECOVERY']],
  ['RENEWAL_EXTENDED', [undefined]],
  ['ONE_TIME_CHARGE', [undefined]],
  ['EXPIRED', [undefined, 'VOLUNTARY', 'BILLING_RETRY', 'PRICE_INCREASE', 'PRODUCT_NOT_FOR_SALE']],
  ['DID_FAIL_TO_RENEW', [undefined, 'GRACE_PERIOD']],
  ['GRACE_PERIOD_EXPIRED', [undefined]],
  ['DID_CHANGE_RENEWAL_PREF', [undefined, 'UPGRADE', 'DOWNGRADE']],
  ['DID_CHANGE_RENEWAL_STATUS', [undefined, 'AUTO_RENEW_ENABLED', 'AUTO_RENEW_DISABLED']],
  ['REFUND', [undefined]], ['REVOKE', [undefined]], ['REFUND_REVERSED', [undefined]],
]);

function policy(notification: ResponseBodyV2DecodedPayload, tx: VerifiedAppleTransaction | undefined,
  renewal: JWSRenewalInfoDecodedPayload | undefined, now: number): 'apply' | 'evidence' | 'held' {
  const type = notification.notificationType!;
  const status = notification.data!.status;
  if (status !== undefined && ![Status.ACTIVE, Status.EXPIRED, Status.BILLING_RETRY, Status.BILLING_GRACE_PERIOD, Status.REVOKED].includes(status))
    fail('apple_status_unknown');
  if (type === 'REFUND' || type === 'REVOKE') {
    if (!tx || tx.revocationDate === undefined) fail('apple_revocation_required');
    return 'apply';
  }
  if (type === 'REFUND_REVERSED') return 'held';
  if (type === 'ONE_TIME_CHARGE') {
    if (!tx || tx.type === 'Auto-Renewable Subscription' || renewal || status !== undefined) fail('apple_notification_type_mismatch');
    return 'apply';
  }
  if (tx && tx.type !== 'Auto-Renewable Subscription') fail('apple_notification_type_mismatch');
  if (tx?.revocationDate !== undefined || tx?.isUpgraded) return 'apply';
  if (type === 'DID_CHANGE_RENEWAL_STATUS' || type === 'DID_CHANGE_RENEWAL_PREF') {
    if (!renewal) fail('apple_renewal_invalid');
    return 'evidence';
  }
  if (!tx) return 'evidence';
  if (type === 'DID_FAIL_TO_RENEW' || type === 'GRACE_PERIOD_EXPIRED' || type === 'EXPIRED') {
    if (tx.expiresDate === undefined || tx.expiresDate > now) fail('apple_expiry_required');
  } else if (status !== undefined && status !== Status.ACTIVE) fail('apple_status_mismatch');
  return 'apply';
}

function checkRenewal(renewal: JWSRenewalInfoDecodedPayload, owner: PurchaseOwner, config: AppleSandboxConfiguration,
  tx: VerifiedAppleTransaction | undefined, now: number): void {
  if (renewal.originalTransactionId !== owner.originalTransactionId || typeof renewal.appAccountToken !== 'string'
    || renewal.appAccountToken.toLowerCase() !== owner.appAccountToken || renewal.environment !== owner.environment)
    fail('apple_renewal_owner_mismatch');
  if (!Number.isSafeInteger(renewal.signedDate) || renewal.signedDate! < 0 || renewal.signedDate! > now + 60_000
    || renewal.isInBillingRetryPeriod !== undefined && typeof renewal.isInBillingRetryPeriod !== 'boolean'
    || renewal.gracePeriodExpiresDate !== undefined && (!Number.isSafeInteger(renewal.gracePeriodExpiresDate) || renewal.gracePeriodExpiresDate < 0)
    || renewal.autoRenewStatus !== undefined && renewal.autoRenewStatus !== 0 && renewal.autoRenewStatus !== 1
    || renewal.autoRenewProductId !== undefined && !config.products.some(p =>
      p.productId === renewal.autoRenewProductId && p.type === 'Auto-Renewable Subscription')
    || !config.products.some(p => p.productId === renewal.productId && p.type === 'Auto-Renewable Subscription')
    || tx && tx.productId !== renewal.productId) fail('apple_renewal_invalid');
}

const operation = 'apple.notification.v2';
const denialOperation = 'apple.revocation.v1';
function denialKey(bundle: string, account: string, transaction: string): string {
  // The permanent veto is transaction-specific. The separate period receipt ranks the lineage.
  return sha(JSON.stringify(['Sandbox', bundle, account, transaction]));
}

export function hasAppleRevocation(db: Sqlite, bundle: string, account: string, transaction: string): boolean {
  return !!prepareCached(db, 'SELECT 1 FROM command_receipts WHERE account_id=? AND operation=? AND key=?')
    .get(account, denialOperation, denialKey(bundle, account, transaction));
}

export function matchesPreOwnerRefund(db: Sqlite, accountId: string, proof: VerifiedAppleTransaction, now: number): boolean {
  const receipt = prepareCached(db, `SELECT r.intent_hash FROM main.command_receipts r JOIN main.command_receipts n
    ON n.account_id=r.account_id AND n.operation=? AND n.intent_hash=r.intent_hash AND n.status=200 AND n.result=?
    WHERE r.account_id=? AND r.operation=? AND r.key=? AND r.status=200 AND r.result=?`)
    .get(operation, JSON.stringify({ status: 'observed' }), accountId, denialOperation,
      denialKey(proof.bundleId, accountId, proof.transactionId), JSON.stringify({ status: 'revoked' })) as
    { intent_hash: string } | undefined;
  return !!receipt && matchesRevokedPeriod(db, accountId, proof, receipt.intent_hash, now);
}

export function runtimeRevocationGuard(db: Sqlite, bundle: string): SourceStatusLedgerHooks {
  return {
    withDeliveryWrite: effect => db.transaction(effect).immediate(),
    afterLedgerMutation({ accountId, transactionId }) {
      // A notification can commit during JWS verification. Abort the entire delivery,
      // including any new owner, before its immediate transaction releases the lock.
      if (hasAppleRevocation(db, bundle, accountId, transactionId)) fail('apple_revoked');
    },
    entitlement: ({ accountId, transactionId, ordinaryActive, ordinaryExpiresAtMs }) => ({
      active: ordinaryActive && !hasAppleRevocation(db, bundle, accountId, transactionId),
      effectiveExpiresAtMs: ordinaryExpiresAtMs,
    }),
  };
}

// Only the runtime provider frame can write a denial against an existing active
// Form account. The signed token selects that frame, never a purchase owner row.
function denialBinding(config: AppleSandboxConfiguration, tx: VerifiedAppleTransaction, now: number): PurchaseOwner {
  const account = tx.appAccountToken.toLowerCase();
  if (!accountUuid.test(account) || typeof tx.transactionId !== 'string' || !appleTransactionId.test(tx.transactionId)
    || tx.bundleId !== config.bundleId || tx.environment !== 'Sandbox' || tx.quantity !== 1 || tx.inAppOwnershipType !== 'PURCHASED'
    || !config.products.some(product => product.productId === tx.productId && product.type === tx.type)
    || !Number.isSafeInteger(tx.purchaseDate) || tx.purchaseDate < 0 || tx.purchaseDate > now + 60_000
    || !Number.isSafeInteger(tx.signedDate) || tx.signedDate < 0 || tx.signedDate > now + 60_000
    || tx.purchaseDate > tx.signedDate + 60_000 || tx.revocationDate === undefined || !Number.isSafeInteger(tx.revocationDate)
    || tx.revocationDate < tx.purchaseDate || tx.revocationDate > tx.signedDate + 60_000
    || tx.revocationReason !== undefined && !Number.isInteger(tx.revocationReason)
    || tx.isUpgraded !== undefined && typeof tx.isUpgraded !== 'boolean'
    || (tx.type === 'Non-Consumable' ? tx.expiresDate !== undefined
      : tx.expiresDate === undefined || !Number.isSafeInteger(tx.expiresDate) || tx.expiresDate <= tx.purchaseDate
        || tx.expiresDate > 8_640_000_000_000_000)) fail('apple_revocation_invalid');
  return Object.freeze({ accountId: account, appAccountToken: account, originalTransactionId: tx.originalTransactionId,
    bundleId: config.bundleId, environment: 'Sandbox' });
}

function runtimeReplay(db: Sqlite, account: string, id: string, digest: string, result: NotificationOutcome): boolean {
  // The immediate writer serializes global UUID collision checks, including across accounts.
  const row = prepareCached(db, 'SELECT account_id,intent_hash,status,result FROM command_receipts WHERE operation=? AND key=?')
    .get(operation, id) as { account_id: string; intent_hash: string; status: number; result: string } | undefined;
  if (!row) return false;
  if (row.account_id !== account || row.intent_hash !== digest) fail('apple_notification_collision');
  if (row.status !== (result.status === 'observed' ? 200 : 503) || row.result !== JSON.stringify({ status: result.status }))
    throw new AppleProofError('apple_notification_receipt_unknown', true);
  return true;
}

export async function reconcileNotification(input: Dependencies, signedPayload: string): Promise<NotificationOutcome> {
  const { db, verifier, config, clock } = input;
  let notificationId: string | null = null;
  try {
    if (!bounded(signedPayload, 240_000)) fail('apple_notification_invalid');
    const notification = structuredClone(await verifier.notification(signedPayload));
    if (typeof notification.notificationUUID !== 'string' || !uuid.test(notification.notificationUUID) || notification.version !== '2.0'
      || !Number.isSafeInteger(notification.signedDate) || notification.signedDate! < 0 || notification.signedDate! > clock() + 60_000)
      fail('apple_notification_invalid');
    const id = notification.notificationUUID.toLowerCase();
    notificationId = id;
    if (!subtypes.get(notification.notificationType ?? '')?.includes(notification.subtype)) fail('apple_notification_unsupported');
    const data = notification.data;
    if (!data || notification.summary !== undefined || notification.externalPurchaseToken !== undefined || notification.appData !== undefined
      || 'unclaimInfo' in notification || data.bundleId !== config.bundleId || data.environment !== 'Sandbox'
      || input.storage === 'runtime' && input.appAppleId !== undefined && data.appAppleId !== undefined && input.appAppleId !== data.appAppleId)
      fail('apple_notification_scope_invalid');
    const transactionJws = data.signedTransactionInfo;
    const renewalJws = data.signedRenewalInfo;
    if (transactionJws === undefined && renewalJws === undefined) fail('apple_notification_evidence_missing');
    if (transactionJws !== undefined && !bounded(transactionJws, 60_000) || renewalJws !== undefined && !bounded(renewalJws, 60_000))
      fail('apple_jws_invalid');
    const item = transactionJws === undefined ? undefined : { jws: transactionJws, proof: { ...await verifier.verify(transactionJws) } };
    const renewal = renewalJws === undefined ? undefined : { ...await verifier.renewal(renewalJws) };
    const claims = item ? item.proof : renewal!;
    if (typeof claims.originalTransactionId !== 'string' || !appleTransactionId.test(claims.originalTransactionId)
      || typeof claims.appAccountToken !== 'string') fail('apple_notification_owner_missing');
    const installed = installedOwner(db, config, claims.originalTransactionId);
    const owner = installed ?? (input.storage === 'runtime' && item &&
      (notification.notificationType === 'REFUND' || notification.notificationType === 'REVOKE')
      ? denialBinding(config, item.proof, clock()) : null);
    if (!owner || claims.appAccountToken.toLowerCase() !== owner.appAccountToken) fail('apple_owner_mismatch');
    if (item && (item.proof.bundleId !== owner.bundleId || item.proof.environment !== owner.environment)) fail('apple_owner_mismatch');
    if (renewal) checkRenewal(renewal, owner, config, item?.proof, clock());
    const action = policy(notification, item?.proof, renewal, clock());
    if (input.storage === 'runtime' && !item && notification.notificationType !== 'DID_CHANGE_RENEWAL_STATUS'
      && notification.notificationType !== 'DID_CHANGE_RENEWAL_PREF') fail('apple_notification_transaction_required');
    const scope = input.background.capture(owner);
    scope.assertCurrent();
    const digest = sha(signedPayload);
    const retainBilling = () => {
      const signedDate = notification.signedDate!;
      const evidenceDate = Math.max(signedDate, renewal?.signedDate ?? signedDate);
      const pending = notification.notificationType === 'DID_FAIL_TO_RENEW' || notification.notificationType === 'GRACE_PERIOD_EXPIRED'
        || data.status === Status.BILLING_RETRY || data.status === Status.BILLING_GRACE_PERIOD
        || renewalPending(renewal, renewal?.signedDate ?? signedDate);
      if (!item) {
        // Runtime policy admits only verified renewal settings without a transaction.
        if (pending && renewal && action === 'evidence')
          retainRenewalHold(db, owner, renewal.productId!, evidenceDate, digest, clock());
        return;
      }
      const tx = item.proof;
      if (tx.type !== 'Auto-Renewable Subscription' || tx.revocationDate !== undefined || action === 'held') return;
      const terminal = notification.notificationType === 'EXPIRED' && (data.status === undefined || data.status === Status.EXPIRED)
        && tx.expiresDate !== undefined && tx.expiresDate <= signedDate;
      if (!pending) {
        if (evidenceDate > signedDate) return;
        if (notification.notificationType === 'DID_RENEW' && notification.subtype === 'BILLING_RECOVERY')
          return retainBillingRecovery(db, owner, tx, sha(item.jws), signedDate, id, digest, clock());
        if (!terminal) return;
      }
      // Settings-only events don't pass through observeTransaction. They may
      // restrict checkout for an installed period, never install one themselves.
      if (action === 'evidence' && (tx.inAppOwnershipType !== 'PURCHASED' || tx.quantity !== 1
        || !prepareCached(db, `SELECT 1 FROM main.apple_purchase_transactions WHERE account_id=? AND original_transaction_id=?
          AND transaction_id=? AND product_id=? AND product_type=? AND purchase_date_ms=?`)
          .get(owner.accountId, owner.originalTransactionId, tx.transactionId, tx.productId, tx.type, tx.purchaseDate)))
        fail('apple_notification_transaction_mismatch');
      retainBillingEvidence(db, owner.accountId, tx, evidenceDate, pending, digest, clock());
    };
    const result: NotificationOutcome = { status: action === 'held' ? 'unavailable' : 'observed', notificationId: id,
      reason: action === 'held' ? 'apple_refund_reversal_policy_unavailable' : action === 'evidence' ? 'renewal_evidence_only' : null };
    return scope.withWrite(() => {
      // A delivery on another connection may have won the write lock. In that
      // case apply the refund through the normal ledger, with the same token.
      const bound = installed ?? installedOwner(db, config, owner.originalTransactionId);
      const assertWriter = () => {
        scope.assertCurrent();
        if (!db.inTransaction) fail('canonical_writer_unproved');
        scope.assertWithinWrite(db);
        if (bound) assertInstalledOwner(db, config, owner);
        else if (!item || prepareCached(db, 'SELECT 1 FROM apple_purchase_owners WHERE original_transaction_id=?').get(owner.originalTransactionId)
          || prepareCached(db, 'SELECT 1 FROM apple_purchase_transactions WHERE transaction_id=?').get(item.proof.transactionId))
          fail('apple_owner_mismatch');
      };
      assertWriter();
      if (input.storage === 'runtime') {
        if (runtimeReplay(db, owner.accountId, id, digest, result)) {
          // A verified replay can fill in the period for a transaction-only receipt
          // written before this ranking rule, even if ownership has since been installed.
          if (item && (notification.notificationType === 'REFUND' || notification.notificationType === 'REVOKE')
            && hasAppleRevocation(db, config.bundleId, owner.accountId, item.proof.transactionId)) {
            denialBinding(config, item.proof, clock());
            retainUnownedPeriod(db, owner.accountId, item.proof, digest, clock());
          }
          retainBilling();
          assertWriter();
          return result;
        }
      } else {
        const saved = prepareCached(db, 'SELECT payload_hash,exact_payload,outcome FROM apple_purchase_notifications WHERE notification_id=?')
          .get(id) as { payload_hash: string; exact_payload: string; outcome: string } | undefined;
        if (saved) {
          if (saved.payload_hash !== digest || saved.exact_payload !== signedPayload) fail('apple_notification_collision');
          assertWriter(); return JSON.parse(saved.outcome) as NotificationOutcome;
        }
      }
      if (input.storage === 'runtime' && !bound && item) {
        const key = denialKey(config.bundleId, owner.accountId, item.proof.transactionId);
        prepareCached(db, `INSERT INTO command_receipts VALUES (?,?,?,?,?,?,?)
          ON CONFLICT(account_id,operation,key) DO NOTHING`)
          .run(owner.accountId, denialOperation, key, digest, 200, JSON.stringify({ status: 'revoked' }), new Date(clock()).toISOString());
        if (!hasAppleRevocation(db, config.bundleId, owner.accountId, item.proof.transactionId))
          throw new AppleProofError('apple_notification_receipt_unknown', true);
        retainUnownedPeriod(db, owner.accountId, item.proof, digest, clock());
      } else if (item && action === 'apply') {
        if (input.storage === 'runtime' && item.proof.revocationDate === undefined
          && hasAppleRevocation(db, config.bundleId, owner.accountId, item.proof.transactionId)) fail('apple_revoked');
        observeTransaction(input.ledger, owner, item, assertWriter);
      }
      if (input.storage === 'runtime') {
        retainBilling();
        // Only a digest and disposition belong in ordinary operation history. Signed proofs stay in the restricted ledger.
        const saved = prepareCached(db, 'INSERT INTO command_receipts VALUES (?,?,?,?,?,?,?)')
          .run(owner.accountId, operation, id, digest, result.status === 'observed' ? 200 : 503,
            JSON.stringify({ status: result.status }), new Date(clock()).toISOString());
        if (saved.changes !== 1) throw new AppleProofError('apple_notification_receipt_unknown', true);
      } else {
        prepareCached(db, 'INSERT INTO apple_purchase_notifications VALUES (?,?,?,?,?,?,?)')
          .run(id, digest, signedPayload, owner.accountId, owner.originalTransactionId, renewalJws ?? null, JSON.stringify(result));
        input.sourceStatus?.afterNotification({ owner, notificationId: id, payloadDigest: digest,
          transactionProofHashes: item ? [sha(item.jws)] : [], renewalProofHashes: renewalJws ? [sha(renewalJws)] : [],
          reason: action === 'held' ? 'refund_reversed' : 'notification_changed' });
      }
      assertWriter(); return result;
    });
  } catch (error) {
    if (error instanceof AppleProofError) return { status: error.uncertain ? 'unknown' : 'rejected', notificationId, reason: error.code };
    if (error instanceof DomainError) return { status: error.status >= 500 ? 'unknown' : 'rejected', notificationId, reason: error.code };
    return { status: 'unknown', notificationId, reason: 'purchase_reconciliation_unknown' };
  }
}
