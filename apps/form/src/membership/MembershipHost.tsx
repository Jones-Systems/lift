import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Linking } from 'react-native';
import { commandKey } from '../api/client';
import type { Entitlements, PlusPreview } from '../api/domain';
import type { FeatureSlotContext, FormAccountAppProps } from '../features/contract';
import { createMembershipSession } from '../integration/membershipSession';
import { bindFormNativeModule } from '../native/runtime';
import type { FormStoreKitNative } from '../native/storeKit.types';
import { createNativeMembership, type MembershipConfiguration } from './nativeMembership';
import { MembershipView } from './MembershipView';
import { MembershipController } from './controller';

export { membershipConfiguration, type MembershipConfiguration } from './nativeMembership';

export function membershipSlots(configuration: MembershipConfiguration | null) {
  const wrapMembership: FormAccountAppProps['wrapMembership'] = (ctx, changed, children, preview) => (
    <MembershipHost key={ctx.sessionGeneration} ctx={ctx} configuration={configuration} preview={preview} onEntitlements={changed}>
      {children}
    </MembershipHost>
  );
  return { renderPlusPreview: renderMembership, wrapMembership, ...(configuration ? { renderMembership } : {}) };
}

type Binding = { controller: MembershipController; isCurrent(): boolean; configuration: MembershipConfiguration | null };
type Owner = {
  ctx: FeatureSlotContext;
  configuration: MembershipConfiguration | null;
  preview: PlusPreview | null;
  binding: Binding | null;
  changed(value: Entitlements): void;
  activityGeneration(): number;
};
const MembershipContext = createContext<Owner | null>(null);

function sameAccount(left: FeatureSlotContext, right: FeatureSlotContext) {
  return left.sessionGeneration === right.sessionGeneration && left.account.accountId === right.account.accountId &&
    left.account.appAccountToken === right.account.appAccountToken && left.resources.api === right.resources.api;
}

/** Mount around the account shell, outside the route stack. The screen's own
 * guard expires on Back, while delivery belongs to the entire sign-in. */
export function MembershipHost({ ctx, configuration, preview = null, onEntitlements, children }: {
  ctx: FeatureSlotContext;
  configuration: MembershipConfiguration | null;
  preview?: PlusPreview | null;
  onEntitlements(value: Entitlements): void;
  children: ReactNode;
}) {
  const [owner, setOwner] = useState<Owner | null>(null);
  const notify = useRef(onEntitlements);
  useLayoutEffect(() => { notify.current = onEntitlements; }, [onEntitlements]);
  useLayoutEffect(() => {
    if (!ctx.isCurrentSession()) { setOwner(null); return; }
    const changed = (value: Entitlements) => notify.current(value);
    if (preview) {
      const session = createMembershipSession(ctx, { preview, newIdempotencyKey: commandKey });
      const captured = session.ports.captureSession();
      if (!captured || !session.ports.preview) { setOwner(null); return () => session.dispose(); }
      const controller = new MembershipController(session.ports);
      const binding = { controller, isCurrent: captured.isCurrent, configuration: null };
      setOwner({ ctx, configuration, preview, binding, changed, activityGeneration: () => 0 });
      return () => { controller.dispose(); session.dispose(); };
    }
    if (!configuration) { setOwner(null); return; }
    const native = bindFormNativeModule<FormStoreKitNative>('FormStoreKit').module;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const binding = native && createNativeMembership(ctx, {
      configuration, native,
      openManageSubscriptions: async () => { await Linking.openURL('https://apps.apple.com/account/subscriptions'); },
      onEntitlements(value) {
        if (!ctx.isCurrentSession()) return;
        clearTimeout(expiry);
        // Expiration only schedules a fresh read. The server decides whether
        // access renewed, expired or is still covered by another grant.
        const now = Date.now();
        const nextExpiry = value.grants.reduce((next, grant) => {
          const at = grant.active && grant.expiresAt ? Date.parse(grant.expiresAt) : NaN;
          return at > now ? Math.min(next, at) : next;
        }, Infinity);
        if (Number.isFinite(nextExpiry)) expiry = setTimeout(refresh, Math.min(nextExpiry - now, 2_147_483_647));
        notify.current(value);
      },
    });
    let activity = 0;
    setOwner({ ctx, configuration, preview, binding, changed, activityGeneration: () => activity });
    if (!binding) return;
    const { controller } = binding;
    const refresh = () => { if (binding.isCurrent()) void controller.load(); };
    const subscription = AppState.addEventListener('change', state => {
      // A foreground refresh may arrive while checkout is still checking the previous tap.
      activity++;
      if (state === 'active') refresh();
    });
    refresh();
    return () => { clearTimeout(expiry); subscription.remove(); controller.dispose(); };
  }, [configuration, preview, ctx.sessionGeneration, ctx.account.accountId, ctx.account.appAccountToken, ctx.resources, ctx.isCurrentSession]);

  const current = owner && configuration === owner.configuration && preview === owner.preview && sameAccount(ctx, owner.ctx) &&
    ctx.resources === owner.ctx.resources && owner.ctx.isCurrentSession();
  return <MembershipContext.Provider value={current ? owner : null}>{children}</MembershipContext.Provider>;
}

export function renderMembership(ctx: FeatureSlotContext) {
  return <MembershipScreen key={ctx.sessionGeneration} ctx={ctx} />;
}

export function MembershipScreen({ ctx }: { ctx: FeatureSlotContext }) {
  const owner = useContext(MembershipContext);
  const binding = owner && sameAccount(ctx, owner.ctx) ? owner.binding : null;
  const [, redraw] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const state = binding?.controller.getState();
  const selected = state?.products.find(product => product.id === choice) ?? state?.products[0];
  const displayed = useRef<typeof selected>(undefined);
  useLayoutEffect(() => {
    displayed.current = selected;
    return () => { displayed.current = undefined; };
  }, [selected]);
  useEffect(() => {
    if (!binding) return;
    const update = () => redraw(value => value + 1);
    const unsubscribe = binding.controller.subscribe(update);
    update();
    return unsubscribe;
  }, [binding]);
  if (!ctx.isCurrentSession()) return null;
  const current = () => !!binding && binding.isCurrent() && ctx.isCurrentSession();
  if (!owner || !binding || !state || !current()) return <MembershipView backLabel={ctx.backLabel} onBack={ctx.close} />;
  const { configuration, controller } = binding;
  if (!configuration) return <MembershipView backLabel={ctx.backLabel} onBack={ctx.close} preview={{
    state,
    async skip(isPaymentStep) {
      const presented = () => current() && isPaymentStep();
      const access = await controller.skipPayment(presented);
      if (!access || !presented()) return;
      owner.changed(access);
      ctx.close();
    },
  }} />;
  const activity = owner.activityGeneration();
  return <MembershipView backLabel={ctx.backLabel} onBack={ctx.close} membership={{
    configuration, state, selected,
    select(id) { if (current() && controller.getState().canPurchase) setChoice(id); },
    purchase(product) {
      if (displayed.current !== product || !current()) return;
      void controller.purchase(product, () => current() && displayed.current?.id === product.id &&
        owner.activityGeneration() === activity);
    },
    restore() { if (current() && controller.getState().canRestore) void controller.restore(); },
    checkAgain() { if (current() && controller.getState().canCheckAgain) void controller.checkAgain(); },
    manage() { if (current()) void controller.manageSubscriptions(); },
    async openPolicy(key) { if (current()) await Linking.openURL(configuration[key]); },
  }} />;
}
