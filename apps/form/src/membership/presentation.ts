// Presentation model for the Membership screen. Pure: it derives copy, tone and action availability from the
// controller's published state so the screen and its tests share one decision. It never reads recovery
// receipts, idempotency keys or StoreKit proofs; those stay inside the controller.
import type { EntitlementGrant, Entitlements } from '../api/domain';
import type { StoreKitProduct } from '../native/storeKit.types';
import type { IconName } from '../features/shared/icons';
import type { MembershipState, MembershipStatus } from './types';

export type MembershipTone = 'info' | 'busy' | 'success' | 'warning' | 'error';

export type MembershipStatusView = {
  status: MembershipStatus;
  tone: MembershipTone;
  title: string;
  detail: string;
  /** Machine reason shown as a support reference only; the detail carries the explanation. */
  reference: string | null;
  /** The original operation is retained in memory; Check again reconciles it and never starts a new charge. */
  recovery: boolean;
};

/** One availability decision: the control's enabled state and its explanation always come from here. */
export type ActionView = { visible: boolean; available: boolean; reason: string | null };

export type MembershipActions = {
  purchase: ActionView;
  restore: ActionView;
  checkAgain: ActionView;
  redeem: ActionView;
  manage: ActionView;
  retryLoad: ActionView;
};

export type PlanView = {
  id: string;
  name: string;
  description: string;
  price: string;
  kind: string;
  billing: string;
  renews: boolean;
};

export type GrantView = { id: string; title: string; source: string; window: string };
export type EntitlementView = { title: string; detail: string; grants: GrantView[] };
export type BillingFact = { id: string; icon: IconName; text: string };

const BUSY: ReadonlySet<MembershipStatus> = new Set<MembershipStatus>(['products-loading', 'purchasing', 'verifying', 'restore-running']);
const UNRESOLVED: ReadonlySet<MembershipStatus> = new Set<MembershipStatus>(['pending', 'unknown']);
const SESSION_REASONS = new Set(['authentication_required', 'session_changed', 'disposed']);

export const isBusyStatus = (status: MembershipStatus): boolean => BUSY.has(status);

const REASONS: Readonly<Record<string, string>> = {
  not_loaded: 'Loading your membership.',
  authentication_required: 'Sign in to see your membership.',
  session_changed: 'Your account changed. Go back and open Membership again.',
  disposed: 'This screen closed. Open Membership again.',
  purchases_unavailable: 'Purchases aren’t available in this build, so nothing can be charged here.',
  membership_load_failed: 'We couldn’t load your membership. Check your connection and try again. Nothing was charged.',
  idempotency_key_missing: 'A secure request key isn’t available on this device, so nothing was sent.',
  subscription_management_unavailable: 'Subscription settings can’t open from here. Use Settings › Apple Account › Subscriptions.',
  purchase_effect_unknown: 'We couldn’t confirm your last purchase. Check again finishes that same purchase with its original receipt. It never starts a new charge.',
  restore_effect_unknown: 'Restore didn’t confirm. Check again reviews the same App Store receipts; nothing new is bought.',
  promo_effect_unknown: 'We couldn’t confirm your code. Check again repeats the same request, so the code isn’t applied twice.',
  reconciliation_unknown: 'Still not confirmed. Your original receipt stays on this device. Try Check again in a moment.',
};

const RECEIPT_REJECTED = 'Form couldn’t accept that App Store receipt, so your access didn’t change. Try Check again; if it keeps failing, contact support with the reference below.';
const RETAINED_RECEIPT = 'A receipt is still being confirmed. Check again finishes it with the original receipt. It never starts a new charge.';

/** Human copy for a controller or server reason code. Unknown codes get the supplied fallback. */
export function membershipReasonText(code: string | null, fallback: string): string {
  return (code && REASONS[code]) || fallback;
}

function view(state: MembershipState, tone: MembershipTone, title: string, detail: string,
  extra: { reference?: string | null; recovery?: boolean } = {}): MembershipStatusView {
  return { status: state.status, tone, title, detail, reference: extra.reference ?? null, recovery: extra.recovery ?? false };
}

