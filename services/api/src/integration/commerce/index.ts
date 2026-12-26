import { createStripeWebPurchases, stripeCatalog, stripeConfiguration, type Plan, type StripeConfiguration,
  type StripePorts } from '../../checkout/index.js';
import { stripeCurrency, stripeNamespace } from '../../checkout/configuration.js';
import { productForPrice } from '../../checkout/evidence.js';
import { connectStripe, signingSecrets } from '../../checkout/transport.js';
import { DomainError } from '../../errors.js';
import { hasLifecycleSchema, suppressionAuthority } from '../../lifecycle/guards.js';
import type { AccountContext, LifecycleAdapter } from '../../lifecycle/types.js';
import { createAppleSandboxLifecycle, createAppleSandboxPurchases, parseAppleDeliveryRequest, validateAppleConfiguration,
  type AppleDeliveryDecision, type AppleEntitlementGrant, type AppleSandboxConfiguration, type AppleSandboxLifecycle,
  type AppleSandboxLifecycleOptions } from '../../purchases/index.js';
import { deviceRecovery } from './dispatch-recovery.js';
import { onUndeliveredExpiry, onUndeliveredRevocation } from '../../purchases/undelivered-expiry.js';
import { assertRuntimeOwner, type RuntimeOwner } from '../../runtime-modules/admission.js';
import type { Sqlite } from '../../storage.js';
import type { CanonicalAccountWriter } from '../account-modules/canonical-writer.js';
import { cancelApple, dispatchApple, parseAttempt, pendingApple, reserveApple, withAppleAttempts,
  type AppleAttemptResult } from './attempts.js';
import { appleChannel, webChannel, type WebGrant } from './channels.js';

export type CommerceConfiguration = Readonly<{ apple: AppleSandboxConfiguration; stripe: StripeConfiguration }>;
export type CommerceBindings = Readonly<{
  owner: RuntimeOwner;
  writer: CanonicalAccountWriter;
  stripe: Required<Pick<StripePorts, 'secret' | 'fetch'>>;
  appleStatus?: NonNullable<AppleSandboxLifecycleOptions['status']>;
  hasPromo?: (actor: AccountContext) => boolean;
}>;
export type WebCatalog = Readonly<{
  environment: 'test';
  plans: readonly Readonly<{ plan: Plan; label: string; priceLabel: string }>[];
  resume?: Plan;
}>;
type Apple = ReturnType<typeof createAppleSandboxPurchases>;
export type CommerceHost = Readonly<{
  lifecycleAdapter: LifecycleAdapter;
  capabilities: Apple['capabilities'];
  catalog(actor: AccountContext): Promise<WebCatalog>;
  checkout(actor: AccountContext, input: unknown, idempotencyKey: string | undefined, verifyOffer?: () => void): Promise<{ url: string }>;
  stripeWebhook(raw: Uint8Array, signature: string | undefined): Promise<200 | 400 | 503>;
  sendStripeCancellations(stop: AbortSignal): Promise<void>;
  appleNotification: AppleSandboxLifecycle['notification'];
  appleReconcile: AppleSandboxLifecycle['reconcile'];
  appleRestore: AppleSandboxLifecycle['reconcileKnown'];
  appleEligibility(actor: AccountContext): {
    accountId: string; bundleId: string; environment: 'Sandbox'; allowed: boolean; productIds: string[];
  };
  appleReserve(actor: AccountContext, input: unknown): AppleAttemptResult<'reserved'>;
  appleDispatch(actor: AccountContext, input: unknown, recoveryKey?: string): AppleAttemptResult<'dispatched'>;
  appleRecover(actor: AccountContext, input: unknown, recoveryKey?: string): AppleAttemptResult<'cancelled'>;
  appleCancel(actor: AccountContext, input: unknown): AppleAttemptResult<'cancelled'>;
  appleVerify(actor: AccountContext, input: unknown, idempotencyKey?: string): Promise<AppleDeliveryDecision>;
  entitlements(actor: AccountContext): {
    grants: (AppleEntitlementGrant | WebGrant)[];
    active: string[];
    applePurchaseAllowed: boolean;
    dualChannelConflict: boolean;
  };
}>;

