// Membership: plan and entitlement cards, purchase/restore/promo progress with original-operation recovery, billing
// transparency and family sharing. The screen only presents the consumer's state; purchase safety (account binding,
// receipt delivery, no replay after an ambiguous effect) stays in MembershipController and the integration session.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { haptic } from '../features/shared/motion';
import { t } from '../features/shared/tokens';
import { Gutter, Nav, Screen, Section, Subtitle, TextAnswer, Title, Txt } from '../features/shared/ui';
import { FamilySection } from './FamilySection';
import { BillingFacts, EntitlementCard, GuardedAction, PlanCard, StateCard, useStoreState } from './MembershipParts';
import type { MembershipConsumer, MembershipConsumerState } from './membershipConsumer';
import {
  billingFacts, entitlementView, isBusyStatus, membershipActions, membershipStatusView, planViews,
} from './presentation';

type Intent = 'purchase' | 'restore' | 'check' | 'redeem' | 'manage';

/** First frame before the consumer exists: reads as loading, offers no action. */
export const MEMBERSHIP_LOADING: MembershipConsumerState = {
  membership: { status: 'unavailable', products: [], entitlements: null, reason: 'not_loaded',
    canPurchase: false, canRestore: false, canRedeem: false, canCheckAgain: false },
  family: { family: { status: 'unavailable', snapshot: null, reason: 'not_loaded' },
    invitations: { status: 'unavailable', items: [], reason: 'not_loaded' }, busy: false },
  navigation: { activity: 'unavailable', groups: 'unavailable' },
};

export function formatMembershipDate(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export type MembershipScreenProps = {
  consumer: MembershipConsumer | null;
  /** The signed-in account; family rows label it "You". */
  accountId: string;
  onBack(): void;
  backLabel?: string;
  formatDate?: (iso: string) => string;
};

export function MembershipScreen({ consumer, accountId, onBack, backLabel = 'Settings', formatDate = formatMembershipDate }: MembershipScreenProps) {
  const state = useStoreState(consumer, MEMBERSHIP_LOADING);
  const membership = state.membership;
  const [selected, setSelected] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [promoOffered, setPromoOffered] = useState(false);
  const intent = useRef<Intent | null>(null);
  const previous = useRef(membership.status);

  useEffect(() => { if (membership.canRedeem) setPromoOffered(true); }, [membership.canRedeem]);

  // One haptic for the outcome of the person's own action; none for background loads or intermediate steps.
  useEffect(() => {
    if (previous.current === membership.status) return;
    previous.current = membership.status;
    if (!intent.current || isBusyStatus(membership.status)) return;
    intent.current = null;
    if (membership.status === 'active') haptic('success');
    else if (membership.status === 'unknown' || membership.status === 'pending') haptic('warning');
    else if (membership.status === 'failed') haptic('error');
  }, [membership.status]);

  const products = membership.products;
  // A single plan is preselected; a selection whose product disappeared is dropped.
  const selectedId = selected && products.some(product => product.id === selected) ? selected
    : products.length === 1 ? products[0].id : null;
  const status = membershipStatusView(membership);
  const actions = membershipActions(membership, { selectedProductId: selectedId, code, promoOffered });
  const plans = planViews(products);
  const chosen = plans.find(plan => plan.id === selectedId) ?? null;
  const entitlement = entitlementView(membership.entitlements, formatDate);
  const verifyingFor = (kind: Intent) => membership.status === 'verifying' && intent.current === kind;

  const act = (kind: Intent, operation: (target: MembershipConsumer) => Promise<void>) => {
    if (!consumer) return;
    intent.current = kind;
    void operation(consumer);
  };
  const redeem = () => act('redeem', async target => {
    await target.redeem(code);
    const after = target.getState().membership.status;
    if (after !== 'unknown' && after !== 'failed') setCode('');
  });

  return (
    <Screen testID="membership-screen" nav={<Nav back={backLabel} onBack={onBack} />}>
      <Gutter>
        <Title text="Membership" testID="membership-title" />
        <Subtitle text="Your plan, receipts and family access. Nothing is charged until you confirm with Apple." />
      </Gutter>
      <Section>
        {entitlement ? (
          <EntitlementCard view={entitlement}>
            <GuardedAction label="Manage subscription" icon="external-link" view={actions.manage} testID="membership-manage"
              onPress={() => act('manage', target => target.manageSubscriptions())} />
          </EntitlementCard>
        ) : null}
        {entitlement && status.tone === 'success' ? null : (
          <StateCard testID="membership-status" stateKey={`${membership.status}:${membership.reason ?? ''}`} tone={status.tone}
            title={status.title} detail={status.detail} reference={status.reference}>
            <GuardedAction kind="primary" label="Check again" icon="refresh-cw" view={actions.checkAgain} testID="membership-check-again"
              loading={verifyingFor('check')} onPress={() => act('check', target => target.checkAgain())} />
            <GuardedAction label="Try again" icon="rotate-cw" view={actions.retryLoad} testID="membership-retry"
              onPress={() => { void consumer?.load(); }} />
          </StateCard>
        )}
        {plans.length && !entitlement ? (
          <View accessibilityRole="radiogroup" accessibilityLabel="Plans" style={s.plans} testID="membership-plans">
            {plans.map((plan, index) => (
              <PlanCard key={plan.id} plan={plan} index={index} selected={plan.id === selectedId}
                disabled={!membership.canPurchase} onSelect={() => setSelected(plan.id)} />
            ))}
          </View>
        ) : null}
        <GuardedAction kind={actions.checkAgain.visible ? 'outline' : 'primary'} testID="membership-purchase"
          label={chosen ? `${chosen.renews ? 'Subscribe' : 'Buy'} for ${chosen.price}` : 'Continue to the App Store'}
          view={actions.purchase} loading={membership.status === 'purchasing' || verifyingFor('purchase')}
          onPress={() => { if (selectedId) act('purchase', target => target.purchase(selectedId)); }} />
        <GuardedAction label="Restore purchases" icon="rotate-ccw" view={actions.restore} testID="membership-restore"
          loading={membership.status === 'restore-running'} onPress={() => act('restore', target => target.restore())} />
      </Section>
      {actions.redeem.visible ? (
        <Section>
          <Txt role="sectionTitle" accessibilityRole="header">Have a code?</Txt>
          <TextAnswer label="Promo code" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={64} testID="membership-code" />
          <GuardedAction label="Redeem code" icon="sparkles" view={actions.redeem} testID="membership-redeem"
            loading={verifyingFor('redeem')} onPress={redeem} />
        </Section>
      ) : null}
      <Section>
        <Txt role="sectionTitle" accessibilityRole="header">How billing works</Txt>
        <BillingFacts facts={billingFacts(membership)} />
      </Section>
      <FamilySection consumer={consumer} state={state.family} viewerAccountId={accountId} />
    </Screen>
  );
}

const s = StyleSheet.create({
  plans: { gap: t.space.s12 },
});
