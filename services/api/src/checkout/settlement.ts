import { DomainError } from '../errors.js';
import { stripeCatalog, stripeCurrency, type StripeConfiguration } from './configuration.js';
import { chargeFacts, disputeFacts, invalid, invoiceFacts, object, productForPrice, seconds, subscriptionState,
  type ChargeFacts, type Json, type SubscriptionState } from './evidence.js';
import type { StripeClient } from './transport.js';

export type SettlementSource = Readonly<{ kind: 'checkout' | 'recovery'; session: Json; invoiceId: string | null }>
  | Readonly<{ kind: 'dispute'; chargeId: string; wonId: string | null }>
  | Readonly<{ kind: 'refund'; charge: ChargeFacts; invoice: Json }>;
type Settlement = Readonly<{
  state: SubscriptionState; linkageMismatch: boolean; refund?: ChargeFacts; historicalRefund?: true;
  /** The dispute lookup itself failed. Withhold access, but do not settle the event that asked. */
  disputeUnknown?: true;
}>;

// On Acacia the invoice header describes the billing window. Only a subscription line identifies
// the actual service period. A second invoice ID by itself cannot prove a renewal.
function servicePeriod(invoice: Json, config: StripeConfiguration) {
  const lines = object(invoice.lines);
  if (lines.has_more !== false || !Array.isArray(lines.data) || lines.data.length !== 1) return invalid();
  const line = object(lines.data[0]), price = object(line.price), period = object(line.period);
  const start = seconds(period.start), end = seconds(period.end);
  if (line.object !== 'line_item' || line.type !== 'subscription' || line.livemode !== false
    || line.subscription !== invoice.subscription || line.invoice !== invoice.id || line.proration !== false
    || line.currency !== stripeCurrency || line.quantity !== 1 || !productForPrice(price, config)
    || line.amount !== price.unit_amount || line.amount !== invoice.amount_paid || start >= end) return invalid();
  return { start, end, priceId: price.id };
}

const paidInvoice = (invoice: Json) => invoice.status === 'paid' && invoice.paid === true && invoice.paid_out_of_band !== true;

// Acacia's paid flag includes authorizations awaiting capture. Require affirmative capture
// proof for a recovery or a replacement paid period, and always reject contradictory fields.
function captured(raw: Json, amount: number, required: boolean) {
  const matches = (value: unknown, expected: unknown) => value === expected || (!required && value === undefined);
  return raw.paid === true && matches(raw.captured, true) && matches(raw.status, 'succeeded')
    && matches(raw.amount_captured, amount);
}

// A charge can have more than one dispute. A single signed win cannot clear another
// dispute whose webhook never arrived. A partial list or a closed inquiry is no proof of a win.
async function disputeCleared(client: StripeClient, config: StripeConfiguration, charge: ChargeFacts,
  disputed: unknown, source?: SettlementSource): Promise<boolean | 'unknown'> {
  if (disputed === false) return true;
  if (disputed !== true) return false;
  let list: Json;
  // Once the current charge is known to be disputed, a failed lookup must also withhold an existing grant.
  try { list = await client.disputesForCharge(charge.chargeId); }
  catch (error) {
    if (error instanceof DomainError) throw error;
    return 'unknown';
  }
  try {
    if (list.object !== 'list' || list.has_more !== false || !Array.isArray(list.data) || !list.data.length) return false;
    const wins = new Set<string>();
    for (const item of list.data) {
      const raw = object(item), dispute = disputeFacts(raw, config);
      if (raw.status !== 'won' || dispute.chargeId !== charge.chargeId || wins.has(dispute.disputeId)) return false;
      wins.add(dispute.disputeId);
    }
    return source?.kind !== 'dispute' || source.chargeId !== charge.chargeId
      || (source.wonId !== null && wins.has(source.wonId));
  } catch (error) {
    if (error instanceof DomainError) throw error;
    return false;
  }
}

