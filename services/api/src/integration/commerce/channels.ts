import { createHash } from 'node:crypto';
import { stripeNamespace } from '../../checkout/configuration.js';
import type { OtherChannel, StripeConfiguration, StripeWebPurchases } from '../../checkout/index.js';
import { DomainError } from '../../errors.js';
import type { AccountContext } from '../../lifecycle/types.js';
import { appleBillingPending, type createAppleSandboxPurchases } from '../../purchases/index.js';
import type { Sqlite } from '../../storage.js';

type Apple = ReturnType<typeof createAppleSandboxPurchases>;
export type WebGrant = Readonly<{
  id: string;
  source: 'stripe';
  environment: 'test';
  entitlement: 'form_plus';
  grantedAt: string;
  expiresAt: string;
  active: true;
}>;

// A verified transaction may have a future start or an ambiguous latest period.
// Absence from the active grant list alone cannot establish absence of billing.
export function appleChannel(db: Sqlite, apple: Apple, accountId: string): OtherChannel {
  if (!apple.accountBinding(accountId)) return 'unknown';
  if (apple.entitlements(accountId).active.includes('form_plus')) return 'apple';
  if (appleBillingPending(db, accountId)) return 'unknown';
  const unresolved = db.prepare(`SELECT 1 FROM apple_purchase_transactions
    WHERE account_id=? AND revocation_date_ms IS NULL AND is_upgraded=0
      AND (expires_date_ms IS NULL OR expires_date_ms>?) LIMIT 1`).get(accountId, Date.now());
  return unresolved ? 'unknown' : 'none';
}

// The checkout service owns paid-state evaluation. Its observation deliberately
// omits open sessions and non-entitling billing states that still block a purchase.
export function webChannel(db: Sqlite, config: StripeConfiguration, web: StripeWebPurchases, actor: AccountContext) {
  const namespace = stripeNamespace(config);
  const observed = web.observe(actor);
  const pending = db.prepare(`SELECT price_id,session_id FROM stripe_web_checkouts
    WHERE namespace=? AND account_id=? AND state='pending'`).get(namespace, actor.accountId) as
      { price_id: string; session_id: string | null } | undefined;
  const subscribed = db.prepare(`SELECT 1 FROM stripe_web_subscriptions
    WHERE namespace=? AND account_id=? AND status NOT IN ('canceled','incomplete_expired') LIMIT 1`)
    .get(namespace, actor.accountId);
  let grant: WebGrant | null = null;
  if (observed.status === 'observed' && observed.entitlement?.active) {
    const ref = observed.evidence.subscriptionRef;
    const end = observed.entitlement.effectiveExpiresAtMs;
    if (!ref || end === null) throw new DomainError(503, 'stripe_observation_unknown');
    const row = db.prepare(`SELECT period_start FROM stripe_web_subscriptions
      WHERE namespace=? AND account_id=? AND subscription_id=? AND product_id=? AND period_end=?`)
      .get(namespace, actor.accountId, ref, observed.entitlement.productId, end / 1000) as { period_start: number } | undefined;
    if (!row) throw new DomainError(503, 'stripe_observation_unknown');
    // Expose the verified access period without disclosing a customer or subscription reference.
    grant = {
      id: createHash('sha256').update(JSON.stringify([namespace, actor.accountId, ref])).digest('hex'),
      source: 'stripe', environment: 'test', entitlement: 'form_plus', active: true,
      grantedAt: new Date(row.period_start * 1000).toISOString(), expiresAt: new Date(end).toISOString(),
    };
  }
  return { grant, pending, subscribed: !!subscribed, status: observed.status };
}
