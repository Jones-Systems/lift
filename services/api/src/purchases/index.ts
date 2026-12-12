import { DomainError } from '../errors.js';
import { assertActive } from '../lifecycle/guards.js';
import type { AccountContext } from '../lifecycle/types.js';
import type { Sqlite } from '../storage.js';
import { createAppleSandboxVerifier, createAppleSandboxReconciliationVerifier } from './apple-verifier.js';
import { ApplePurchaseReconciliation, type AppleReconciliationPorts } from './reconciliation.js';
import type { OwnerReconciliation, NotificationOutcome, PurchaseOwnerWriter } from './reconciliation.types.js';
import { composeRestoreLifecycle, type AppleSandboxLifecycle, type AppleSandboxLifecycleOptions } from './restore-status.js';
import { hasAppleRevocation, runtimeRevocationGuard } from './notification.js';
import { parseAppleDeliveryRequest, validateAppleConfiguration } from './configuration.js';
import { ApplePurchaseService } from './service.js';
import type { AppleSandboxConfiguration, AppleDeliveryDecision, AppleEntitlementGrant, AppleUndeliveredExpiryHandler,
  AppleUndeliveredRevocationHandler } from './types.js';
export { appleBillingPending } from './billing-evidence.js';
export { onUndeliveredRevocation } from './undelivered-expiry.js';
export { applePurchaseMigrationSql } from './migration.js';
export { applePurchaseReconciliationMigrationSql } from './reconciliation-migration.js';
export { createAppleHistoryReader } from './history-adapter.js';
export { createAppleStatusTransport } from './status-adapter.js';
export { AppleSubscriptionStatusReader } from './status.js';
export type { AppleStatusTransport, AppleStatusOwners, AppleSubscriptionStatus, AppleSubscriptionStatusObservation,
  AppleSubscriptionStatusOutcome, AppleSubscriptionStatusPorts } from './reconciliation.types.js';
export type { AppleReconciliationPorts } from './reconciliation.js';
export type { PurchaseOwner, ReconciliationCheckpoint, ReconciliationOutcome, NotificationOutcome,
  PurchaseOwnerWriter, PurchaseBackgroundWriter, OwnerReconciliation, AppleHistoryReader } from './reconciliation.types.js';
export { validateAppleConfiguration, parseAppleDeliveryRequest } from './configuration.js';
export type { AppleSandboxConfiguration, AppleDeliveryRequest, AppleDeliveryDecision, AppleEntitlementGrant, AppleUndeliveredExpiryHandler,
  AppleUndeliveredRevocationHandler } from './types.js';
export type { AppleSandboxLifecycle, AppleSandboxLifecycleOptions } from './restore-status.js';

export function createAppleSandboxLifecycle(db: Sqlite, configuration: AppleSandboxConfiguration | undefined,
  writer: PurchaseOwnerWriter, options?: AppleSandboxLifecycleOptions): AppleSandboxLifecycle {
  if (configuration === undefined || options === undefined) return {
    notification: async () => 501,
    reconcile: async () => ({ status: 'unavailable' }),
    reconcileKnown: async () => ({ status: 'unavailable' }),
  };
  if (db.memory || !db.name) throw new Error('Runtime Apple lifecycle requires durable SQLite');
  const config = validateAppleConfiguration(configuration);
  return composeRestoreLifecycle(db, config, writer, options, createAppleSandboxReconciliationVerifier(config));
}

