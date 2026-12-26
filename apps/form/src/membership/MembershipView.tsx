import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../features/shared/tokens';
import {
  ChoiceRow, Choices, Gutter, Nav, Notice, OutlineAction, PlainAction, PrimaryAction, Screen, Section, Subtitle, Title, Txt,
} from '../features/shared/ui';
import type { StoreKitProduct } from '../native/storeKit.types';
import type { MembershipConfiguration } from './nativeMembership';
import type { MembershipState } from './types';

type MembershipActions = {
  configuration: MembershipConfiguration;
  state: MembershipState;
  selected: StoreKitProduct | undefined;
  select(id: string): void;
  purchase(product: StoreKitProduct): void;
  restore(): void;
  manage(): void;
  checkAgain(): void;
  openPolicy(key: 'privacyURL' | 'termsURL'): Promise<void>;
};

function message(state: MembershipState): string | null {
  switch (state.reason) {
    case 'not_loaded': return 'Checking your membership…';
    case 'cancelled': return 'Purchase canceled.';
    case 'offer_changed': return 'The App Store offer changed. Review the latest price and plan before subscribing.';
    case 'purchase_blocked': return 'This account can’t start a new subscription. Review any existing subscription or pending checkout, then check again.';
    case 'eligibility_unknown': return 'Form couldn’t confirm whether this account can subscribe. No purchase started. Check again.';
    case 'scan_incomplete': return 'Some purchases couldn’t be checked. Check again to finish syncing.';
    case 'payments_disabled': return 'In-app purchases are turned off on this device.';
    case 'sandbox_unconfirmed': return 'This build can’t confirm Apple’s test environment. Subscriptions are turned off.';
    case 'products_missing': return 'No plans are available from the App Store right now. Check again later.';
    case 'entitlement_account_mismatch': return 'Form couldn’t match this membership to your account. Sign in again before subscribing.';
    case 'purchase_account_mismatch': return 'Sign in to the Form account you used for this purchase.';
    case 'subscription_management_unavailable': return 'Couldn’t open the App Store. You can manage subscriptions in Apple Settings.';
    case 'restore_effect_unknown': return 'Restore couldn’t be confirmed. Check again to look for an existing purchase.';
    case 'delivery_incomplete': return 'Your access is active. Check again to finish syncing with Apple.';
    case 'apple_revoked': return 'Apple revoked this purchase.';
    case 'apple_expired': return 'This subscription has expired.';
    case 'membership_load_failed': return 'Couldn’t load your membership. Check your connection and try again.';
  }
  switch (state.status) {
    case 'products-loading': return 'Checking your membership…';
    case 'unavailable': return 'App Store purchases aren’t available in this build.';
    case 'purchasing': return 'Complete your request in the App Store.';
    case 'pending': return 'Waiting for Apple’s approval. You can leave this screen. Form will check for the result.';
    case 'verifying': return 'Checking access with Form…';
    case 'unknown': return 'Your purchase is still unconfirmed. Check again without starting another purchase.';
    case 'restore-running': return 'Looking for previous purchases…';
    case 'restore-none': return 'No active membership was found for this account.';
    case 'failed': return 'Form couldn’t verify this purchase. Check again before subscribing.';
    default: return null;
  }
}

type PreviewActions = { state: MembershipState; skip(isPaymentStep: () => boolean): Promise<void> };

function PlusPreviewView({ preview, backLabel, onBack }: {
  preview: PreviewActions; backLabel: string; onBack(): void;
}) {
  const [payment, setPayment] = useState(false);
  const visit = useRef(0);
  const step = visit.current;
  const busy = preview.state.status === 'verifying';
  return (
    <Screen testID="screen-membership" page={payment ? 'payment' : 'plans'} nav={payment
      ? <Nav back="Membership" onBack={() => { visit.current++; setPayment(false); }} /> : <Nav back={backLabel} onBack={onBack} />}>
      <Gutter><Title text={payment ? 'Payment' : 'Membership'} testID={payment ? 'membership-payment' : 'membership-title'} /></Gutter>
      <Section style={s.stack}>
        <View style={s.intro}>
          <Txt role="sectionTitle" accessibilityRole="header">Form Plus</Txt>
          <Txt tone="secondary">{payment
            ? 'Skip payment to use Form Plus on this account. You don’t need to enter payment details.'
            : 'Plan your training, follow your workouts and track your progress with full Form Plus access.'}</Txt>
        </View>
        {payment ? <>
          <Txt role="value" testID="membership-price">No charge</Txt>
          {busy ? <Notice kind="info" text="Checking your access…" captureId="membership-status" announce />
            : preview.state.status === 'failed' ? <Notice kind="error" captureId="membership-status" announce
              text="Couldn’t confirm Form Plus access. Tap Skip to try again." /> : null}
          <PrimaryAction label="Skip" captureId="membership-skip" disabled={busy} loading={busy}
            onPress={() => { if (!busy) void preview.skip(() => visit.current === step); }} />
        </> : <>
          {preview.state.status === 'active' ? <Notice kind="success" captureId="membership-active"
            text="Form Plus is active on this account." /> : null}
          <PrimaryAction label="Continue" captureId="membership-continue" onPress={() => setPayment(true)} />
        </>}
      </Section>
    </Screen>
  );
}

