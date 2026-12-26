import type { LifecycleTableCoverage } from '../lifecycle/coverage.js';
import { stripeWebTables } from './migration.js';

type Table = (typeof stripeWebTables)[number];
const shared = { owner: 'Purchases Stripe web subscriptions', disposition: 'retained',
  limits: 'Namespaced by provider, environment and Stripe account; references only, no card data, raw payloads or secrets.',
  residual: 'Stripe Customer deletion remains pending_external. Unconfirmed cancellations remain pending_external or unknown. No retention deadline is claimed.',
  evidence: 'checkout/migration.ts; checkout/service.ts#lifecycle' } as const;
type Detail = Pick<LifecycleTableCoverage, 'attribution' | 'mechanism'> &
  Partial<Pick<LifecycleTableCoverage, 'owner' | 'limits' | 'residual' | 'evidence'>>;
const detail: Record<Table, Detail> = {
  stripe_web_checkouts: { attribution: 'account_id from the authenticated session at reservation',
    mechanism: 'One pending checkout per account; retain request digest and references, never the hosted URL.' },
  stripe_web_apple_attempts: { owner: 'Commerce Apple purchase reservations',
    attribution: 'account_id from the active writer, with a digest of the reserving actor',
    limits: 'No session identifier, signed proof or payment credential. Internal attempt identifiers are excluded from export.',
    mechanism: 'One open attempt per account. Retain preparation, dispatch, supersession, cancellation, verified expiry and delivery records across suppression and purge.',
    residual: 'Undispatched preparations expire after two minutes. Suppression blocks dispatch. Unknown outcomes after dispatch have no deadline.',
    evidence: 'checkout/migration.ts, integration/commerce/attempts.ts' },
  stripe_web_customers: { attribution: 'account_id fixed at binding from an authenticated server-created Checkout client_reference_id',
    mechanism: 'Immutable binding (update trigger); export references it; purge retains it and reports pending_external Customer deletion.' },
  stripe_web_subscriptions: { attribution: 'account_id via composite FK to the immutable customer binding',
    mechanism: 'Suppress sets sticky suppressed and records cancellation; revocation is sticky; suspension is reversible; purge retains.' },
  stripe_web_events: { attribution: 'account_id of the attributed subscription/customer; unattributed events are not stored',
    mechanism: 'Dedupe receipts by event ID with a fact digest; only a transition to held is allowed; not exported; purge retains.' },
  stripe_web_disputes: { attribution: 'account_id via composite FK to the subscription',
    mechanism: 'Open disputes suspend access; won/lost are terminal; export references status; purge retains.' },
  stripe_web_cancellations: { attribution: 'account_id via composite FK to the subscription',
    mechanism: 'Revocation and suppression queue cancellation. The sender records unknown before I/O and confirms only from a matching Stripe reply or readback. Purge retains.' },
  stripe_web_conflicts: { attribution: 'account_id of the existing owner; another account is never stored in this partition',
    mechanism: 'Held conflict facts reject update/delete; observe fails closed except dual_channel_conflict; purge retains.' },
};
/** Inventory rows for Platform's coverage registry. cohort is deliberately unset; Platform assigns it on registration. */
export const stripeLifecycleTableCoverage: readonly Omit<LifecycleTableCoverage, 'cohort'>[] = Object.freeze(
  stripeWebTables.map(table => Object.freeze({ table, ...shared, ...detail[table] })));