export function createAppleSandboxPurchases(db: Sqlite, configuration?: AppleSandboxConfiguration) {
  const config = configuration === undefined ? undefined : validateAppleConfiguration(configuration);
  if (config && (!db.name || db.name === ':memory:')) throw new Error('Runtime Apple purchases require durable SQLite');
  const service = config ? new ApplePurchaseService(db, config, createAppleSandboxVerifier(config), Date.now,
    runtimeRevocationGuard(db, config.bundleId)) : undefined;
  function hasRevocation(authenticatedAccountId: string, transactionId: string): boolean {
    return !!config && !!service?.accountBinding(authenticatedAccountId)
      && hasAppleRevocation(db, config.bundleId, authenticatedAccountId, transactionId);
  }
  return {
    hasRevocation,
    async deliver(authenticatedAccountId: string, request: unknown, context?: AccountContext,
      onUndeliveredExpiry?: AppleUndeliveredExpiryHandler,
      onUndeliveredRevocation?: AppleUndeliveredRevocationHandler): Promise<AppleDeliveryDecision> {
      if (!service) return { status: 'unknown', code: 'purchase_verification_unconfigured' };
      if (context && context.accountId !== authenticatedAccountId) return { status: 'rejected', code: 'account_context_mismatch' };
      const parsed = parseAppleDeliveryRequest(request);
      try {
        if (parsed && (!context || !onUndeliveredRevocation) && hasRevocation(authenticatedAccountId, parsed.transactionId)) {
          if (context) assertActive(db, context);
          return { status: 'rejected', code: 'apple_revoked' };
        }
      } catch (error) {
        if (error instanceof DomainError && error.status < 500) return { status: 'rejected', code: 'account_disabled' };
        return { status: 'unknown', code: 'purchase_storage_unavailable' };
      }
      return service.deliver(authenticatedAccountId, parsed, context, onUndeliveredExpiry, onUndeliveredRevocation);
    },
    entitlements(authenticatedAccountId: string): { grants: AppleEntitlementGrant[]; active: string[] } {
      return service?.entitlements(authenticatedAccountId) ?? { grants: [], active: [] };
    },
    accountBinding(authenticatedAccountId: string) { return service?.accountBinding(authenticatedAccountId) ?? null; },
    capabilities() {
      // Configured source and received proofs do not prove product lookup, signed native build or sandbox activation.
      return { status: config ? 'configured_unverified' as const : 'unconfigured' as const,
        environment: 'Sandbox' as const, chargesEnabled: false as const, verification: 'apple_jws_offline' as const,
        onlineCertificateRevocation: false as const };
    },
  };
}

export function createAppleSandboxReconciliation(db: Sqlite, configuration: AppleSandboxConfiguration | undefined,
  ports: AppleReconciliationPorts): {
    forOwner(actor: AccountContext): OwnerReconciliation;
    ingestNotification(signedPayload: string): Promise<NotificationOutcome>;
  } {
  if (configuration === undefined) return {
    forOwner: originalActor => {
      const actor = Object.freeze({ accountId: originalActor.accountId, authUserId: originalActor.authUserId,
        sessionId: originalActor.sessionId, epoch: originalActor.epoch });
      return {
        reconcileOwner: async (_owner, checkpoint) => {
          ports.ownerWriter.lifecycle.assertActive(actor);
          return { status: 'unavailable', handle: checkpoint.handle, committedPage: null, transactions: 0,
            reason: 'purchase_verification_unconfigured' };
        },
        readReconciliation: () => { ports.ownerWriter.lifecycle.assertActive(actor); return null; },
      };
    },
    ingestNotification: async () => ({ status: 'unavailable', notificationId: null, reason: 'purchase_verification_unconfigured' }),
  };
  if (!db.name || db.name === ':memory:') throw new Error('Runtime Apple reconciliation requires durable SQLite');
  const service = new ApplePurchaseReconciliation(db, configuration, createAppleSandboxReconciliationVerifier(configuration), ports);
  return { forOwner: actor => service.forOwner(actor), ingestNotification: payload => service.ingestNotification(payload) };
}

export { createSourceAppleSubscriptionStatus } from './status-source.js';
export type { SourceStatusFacade, SourceStatusOwnerFacade, SourceStatusResult, SourceStatusProducerCustody, SourceStatusOriginalProducer, SourceStatusProducerSettlement, SourceStatusProducerKind } from './status-source.js';
