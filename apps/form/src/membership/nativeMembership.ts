import { commandKey } from '../api/client';
import type { Entitlements } from '../api/domain';
import { ApiError } from '../api/transport';
import type { FeatureSlotContext } from '../features/contract';
import { createMembershipSession } from '../integration/membershipSession';
import type { FormStoreKitNative, StoreKitPurchaseOffer } from '../native/storeKit.types';
import { createStoreKitObserver } from '../native/storeKitObserver';
import { billingPeriods, isStoreKitBundleId, isStoreKitSubscription } from '../native/storeKitOffer';
import { MembershipController } from './controller';
import { attemptKey, dispatchRecovery, type Attempt } from './dispatchRecovery';

export { billingPeriods };

type Plan = Readonly<{ productId: string; period: keyof typeof billingPeriods }>;
const productIdPattern = /^[A-Za-z0-9_.-]{1,200}$/;
const attemptStatus = { reserve: 'reserved', dispatch: 'dispatched', cancel: 'cancelled', recover: 'cancelled' } as const;
const reservationLifetimeMs = 120_000;

// Only server replies are read here. A newer server may add fields, so other keys are ignored.
function hasFields(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    keys.every(key => Object.prototype.hasOwnProperty.call(value, key));
}

export type MembershipConfiguration = Readonly<{
  environment: 'Sandbox';
  plans: readonly Plan[];
  privacyURL: string;
  termsURL: string;
}>;

function legalURL(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 2048 &&
    /^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s\\]*)?$/i.test(value);
}

export function membershipConfiguration(input: unknown): MembershipConfiguration | null {
  if (typeof input === 'string') {
    if (input.length > 16384) return null;
    try { input = JSON.parse(input); } catch { return null; }
  }
  if (!input || typeof input !== 'object') return null;
  const { environment, plans, privacyURL, termsURL } = input as Partial<MembershipConfiguration>;
  if (environment !== 'Sandbox' || !legalURL(privacyURL) || !legalURL(termsURL) ||
    !Array.isArray(plans) || !plans.length || plans.length > 32) return null;
  const catalog: Plan[] = [];
  for (const plan of plans) {
    if (!plan || typeof plan.productId !== 'string' || !productIdPattern.test(plan.productId) ||
      catalog.some(item => item.productId === plan.productId) || typeof plan.period !== 'string' ||
      !Object.prototype.hasOwnProperty.call(billingPeriods, plan.period)) return null;
    catalog.push(Object.freeze({ productId: plan.productId, period: plan.period }));
  }
  return Object.freeze({ environment, plans: Object.freeze(catalog), privacyURL, termsURL });
}