export function membershipStatusView(state: MembershipState): MembershipStatusView {
  switch (state.status) {
    case 'unavailable': {
      if (state.reason === 'not_loaded') return view(state, 'busy', 'Loading membership', 'Checking your plan with Form.');
      const session = !!state.reason && SESSION_REASONS.has(state.reason);
      return view(state, 'info', session ? 'Membership closed' : 'Purchases unavailable',
        membershipReasonText(state.reason, 'Membership isn’t available right now.'), { reference: session ? null : state.reason });
    }
    case 'products-loading':
      return view(state, 'busy', 'Loading plans', 'Fetching current prices from the App Store.');
    case 'products':
      return view(state, 'info', 'Choose a plan', 'Prices come from the App Store. Nothing is charged until you confirm in Apple’s sheet.');
    case 'purchasing':
      return view(state, 'busy', 'Waiting for the App Store', 'Confirm in Apple’s sheet. Nothing is charged until you approve it there.');
    case 'pending':
      return view(state, 'warning', 'Waiting for approval',
        'Apple is holding this purchase, for example for Ask to Buy. Form keeps it on this device; tap Check again once it’s approved.',
        { recovery: true });
    case 'verifying':
      return view(state, 'busy', 'Checking your receipt', 'Form is confirming the App Store receipt before it unlocks anything.');
    case 'active':
      return view(state, 'success', 'Membership active', 'Form has confirmed your access.');
    case 'restore-running':
      return view(state, 'busy', 'Restoring purchases', 'Looking for earlier purchases on this Apple Account.');
    case 'restore-none':
      return view(state, 'info', 'Nothing to restore', 'No earlier Form purchase was found for this Apple Account. Nothing was charged.');
    case 'failed':
      return view(state, 'error', state.reason === 'membership_load_failed' ? 'Couldn’t load membership' : 'That didn’t finish',
        membershipReasonText(state.reason, RECEIPT_REJECTED), { reference: state.reason });
    case 'unknown':
      return view(state, 'warning', 'Not confirmed yet', membershipReasonText(state.reason, RETAINED_RECEIPT),
        { reference: state.reason, recovery: true });
  }
}

/** Shared block reason: busy work, an unresolved earlier effect, or a closed session. Null when nothing blocks. */
function blockedReason(state: MembershipState): string | null {
  if (state.status === 'unavailable' && state.reason && SESSION_REASONS.has(state.reason)) {
    return membershipReasonText(state.reason, 'Membership isn’t available right now.');
  }
  if (state.status === 'unavailable' && state.reason === 'not_loaded') return 'Membership is still loading.';
  if (BUSY.has(state.status)) return 'Wait for the current step to finish.';
  if (UNRESOLVED.has(state.status)) return 'Finish checking your last purchase first.';
  return null;
}

const hidden: ActionView = { visible: false, available: false, reason: null };
const action = (available: boolean, reason: string | null): ActionView =>
  ({ visible: true, available, reason: available ? null : reason });

export function membershipActions(state: MembershipState, input: { selectedProductId: string | null; code: string; promoOffered: boolean }): MembershipActions {
  const active = state.status === 'active' || !!state.entitlements?.active.length;
  const blocked = blockedReason(state);
  const selected = !!input.selectedProductId && state.products.some(product => product.id === input.selectedProductId);
  const unavailable = state.status === 'unavailable' ? membershipReasonText(state.reason, 'Purchases aren’t available right now.') : null;

  const purchase = active ? hidden : action(state.canPurchase && selected, blocked ?? unavailable
    ?? (state.products.length === 0 ? 'No plans are available right now.' : !selected ? 'Choose a plan first.' : 'Purchases aren’t available right now.'));
  const restore = action(state.canRestore, blocked ?? unavailable ?? 'Restore isn’t available right now.');
  const recovering = state.status === 'unknown' || state.status === 'pending'
    || (state.status === 'failed' && state.reason !== 'membership_load_failed');
  const checkAgain = recovering ? action(state.canCheckAgain, BUSY.has(state.status) ? 'Wait for the current step to finish.' : 'Check again isn’t available right now.') : hidden;
  const redeem = state.canRedeem || input.promoOffered
    ? action(state.canRedeem && input.code.trim().length > 0, blocked ?? (state.canRedeem ? 'Enter a code first.' : 'Codes aren’t available right now.'))
    : hidden;
  const manage = active ? action(!BUSY.has(state.status), 'Wait for the current step to finish.') : hidden;
  const retryLoad = state.status === 'failed' && state.reason === 'membership_load_failed' ? action(true, null) : hidden;
  return { purchase, restore, checkAgain, redeem, manage, retryLoad };
}

