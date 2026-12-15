import type { AppStoreServerAPIClient } from '@apple/app-store-server-library';
import { createHash } from 'node:crypto';
import { DomainError } from '../errors.js';
import { assertAccountActive, assertActive, hasLifecycleSchema, suppressionAuthority } from '../lifecycle/guards.js';
import type { AccountContext } from '../lifecycle/types.js';
import type { Sqlite } from '../storage.js';
import { renewalPending, retainBillingEvidence } from './billing-evidence.js';
import { appleTransactionId, validateAppleConfiguration } from './configuration.js';
import { assertInstalledOwner, installedOwner, observeTransaction, reconcileNotification } from './notification.js';
import type { AppleReconciliationVerifier, AppleSubscriptionStatusOutcome, PurchaseBackgroundWriter,
  PurchaseOwnerWriter } from './reconciliation.types.js';
import { ApplePurchaseService } from './service.js';
import { createAppleStatusTransport } from './status-adapter.js';
import { AppleSubscriptionStatusReader } from './status.js';
import { AppleProofError, type AppleSandboxConfiguration, type VerifiedAppleTransaction } from './types.js';

export type AppleSandboxLifecycleOptions = Readonly<{
  environment: 'Sandbox';
  status?: Readonly<{ appAppleId: number; client: Pick<AppStoreServerAPIClient, 'getAllSubscriptionStatuses'> }>;
}>;
type Refresh = Readonly<{ status: AppleSubscriptionStatusOutcome['status'] }>;
export type AppleSandboxLifecycle = Readonly<{
  notification(body: unknown): Promise<200 | 400 | 501 | 503>;
  reconcile(actor: AccountContext, body: unknown): Promise<Refresh>;
}>;

function field(input: unknown, name: string): string | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length !== 1) return;
  const property = Object.getOwnPropertyDescriptor(input, name);
  return property?.enumerable && typeof property.value === 'string' ? property.value : undefined;
}

function unavailable(): never { throw new DomainError(503, 'apple_lifecycle_unavailable'); }

// A provider notification has no session. Bind its own one-shot frame to this store,
// the installed account mapping, the suppression authority and the active generation.
function providerWriter(db: Sqlite, checkStore: () => void): PurchaseBackgroundWriter {
  return { capture(owner) {
    const mapping = db.prepare('SELECT f.auth_user_id FROM form_accounts f JOIN "user" u ON f.auth_user_id=u.id WHERE f.id=?');
    const principal = () => (mapping.get(owner.accountId) as { auth_user_id: string } | undefined)?.auth_user_id;
    const auth = principal();
    const epoch = assertAccountActive(db, owner.accountId);
    let writing = false, consumed = false;
    const assertCurrent = () => {
      checkStore();
      if (!auth || principal() !== auth || assertAccountActive(db, owner.accountId) !== epoch) unavailable();
    };
    const assertWithinWrite = (candidate: Sqlite) => {
      if (!writing || candidate !== db || !db.inTransaction) unavailable();
    };
    return {
      assertCurrent, assertWithinWrite,
      withWrite<T>(effect: () => T): T {
        if (consumed || db.inTransaction) unavailable();
        consumed = true;
        return db.transaction(() => {
          writing = true;
          try {
            assertCurrent();
            const result = effect();
            if (result && typeof (result as { then?: unknown }).then === 'function') unavailable();
            assertCurrent();
            return result;
          } finally { writing = false; }
        }).immediate();
      },
    };
  } };
}

