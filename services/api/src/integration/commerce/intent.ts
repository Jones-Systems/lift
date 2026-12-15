import { createHmac, timingSafeEqual } from 'node:crypto';
import { stripeCatalog, stripeConfiguration, stripeNamespace, type Plan, type StripeConfiguration } from '../../checkout/configuration.js';
import { DomainError } from '../../errors.js';
import type { AccountContext } from '../../lifecycle/types.js';
import type { Sqlite } from '../../storage.js';
import type { WebCatalog } from './index.js';

// A browser may change sessions between rendering a choice and posting it, even
// in a different tab. Never take the buyer or a provider price from the browser.
export function createWebOffers(db: Sqlite, configuration: StripeConfiguration, secret: string) {
  const config = stripeConfiguration(configuration);
  if (!config) throw new Error('commerce_configuration_invalid');
  const namespace = stripeNamespace(config);
  const prices = config.prices;
  const key = createHmac('sha256', secret).update('form/checkout/test-offer/v1').digest();
  const history = db.prepare(`SELECT COUNT(*) AS closed FROM stripe_web_checkouts
    WHERE namespace=? AND account_id=? AND state!='pending'`);
  const pending = db.prepare(`SELECT binding_id,price_id FROM stripe_web_checkouts
    WHERE namespace=? AND account_id=? AND state='pending'`);

  function signature(actor: AccountContext, plan: Plan, resume: boolean) {
    const price = prices[plan];
    const { closed } = history.get(namespace, actor.accountId) as { closed: number };
    const active = resume ? pending.get(namespace, actor.accountId) as { binding_id: string; price_id: string } | undefined : undefined;
    if (resume && (!active || active.price_id !== price)) throw new DomainError(409, 'checkout_offer_changed');
    // New purchases retain the same intent for a same-key replay until settlement
    // or expiry. Resumes are bound to one existing provider reservation.
    return createHmac('sha256', key).update(JSON.stringify([
      actor.accountId, actor.authUserId, actor.sessionId, actor.epoch, namespace,
      plan, price, stripeCatalog[plan], closed, active?.binding_id ?? null,
    ])).digest();
  }

  return {
    catalog(actor: AccountContext, catalog: WebCatalog) {
      return { ...catalog, accountId: actor.accountId, plans: catalog.plans.map(offer => ({
        ...offer, intent: signature(actor, offer.plan, catalog.resume !== undefined).toString('hex'),
      })) };
    },
    selection(actor: AccountContext, value: unknown, requestKey?: string) {
      if (!requestKey || !/^[A-Za-z0-9_.:-]{1,128}$/.test(requestKey)) throw new DomainError(400, 'idempotency_key_required');
      if (!value || typeof value !== 'object' || Array.isArray(value)
        || !('plan' in value) || typeof value.plan !== 'string' || !Object.hasOwn(stripeCatalog, value.plan)
        || !('intent' in value) || typeof value.intent !== 'string' || !/^[a-f0-9]{64}$/.test(value.intent)
        || ('resume' in value && value.resume !== true)
        || Object.keys(value).sort().join(',') !== ('resume' in value ? 'intent,plan,resume' : 'intent,plan'))
        throw new DomainError(422, 'invalid_request');
      const plan = value.plan as Plan;
      const resume = 'resume' in value;
      const provided = Buffer.from(value.intent, 'hex');
      const verify = () => {
        if (!timingSafeEqual(signature(actor, plan, resume), provided)) throw new DomainError(409, 'checkout_offer_changed');
      };
      verify();
      return { input: resume ? { plan, resume: true as const } : { plan }, verify };
    },
  };
}
