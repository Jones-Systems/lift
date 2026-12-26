import { createHash } from 'node:crypto';
import type { Sqlite } from '../storage.js';
import type { AccountContext, LifecycleAdapter, LifecycleResult } from '../lifecycle/types.js';
import { DomainError } from '../errors.js';
import { assertActive, assertAccountActive, suppressionAuthority, withActiveWrite } from '../lifecycle/guards.js';
import { stripeApiVersion, stripeCatalog, stripeConfiguration, stripeCurrency, stripeNamespace, type StripeConfiguration } from './configuration.js';
import { startCheckout, type StripeCheckoutResult } from './requests.js';
import { currentReservation, expireReservation, reservationFor, type Reservation } from './recovery.js';
import { readSettlement, type SettlementSource } from './settlement.js';
import { connectStripe, signingSecrets, type StripeClient, type StripeTransport } from './transport.js';
import { verifyStripeSignature } from './signature.js';
import { StripeRejection, canonical, chargeFacts, disputeFacts, expiredSession, invalid, invoiceFacts, object, ref, reject, seconds, sessionFacts, subscriptionState,
  type ChargeFacts, type DisputeFacts, type Json, type SessionFacts, type SubscriptionState } from './evidence.js';

export type StripeOutcome = Readonly<{ status: 'processed' | 'pending' | 'rejected' | 'unknown' | 'unavailable'; code: string }>;
/** Platform-implemented guard. Webhooks have no session, so it is called with account identity alone. */
export type OtherChannel = 'none' | 'apple' | 'unknown';
export type OtherChannelGuard = (ctx: Readonly<Pick<AccountContext, 'accountId'>>) => OtherChannel;
export type StripePorts = StripeTransport & Readonly<{
  activeOtherChannel: OtherChannelGuard;
  clock?: () => number;
}>;
export type StripeObservation = Readonly<{
  status: 'observed' | 'pending' | 'rejected' | 'unavailable' | 'unknown';
  entitlement: Readonly<{ productId: string; active: boolean; effectiveExpiresAtMs: number | null }> | null;
  /** Highest applied Stripe event creation time in Unix seconds. Delivery order carries no authority. */
  evidence: Readonly<{ provider: 'Stripe'; environment: 'test'; subscriptionRef: string | null; eventHighWater: number | null; observedAtMs: number }>;
}>;
export type StripeConflictKind = 'binding' | 'linkage' | 'event_variant' | 'dispute_variant' | 'dual_channel_conflict';
export type StripeHeldConflict = Readonly<{ kind: StripeConflictKind; subscriptionRef: string | null; customerRef: string | null;
  eventRef: string | null; detectedAtMs: number; state: 'held' }>;

type Row = { namespace: string; subscription_id: string; account_id: string; customer_id: string; price_id: string; product_id: string | null;
  status: string; cancel_at_period_end: number; period_start: number; period_end: number; created_at: number; event_high_water: number | null;
  revision: number; revoked: number; suspended: number; suppressed: number };
type Cancellation = Row & { reason: 'revoked' | 'suppressed'; request: string; auth_user_id: string };
type Receipt = Readonly<{ eventId: string; type: string; created: number; digest: string }>;
type Facts = {
  subscriptionId: string; customerId: string; expectedRevision: number | null; linkageMismatch: boolean;
  bind?: SessionFacts; state?: SubscriptionState; refund?: ChargeFacts; historicalRefund?: true; disputeUnknown?: true; disputes?: readonly DisputeFacts[];
};
const types = new Set(['checkout.session.completed', 'checkout.session.expired', 'customer.subscription.created', 'customer.subscription.updated',
  'customer.subscription.deleted', 'invoice.paid', 'invoice.payment_failed', 'charge.refunded', 'charge.dispute.created', 'charge.dispute.closed']);
const outcome = (status: StripeOutcome['status'], code: string): StripeOutcome => Object.freeze({ status, code });
const order = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const failClosedKinds = "kind<>'dual_channel_conflict'";
const cancellationPasses = new WeakSet<Sqlite>();

export class StripeWebPurchases {
  readonly #config: StripeConfiguration;
  readonly #ns: string;
  readonly #ports: StripePorts;
  readonly #clock: () => number;
  #cancellationCursor = '';
  constructor(private readonly db: Sqlite, config: StripeConfiguration, ports: StripePorts) {
    this.#config = stripeConfiguration(config)!;
    this.#ns = stripeNamespace(this.#config);
    if (!ports || typeof ports.secret !== 'function'
      || typeof ports.activeOtherChannel !== 'function') throw new Error('stripe_ports_required');
    this.#ports = Object.freeze({ ...ports }); this.#clock = ports.clock ?? Date.now;
    if (db.pragma('foreign_keys', { simple: true }) !== 1 || db.pragma('synchronous', { simple: true }) !== 2) throw new Error('stripe_storage_unqualified');
  }