export function createNativeMembership(ctx: FeatureSlotContext, options: {
  configuration: MembershipConfiguration;
  native: FormStoreKitNative;
  openManageSubscriptions(): Promise<void>;
  onEntitlements(value: Entitlements): void;
}) {
  const { native, openManageSubscriptions, onEntitlements } = options;
  const configuration = membershipConfiguration(options.configuration);
  if (!configuration) return null;
  const ids = configuration.plans.map(plan => plan.productId);
  const api = ctx.resources.api;
  const endpoint = api.baseURL;
  const binding = createMembershipSession(ctx, { native, configured: true, allowedProductIds: ids, openManageSubscriptions });
  const session = binding.ports.captureSession();
  if (!session) return null;
  const current = () => session.isCurrent() && session.generation === ctx.sessionGeneration &&
    ctx.resources.api === api && api.baseURL === endpoint &&
    session.account.accountId === ctx.account.accountId && session.account.appAccountToken === ctx.account.appAccountToken;
  const reservationCommand = async (action: keyof typeof attemptStatus, body: Attempt, recoveryKey?: string) => {
    if (!current()) throw new Error('session_changed');
    const value = await api.request<unknown>('/v1/purchases/apple/' + action, 'POST', body, recoveryKey);
    if (!current() || !hasFields(value, ['accountId', 'productId', 'requestId', 'status']) ||
      value.accountId !== session.account.accountId || value.productId !== body.productId ||
      value.requestId !== body.requestId || value.status !== attemptStatus[action]) {
      throw new Error('reservation_unknown');
    }
  };
  const observer = createStoreKitObserver(native, ids, session.isCurrent);
  const eligibility = async () => {
    if (!current()) return null;
    const value = await api.request<unknown>('/v1/purchases/apple/eligibility', 'GET');
    if (!current() || !hasFields(value, ['accountId', 'allowed', 'environment', 'bundleId', 'productIds']) ||
      value.accountId !== session.account.accountId || value.environment !== configuration.environment ||
      !isStoreKitBundleId(value.bundleId) || value.bundleId !== observer.verifiedBundleId() ||
      typeof value.allowed !== 'boolean' || !Array.isArray(value.productIds) || value.productIds.length > 100 ||
      !value.productIds.every(id => typeof id === 'string' && productIdPattern.test(id))) return null;
    const productIds = new Set<string>(value.productIds);
    if (productIds.size !== value.productIds.length) return null;
    return { allowed: value.allowed, productIds, bundleId: value.bundleId };
  };
  // The controller serializes lookups and compares the selected offer to this
  // refresh before dispatch. Preserve its terms across eligibility and reservation.
  let offers: StoreKitPurchaseOffer[] = [];
  const lookup = async () => {
    offers = [];
    const result = await binding.ports.native.products();
    const bundleId = observer.verifiedBundleId();
    const products: StoreKitPurchaseOffer[] = [], missingProductIds: string[] = [];
    for (const plan of configuration.plans) {
      const id = plan.productId;
      const matches = result.products.filter(product => product.id === id);
      if (isStoreKitBundleId(bundleId) && matches.length === 1 && matches[0].subscriptionPeriod === plan.period &&
        (!('bundleId' in matches[0]) || matches[0].bundleId === bundleId) &&
        isStoreKitSubscription(matches[0]) && !result.missingProductIds.includes(id)) {
        products.push(Object.freeze({ ...matches[0], environment: configuration.environment, bundleId }));
      } else missingProductIds.push(id);
    }
    offers = products;
    return { products, missingProductIds };
  };
  const purchase = (productId: string, token: string) => {
    const offer = offers.find(item => item.id === productId);
    offers = [];
    return binding.ports.native.purchase(productId, token, offer);
  };
  const ports = { ...binding.ports, native: { ...binding.ports.native, products: lookup, purchase } };
  const controller = new MembershipController(ports, {
    observe: observer.observe,
    async purchaseEligibility(canRecoverUnissued) {
      try {
        const status = await eligibility();
        if (!status || status.allowed || !canRecoverUnissued || !canRecoverUnissued()) return status;
        const recovery = dispatchRecovery(endpoint, session.account, status.bundleId);
        const plans = new Set(ids.filter(id => status.productIds.has(id)));
        const recovered = await recovery.recover(plans, async (body, key) => {
          if (!canRecoverUnissued() || observer.verifiedBundleId() !== status.bundleId) throw new Error('session_changed');
          await reservationCommand('recover', body, key);
        });
        return recovered ? await eligibility() : status;
      } catch { return null; }
    },
    async reserve(productId) {
      if (!current()) throw new Error('session_changed');
      const requestId = commandKey();
      const recoveryKey = commandKey();
      const offer = offers.find(item => item.id === productId);
      if (!offer || offer.bundleId !== observer.verifiedBundleId() ||
        !attemptKey.test(requestId) || !attemptKey.test(recoveryKey) || requestId.toLowerCase() === recoveryKey.toLowerCase())
        throw new Error('invalid_reservation');
      const body = Object.freeze({ productId, requestId });
      const recovery = dispatchRecovery(endpoint, session.account, offer.bundleId).forAttempt(body, recoveryKey);
      const cancel = () => reservationCommand('cancel', body);
      // Count transit time against the server's preparation window, including a delayed dispatch reply.
      const startedAt = Date.now();
      try { await reservationCommand('reserve', body); }
      catch (error) {
        if (error instanceof ApiError && error.status === 409 &&
          (error.code === 'apple_purchase_blocked' || error.code === 'apple_attempt_conflict')) return null;
        throw error;
      }
      return {
        isCurrent() {
          const age = Date.now() - startedAt;
          return current() && age >= 0 && age < reservationLifetimeMs && offer.bundleId === observer.verifiedBundleId();
        },
        dispatch: canDispatch => recovery.dispatch(() => reservationCommand('dispatch', body, recoveryKey), canDispatch),
        abandon: () => recovery.abandon(cancel, current),
        cancel,
      };
    },
    async restore() {
      if (!session.isCurrent()) throw new Error('session_changed');
      const result = await api.request<unknown>('/v1/purchases/apple/restore', 'POST', {});
      if (!session.isCurrent() || !hasFields(result, ['status']) ||
        (result.status !== 'reconciled' && result.status !== 'incomplete' && result.status !== 'unavailable'))
        throw new Error('restore_effect_unknown');
      return result.status;
    },
    async unfinished() {
      if (!session.isCurrent()) throw new Error('session_changed');
      return native.unfinishedTransactions();
    },
    accepts: proof => proof?.productAllowed === true && proof.environment === 'Sandbox' &&
      proof.localVerification === 'verified' && ids.includes(proof.productId) &&
      typeof proof.appAccountToken === 'string' &&
      proof.appAccountToken.toLowerCase() === session.account.appAccountToken.toLowerCase(),
    onEntitlements,
    dispose() { binding.dispose(); observer.dispose(); },
  });
  return { configuration, controller, isCurrent: session.isCurrent };
}