export function validateCommerceConfiguration(input: unknown): CommerceConfiguration {
  if (!input || typeof input !== 'object' || Object.keys(input).sort().join(',') !== 'apple,stripe'
    || !('apple' in input) || !('stripe' in input)) throw new Error('commerce_configuration_invalid');
  const apple = validateAppleConfiguration(input.apple);
  const stripe = stripeConfiguration(input.stripe as StripeConfiguration);
  if (!stripe) throw new Error('commerce_configuration_invalid');
  return Object.freeze({ apple, stripe });
}

const labels = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' } as const;
const plans = Object.keys(stripeCatalog) as Plan[];

// Mount after the separately backed-up Stripe migration and suppression binding,
// before constructing AccountLifecycle. Restore uses the adapter before serving.
export function createCommerceHost(db: Sqlite, configuration?: CommerceConfiguration, bindings?: CommerceBindings): CommerceHost | null {
  if (configuration === undefined) return null;
  const config = validateCommerceConfiguration(configuration);
  if (!bindings || !db.open || db.memory || !db.name || db.readonly || db.inTransaction
    || !['wal', 'delete', 'truncate', 'persist'].includes(String(db.pragma('journal_mode', { simple: true })))
    || bindings.writer?.lifecycleStoreOptions.db !== db || typeof bindings.stripe?.secret !== 'function'
    || typeof bindings.stripe.fetch !== 'function' || (bindings.hasPromo !== undefined && typeof bindings.hasPromo !== 'function'))
    throw new Error('commerce_bindings_required');
  const { owner, writer, appleStatus, hasPromo } = bindings;
  const namespace = stripeNamespace(config.stripe);
  const productIds = config.apple.products.filter(product => product.type === 'Auto-Renewable Subscription')
    .map(product => product.productId);
  assertRuntimeOwner(owner);
  owner.assertComposition(db);
  const authority = owner.ledger;
  function assertStore() {
    if (!db.open || !hasLifecycleSchema(db) || suppressionAuthority(db) !== authority)
      throw new DomainError(503, 'commerce_store_unavailable');
  }
  assertStore();
  function serving() {
    owner.assertServing();
    assertStore();
  }
  function assertActor(actor: AccountContext) {
    serving();
    writer.lifecycle.assertActive(actor);
  }
  function authenticated(context: AccountContext) {
    const actor = Object.freeze({ ...context });
    assertActor(actor);
    return actor;
  }
  const apple = createAppleSandboxPurchases(db, config.apple);
  const lifecycle = createAppleSandboxLifecycle(db, config.apple, writer,
    { environment: 'Sandbox', ...(appleStatus === undefined ? {} : { status: appleStatus }) });
  function promoClear(context: Pick<AccountContext, 'accountId'> | AccountContext) {
    if (!hasPromo) return true;
    if (!('sessionId' in context)) return false;
    try { return hasPromo(context) === false; } catch { return false; }
  }
  const { secret, fetch: send } = bindings.stripe;
  const ports: StripePorts = {
    secret,
    async fetch(url, init) {
      serving();
      const response = await send(url, init);
      serving();
      return response;
    },
    activeOtherChannel(context) {
      serving();
      const channel = appleChannel(db, apple, context.accountId);
      // A webhook has only an account ID. Only a verified Apple grant counts
      // as a second payment, even when a promo or reservation blocks checkout.
      if (channel !== 'none') return channel;
      return pendingApple(db, context.accountId) || !promoClear(context) ? 'unknown' : 'none';
    },
  };
  const web = createStripeWebPurchases(db, config.stripe, ports);
  if (!web) throw new Error('commerce_configuration_invalid');

  const billingAllowsApple = (actor: AccountContext, state = webChannel(db, config.stripe, web, actor)) =>
    productIds.length > 0 && state.status === 'observed' && !state.pending && !state.subscribed
    && appleChannel(db, apple, actor.accountId) === 'none' && promoClear(actor);
  const canReserveApple = (actor: AccountContext, state?: ReturnType<typeof webChannel>) =>
    !pendingApple(db, actor.accountId) && billingAllowsApple(actor, state);

  function attemptWrite<T>(context: AccountContext, input: unknown,
    effect: (actor: AccountContext, attempt: ReturnType<typeof parseAttempt>) => T): T {
    const actor = authenticated(context);
    const attempt = parseAttempt(input, productIds);
    // A nested savepoint could return permission before its outer transaction commits.
    if (db.inTransaction) throw new DomainError(503, 'commerce_write_unavailable');
    return writer.lifecycle.withActiveWrite(actor, () => {
      serving();
      writer.assertWithinWrite(actor);
      const result = effect(actor, attempt);
      serving();
      return result;
    });
  }

  const catalogEligible = (actor: AccountContext) => {
    assertActor(actor);
    const state = webChannel(db, config.stripe, web, actor);
    if (state.status !== 'observed') throw new DomainError(503, 'stripe_observation_unknown');
    // A known session may need a terminal provider read even when another
    // subscription or an archived price now blocks a new sale.
    if (state.pending?.session_id) return state.pending;
    const channel = ports.activeOtherChannel(actor);
    if (channel === 'apple') throw new DomainError(409, 'already_subscribed_other_channel');
    if (channel !== 'none') throw new DomainError(503, 'stripe_other_channel_unknown');
    if (state.subscribed) throw new DomainError(409, 'already_subscribed_stripe');
    // Local expiry still needs provider evidence. Keep the original plan resumable until then.
    return state.pending;
  };

  function offer(plan: Plan) {
    const entry = stripeCatalog[plan];
    return { plan, label: labels[plan],
      priceLabel: `$${(entry.amount / 100).toFixed(2)} ${stripeCurrency.toUpperCase()} / ${entry.interval}` };
  }
  function resumeCatalog(priceId: string): WebCatalog {
    const plan = plans.find(p => config.stripe.prices[p] === priceId);
    if (!plan) throw new DomainError(409, 'checkout_offer_changed');
    return { environment: 'test', plans: [offer(plan)], resume: plan };
  }

  const host: CommerceHost = {
    lifecycleAdapter: writer.guardLifecycleAdapter(withAppleAttempts(db, namespace, web.lifecycle())),
    capabilities: apple.capabilities,
    appleEligibility(context) {
      const actor = authenticated(context);
      const allowed = db.transaction(() => {
        const eligible = canReserveApple(actor);
        assertActor(actor);
        return eligible;
      })();
      return { accountId: actor.accountId, bundleId: config.apple.bundleId, environment: 'Sandbox',
        allowed, productIds: [...productIds] };
    },
    appleReserve(context, input) {
      return attemptWrite(context, input, (actor, attempt) => {
        if (!canReserveApple(actor)) throw new DomainError(409, 'apple_purchase_blocked');
        return reserveApple(db, namespace, actor, attempt);
      });
    },
    appleDispatch(context, input, recoveryKey) {
      return attemptWrite(context, input, (actor, attempt) => {
        // The unique open attempt must be this actor's exact preparation.
        // Recheck every other blocker before consuming it in the same write.
        if (!billingAllowsApple(actor)) throw new DomainError(409, 'apple_purchase_blocked');
        const receipt = dispatchApple(db, namespace, actor, attempt);
        if (recoveryKey !== undefined) deviceRecovery(db, config.apple.bundleId, namespace, actor, attempt, recoveryKey).bind();
        return receipt;
      });
    },
    appleRecover(context, input, recoveryKey) {
      return attemptWrite(context, input, (actor, attempt) =>
        deviceRecovery(db, config.apple.bundleId, namespace, actor, attempt, recoveryKey).recover(() =>
          db.prepare(`UPDATE stripe_web_apple_attempts SET state='cancelled'
            WHERE namespace=? AND account_id=? AND request_id=? COLLATE BINARY AND product_id=? AND state='dispatched'`)
            .run(namespace, actor.accountId, attempt.requestId, attempt.productId).changes === 1));
    },
    appleCancel(context, input) {
      return attemptWrite(context, input, (actor, attempt) => cancelApple(db, namespace, actor, attempt));
    },
    async catalog(context): Promise<WebCatalog> {
      const actor = Object.freeze({ ...context });
      const pending = catalogEligible(actor);
      if (pending?.session_id) return resumeCatalog(pending.price_id);
      try {
        if (!signingSecrets(config.stripe, ports).length) throw new DomainError(503, 'stripe_signing_secret_unavailable');
        const client = await connectStripe(config.stripe, ports);
        const available: WebCatalog['plans'][number][] = [];
        for (const plan of plans) {
          const price = await client.get('prices', config.stripe.prices[plan]);
          const entry = stripeCatalog[plan];
          if (price.active !== true || productForPrice(price, config.stripe) !== entry.productId) continue;
          available.push(offer(plan));
        }
        // Recheck after provider reads. A pending checkout can only resume its original plan.
        const current = catalogEligible(actor);
        if (current?.session_id) return resumeCatalog(current.price_id);
        const pendingPrice = current?.price_id;
        const offers = available.filter(item => pendingPrice === undefined || config.stripe.prices[item.plan] === pendingPrice);
        if (!offers.length) throw new DomainError(503, 'stripe_price_unavailable');
        return { environment: 'test', plans: offers, ...(pendingPrice === undefined ? {} : { resume: offers[0]!.plan }) };
      } catch (error) {
        if (error instanceof DomainError) throw error;
        throw new DomainError(503, 'stripe_catalog_unavailable');
      }
    },
    async checkout(context, input, key, verifyOffer) {
      const actor = authenticated(context);
      // Recovery must reach the durable reservation even while a session is pending.
      const { url } = await web.checkout(actor, input, key, verifyOffer);
      assertActor(actor);
      return { url };
    },
    async stripeWebhook(raw, signature): Promise<200 | 400 | 503> {
      try {
        serving();
        const result = await web.ingest(raw, signature);
        serving();
        return result.status === 'processed' ? 200 : result.status === 'rejected' ? 400 : 503;
      } catch { return 503; }
    },
    async sendStripeCancellations(stop) {
      serving();
      await web.sendCancellations(stop);
    },
    async appleNotification(body): ReturnType<AppleSandboxLifecycle['notification']> {
      try {
        serving();
        const result = await lifecycle.notification(body);
        serving();
        return result;
      } catch { return 503; }
    },
    async appleReconcile(context, body) {
      const actor = authenticated(context);
      const result = await lifecycle.reconcile(actor, body);
      assertActor(actor);
      return result;
    },
    async appleRestore(context) {
      const actor = authenticated(context);
      const result = await lifecycle.reconcileKnown(actor);
      assertActor(actor);
      return result;
    },
    async appleVerify(context, body, key) {
      const actor = authenticated(context);
      const request = parseAppleDeliveryRequest(body);
      if (!request) throw new DomainError(422, 'invalid_request');
      if (key !== undefined && key !== request.idempotencyKey) throw new DomainError(409, 'idempotency_mismatch');
      // Delivery and restore report an existing payment. Blocking them would lose
      // revocation evidence and strand a native transaction awaiting its receipt.
      const close = (proof: { accountId: string; productId: string; purchaseDateMs: number }) =>
        writer.lifecycle.withActiveWrite(actor, () => {
          writer.assertWithinWrite(actor);
          serving();
          // 'expired' is the non-granting terminal state. The verified receipt
          // separately distinguishes an early revocation from time expiry.
          return db.prepare(`UPDATE stripe_web_apple_attempts SET state='expired'
            WHERE namespace=? AND account_id=? AND product_id=? AND state='dispatched'
              AND dispatched_at_ms<=?`).run(namespace, proof.accountId, proof.productId, proof.purchaseDateMs).changes === 1;
        });
      const result = await apple.deliver(actor.accountId, request, actor,
        onUndeliveredExpiry(db, actor.accountId, config.apple.bundleId, request, close),
        onUndeliveredRevocation(db, actor.accountId, config.apple.bundleId, request, close));
      assertActor(actor);
      return result;
    },
    entitlements(context) {
      const actor = authenticated(context);
      return db.transaction(() => {
        const native = apple.entitlements(actor.accountId);
        const state = webChannel(db, config.stripe, web, actor);
        const grants: (AppleEntitlementGrant | WebGrant)[] = [...native.grants];
        if (state.grant) grants.push(state.grant);
        const active = [...new Set(grants.filter(grant => grant.active).map(grant => grant.entitlement))];
        const dualChannelConflict = !!state.grant && native.active.includes('form_plus');
        const applePurchaseAllowed = canReserveApple(actor, state);
        assertActor(actor);
        return { grants, active, applePurchaseAllowed, dualChannelConflict };
      })();
    },
  };
  return Object.freeze(host);
}
