import type { Domain } from '../../domain.js';
import { DomainError } from '../../errors.js';
import { hasLifecycleSchema, suppressionAuthority } from '../../lifecycle/guards.js';
import type { AccountContext } from '../../lifecycle/types.js';
import { parseAppleDeliveryRequest, validateAppleConfiguration } from '../../purchases/configuration.js';
import type { AppleSandboxConfiguration, createAppleSandboxPurchases } from '../../purchases/index.js';
import type { CanonicalAccountWriter } from '../account-modules/canonical-writer.js';
import { parseAttempt } from '../commerce/attempts.js';
import { appleChannel } from '../commerce/channels.js';
import type { CommerceHost } from '../commerce/index.js';
import { deviceRecovery } from '../commerce/dispatch-recovery.js';
import { onUndeliveredExpiry, onUndeliveredRevocation } from '../../purchases/undelivered-expiry.js';
import { closeExpiredDispatch, hasPendingAttempt, recoverDispatch, transition, type AttemptStatus } from './attempts.js';

export type AppleSandboxCheckout = Pick<CommerceHost, 'appleEligibility' | 'appleReserve' | 'appleDispatch' | 'appleRecover' | 'appleCancel' | 'appleVerify'>;
type Purchases = ReturnType<typeof createAppleSandboxPurchases>;

