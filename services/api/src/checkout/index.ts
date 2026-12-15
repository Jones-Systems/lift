import type { Sqlite } from '../storage.js';
import type { StripeConfiguration } from './configuration.js';
import { assertStripeWebSchema } from './migration.js';
import { StripeWebPurchases, type StripePorts } from './service.js';

export { stripeWebMigration, stripeWebTables, applyStripeWebMigration } from './migration.js';
export { stripeCatalog, stripeConfiguration, stripeApiVersion } from './configuration.js';
export type { StripeConfiguration, Plan } from './configuration.js';
export type { StripeCheckoutResult } from './requests.js';
export type { StripeWebPurchases, StripePorts, StripeOutcome, StripeObservation, OtherChannel, OtherChannelGuard } from './service.js';
export { stripeLifecycleTableCoverage } from './lifecycle.js';

export function createStripeWebPurchases(db: Sqlite, configuration?: StripeConfiguration, ports?: StripePorts) {
  if (configuration === undefined) return null;
  if (!ports || db.memory || !db.name) throw new Error('stripe_durable_composition_required');
  assertStripeWebSchema(db);
  return new StripeWebPurchases(db, configuration, ports);
}
