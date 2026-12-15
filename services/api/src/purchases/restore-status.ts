import type { AppStoreServerAPIClient, HistoryResponse } from '@apple/app-store-server-library';
import { assertActive, hasLifecycleSchema, suppressionAuthority } from '../lifecycle/guards.js';
import type { AccountContext } from '../lifecycle/types.js';
import type { Sqlite } from '../storage.js';
import { appleTransactionId, validateAppleConfiguration } from './configuration.js';
import { createAppleHistoryReader } from './history-adapter.js';
import { composeAppleLifecycle, type AppleSandboxLifecycle as SingleLifecycle } from './lifecycle.js';
import { assertInstalledOwner, hasAppleRevocation, installedOwner, observeTransaction } from './notification.js';
import { snapshotHistoryPage } from './reconciliation.js';
import type { AppleHistoryReader, AppleReconciliationVerifier, PurchaseOwner, PurchaseOwnerWriter } from './reconciliation.types.js';
import { ApplePurchaseService } from './service.js';
import { AppleProofError, type AppleSandboxConfiguration, type VerifiedAppleTransaction } from './types.js';

export type AppleSandboxLifecycleOptions = Readonly<{
  environment: 'Sandbox';
  status?: Readonly<{ appAppleId: number; client: Pick<AppStoreServerAPIClient, 'getAllSubscriptionStatuses'>
    & Partial<Pick<AppStoreServerAPIClient, 'getTransactionHistory'>> }>;
}>;
type RestoreResult = { status: 'reconciled' | 'unavailable' | 'incomplete' };
export type AppleSandboxLifecycle = SingleLifecycle & Readonly<{
  reconcileKnown(actor: AccountContext): Promise<RestoreResult>;
}>;

const maxOwners = 100;
const maxHistoryPages = 20;
type Known = { owner: PurchaseOwner; type: string };
type Evidence = { jws: string; proof: VerifiedAppleTransaction };

// History is customer-wide. Only an already installed transaction for the requested
// lineage can be refreshed here. Subscription renewals use the signed status pair.
async function historyEvidence(history: AppleHistoryReader, appAppleId: number, known: Known,
  verifier: AppleReconciliationVerifier, guard: () => void): Promise<Evidence[]> {
  const { owner } = known;
  const seen = new Set<string>();
  const items: Evidence[] = [];
  let revision: string | null = null;
  for (let page = 0; page < maxHistoryPages; page++) {
    guard();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const response: HistoryResponse = await Promise.race([history.page(owner.originalTransactionId, revision),
      new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('apple_history_timeout')), 10_000); })])
      .finally(() => { if (timeout !== undefined) clearTimeout(timeout); });
    guard();
    if (response.appAppleId !== undefined && response.appAppleId !== appAppleId) throw new AppleProofError('apple_history_app_mismatch');
    const snapshot = snapshotHistoryPage(owner, response);
    if (seen.has(snapshot.revision)) throw new AppleProofError('apple_history_cursor_stalled');
    seen.add(snapshot.revision);
    for (const jws of snapshot.signed) {
      const proof = { ...await verifier.verify(jws) };
      guard();
      if (proof.originalTransactionId !== owner.originalTransactionId) continue;
      if (proof.appAccountToken.toLowerCase() !== owner.appAccountToken || proof.bundleId !== owner.bundleId
        || proof.environment !== owner.environment || proof.type !== known.type) throw new AppleProofError('apple_history_owner_mismatch');
      items.push({ jws, proof });
    }
    if (!snapshot.hasMore) return items;
    revision = snapshot.revision;
  }
  throw new AppleProofError('apple_history_incomplete');
}