/** Internal injection seam for synthetic proofs. The public runtime factory supplies the offline verifier. */
export function composeAppleLifecycle(db: Sqlite, configuration: AppleSandboxConfiguration, writer: PurchaseOwnerWriter,
  options: AppleSandboxLifecycleOptions, verifier: AppleReconciliationVerifier, clock: () => number = Date.now): AppleSandboxLifecycle {
  const config = validateAppleConfiguration(configuration);
  if (options.environment !== 'Sandbox' || !hasLifecycleSchema(db)
    || db.prepare("SELECT 1 FROM sqlite_master WHERE name='apple_purchase_status_projection'").get()) unavailable();
  const status = options.status;
  if (status !== undefined && (!status || !Number.isSafeInteger(status.appAppleId) || status.appAppleId <= 0
    || typeof status.client?.getAllSubscriptionStatuses !== 'function')) unavailable();
  const transport = status && createAppleStatusTransport(status.client);
  const appAppleId = status?.appAppleId;
  const ledger = new ApplePurchaseService(db, config, verifier, clock);
  db.prepare('SELECT operation,key,intent_hash FROM command_receipts LIMIT 1').get();
  const authority = suppressionAuthority(db);
  const checkStore = () => {
    if (!hasLifecycleSchema(db) || suppressionAuthority(db) !== authority) unavailable();
  };
  const background = providerWriter(db, checkStore);

  async function notification(body: unknown): Promise<200 | 400 | 503> {
    const signed = field(body, 'signedPayload');
    if (!signed) return 400;
    const result = await reconcileNotification({ db, config, ledger, verifier, clock, background, storage: 'runtime', appAppleId }, signed);
    return result.status === 'observed' ? 200 : result.status === 'rejected' ? 400 : 503;
  }

  async function reconcile(originalActor: AccountContext, body: unknown): Promise<Refresh> {
    if (!transport || !appAppleId) return { status: 'unavailable' };
    const original = field(body, 'originalTransactionId');
    if (!original || !appleTransactionId.test(original)) return { status: 'rejected' };
    const actor = Object.freeze({ ...originalActor });
    try {
      checkStore();
      assertActive(db, actor);
      writer.lifecycle.assertActive(actor);
      const owners = { read: (id: string) => installedOwner(db, config, id) };
      const owner = owners.read(original);
      if (!owner || owner.accountId !== actor.accountId) return { status: 'rejected' };
      // A customer-wide response can contain other lineages. Capture only the requested
      // signed proof and wait until the reader has validated the entire response.
      let captured: { jws: string; proof: VerifiedAppleTransaction } | undefined;
      let renewalJws: string | undefined;
      const reader = new AppleSubscriptionStatusReader(config, { appAppleId, owners, transport, verifier: {
        async verify(jws) {
          const proof = Object.freeze({ ...await verifier.verify(jws) });
          if (proof.originalTransactionId === original) captured = { jws, proof };
          return proof;
        },
        async renewal(jws) {
          const renewal = await verifier.renewal(jws);
          if (renewal?.originalTransactionId === original) renewalJws = jws;
          return renewal;
        },
      } });
      const result = await reader.read(owner);
      checkStore();
      writer.lifecycle.assertActive(actor);
      if (result.status !== 'observed') return { status: result.status };
      const observation = result.observations[0];
      const item = captured;
      const renewal = renewalJws;
      if (!item || !renewal || !observation || result.observations.length !== 1 || item.proof.transactionId !== observation.transaction.transactionId
        || observation.renewal.signedDate > clock() + 60_000) return { status: 'rejected' };
      const tx = observation.transaction;
      // Unsigned status codes can restrict acceptance, never grant grace or manufacture a revocation.
      if (observation.status === 'revoked' && tx.revocationDate === null
        || observation.status !== 'active' && tx.revocationDate === null && !tx.isUpgraded && tx.expiresDate > clock())
        return { status: 'rejected' };
      if (db.inTransaction) unavailable();
      writer.lifecycle.withActiveWrite(actor, () => {
        const guard = () => {
          checkStore();
          writer.assertWithinWrite(actor);
          writer.lifecycleStoreOptions.assertRootWriter(db);
          assertInstalledOwner(db, config, owner);
        };
        observeTransaction(ledger, owner, item, guard);
        const rn = observation.renewal;
        const pending = observation.status === 'billing_retry' || observation.status === 'billing_grace_period'
          || renewalPending(rn, rn.signedDate);
        // The transport status alone cannot release a hold. Require the signed
        // pair to confirm expiration without an outstanding retry.
        const terminal = observation.status === 'expired' && tx.expiresDate <= rn.signedDate
          && (rn.autoRenewStatus === 0 || rn.isInBillingRetryPeriod === false);
        if (pending || terminal) retainBillingEvidence(db, owner.accountId, item.proof, rn.signedDate, pending,
          createHash('sha256').update(JSON.stringify([item.jws, renewal])).digest('hex'), clock());
        guard();
      });
      return { status: 'observed' };
    } catch (error) {
      if (error instanceof AppleProofError && !error.uncertain || error instanceof DomainError && error.status < 500)
        return { status: 'rejected' };
      return { status: 'unknown' };
    }
  }
  return Object.freeze({ notification, reconcile });
}
