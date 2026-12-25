import type { Entitlements } from '../api/domain';
import { replyFields } from '../api/replyFields';
import { ApiError } from '../api/transport';
import type { FeatureSlotContext } from '../features/contract';
import type { MembershipPorts, MembershipSession } from '../membership/types';
import { isStoreKitAccountBinding, StoreKitDeliveryCoordinator } from '../native/storeKitDelivery';
import type {
  FormStoreKitNative, StoreKitDeliveryRequest, StoreKitPurchaseOffer, StoreKitPurchaseResult, StoreKitServerDecision,
} from '../native/storeKit.types';
import { isStoreKitBundleId, isStoreKitSubscription } from '../native/storeKitOffer';

export type MembershipSessionOptions = {
  native?: Pick<FormStoreKitNative, 'products' | 'purchase' | 'restore' | 'currentEntitlements' | 'acknowledgeServerDelivery'>;
  allowedProductIds?: readonly string[];
  configured?: boolean;
  promos?: boolean;
  newIdempotencyKey?: () => string;
  openManageSubscriptions?: () => Promise<void>;
};

const access = ['accountId', 'appAccountToken', 'grants', 'active', 'purchases'];
const delivered = ['status', 'accountId', 'transactionId', 'productId', 'serverDeliveryId'], refused = ['status', 'code'];
// A delivery and its refusal share no field but the status, and neither ever says what an account can use.
const others = [...delivered, ...refused, ...access];

/** The account's access without any field this app doesn't know. The controller checks each grant, exactly as it was sent. */
function knownAccess(value: unknown): Entitlements {
  const reply = replyFields(value, access);
  const purchases = reply && replyFields(reply.purchases, [],
    { optional: ['status', 'environment', 'chargesEnabled', 'verification', 'onlineCertificateRevocation'] });
  if (!purchases) throw new Error('entitlement_invalid');
  return { ...reply, purchases } as Entitlements;
}