/** Synthetic proofs are injected only by tests. The public factory always supplies Apple's verifier. */
export function composeRestoreLifecycle(db: Sqlite, configuration: AppleSandboxConfiguration, writer: PurchaseOwnerWriter,
  options: AppleSandboxLifecycleOptions, verifier: AppleReconciliationVerifier, clock: () => number = Date.now): AppleSandboxLifecycle {
  const config = validateAppleConfiguration(configuration);
  const checked: AppleReconciliationVerifier = {
    notification: jws => verifier.notification(jws),
    renewal: jws => verifier.renewal(jws),
    async verify(jws) {
      const proof = { ...await verifier.verify(jws) };
      if (typeof proof.appAccountToken !== 'string') throw new AppleProofError('apple_claims_missing');
      if (proof.revocationDate === undefined && hasAppleRevocation(db, config.bundleId,
        proof.appAccountToken.toLowerCase(), proof.transactionId)) throw new AppleProofError('apple_revoked');
      return proof;
    },
  };
  const single = composeAppleLifecycle(db, config, writer, options, checked, clock);
  const authority = suppressionAuthority(db);
  const appAppleId = options.status?.appAppleId;
  const client = options.status?.client;
  const history = client?.getTransactionHistory && createAppleHistoryReader({
    getTransactionHistory: client.getTransactionHistory.bind(client),
  });
  const ledger = new ApplePurchaseService(db, config, checked, clock);

  async function reconcileKnown(context: AccountContext): Promise<RestoreResult> {
    if (!appAppleId) return { status: 'unavailable' };
    const actor = Object.freeze({ ...context });
    const guard = (owner?: PurchaseOwner) => {
      if (!hasLifecycleSchema(db) || suppressionAuthority(db) !== authority) throw new AppleProofError('apple_store_changed');
      assertActive(db, actor);
      writer.lifecycle.assertActive(actor);
      if (owner) assertInstalledOwner(db, config, owner);
    };
    const guardWrite = (owner?: PurchaseOwner) => {
      guard(owner);
      writer.assertWithinWrite(actor);
      writer.lifecycleStoreOptions.assertRootWriter(db);
    };
    try {
      if (db.inTransaction) return { status: 'incomplete' };
      const known = writer.lifecycle.withActiveWrite(actor, () => {
        guardWrite();
        const rows = db.prepare(`SELECT DISTINCT o.original_transaction_id, t.product_type
          FROM apple_purchase_owners o LEFT JOIN apple_purchase_transactions t
          ON t.original_transaction_id=o.original_transaction_id AND t.account_id=o.account_id
          WHERE o.account_id=? AND o.bundle_id=? AND o.environment='Sandbox'
          ORDER BY o.original_transaction_id LIMIT ?`).all(actor.accountId, config.bundleId, maxOwners + 1) as
          { original_transaction_id: string; product_type: string }[];
        if (rows.length > maxOwners) throw new AppleProofError('apple_restore_limit');
        return rows.map(row => {
          const owner = installedOwner(db, config, row.original_transaction_id);
          if (!owner || owner.accountId !== actor.accountId || !appleTransactionId.test(owner.originalTransactionId))
            throw new AppleProofError('apple_owner_mismatch');
          return { owner, type: row.product_type };
        });
      });
      let complete = true;
      for (const entry of known) {
        const { owner } = entry;
        guard(owner);
        if (entry.type === 'Auto-Renewable Subscription') {
          const result = await single.reconcile(actor, { originalTransactionId: owner.originalTransactionId });
          if (result.status !== 'observed') complete = false;
        } else if (history) {
          const items = await historyEvidence(history, appAppleId, entry, verifier, () => guard(owner));
          if (db.inTransaction) return { status: 'incomplete' };
          writer.lifecycle.withActiveWrite(actor, () => {
            const assertWriter = () => guardWrite(owner);
            assertWriter();
            const transactions = db.prepare(`SELECT transaction_id FROM apple_purchase_transactions
              WHERE account_id=? AND original_transaction_id=? AND product_type=?`)
              .all(actor.accountId, owner.originalTransactionId, entry.type) as { transaction_id: string }[];
            const installed = new Set(transactions.map(row => row.transaction_id));
            const observed = new Set<string>();
            for (const item of items) {
              // V2 can repeat a transaction updated during pagination, including a refund.
              if (!installed.has(item.proof.transactionId) || item.proof.revocationDate === undefined
                && hasAppleRevocation(db, config.bundleId, actor.accountId, item.proof.transactionId))
                throw new AppleProofError('apple_history_transaction_mismatch');
              observeTransaction(ledger, owner, item, assertWriter);
              observed.add(item.proof.transactionId);
            }
            if (!observed.size || observed.size !== installed.size) throw new AppleProofError('apple_history_incomplete');
            assertWriter();
          });
        } else complete = false;
        guard(owner);
      }
      return { status: complete ? 'reconciled' : 'incomplete' };
    } catch { return { status: 'incomplete' }; }
  }
  return Object.freeze({ ...single, reconcileKnown });
}