/** Current account-authenticated evidence shared by Checkout recovery and signed event processing. */
export async function readSettlement(client: StripeClient, config: StripeConfiguration,
  subscriptionId: string, customerId: string, source?: SettlementSource): Promise<Settlement> {
  const session = source && 'session' in source ? source.session : undefined;
  const refunded = source?.kind === 'refund' ? source : undefined;
  const independent = source?.kind === 'recovery' || source?.kind === 'refund';
  const state = subscriptionState(await client.get('subscriptions', subscriptionId), config);
  if (state.customerId !== customerId) return { state, linkageMismatch: true };
  if (refunded && refunded.charge.invoiceId === state.latestInvoice) {
    if (refunded.invoice.lines !== undefined) {
      const period = servicePeriod(refunded.invoice, config);
      if (period.start !== state.periodStart || period.end !== state.periodEnd) return invalid();
    }
    return { state, linkageMismatch: false, refund: refunded.charge };
  }

  const unverified = (cleared: boolean | 'unknown' = false): Settlement => {
    // Don't consume a full refund or make an irreversible cancellation while attribution is uncertain.
    if (refunded) return invalid();
    return { state: { ...state, productId: null }, linkageMismatch: false, ...(cleared === 'unknown' ? { disputeUnknown: true } : {}) };
  };
  const canceledRecovery = source?.kind === 'recovery' && state.status === 'canceled';
  if (!state.productId || (state.status !== 'active' && !canceledRecovery)) {
    if (refunded) return invalid();
    return { state, linkageMismatch: false };
  }
  if (!state.latestInvoice || state.periodStart >= state.periodEnd) return invalid();
  const rawInvoice = await client.get('invoices', state.latestInvoice);
  const invoice = invoiceFacts(rawInvoice, config);
  if (invoice.customerId !== customerId || invoice.subscriptionId !== subscriptionId) return { state, linkageMismatch: true };
  if (!paidInvoice(rawInvoice) || !invoice.chargeId) return unverified();
  const rawCharge = await client.get('charges', invoice.chargeId);
  const charge = chargeFacts(rawCharge, config);
  if (charge.customerId !== customerId || charge.invoiceId !== invoice.invoiceId) return { state, linkageMismatch: true };
  const amount = Object.values(stripeCatalog).find(plan => plan.productId === state.productId)?.amount;
  if (amount === undefined || charge.amount !== amount || rawInvoice.amount_paid !== amount
    || !captured(rawCharge, amount, independent || rawCharge.disputed === true))
    return unverified();
  if (!charge.fullyRefunded) {
    const cleared = await disputeCleared(client, config, charge, rawCharge.disputed, source);
    if (cleared !== true) return unverified(cleared);
  }
  if (session && (session.payment_status !== 'paid' || session.url !== null
    || (session.currency !== undefined && session.currency !== stripeCurrency)
    || (session.amount_total !== undefined && session.amount_total !== amount))) return unverified();

  // A delayed Checkout read can point at the first invoice after latest_invoice has rolled over.
  // Prove both service periods before accepting that different reference.
  const original = source && 'invoiceId' in source ? source.invoiceId : null;
  if (source?.kind === 'recovery' && original === null && state.periodStart !== state.created) return invalid();
  const renewed = original !== null && original !== invoice.invoiceId;
  if (rawInvoice.lines !== undefined || independent || renewed) {
    const period = servicePeriod(rawInvoice, config);
    if (period.priceId !== state.priceId || period.start !== state.periodStart || period.end !== state.periodEnd)
      return invalid();
  }
  if (renewed) {
    const first = await client.get('invoices', original);
    const link = invoiceFacts(first, config);
    const period = servicePeriod(first, config);
    if (link.customerId !== customerId || link.subscriptionId !== subscriptionId || !link.chargeId
      || link.chargeId === charge.chargeId || !paidInvoice(first) || first.amount_paid !== amount || period.priceId !== state.priceId
      || period.end > state.periodStart) return invalid();
    const firstPayment = await client.get('charges', link.chargeId);
    const firstCharge = chargeFacts(firstPayment, config);
    if (firstCharge.invoiceId !== original || firstCharge.customerId !== customerId || firstCharge.amount !== amount
      || !captured(firstPayment, amount, true)) return invalid();
    const cleared = await disputeCleared(client, config, firstCharge, firstPayment.disputed);
    if (cleared !== true) return unverified(cleared);
  }
  if (charge.fullyRefunded) return { state, linkageMismatch: false, refund: charge };
  if (refunded) {
    if (!paidInvoice(refunded.invoice) || refunded.invoice.amount_paid !== refunded.charge.amount
      || charge.chargeId === refunded.charge.chargeId || servicePeriod(refunded.invoice, config).end > state.periodStart)
      return invalid();
    return { state, linkageMismatch: false, historicalRefund: true };
  }
  return { state, linkageMismatch: false };
}
