import { createHash, randomBytes } from 'node:crypto';
import { DomainError } from '../errors.js';
import { withActiveWrite } from '../lifecycle/guards.js';
import type { AccountContext } from '../lifecycle/types.js';
import { accountUuid } from '../purchases/configuration.js';
import type { Sqlite } from '../storage.js';
import { stripeCatalog, stripeCurrency, stripeNamespace, type Plan, type StripeConfiguration } from './configuration.js';
import { expiredSession, invalid, productForPrice, sessionIdentity, type Json } from './evidence.js';
import { currentReservation, expireReservation, selectReservation, type Reservation } from './recovery.js';
import { connectStripe, signingSecrets, type StripeClient, type StripeTransport } from './transport.js';

export type StripeCheckoutResult = Readonly<{ url: string; expiresAt: number; environment: 'test' }>;
const digest = (parts: readonly string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const lifetimeSeconds = 3600;

// Stripe v1 can replay the first response, including a 500. Keep the original absolute expiry and key.
// Missing Session IDs at the deadline, persistent errors and configuration drift still need reconciliation.
// Never infer non-creation from time, a later rejection or a missing event. Retain the original row.
function requireReplayWindow(row: Reservation, now: number) {
  if (!Number.isSafeInteger(now) || now < 0) return invalid();
  if (now < (row.expires_at - lifetimeSeconds) * 1000 || now >= row.expires_at * 1000)
    throw new DomainError(409, 'stripe_checkout_pending');
}

function checkoutBody(row: Reservation, config: StripeConfiguration) {
  return new URLSearchParams({
    mode: 'subscription', currency: stripeCurrency, client_reference_id: row.account_id,
    'metadata[form_request_id]': row.binding_id, 'payment_method_types[0]': 'card',
    'line_items[0][price]': row.price_id, 'line_items[0][quantity]': '1', expires_at: String(row.expires_at),
    success_url: config.successUrl, cancel_url: config.cancelUrl,
  });
}

export async function startCheckout(db: Sqlite, config: StripeConfiguration, ports: StripeTransport,
  actor: AccountContext, input: unknown, requestKey: string | undefined, authorize: (purpose: 'read' | 'sale') => void, now: () => number,
  settle: (client: StripeClient, row: Reservation, session: Json) => Promise<void>, verifyOffer?: () => void
): Promise<StripeCheckoutResult> {
  authorize('read');
  if (typeof requestKey !== 'string' || !/^[A-Za-z0-9_.:-]{1,128}$/.test(requestKey))
    throw new DomainError(400, 'idempotency_key_required');
  if (!accountUuid.test(actor.accountId) || !input || typeof input !== 'object' || Array.isArray(input)
    || !('plan' in input) || !Object.hasOwn(input, 'plan') || typeof input.plan !== 'string'
    || !Object.hasOwn(stripeCatalog, input.plan)) throw new DomainError(422, 'invalid_request');
  const resume = 'resume' in input;
  if ((resume && (!Object.hasOwn(input, 'resume') || input.resume !== true)) || Object.keys(input).length !== (resume ? 2 : 1))
    throw new DomainError(422, 'invalid_request');
  const namespace = stripeNamespace(config);
  const price = config.prices[input.plan as Plan];
  const intent = {
    account_id: actor.accountId, price_id: price,
    request_id: digest(['stripe-web-v1', actor.accountId, 'checkout', requestKey]),
    intent_hash: digest([input.plan, price, config.successUrl, config.cancelUrl]),
  };
  const initial = selectReservation(db, namespace, intent, resume);
  // A known Session can be reconciled after the Price is archived or another channel
  // becomes active. Replaying a POST could still create a Session, so it needs sale approval.
  const knownResume = resume && initial?.session_id != null;
  const authorizeSale = () => {
    authorize('sale');
    if (!signingSecrets(config, ports).length) throw new DomainError(503, 'stripe_signing_secret_unavailable');
  };
  let reserved = !!initial;
  try {
    if (initial?.session_id === null) requireReplayWindow(initial, now());
    if (!knownResume) authorizeSale();
    const client = await connectStripe(config, ports);
    const verifyPrice = async () => {
      const selected = await client.get('prices', price);
      if (selected.active !== true || !productForPrice(selected, config)) throw new DomainError(503, 'stripe_price_unavailable');
    };
    if (!knownResume) await verifyPrice();
    // A nested savepoint cannot establish durability before an external POST.
    if (db.inTransaction) throw new DomainError(503, 'stripe_checkout_unavailable');
    const operation = withActiveWrite(db, actor, () => {
      if (knownResume) authorize('read');
      else authorizeSale();
      // Provider reads yield to other sessions. Recheck the exact offer inside the reservation transaction.
      verifyOffer?.();
      const prior = initial ? currentReservation(db, namespace, initial) : selectReservation(db, namespace, intent, resume);
      if (prior) reserved = true;
      if (prior?.session_id) {
        const id = prior.session_id;
        return { row: prior, kind: 'read', send: () => client.get('checkout/sessions', id) } as const;
      }
      if (knownResume) return invalid();
      const time = now();
      // Keep the webhook binding independent of the caller-chosen idempotency key.
      const row: Reservation = prior ?? { ...intent, binding_id: randomBytes(32).toString('hex'),
        expires_at: Math.floor(time / 1000) + lifetimeSeconds, state: 'pending', session_id: null, subscription_id: null };
      requireReplayWindow(row, time);
      const send = client.prepareCreate(row.request_id, checkoutBody(row, config));
      if (!prior) db.prepare(`INSERT INTO stripe_web_checkouts(namespace,account_id,request_id,binding_id,intent_hash,price_id,expires_at,state)
        VALUES(?,?,?,?,?,?,?,'pending')`).run(namespace, row.account_id, row.request_id, row.binding_id, row.intent_hash, row.price_id, row.expires_at);
      return { row, kind: prior ? 'replay' : 'create', send } as const;
    });
    reserved = true;
    const { row } = operation;
    const record = (session: Json, readback: boolean) => {
      const expired = readback && session.status === 'expired';
      const identity = expired ? expiredSession(session) : sessionIdentity(session);
      if (identity.bindingId !== row.binding_id || identity.accountId !== actor.accountId || identity.expiresAt !== row.expires_at
        || session.recovered_from != null) return invalid();
      withActiveWrite(db, actor, () => {
        authorize('read');
        verifyOffer?.();
        const current = currentReservation(db, namespace, row);
        if (current.session_id !== null && identity.sessionId !== current.session_id) return invalid();
        if (expired) expireReservation(db, namespace, identity);
        else if (current.session_id === null)
          db.prepare('UPDATE stripe_web_checkouts SET session_id=? WHERE namespace=? AND request_id=?')
            .run(identity.sessionId, namespace, row.request_id);
      });
      // Commit the matching expiry before reporting closure. A new checkout needs a separate request.
      if (expired) throw new DomainError(409, 'stripe_checkout_closed');
      return identity.sessionId;
    };

    let session = await operation.send();
    const id = record(session, operation.kind === 'read');
    if (operation.kind === 'replay' || (operation.kind === 'create' && (session.status === 'expired' || session.status === 'complete'))) {
      // A cached create response may still say "open" after payment or expiry. Retain the ID even if the GET fails.
      session = await client.get('checkout/sessions', id);
      record(session, true);
    }
    if (session.status === 'complete') {
      // Only a current authenticated GET can reach settlement. A completed Session has no URL to return.
      await settle(client, row, session);
      throw new DomainError(409, 'stripe_checkout_closed');
    }
    if (session.status !== 'open' || session.payment_status !== 'unpaid' || session.subscription != null
      || typeof session.url !== 'string' || session.url.length > 8192) return invalid();
    const url = new URL(session.url);
    if (url.origin !== 'https://checkout.stripe.com' || url.username || url.password
      || url.pathname !== '/c/pay/' + id) return invalid();
    if (knownResume) {
      requireReplayWindow(row, now());
      authorizeSale();
      await verifyPrice();
    }
    withActiveWrite(db, actor, () => {
      authorizeSale();
      verifyOffer?.();
      if (currentReservation(db, namespace, row).session_id !== id) return invalid();
      requireReplayWindow(row, now());
    });
    return { url: url.href, expiresAt: row.expires_at, environment: 'test' };
  } catch (error) {
    if (error instanceof DomainError) throw error;
    // Preflight failed before this call could dispatch. Never make that claim about an earlier reservation.
    throw new DomainError(503, 'stripe_checkout_unknown', undefined, reserved ? undefined : { dispatch: 'not_started' });
  }
}