// Only new purchases pass through this gate. Delivery and restore must still be
// able to report existing payments while the account has an unresolved dispatch.
export function createAppleSandboxCheckout(domain: Domain, writer: CanonicalAccountWriter,
  appleConfig: AppleSandboxConfiguration, purchases: Purchases): AppleSandboxCheckout {
  const config = validateAppleConfiguration(appleConfig);
  const { db } = domain;
  const productIds = config.products.filter(p => p.type === 'Auto-Renewable Subscription').map(p => p.productId);
  const capabilities = purchases?.capabilities?.();
  if (db.inTransaction || writer?.lifecycleStoreOptions?.db !== db || typeof writer.lifecycle?.assertActive !== 'function'
    || typeof writer.lifecycle.withActiveWrite !== 'function' || typeof writer.assertWithinWrite !== 'function'
    || typeof writer.lifecycleStoreOptions.assertRootWriter !== 'function' || typeof domain.entitlements !== 'function'
    || typeof purchases?.accountBinding !== 'function' || typeof purchases.entitlements !== 'function' || typeof purchases.deliver !== 'function'
    || capabilities?.status !== 'configured_unverified' || capabilities.environment !== 'Sandbox' || capabilities.chargesEnabled !== false)
    throw new Error('commerce_bindings_required');
  const authority = suppressionAuthority(db);
  const sequence = authority.currentSequence();
  if (!Number.isSafeInteger(sequence) || sequence < 0 || typeof authority.lookup !== 'function'
    || typeof authority.recordDisable !== 'function' || typeof authority.reconcileRestore !== 'function')
    throw new Error('commerce_bindings_required');
  function assertStore() {
    if (!db.open || db.memory || !db.name || db.readonly || domain.db !== db || writer.lifecycleStoreOptions.db !== db
      || !hasLifecycleSchema(db) || suppressionAuthority(db) !== authority
      || db.pragma('foreign_keys', { simple: true }) !== 1 || db.pragma('synchronous', { simple: true }) !== 2
      || db.pragma('query_only', { simple: true }) !== 0 || db.pragma('read_uncommitted', { simple: true }) !== 0
      || db.pragma('ignore_check_constraints', { simple: true }) !== 0
      || !['wal', 'delete', 'truncate', 'persist'].includes(String(db.pragma('journal_mode', { simple: true })))
      || db.prepare('SELECT 1 FROM sqlite_temp_master LIMIT 1').get()
      || db.prepare("SELECT 1 FROM pragma_database_list WHERE name NOT IN ('main','temp')").get()
      || db.prepare(`SELECT 1 FROM main.sqlite_master WHERE lower(name) GLOB 'stripe_*'
        OR lower(tbl_name) GLOB 'stripe_*' OR lower(name)='apple_purchase_status_projection' LIMIT 1`).get()
      || db.prepare("SELECT 1 FROM main.apple_purchase_owners WHERE bundle_id<>? OR environment<>'Sandbox' LIMIT 1")
        .get(config.bundleId)) throw new DomainError(503, 'commerce_store_unavailable');
  }
  assertStore();
  // A partial restore must not advertise checkout if it cannot track the hold
  // or see the ledger that resolves it.
  const tables = new Set((db.prepare("SELECT name FROM main.sqlite_master WHERE type='table'").all() as
    { name: string }[]).map(row => row.name));
  if (['form_accounts', 'session', 'command_receipts', 'entitlement_grants', 'apple_purchase_transactions',
    'apple_purchase_observations', 'apple_purchase_grants', 'apple_purchase_commands', 'apple_purchase_deliveries']
    .some(name => !tables.has(name))) throw new DomainError(503, 'commerce_store_unavailable');

  function authenticated(context: AccountContext) {
    const actor = Object.freeze({ ...context });
    assertStore();
    writer.lifecycle.assertActive(actor);
    return actor;
  }

  function eligible(accountId: string) {
    const binding = purchases.accountBinding(accountId);
    if (!productIds.length || !binding || binding.accountId !== accountId || binding.appAccountToken !== accountId
      || appleChannel(db, purchases, accountId) !== 'none') return false;
    try { return !domain.entitlements(accountId).active.includes('form_plus'); }
    catch { return false; }
  }

  function write<T>(context: AccountContext, input: unknown,
    action: (actor: AccountContext, attempt: ReturnType<typeof parseAttempt>) => T) {
    const actor = authenticated(context);
    const attempt = parseAttempt(input, productIds);
    // Returning permission from a savepoint would let an outer rollback erase it.
    if (db.inTransaction) throw new DomainError(503, 'commerce_write_unavailable');
    return writer.lifecycle.withActiveWrite(actor, () => {
      if (!db.inTransaction) throw new DomainError(503, 'commerce_write_unavailable');
      assertStore();
      writer.assertWithinWrite(actor);
      writer.lifecycleStoreOptions.assertRootWriter(db);
      const result = action(actor, attempt);
      assertStore();
      return result;
    });
  }

  function change<S extends AttemptStatus>(context: AccountContext, input: unknown, status: S, key?: string) {
    return write(context, input, (actor, attempt) => {
      if (status !== 'cancelled' && !eligible(actor.accountId)) throw new DomainError(409, 'apple_purchase_blocked');
      const result = transition(db, config.bundleId, actor, attempt, status);
      if (status === 'dispatched' && key !== undefined)
        deviceRecovery(db, config.bundleId, 'standalone', actor, attempt, key).bind();
      return result;
    });
  }

  const checkout: AppleSandboxCheckout = {
    appleEligibility(context) {
      const actor = authenticated(context);
      const allowed = db.transaction(() => {
        const clear = eligible(actor.accountId) && !hasPendingAttempt(db, actor.accountId);
        assertStore();
        writer.lifecycle.assertActive(actor);
        return clear;
      })();
      return { accountId: actor.accountId, environment: 'Sandbox', bundleId: config.bundleId, allowed, productIds: [...productIds] };
    },
    async appleVerify(context, input, key) {
      const actor = authenticated(context);
      const request = parseAppleDeliveryRequest(input);
      if (!request) throw new DomainError(422, 'invalid_request');
      if (key !== undefined && key !== request.idempotencyKey) throw new DomainError(409, 'idempotency_mismatch');
      const close = (proof: Parameters<typeof closeExpiredDispatch>[2]) =>
        writer.lifecycle.withActiveWrite(actor, () => {
          assertStore();
          writer.assertWithinWrite(actor);
          return closeExpiredDispatch(db, config.bundleId, proof);
        });
      const result = await purchases.deliver(actor.accountId, request, actor,
        onUndeliveredExpiry(db, actor.accountId, config.bundleId, request, close),
        onUndeliveredRevocation(db, actor.accountId, config.bundleId, request, close));
      authenticated(actor);
      return result;
    },
    appleReserve: (actor, input) => change(actor, input, 'reserved'),
    appleDispatch: (actor, input, key) => change(actor, input, 'dispatched', key),
    appleRecover: (context, input, key) => write(context, input, (actor, attempt) =>
      deviceRecovery(db, config.bundleId, 'standalone', actor, attempt, key)
        .recover(() => recoverDispatch(db, config.bundleId, actor, attempt))),
    appleCancel: (actor, input) => change(actor, input, 'cancelled'),
  };
  return Object.freeze(checkout);
}