  // ---- storage reads (namespace-scoped) ----
  #row(subscriptionId: string): Row | undefined {
    return this.db.prepare('SELECT * FROM stripe_web_subscriptions WHERE namespace=? AND subscription_id=?').get(this.#ns, subscriptionId) as Row | undefined;
  }
  #rows(accountId: string): Row[] {
    return this.db.prepare('SELECT * FROM stripe_web_subscriptions WHERE namespace=? AND account_id=? ORDER BY subscription_id').all(this.#ns, accountId) as Row[];
  }
  #customer(customerId: string) {
    return this.db.prepare('SELECT account_id FROM stripe_web_customers WHERE namespace=? AND customer_id=?').get(this.#ns, customerId) as { account_id: string } | undefined;
  }
  #heldFailClosed(accountId: string): boolean {
    return !!this.db.prepare(`SELECT 1 FROM stripe_web_conflicts WHERE namespace=? AND account_id=? AND ${failClosedKinds}`).get(this.#ns, accountId);
  }
  #suppressed(accountId: string): boolean {
    try { assertAccountActive(this.db, accountId); return false; }
    catch (error) { if (error instanceof DomainError && error.code === 'account_disabled') return true; throw error; }
  }
  #active(row: Row, now: number): boolean {
    return row.product_id !== null && row.status === 'active' && !row.revoked && !row.suspended && !row.suppressed && row.period_start * 1000 <= now && row.period_end * 1000 > now;
  }

  #authorize(actor: AccountContext, purpose: 'read' | 'sale') {
    assertActive(this.db, actor);
    if (this.#rows(actor.accountId).some(row => !['canceled', 'incomplete_expired'].includes(row.status)))
      throw new DomainError(409, 'already_subscribed_stripe');
    if (this.#heldFailClosed(actor.accountId)) throw new DomainError(409, 'stripe_conflict_held');
    if (purpose === 'read') return;
    let channel: OtherChannel;
    try { channel = this.#ports.activeOtherChannel(actor); } catch { channel = 'unknown'; }
    if (channel === 'apple') throw new DomainError(409, 'already_subscribed_other_channel',
      'Manage your membership in the App Store.', { hint: 'manage_in_app_store' });
    if (channel !== 'none') throw new DomainError(503, 'stripe_other_channel_unknown');
  }

  /**
   * { plan } starts or retries a keyed checkout. { plan, resume: true } can supply a fresh key
   * and selects only the account's matching pending reservation. A closed checkout requires a
   * separate explicit start. A verified paid Session can settle here after a lost webhook.
   * Callers read access separately. A hosted URL or redirect never proves payment.
   */
  checkout(actor: AccountContext, input: unknown, requestKey: string | undefined, verifyOffer?: () => void): Promise<StripeCheckoutResult> {
    const context = Object.freeze({ ...actor });
    return startCheckout(this.db, this.#config, this.#ports, context, input, requestKey, purpose => this.#authorize(context, purpose), this.#clock,
      (client, row, session) => this.#recover(context, client, row, session, verifyOffer), verifyOffer);
  }

  async #recover(actor: AccountContext, client: StripeClient, row: Reservation, session: Json, verifyOffer?: () => void): Promise<void> {
    const bind = sessionFacts(session);
    const { subscriptionId, customerId } = bind;
    const expectedRevision = this.#row(subscriptionId)?.revision ?? null;
    const billing = await readSettlement(client, this.#config, subscriptionId, customerId,
      { kind: 'recovery', session, invoiceId: bind.invoiceId });
    if (this.db.inTransaction) throw new DomainError(503, 'stripe_checkout_unavailable');
    const result = withActiveWrite(this.db, actor, () => {
      this.#authorize(actor, 'read');
      verifyOffer?.();
      const current = currentReservation(this.db, this.#ns, row);
      const { state } = billing;
      if (current.session_id !== bind.sessionId || current.binding_id !== bind.bindingId || current.account_id !== bind.accountId
        || current.expires_at !== bind.expiresAt || current.price_id !== state.priceId || billing.linkageMismatch) return invalid();
      const now = this.#clock();
      if (!Number.isSafeInteger(now) || state.created > bind.expiresAt) return invalid();
      // A paid subscription can already be canceled at the first read. Bind that terminal
      // state even after its service period ends, without ever publishing active access.
      // An unpaid first payment that expired is terminal too, so it must not hold the reservation.
      const expired = state.status === 'incomplete_expired' && session.payment_status === 'unpaid';
      if (!state.productId || state.periodStart * 1000 > now
        || (state.status !== 'canceled' && !expired && (state.status !== 'active' || state.periodEnd * 1000 <= now)))
        throw new DomainError(409, 'stripe_checkout_pending');
      return this.#apply({ ...billing, bind, subscriptionId, customerId, expectedRevision });
    });
    // Return errors only after any binding conflict has committed.
    if (result.status !== 'processed') throw new DomainError(409, 'stripe_checkout_pending');
  }

  // ---- webhook ingestion ----
  async ingest(raw: Uint8Array, signature: string | undefined): Promise<StripeOutcome> {
    try {
      const secrets = signingSecrets(this.#config, this.#ports);
      if (!secrets.length) return outcome('unavailable', 'stripe_signing_secret_unavailable');
      if (!verifyStripeSignature(raw, signature ?? '', secrets, Math.floor(this.#clock() / 1000))) return outcome('rejected', 'stripe_signature_invalid');
    } catch { return outcome('unknown', 'stripe_ingress_unknown'); }
    let receipt: Receipt, payload: Json;
    try {
      const event = object(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)));
      const eventId = ref(event.id, 'evt'), created = seconds(event.created), type = event.type;
      if (event.object !== 'event' || event.livemode !== this.#config.livemode || event.api_version !== stripeApiVersion || event.account !== undefined
        || event.context !== undefined || typeof type !== 'string' || !types.has(type)) return outcome('rejected', 'stripe_event_unsupported');
      payload = object(object(event.data).object);
      if (payload.livemode !== false) return outcome('rejected', 'stripe_event_unsupported');
      // Dedupe is by event ID; envelope fields (pending_webhooks, request) may differ on redelivery. The fact digest
      // covers only the event's immutable facts so a conflicting variant of the same event can be held.
      const digest = createHash('sha256').update(canonical([type, created, event.livemode, event.api_version, event.data])).digest('hex');
      receipt = Object.freeze({ eventId, type, created, digest });
    } catch { return outcome('rejected', 'stripe_event_invalid'); }
    try {
      const replay = this.db.transaction(() => this.#receipt(receipt, this.#clock())).immediate();
      if (replay) return replay;
    } catch { return outcome('unknown', 'stripe_ingress_unknown'); }
    try {
      if (receipt.type === 'checkout.session.expired') return this.#expire(receipt, payload);
      const facts = await this.#eventFacts(receipt.type, payload);
      if ('status' in facts) return facts;
      return this.db.transaction(() => this.#apply(facts, receipt)).immediate();
    } catch (error) {
      return error instanceof StripeRejection ? outcome('rejected', error.code) : outcome('unknown', 'stripe_processing_unknown');
    }
  }

  #expire(receipt: Receipt, payload: Json): StripeOutcome {
    const session = expiredSession(payload);
    return this.db.transaction(() => {
      const replay = this.#receipt(receipt, this.#clock());
      if (replay) return replay;
      expireReservation(this.db, this.#ns, session);
      this.#record(receipt, session.accountId, null, 'processed', 'stripe_checkout_expired');
      return outcome('processed', 'stripe_checkout_expired');
    }).immediate();
  }

  // Event times have second precision and delivery can be reordered. Compare a local revision after fetching current state.
  async #eventFacts(kind: string, p: Json): Promise<Facts | StripeOutcome> {
    const client = await connectStripe(this.#config, this.#ports);
    let facts: Facts;
    let source: SettlementSource | undefined;
    if (kind === 'checkout.session.completed') {
      const bind = sessionFacts(p);
      if (!reservationFor(this.db, this.#ns, bind)) return reject('stripe_checkout_unbound');
      facts = { subscriptionId: bind.subscriptionId, customerId: bind.customerId, bind, linkageMismatch: false,
        expectedRevision: this.#row(bind.subscriptionId)?.revision ?? null };
      const session = await client.get('checkout/sessions', bind.sessionId);
      const current = sessionFacts(session);
      if (canonical(current) !== canonical(bind)) return reject('stripe_checkout_linkage_mismatch');
      source = { kind: 'checkout', session, invoiceId: current.invoiceId };
    } else {
      let subscriptionId: string, customerId: string, mismatch = false, refund: ChargeFacts | undefined, dispute: DisputeFacts | undefined;
      if (kind.startsWith('customer.subscription.')) {
        if (p.object !== 'subscription') return reject('stripe_subscription_invalid');
        subscriptionId = ref(p.id, 'sub');
        customerId = ref(p.customer, 'cus');
      } else if (kind.startsWith('invoice.')) {
        const invoice = invoiceFacts(p, this.#config);
        if (!invoice.subscriptionId) return reject('stripe_invoice_not_subscription');
        subscriptionId = invoice.subscriptionId;
        customerId = invoice.customerId;
      } else {
        let charge: ChargeFacts;
        if (kind === 'charge.refunded') charge = refund = chargeFacts(p, this.#config);
        else {
          dispute = disputeFacts(p, this.#config);
          if ((kind === 'charge.dispute.created') !== (dispute.status === 'open')) return reject('stripe_dispute_status_unsupported');
          charge = chargeFacts(await client.get('charges', dispute.chargeId), this.#config);
        }
        if (!charge.invoiceId) return reject('stripe_charge_not_subscription');
        const rawInvoice = await client.get('invoices', charge.invoiceId);
        const invoice = invoiceFacts(rawInvoice, this.#config);
        if (refund?.fullyRefunded) source = { kind: 'refund', charge: refund, invoice: rawInvoice };
        if (!invoice.subscriptionId) return reject('stripe_charge_not_subscription');
        subscriptionId = invoice.subscriptionId;
        customerId = charge.customerId;
        mismatch = invoice.customerId !== customerId || invoice.chargeId !== charge.chargeId;
      }
      const current = this.#row(subscriptionId);
      if (!current) return outcome('pending', 'stripe_binding_pending');
      facts = { subscriptionId, customerId, expectedRevision: current.revision, linkageMismatch: mismatch };
      if (refund && !refund.fullyRefunded) return { ...facts, refund };
      if (dispute) facts.disputes = [dispute];
      if (mismatch || (dispute && dispute.status !== 'won')) return facts;
      if (dispute) source = { kind: 'dispute', chargeId: dispute.chargeId, wonId: p.status === 'won' ? dispute.disputeId : null };
    }
    return { ...facts, ...await readSettlement(client, this.#config, facts.subscriptionId, facts.customerId, source) };
  }

  #appleActive(accountId: string): boolean {
    try { return this.#ports.activeOtherChannel(Object.freeze({ accountId })) === 'apple'; }
    catch { return false; }
  }
  /** Must run inside a write transaction. Returns the replay outcome for a known event ID, holding conflicting variants. */
  #receipt(receipt: Receipt, now: number): StripeOutcome | null {
    const prior = this.db.prepare('SELECT * FROM stripe_web_events WHERE namespace=? AND event_id=?').get(this.#ns, receipt.eventId) as
      { account_id: string; subscription_id: string | null; digest: string; state: string; code: string } | undefined;
    if (!prior) return null;
    if (prior.digest === receipt.digest)
      return prior.state === 'processed' ? outcome('processed', 'stripe_event_replay') : outcome('rejected', prior.state === 'held' ? 'stripe_conflict_held' : prior.code);
    this.#hold(prior.account_id, 'event_variant', 'event:' + receipt.eventId, prior.subscription_id, null, receipt.eventId, now);
    if (prior.state !== 'held') this.db.prepare("UPDATE stripe_web_events SET state='held',code='stripe_event_variant_held' WHERE namespace=? AND event_id=?")
      .run(this.#ns, receipt.eventId);
    return outcome('rejected', 'stripe_event_variant_held');
  }
  #hold(accountId: string, kind: StripeConflictKind, key: string, subscriptionId: string | null, customerId: string | null, eventId: string | null, now: number) {
    this.db.prepare('INSERT INTO stripe_web_conflicts VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING')
      .run(this.#ns, key, accountId, kind, subscriptionId, customerId, eventId, now, 'held');
    // Fence in-flight refreshes of the held subscription.
    if (subscriptionId) this.db.prepare('UPDATE stripe_web_subscriptions SET revision=revision+1 WHERE namespace=? AND subscription_id=? AND account_id=?')
      .run(this.#ns, subscriptionId, accountId);
  }
  #record(receipt: Receipt, accountId: string, subscriptionId: string | null, state: 'processed' | 'rejected' | 'held', code: string) {
    this.db.prepare('INSERT INTO stripe_web_events VALUES(?,?,?,?,?,?,?,?,?)')
      .run(this.#ns, receipt.eventId, accountId, subscriptionId, receipt.type, receipt.created, receipt.digest, state, code);
  }
  #cancel(row: Row, reason: 'revoked' | 'suppressed') {
    const request = { subscription: row.subscription_id, environment: 'test' };
    this.db.prepare("INSERT INTO stripe_web_cancellations VALUES(?,?,?,?,?,'pending_external',?) ON CONFLICT DO NOTHING")
      .run(this.#ns, row.subscription_id, row.account_id, row.customer_id, reason, JSON.stringify(request));
  }
  #markCancellationConfirmed(subscriptionId: string): void {
    this.db.prepare("UPDATE stripe_web_cancellations SET state='canceled' WHERE namespace=? AND subscription_id=? AND state<>'canceled'")
      .run(this.#ns, subscriptionId);
  }

  // The runtime owner holds the exclusive database lock. Also serialize passes across
  // service instances on that connection, including retries of already-unknown rows.
  async sendCancellations(stop?: AbortSignal): Promise<void> {
    if (this.db.inTransaction || cancellationPasses.has(this.db)) return;
    cancellationPasses.add(this.db);
    try {
      // Advance past unresolved rows so one outage or conflict cannot starve later accounts.
      const limit = 25;
      const ids = this.db.prepare(`SELECT subscription_id FROM stripe_web_cancellations
        WHERE namespace=? AND state<>'canceled' AND subscription_id>? ORDER BY subscription_id LIMIT ?`)
        .pluck().all(this.#ns, this.#cancellationCursor, limit) as string[];
      for (const id of ids) {
        if (stop?.aborted || !this.db.open || this.db.inTransaction) return;
        this.#cancellationCursor = id;
        await this.#sendCancellation(id, stop);
      }
      if (ids.length < limit) this.#cancellationCursor = '';
    } finally { cancellationPasses.delete(this.db); }
  }

  #cancellation(id: string): Cancellation | undefined {
    return this.db.prepare(`SELECT s.*,c.reason,c.request,f.auth_user_id FROM stripe_web_cancellations c
      JOIN stripe_web_subscriptions s USING(namespace,subscription_id,account_id,customer_id)
      JOIN form_accounts f ON f.id=c.account_id
      WHERE c.namespace=? AND c.subscription_id=? AND c.state<>'canceled'`).get(this.#ns, id) as Cancellation | undefined;
  }

  #canCancel(row: Cancellation): boolean {
    // Suppression is an independent reason even when a later dispute put revocation on hold.
    if (row.suppressed) {
      const record = suppressionAuthority(this.db).lookup(row.account_id);
      return record?.accountId === row.account_id && record.authUserId === row.auth_user_id;
    }
    return row.reason === 'revoked' && !!row.revoked && !this.db.prepare(`SELECT 1 FROM stripe_web_conflicts
      WHERE namespace=? AND account_id=? AND ${failClosedKinds} AND (subscription_id=? OR subscription_id IS NULL)`)
      .get(this.#ns, row.account_id, row.subscription_id);
  }

  // Before an irreversible DELETE, a refund must cover the period now being billed, or have been
  // recorded before that period began. Otherwise a stale read may have blamed a paid renewal for it.
  // Checkout recovery revokes without an event, but only inside the refunded period, so that one stands.
  async #revocationApplies(client: StripeClient, row: Cancellation, remote: SubscriptionState): Promise<boolean> {
    if (row.suppressed || this.db.prepare("SELECT 1 FROM stripe_web_disputes WHERE namespace=? AND subscription_id=? AND status='lost'")
      .get(this.#ns, row.subscription_id)) return true;
    const recorded = this.db.prepare("SELECT min(created) FROM stripe_web_events WHERE namespace=? AND subscription_id=? AND code='stripe_revoked'")
      .pluck().get(this.#ns, row.subscription_id) as number | null;
    if (recorded === null || recorded < remote.periodStart) return true;
    if (!remote.latestInvoice) return false;
    const invoice = invoiceFacts(await client.get('invoices', remote.latestInvoice), this.#config);
    if (!invoice.chargeId || invoice.customerId !== row.customer_id || invoice.subscriptionId !== row.subscription_id) return false;
    const charge = chargeFacts(await client.get('charges', invoice.chargeId), this.#config);
    return charge.fullyRefunded && charge.customerId === row.customer_id && charge.invoiceId === invoice.invoiceId;
  }

  async #sendCancellation(id: string, stop?: AbortSignal): Promise<void> {
    const row = this.#cancellation(id);
    if (!row) return;
    // Commit uncertainty before any network I/O. A crash, timeout or invalid reply
    // must leave the next pass with a read to perform, never a blind DELETE.
    this.db.prepare(`UPDATE stripe_web_cancellations SET state='unknown'
      WHERE namespace=? AND subscription_id=? AND state='pending_external'`).run(this.#ns, id);
    try {
      const request = object(JSON.parse(row.request));
      if (request.environment !== 'test' || request.subscription !== ref(id, 'sub')) return;
      const client = await connectStripe(this.#config, this.#ports, stop);
      const remote = subscriptionState(await client.get('subscriptions', id), this.#config);
      if (remote.customerId !== row.customer_id || remote.created !== row.created_at) return;
      // Nothing is left to cancel once a first payment has expired. Keep that status, not a cancellation.
      const expired = remote.status === 'incomplete_expired' && ['incomplete', 'incomplete_expired'].includes(row.status);
      if (remote.status !== 'canceled' && !expired) {
        if (remote.status === 'incomplete_expired' || ['canceled', 'incomplete_expired'].includes(row.status)
          || !remote.productId || remote.priceId !== row.price_id) return;
        if (!await this.#revocationApplies(client, row, remote)) return;
        // Webhooks and suppression may have committed while the provider read was in flight.
        const current = this.#cancellation(id);
        if (this.db.inTransaction || current?.revision !== row.revision || !this.#canCancel(current)) return;
        const reply = await client.cancelSubscription(id);
        if (reply.object !== 'subscription' || reply.livemode !== false || reply.id !== id
          || reply.customer !== row.customer_id || reply.created !== row.created_at || reply.status !== 'canceled') return;
      }
      if (stop?.aborted || this.db.inTransaction) return;
      this.db.transaction(() => {
        if (this.#cancellation(id)?.revision !== row.revision) return;
        this.db.prepare(`UPDATE stripe_web_subscriptions SET status=?,cancel_at_period_end=0,revision=revision+1
          WHERE namespace=? AND subscription_id=?`).run(expired ? 'incomplete_expired' : 'canceled', this.#ns, id);
        this.#markCancellationConfirmed(id);
      }).immediate();
    } catch { /* Leave unknown for authenticated readback on the next pass. */ }
  }

  /** Must run inside a write transaction. Conflicts are checked before any state write so a hold commits alone.
   * Authenticated recovery has no event receipt and must never advance the webhook high-water mark. */
  #apply(facts: Facts, receipt?: Receipt): StripeOutcome {
    const now = this.#clock(), sub = facts.subscriptionId, eventId = receipt?.eventId ?? null;
    const replay = receipt && this.#receipt(receipt, now);
    if (replay) return replay;
    const current = this.#row(sub);
    if ((current?.revision ?? null) !== facts.expectedRevision) return outcome('pending', 'stripe_concurrent_refresh');
    const held = (accountId: string, kind: StripeConflictKind, key: string, subscriptionId: string | null, customerId: string | null, code: string): StripeOutcome => {
      this.#hold(accountId, kind, key, subscriptionId, customerId, eventId, now);
      if (receipt) this.#record(receipt, accountId, subscriptionId, 'held', code);
      return outcome('rejected', code);
    };
    const reservation = facts.bind && reservationFor(this.db, this.#ns, facts.bind);
    if (facts.bind && (!reservation || reservation.state === 'expired'
      || (reservation.subscription_id !== null && reservation.subscription_id !== sub)))
      return outcome('rejected', 'stripe_checkout_unbound');
    // An active subscription whose period has ended is a stale read. The refunded charge may precede a paid renewal.
    // The event's own time also counts, since this server's clock can run behind Stripe's.
    if (facts.refund?.fullyRefunded && facts.state?.status === 'active'
      && (!Number.isSafeInteger(now) || facts.state.periodEnd * 1000 <= now || (receipt && receipt.created >= facts.state.periodEnd)))
      return outcome('pending', 'stripe_refund_period_unknown');
    let accountId: string;
    if (current) {
      accountId = current.account_id;
      if (facts.bind && (facts.bind.accountId !== accountId || reservation?.subscription_id !== sub)) return held(accountId, 'binding', 'binding:subscription:' + sub, sub, null, 'stripe_binding_conflict');
      if (facts.linkageMismatch || facts.customerId !== current.customer_id || facts.state && facts.state.customerId !== current.customer_id)
        return held(accountId, 'linkage', 'linkage:' + sub, sub, current.customer_id, 'stripe_linkage_conflict');
      // Creation time is immutable and a period never moves back. A snapshot that disagrees must not
      // change state or use up the event, or it could roll a verified renewal back into an old period.
      if (facts.state && (facts.state.created !== current.created_at || facts.state.periodStart < current.period_start))
        return outcome('pending', facts.historicalRefund || facts.refund?.fullyRefunded ? 'stripe_refund_period_unknown' : 'stripe_subscription_unverified');
      if (facts.historicalRefund && facts.state
        && (!Number.isSafeInteger(now) || facts.state.periodStart * 1000 > now || facts.state.periodEnd * 1000 <= now))
        return outcome('pending', 'stripe_refund_period_unknown');
    } else {
      if (!facts.bind || !facts.state) return outcome('pending', 'stripe_binding_pending');
      const owner = this.#customer(facts.bind.customerId);
      // Reuse for another account is held, never rebound; the attempted account's identity is not stored in the owner's partition.
      if (owner && owner.account_id !== facts.bind.accountId)
        return held(owner.account_id, 'binding', 'binding:customer:' + facts.bind.customerId, null, facts.bind.customerId, 'stripe_binding_conflict');
      if (facts.linkageMismatch) return outcome('rejected', 'stripe_checkout_linkage_mismatch');
      if (!this.db.prepare('SELECT 1 FROM form_accounts WHERE id=?').get(facts.bind.accountId)) return outcome('rejected', 'stripe_account_unknown');
      accountId = facts.bind.accountId;
      if (!owner) this.db.prepare('INSERT INTO stripe_web_customers VALUES(?,?,?,?)').run(this.#ns, facts.bind.customerId, accountId, facts.bind.sessionId);
    }
    if (current && facts.state && ['canceled', 'incomplete_expired'].includes(current.status)
      && current.status !== facts.state.status)
      return held(accountId, 'linkage', 'terminal:' + sub, sub, current.customer_id, 'stripe_terminal_conflict');
    const disputes = facts.disputes ?? [];
    const priorDispute = (id: string) => this.db.prepare('SELECT * FROM stripe_web_disputes WHERE namespace=? AND dispute_id=?').get(this.#ns, id) as
      { account_id: string; subscription_id: string; charge_id: string; status: 'open' | 'won' | 'lost' } | undefined;
    for (const dispute of disputes) {
      const prior = priorDispute(dispute.disputeId);
      if (prior && (prior.account_id !== accountId || prior.subscription_id !== sub || prior.charge_id !== dispute.chargeId))
        return held(accountId, 'linkage', 'linkage:' + sub, sub, null, 'stripe_linkage_conflict');
      if (prior && prior.status !== 'open' && dispute.status !== 'open' && dispute.status !== prior.status)
        return held(accountId, 'dispute_variant', 'dispute:' + dispute.disputeId, sub, null, 'stripe_dispute_variant_held');
    }
    const state = facts.state;
    if (!current) {
      const s = state!;
      this.db.prepare('INSERT INTO stripe_web_subscriptions VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,0,0,0)').run(this.#ns, sub, accountId, s.customerId, s.priceId,
        s.productId, s.status, Number(s.cancelAtPeriodEnd), s.periodStart, s.periodEnd, s.created, facts.disputeUnknown ? null : receipt?.created ?? null);
    } else if (state) {
      this.db.prepare(`UPDATE stripe_web_subscriptions SET price_id=?,product_id=?,status=?,cancel_at_period_end=?,period_start=?,period_end=?,
        revision=revision+1 WHERE namespace=? AND subscription_id=?`).run(state.priceId, state.productId, state.status, Number(state.cancelAtPeriodEnd),
        state.periodStart, state.periodEnd, this.#ns, sub);
    }
    if (facts.bind && reservation?.state === 'pending') {
      this.db.prepare(`UPDATE stripe_web_checkouts SET state='completed',session_id=?,subscription_id=?
        WHERE namespace=? AND binding_id=?`).run(facts.bind.sessionId, sub, this.#ns, facts.bind.bindingId);
      if (state?.priceId !== reservation.price_id)
        this.#hold(accountId, 'linkage', 'price:' + sub, sub, facts.customerId, eventId, now);
    }
    let revoke = facts.refund?.fullyRefunded === true, won = false, opened = false;
    for (const dispute of facts.disputeUnknown ? [] : disputes) {
      const prior = priorDispute(dispute.disputeId);
      if (!prior) this.db.prepare('INSERT INTO stripe_web_disputes VALUES(?,?,?,?,?,?)').run(this.#ns, dispute.disputeId, accountId, sub, dispute.chargeId, dispute.status);
      else if (prior.status === 'open' && dispute.status !== 'open')
        this.db.prepare('UPDATE stripe_web_disputes SET status=? WHERE namespace=? AND dispute_id=?').run(dispute.status, this.#ns, dispute.disputeId);
      if (dispute.status === 'lost' || prior?.status === 'lost') revoke = true;
      if (dispute.status === 'won' && prior?.status === 'open') won = true;
      if (dispute.status === 'open' && !prior) opened = true;
    }
    const suppressed = this.#suppressed(accountId);
    const before = this.#row(sub)!;
    const open = !!this.db.prepare("SELECT 1 FROM stripe_web_disputes WHERE namespace=? AND subscription_id=? AND status='open'").get(this.#ns, sub);
    const highWater = receipt && !facts.disputeUnknown ? Math.max(before.event_high_water ?? receipt.created, receipt.created) : before.event_high_water;
    this.db.prepare(`UPDATE stripe_web_subscriptions SET suspended=?,revoked=max(revoked,?),suppressed=max(suppressed,?),event_high_water=?,
      revision=revision+1 WHERE namespace=? AND subscription_id=?`).run(Number(open), Number(revoke), Number(suppressed), highWater, this.#ns, sub);
    const row = this.#row(sub)!;
    if (revoke) this.#cancel(row, 'revoked');
    if (suppressed) this.#cancel(row, 'suppressed');
    if (state?.status === 'canceled') this.#markCancellationConfirmed(sub);
    // Access is withheld above. Leave the event unrecorded so its redelivery reads the dispute again.
    if (facts.disputeUnknown && receipt) return outcome('pending', 'stripe_dispute_unknown');
    // Apple uncertainty blocks a new purchase, but does not discard facts about a completed Stripe payment.
    const active = this.#active(row, now);
    const dual = active && this.#appleActive(accountId);
    if (dual) this.#hold(accountId, 'dual_channel_conflict', 'dual:' + sub, sub, null, eventId, now);
    const result = outcome('processed', dual ? 'stripe_dual_channel_conflict_held'
      : suppressed ? 'stripe_recorded_suppressed' : revoke ? 'stripe_revoked' : won && active ? 'stripe_restored' : opened ? 'stripe_suspended'
      : facts.historicalRefund ? 'stripe_historical_refund' : facts.refund ? 'stripe_partial_refund_not_revoked' : 'stripe_event_applied');
    if (receipt) this.#record(receipt, accountId, sub, 'processed', result.code);
    return result;
  }

  // ---- Platform seam: pure, non-granting observation ----
  observe(ctx: AccountContext): StripeObservation {
    const observedAtMs = this.#clock();
    const evidence = (row?: Row) => Object.freeze({ provider: 'Stripe' as const, environment: 'test' as const,
      subscriptionRef: row?.subscription_id ?? null, eventHighWater: row?.event_high_water ?? null, observedAtMs });
    const result = (status: StripeObservation['status'], row?: Row, entitlement: StripeObservation['entitlement'] = null): StripeObservation =>
      Object.freeze({ status, entitlement, evidence: evidence(row) });
    try {
      try { assertActive(this.db, ctx); }
      catch (error) { if (error instanceof DomainError) return result(error.status === 401 ? 'rejected' : 'unavailable'); throw error; }
      const rank = (row: Row) => this.#active(row, observedAtMs) ? 0 : row.suspended && !row.revoked ? 1 : 2;
      const rows = this.#rows(ctx.accountId).sort((a, b) => rank(a) - rank(b) || b.period_end - a.period_end || order(a.subscription_id, b.subscription_id));
      const primary = rows[0];
      if (this.#heldFailClosed(ctx.accountId)) return result('rejected', primary);
      if (!primary) return result('observed');
      if (rank(primary) === 1) return result('pending', primary);
      const active = this.#active(primary, observedAtMs);
      return result('observed', primary, primary.product_id === null ? null
        : Object.freeze({ productId: primary.product_id, active, effectiveExpiresAtMs: active ? primary.period_end * 1000 : null }));
    } catch { return result('unknown'); }
  }
  heldConflicts(ctx: AccountContext): readonly StripeHeldConflict[] {
    assertActive(this.db, ctx);
    return (this.db.prepare('SELECT * FROM stripe_web_conflicts WHERE namespace=? AND account_id=? ORDER BY conflict_key').all(this.#ns, ctx.accountId) as
      { kind: StripeConflictKind; subscription_id: string | null; customer_id: string | null; event_id: string | null; detected_at_ms: number }[])
      .map(row => Object.freeze({ kind: row.kind, subscriptionRef: row.subscription_id, customerRef: row.customer_id, eventRef: row.event_id,
        detectedAtMs: row.detected_at_ms, state: 'held' as const }));
  }
  // ---- lifecycle: Stripe billing references; Platform owns whole-account closure ----
  lifecycle(): LifecycleAdapter {
    const category = 'stripe-billing', ns = this.#ns, db = this.db;
    const count = (accountId: string) => (db.prepare(`SELECT (SELECT count(*) FROM stripe_web_customers WHERE namespace=? AND account_id=?)
      + (SELECT count(*) FROM stripe_web_subscriptions WHERE namespace=? AND account_id=?)
      + (SELECT count(*) FROM stripe_web_checkouts WHERE namespace=? AND account_id=?) AS n`).get(ns, accountId, ns, accountId, ns, accountId) as { n: number }).n;
    const suppression = (accountId: string, epoch: number | null): LifecycleResult | null => {
      const record = suppressionAuthority(db).lookup(accountId);
      return !record || epoch !== null && record.epoch !== epoch ? { status: 'pending', reason: 'suppression_required' } : null;
    };
    const verify = (accountId: string): LifecycleResult => {
      const open = db.prepare(`SELECT count(*) n FROM stripe_web_subscriptions s WHERE namespace=? AND account_id=? AND (suppressed=0
        OR NOT EXISTS(SELECT 1 FROM stripe_web_cancellations c WHERE c.namespace=s.namespace AND c.subscription_id=s.subscription_id))`).get(ns, accountId) as { n: number };
      return open.n ? { status: 'pending', reason: 'stripe_suppression_incomplete', count: open.n } : { status: 'complete' };
    };
    const adapter: LifecycleAdapter = {
      category,
      inventory: (actor: AccountContext) => {
        assertActive(db, actor);
        const n = count(actor.accountId);
        return n ? { category, status: 'retained', reason: 'stripe_billing_records_retained', count: n } : { category, status: 'complete', count: 0 };
      },
      export: (actor: AccountContext, snapshot) => {
        assertActive(db, actor);
        const now = this.#clock();
        const amount = (productId: string | null) => Object.values(stripeCatalog).find(p => p.productId === productId)?.amount ?? null;
        snapshot.append(category, Object.freeze({
          subscriptions: this.#rows(actor.accountId).map(row => ({ subscriptionRef: row.subscription_id, customerRef: row.customer_id, priceRef: row.price_id,
            productId: row.product_id, status: row.status, access: row.revoked ? 'revoked' : row.suspended ? 'suspended' : this.#active(row, now) ? 'active' : 'inactive',
            cancelAtPeriodEnd: row.cancel_at_period_end === 1, periodStartMs: row.period_start * 1000, periodEndMs: row.period_end * 1000,
            createdAtMs: row.created_at * 1000, amountMinor: amount(row.product_id), currency: stripeCurrency })),
          cancellations: (db.prepare('SELECT subscription_id AS subscriptionRef,reason,state FROM stripe_web_cancellations WHERE namespace=? AND account_id=? ORDER BY subscription_id')
            .all(ns, actor.accountId)),
          disputes: (db.prepare('SELECT dispute_id AS disputeRef,subscription_id AS subscriptionRef,charge_id AS chargeRef,status FROM stripe_web_disputes WHERE namespace=? AND account_id=? ORDER BY dispute_id')
            .all(ns, actor.accountId)),
        }));
        return { category, status: 'complete' };
      },
      suppress: (accountId: string, epoch: number) => db.transaction((): LifecycleResult => {
        const missing = suppression(accountId, epoch);
        if (missing) return missing;
        const rows = this.#rows(accountId);
        for (const row of rows) {
          if (!row.suppressed) db.prepare('UPDATE stripe_web_subscriptions SET suppressed=1,revision=revision+1 WHERE namespace=? AND subscription_id=?').run(ns, row.subscription_id);
          this.#cancel(row, 'suppressed');
        }
        return { status: 'complete', count: rows.length };
      }).immediate(),
      verifySuppressed: (accountId: string, epoch: number) => suppression(accountId, epoch) ?? verify(accountId),
      purge: (_requestId: string, accountId: string): LifecycleResult => {
        const missing = suppression(accountId, null);
        if (missing) return { status: 'pending', reason: 'suppression_required_before_purge' };
        if (verify(accountId).status !== 'complete') return { status: 'pending', reason: 'stripe_suppression_incomplete' };
        // Local billing records are retained; deleting the Stripe Customer is external work this module never performs.
        const remaining = count(accountId);
        return remaining ? { status: 'pending', reason: 'pending_external', count: remaining } : { status: 'complete', count: 0 };
      },
    };
    return Object.freeze(adapter);
  }
}