const KINDS: Readonly<Record<string, { kind: string; billing: string; renews: boolean }>> = {
  autoRenewable: { kind: 'Auto-renewing subscription', billing: 'Renews automatically until you cancel in App Store settings.', renews: true },
  nonRenewable: { kind: 'Fixed-term pass', billing: 'Charged once for a set period. It doesn’t renew on its own.', renews: false },
  nonConsumable: { kind: 'One-time purchase', billing: 'Charged once. It doesn’t renew.', renews: false },
  consumable: { kind: 'One-time purchase', billing: 'Charged once. It doesn’t renew.', renews: false },
};

export function planViews(products: readonly StoreKitProduct[]): PlanView[] {
  return products.map(product => {
    const kind = KINDS[product.type] ?? { kind: 'App Store purchase', billing: 'Apple shows the full terms before you confirm.', renews: false };
    // displayPrice is Apple's localized text; never reformat or recompute a billed amount.
    return { id: product.id, name: product.displayName, description: product.description, price: product.displayPrice, ...kind };
  });
}

const humanize = (value: string): string => {
  const words = value.replace(/[._-]+/g, ' ').trim();
  return words ? words[0].toUpperCase() + words.slice(1) : value;
};

const SOURCES: Readonly<Record<string, string>> = {
  apple: 'App Store', app_store: 'App Store', storekit: 'App Store', apple_storekit: 'App Store',
  promo: 'Promo code', promo_code: 'Promo code', family: 'Family sharing',
};

export function grantView(grant: EntitlementGrant, formatDate: (iso: string) => string): GrantView {
  return { id: grant.id, title: humanize(grant.entitlement), source: SOURCES[grant.source] ?? humanize(grant.source),
    window: grant.expiresAt ? `Access through ${formatDate(grant.expiresAt)}` : 'No end date' };
}

export function entitlementView(entitlements: Entitlements | null, formatDate: (iso: string) => string): EntitlementView | null {
  if (!entitlements?.active.length) return null;
  const grants = entitlements.grants.filter(grant => grant.active).map(grant => grantView(grant, formatDate));
  return { title: 'Your membership is active',
    detail: grants.length <= 1 ? 'Confirmed by Form for this account.' : `${grants.length} access grants confirmed by Form for this account.`,
    grants };
}

/** Billing transparency lines; each states only what the app or Apple guarantees. */
export function billingFacts(state: MembershipState): BillingFact[] {
  const facts: BillingFact[] = [];
  const purchases = state.entitlements?.purchases;
  if (purchases && !purchases.chargesEnabled) {
    facts.push({ id: 'charges', icon: 'shield-check',
      text: purchases.environment === 'Sandbox' ? 'Test environment: charges are off, so no real money moves.' : 'Charges are off for this build.' });
  }
  facts.push({ id: 'price', icon: 'info', text: 'Prices come from the App Store in your region’s currency.' });
  if (state.products.some(product => KINDS[product.type]?.renews)) {
    facts.push({ id: 'renewal', icon: 'repeat',
      text: 'Subscriptions renew automatically. Cancel in App Store settings at least 24 hours before renewal to stop the next charge.' });
  }
  facts.push({ id: 'payment', icon: 'lock-keyhole', text: 'Apple handles payment. Form never sees your card details.' });
  facts.push({ id: 'receipt', icon: 'badge-check', text: 'Form checks each App Store receipt and finishes it only after your access is saved.' });
  return facts;
}