export function createMembershipSession(ctx: FeatureSlotContext, options: MembershipSessionOptions = {}) {
  let disposed = false;
  const api = ctx.resources.api;
  const auth = api.captureAuthContext();
  const isCurrentSession = ctx.isCurrentSession;
  const account = Object.freeze({ accountId: ctx.account.accountId, appAccountToken: ctx.account.appAccountToken });
  const generation = ctx.sessionGeneration;
  const current = () => !disposed && auth.isCurrent() && isCurrentSession();
  const changed = () => new ApiError(409, 'session_changed', 'The account session changed.');
  const requireCurrent = () => { if (!current()) throw changed(); };
  const unavailable = () => new ApiError(501, 'purchases_unavailable', 'Purchases are unavailable.');
  const resources = ctx.resources.boundTo(current);
  const native = options.native;
  const productIds = [...(options.allowedProductIds ?? [])];
  const allowed = new Set(productIds);
  const configured = options.configured === true && !!native && isStoreKitAccountBinding(account)
    && productIds.length > 0 && productIds.length <= 32 && allowed.size === productIds.length
    && productIds.every(id => typeof id === 'string' && /^[A-Za-z0-9_.-]{1,200}$/.test(id));
  const promos = options.promos === true;
  const issueKey = options.newIdempotencyKey;
  const manage = options.openManageSubscriptions;
  const requireNative = () => {
    requireCurrent();
    if (!configured || !native) throw unavailable();
    return native;
  };
  const sameRequest = (left: StoreKitDeliveryRequest, right: StoreKitDeliveryRequest) =>
    left.transactionId === right.transactionId && left.productId === right.productId &&
    left.jwsRepresentation === right.jwsRepresentation && left.idempotencyKey === right.idempotencyKey;
  const deliveryCoordinator = (action: 'verify' | 'acknowledge') => new StoreKitDeliveryCoordinator({
    acknowledgeServerDelivery(transactionId, jws, deliveryId) {
      return requireNative().acknowledgeServerDelivery(transactionId, jws, deliveryId);
    },
  }, {
    currentAccount: async () => current() ? account : null,
    async verifyAndDeliver(request, capturedAccount): Promise<StoreKitServerDecision> {
      if (!current()) return { status: 'rejected', code: 'session_changed' };
      if (capturedAccount.accountId !== account.accountId || capturedAccount.appAccountToken !== account.appAccountToken)
        return { status: 'rejected', code: 'account_token_mismatch' };
      if (!allowed.has(request.productId) || request.idempotencyKey !== `storekit-delivery:${request.transactionId}`)
        return { status: 'rejected', code: 'invalid_delivery_request' };
      const result = await api.request<unknown>('/v1/purchases/apple/' + action, 'POST', request, request.idempotencyKey);
      // Whatever else the reply names, it must be this account and this purchase.
      const asked = { accountId: account.accountId, appAccountToken: account.appAccountToken,
        transactionId: request.transactionId, productId: request.productId, idempotencyKey: request.idempotencyKey };
      const refusal = replyFields(result, refused, { others, asked });
      // A verified expiry without delivery closes the matching purchase only.
      // No receipt exists, so this must never pass through native finish.
      if (action === 'acknowledge' && refusal?.status === 'rejected'
        && refusal.code === 'apple_expired_undelivered') return { status: 'rejected', code: 'apple_expired' };
      if (action === 'verify' && refusal && (refusal.status === 'unknown' || refusal.status === 'rejected')
        && typeof refusal.code === 'string' && refusal.code) return { status: refusal.status, code: refusal.code };
      const decision = replyFields(result, delivered, { others, asked });
      if (decision?.status !== 'delivered' ||
        typeof decision.serverDeliveryId !== 'string' || !decision.serverDeliveryId.trim() || decision.serverDeliveryId.length > 512)
        return { status: 'unknown', code: 'server_ack_mismatch' };
      return { status: 'delivered', accountId: account.accountId, transactionId: request.transactionId,
        productId: request.productId, serverDeliveryId: decision.serverDeliveryId };
    },
  }, productIds);
  const coordinator = deliveryCoordinator('verify');
  const expired = deliveryCoordinator('acknowledge');
  const session = Object.freeze<MembershipSession>({
    account, generation, isCurrent: current,
    readEntitlements: async () => knownAccess(await resources.entitlements()),
    redeem: (code: string, key: string) => {
      requireCurrent();
      if (!promos) throw new ApiError(501, 'promos_unavailable', 'Promos are unavailable.');
      return resources.redeem(code, key);
    },
    async deliver(request, proof) {
      if (!current()) return { status: 'rejected', code: 'session_changed' };
      if (!configured) return { status: 'rejected', code: 'purchases_unavailable' };
      const snapshot = { ...proof };
      const expected = { transactionId: snapshot.transactionId, productId: snapshot.productId,
        jwsRepresentation: snapshot.jwsRepresentation, idempotencyKey: `storekit-delivery:${snapshot.transactionId}` };
      if (!sameRequest(request, expected)) return { status: 'rejected', code: 'invalid_delivery_request' };
      const result = await coordinator.deliver(snapshot);
      if (result.status !== 'rejected' || result.code !== 'apple_expired' || !current() ||
        snapshot.localVerification !== 'verified' || snapshot.environment !== 'Sandbox' || snapshot.productAllowed !== true ||
        snapshot.appAccountToken?.toLowerCase() !== account.appAccountToken.toLowerCase()) return result;
      // Rebuild the identical full wire request from the same snapshot and apply
      // the ordinary account, receipt and native finish checks. Expiry still stands.
      const acknowledgement = await expired.deliver(snapshot);
      return acknowledgement.status === 'finished' ? result : acknowledgement;
    },
  });
  const ports = {
    captureSession: () => current() && isStoreKitAccountBinding(account) ? session : null,
    configuration: () => ({ purchases: current() && configured ? 'configured' : 'unavailable', promos: current() && promos }),
    native: {
      async products() { return requireNative().products([...productIds]); },
      async purchase(productId: string, appAccountToken: string, expected?: StoreKitPurchaseOffer): Promise<StoreKitPurchaseResult> {
        requireCurrent();
        if (!configured || !native) return { status: 'unavailable', productId };
        if (!allowed.has(productId)) throw new ApiError(422, 'product_not_allowed', 'The product is unavailable.');
        if (!isStoreKitAccountBinding(account) || appAccountToken !== account.appAccountToken)
          throw new ApiError(409, 'account_token_mismatch', 'The purchase account does not match.');
        const offer = expected && Object.freeze({ ...expected });
        if (!offer || offer.environment !== 'Sandbox' || !isStoreKitBundleId(offer.bundleId) ||
          offer.id !== productId || !isStoreKitSubscription(offer))
          return { status: 'unavailable', productId };
        return native.purchase(productId, account.appAccountToken, offer);
      },
      async restore() { return requireNative().restore(); },
      async currentEntitlements() { return requireNative().currentEntitlements(); },
    },
    newIdempotencyKey() {
      requireCurrent();
      if (!issueKey) throw new ApiError(501, 'command_key_unavailable', 'A secure command key is unavailable.');
      return issueKey();
    },
    async openManageSubscriptions() {
      requireCurrent();
      if (!manage) throw new ApiError(501, 'subscription_management_unavailable', 'Subscription management is unavailable.');
      await manage();
    },
  } satisfies MembershipPorts;
  return { ports, dispose() { disposed = true; } };
}