export function MembershipView({ backLabel = 'Settings', onBack, membership, preview }: {
  backLabel?: string; onBack(): void; membership?: MembershipActions; preview?: PreviewActions;
}) {
  const [linkError, setLinkError] = useState(false);
  if (preview) return <PlusPreviewView preview={preview} backLabel={backLabel} onBack={onBack} />;
  const header = <Gutter><Title text="Membership" testID="membership-title" /></Gutter>;
  const nav = <Nav back={backLabel} onBack={onBack} />;
  if (!membership) return (
    <Screen nav={nav} testID="screen-membership">
      {header}
      <Gutter><Subtitle text="Membership purchases aren’t available on this device." /></Gutter>
    </Screen>
  );
  const { state } = membership;
  const active = state.entitlements?.active.includes('form_plus');
  const sandbox = state.entitlements?.grants?.some(grant =>
    grant.active && grant.entitlement === 'form_plus' && grant.source === 'apple' && grant.environment === 'Sandbox');
  const products = active ? [] : state.products;
  const selected = active ? undefined : membership.selected ?? products[0];
  const price = (product: StoreKitProduct) => product.displayPrice + ' / ' + product.displayPeriod;
  const status = message(state);
  const busy = ['products-loading', 'purchasing', 'verifying', 'restore-running'].includes(state.status);
  const open = (key: 'privacyURL' | 'termsURL') => {
    setLinkError(false);
    void membership.openPolicy(key).catch(() => setLinkError(true));
  };
  return (
    <Screen nav={nav} testID="screen-membership">
      {header}
      {active ? <Section tight>
        <Notice kind="success" captureId="membership-active" announce
          text={sandbox ? 'Form Plus test access is active.' : 'Form Plus is active on this account.'} />
      </Section> : null}
      {status ? <Section tight>
        <Notice kind={state.status === 'failed' ? 'error' : state.status === 'unknown' ? 'warning' : 'info'}
          text={status} captureId="membership-status" announce />
      </Section> : null}
      {selected ? (
        <Section style={s.stack}>
          <View style={s.intro}>
            <Txt role="sectionTitle" accessibilityRole="header">{selected.displayName}</Txt>
            <Txt tone="secondary">{selected.description}</Txt>
          </View>
          {products.length === 1
            ? <Txt role="value" testID="membership-price">{price(selected)}</Txt>
            : <Choices>{products.map(product => (
              <ChoiceRow key={product.id} title={price(product)} detail={product.displayName} selected={selected.id === product.id}
                testID={'membership-plan-' + product.id} disabled={!state.canPurchase}
                onPress={() => { if (state.canPurchase) membership.select(product.id); }} />
            ))}</Choices>}
          <Txt role="meta" tone="secondary">Only confirm a Sandbox purchase. Test subscriptions renew automatically until canceled in the App Store.</Txt>
          <PrimaryAction label="Subscribe in Sandbox" captureId="membership-purchase" disabled={!state.canPurchase}
            accessibilityLabel={['Subscribe in Sandbox', selected.displayName, price(selected), !state.canPurchase && status].filter(Boolean).join('. ')}
            loading={state.status === 'purchasing'} onPress={() => { if (state.canPurchase) membership.purchase(selected); }} />
        </Section>
      ) : null}
      <Section style={s.actions}>
        <OutlineAction testID="membership-check" label={state.status === 'failed' ? 'Try again' : 'Check again'}
          disabled={!state.canCheckAgain} onPress={() => { if (state.canCheckAgain) membership.checkAgain(); }} />
        <PlainAction label="Restore purchases" captureId="membership-restore" disabled={!state.canRestore}
          accessibilityLabel={['Restore purchases', !state.canRestore && status].filter(Boolean).join('. ')}
          onPress={() => { if (state.canRestore) membership.restore(); }} />
        <PlainAction label="Manage subscriptions" captureId="membership-manage" disabled={busy}
          onPress={() => { if (!busy) membership.manage(); }} />
      </Section>
      <Section tight style={s.legal}>
        <View style={s.links}>
          <PlainAction label="Terms of Use" chevron={null} captureId="membership-terms" onPress={() => open('termsURL')} />
          <PlainAction label="Privacy Policy" chevron={null} captureId="membership-privacy" onPress={() => open('privacyURL')} />
        </View>
        {linkError ? <Notice kind="error" announce text="Couldn’t open this link. Please try again." /> : null}
      </Section>
    </Screen>
  );
}

const s = StyleSheet.create({
  stack: { gap: t.space.s20 },
  intro: { gap: t.space.s8 },
  actions: { gap: t.space.s8 },
  legal: { borderTopWidth: t.stroke.divider, borderColor: t.color.line, paddingTop: t.space.s12 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.s24 },
});
