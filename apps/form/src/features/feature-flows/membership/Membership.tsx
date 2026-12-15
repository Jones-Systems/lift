// Membership v2. One clean member card says what this account has. Under it, plan choice is laid out in
// the open: what is included, who bills, how to cancel. This public build has no store prices, so every plan
// is labelled Preview, its price line says so in words, and Subscribe is unavailable with the reason beside
// it. Restore and Redeem are plain actions. When the status can't be confirmed the screen says that, hides
// plan choice so nobody starts a second purchase, and offers Retry beside Restore.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Icon, semanticIcon, type IconName } from '../../shared/icons';
import { BusyIndicator } from '../../shared/inline';
import { haptic } from '../../shared/motion';
import {
  ActionButton, ActionRow, Card, Divider, Field, FlowScreen, GradientFill, LinkAction, Note, QuietButton, ScreenHeader, SectionTitle, Stack, T, Tag,
  useFlowEnv,
} from '../kit';
import { flow, t } from '../tokens';

export const MEMBERSHIP_STATES = [
  { id: 'member', label: 'Member' },
  { id: 'unknown', label: 'Status unknown' },
  { id: 'restore-none', label: 'Nothing to restore' },
  { id: 'redeem', label: 'Redeem' },
  { id: 'active', label: 'Plus active' },
] as const;

export type MembershipState = (typeof MEMBERSHIP_STATES)[number]['id'];

type Status = 'free' | 'unknown' | 'checking' | 'active';
type PlanId = 'monthly' | 'yearly';

const PLANS: readonly { id: PlanId; name: string; cadence: string }[] = [
  { id: 'monthly', name: 'Monthly', cadence: 'Renews each month until you cancel.' },
  { id: 'yearly', name: 'Yearly', cadence: 'Renews once a year until you cancel.' },
];

const INCLUDED: readonly { icon: IconName; text: string }[] = [
  { icon: 'message-circle', text: 'Ask your coach by voice or text' },
  { icon: 'eye', text: 'Form review for your recorded sets' },
  { icon: 'users-round', text: 'Small groups in Community' },
];

const STATUS_WORDS: Record<Status, { plan: string; line: string; tag: string; icon: IconName; tone: 'neutral' | 'success' | 'preview' }> = {
  free: { plan: 'Form', line: 'Free plan. Your plan, workouts and history are included.', tag: 'Free', icon: 'user-round', tone: 'neutral' },
  active: { plan: 'Form Plus', line: 'Form Plus is active on this account.', tag: 'Active', icon: 'badge-check', tone: 'success' },
  unknown: { plan: 'Form', line: 'We couldn’t confirm your membership just now.', tag: 'Not confirmed', icon: 'circle-question-mark', tone: 'preview' },
  checking: { plan: 'Form', line: 'Checking your membership…', tag: 'Checking', icon: 'loader-circle', tone: 'neutral' },
};

export function Membership({ state }: { state: MembershipState }) {
  const { stacked, large } = useFlowEnv();
  const [status, setStatus] = useState<Status>(state === 'active' ? 'active' : state === 'unknown' ? 'unknown' : 'free');
  const [plan, setPlan] = useState<PlanId>('yearly');
  const [restore, setRestore] = useState<'idle' | 'running' | 'none'>(state === 'restore-none' ? 'none' : 'idle');
  const [redeeming, setRedeeming] = useState(state === 'redeem');
  const [code, setCode] = useState('');
  const [codeResult, setCodeResult] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  useEffect(() => clear, []);

  // A deep-linked Restore or Redeem screen opens on the section it is about, as if the person had just pressed it.
  const scroll = useRef<ScrollView>(null);
  const revealed = useRef(false);
  const reveal = (event: LayoutChangeEvent) => {
    if (revealed.current || (state !== 'restore-none' && state !== 'redeem')) return;
    revealed.current = true;
    scroll.current?.scrollTo({ y: Math.max(0, event.nativeEvent.layout.y - flow.frame.sectionGap), animated: false });
  };

  const retry = () => {
    clear();
    setStatus('checking');
    timer.current = setTimeout(() => setStatus('active'), flow.member.checkMs);
  };
  const runRestore = () => {
    clear();
    setRestore('running');
    timer.current = setTimeout(() => setRestore('none'), flow.member.checkMs);
  };

  const words = STATUS_WORDS[status];
  const unsettled = status === 'unknown' || status === 'checking';

  return (
    <FlowScreen testID="membership" scrollRef={scroll}>
      <ScreenHeader eyebrow="Account" title="Membership" testID="membership-title" />

      <View style={s.memberCard} testID="membership-card" accessible
        accessibilityLabel={`Member card. ${words.plan}. ${words.line}`}>
        <GradientFill stops={flow.gradient.memberCard} radius={flow.member.cardRadius} />
        <View style={s.cardTop}>
          <View style={s.cardMark}>
            {status === 'checking' ? <BusyIndicator decorative color={t.color.ink} /> : <Icon name={words.icon} color={t.color.ink} />}
          </View>
          <Tag label={words.tag} tone={words.tone} testID="membership-status-tag" />
        </View>
        <View style={s.cardText}>
          <T role="caption" tone="secondary">Form member</T>
          <T role={stacked ? 'sectionTitle' : 'exerciseTitle'} testID="membership-plan-name">{words.plan}</T>
          <T role="meta" tone="secondary" accessibilityLiveRegion="polite" testID="membership-status-line">{words.line}</T>
        </View>
      </View>

      {status === 'unknown' ? (
        <Note tone="warning" icon="circle-question-mark" testID="membership-unknown" title="Your purchase is still unconfirmed"
          text="Nothing new was charged. Check again without starting another purchase.">
          <ActionButton size="compact" label="Retry" icon={semanticIcon.retry} accessibilityLabel="Retry. Check your membership again." testID="membership-retry"
            onPress={retry} style={s.inline} />
          <QuietButton size="compact" label="Restore purchases" testID="membership-unknown-restore" onPress={runRestore} loading={restore === 'running'} />
        </Note>
      ) : null}
      {unsettled ? (
        <View style={s.hint} testID="membership-plans-hidden">
          <Icon name="lock-keyhole" size="inline" color={t.color.secondary} />
          <T role="meta" tone="secondary" style={s.flex}>Plans are hidden until your status is confirmed, so a purchase can’t be started twice.</T>
        </View>
      ) : null}

      {status === 'active' ? (
        <Card testID="membership-active">
          <T role="bodyStrong" accessibilityRole="header">Included with Form Plus</T>
          <Included />
          <Divider />
          <T role="meta" tone="secondary">Billed by the App Store. You can change or cancel it in your Apple account settings.</T>
          <QuietButton label="Manage in the App Store" icon="external-link" testID="membership-manage" />
        </Card>
      ) : null}

      {status === 'free' ? (
        <Stack gap="block" testID="membership-plans">
          <View style={[s.plansHead, stacked && s.plansHeadStacked]}>
            {stacked ? <SectionTitle text="Form Plus plans" /> : <View style={s.flex}><SectionTitle text="Form Plus plans" /></View>}
            <Tag label="Preview" tone="preview" icon="eye" testID="membership-preview-tag" />
          </View>
          <Note tone="info" testID="membership-preview-note"
            text="This is a preview of plan choice. Prices come from the App Store and aren’t shown in this build, and nothing can be bought here." />
          <View accessibilityRole="radiogroup" accessibilityLabel="Plan" style={s.planList}>
            {PLANS.map((item) => {
              const on = item.id === plan;
              return (
                <Pressable key={item.id} testID={`membership-plan-${item.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
                  accessibilityLabel={`${item.name}. Preview: price not shown. ${item.cadence}`} onPress={() => { haptic('selection'); setPlan(item.id); }}
                  style={({ pressed }) => [s.plan, on && s.planOn, pressed && !on && s.planPressed]}>
                  <View style={[s.indicator, on && s.indicatorOn]}>{on ? <View style={s.indicatorDot} /> : null}</View>
                  <View style={s.planText}>
                    <T role="bodyStrong">{item.name}</T>
                    <T role="meta" tone="secondary">{item.cadence}</T>
                    <View style={s.price}><T role="meta">Price shown at checkout · preview</T></View>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Card testID="membership-included">
            <T role="bodyStrong" accessibilityRole="header">What Form Plus adds</T>
            <Included />
            <Divider />
            <T role="meta" tone="secondary">Billed by the App Store. Cancel any time in your Apple account settings; you keep Plus until the period ends.</T>
          </Card>
          <ActionButton label="Subscribe" disabled reason="Preview only. Purchases aren’t available in this build." testID="membership-subscribe" />
        </Stack>
      ) : null}

      {status !== 'checking' ? (
        <Stack gap="tight" testID="membership-recover" onLayout={reveal}>
          <SectionTitle text="Already a member?" detail="Bring back a purchase made with this Apple account, or use a code." />
          {restore === 'none' ? (
            <Note tone="info" testID="membership-restore-none" title="Nothing to restore" text="No active membership was found for this account.">
              <QuietButton size="compact" label="Check again" icon={semanticIcon.retry} testID="membership-restore-again" onPress={runRestore} style={s.grow} />
              <QuietButton size="compact" label="Redeem a code" testID="membership-restore-redeem" onPress={() => { setRestore('idle'); setRedeeming(true); }} style={s.grow} />
            </Note>
          ) : null}
          {redeeming ? (
            <Card testID="membership-redeem">
              <Field label="Code" value={code} onChangeText={(text) => { setCode(text.toUpperCase()); setCodeResult(false); }} placeholder="FORM-1234" autoCapitalize="characters"
                testID="membership-code" />
              {codeResult ? (
                <Note tone="info" testID="membership-code-result" text="This is a preview, so no code was redeemed. In the app, Plus would start right away." />
              ) : null}
              <ActionRow style={large ? undefined : s.top}>
                <ActionButton size="compact" label="Redeem code" disabled={code.trim().length < 6} reason="Enter the code from your invitation." testID="membership-redeem-send"
                  onPress={() => setCodeResult(true)} style={large ? undefined : s.flex} />
                <QuietButton size="compact" label="Cancel" testID="membership-redeem-cancel" onPress={() => { setRedeeming(false); setCodeResult(false); }} />
              </ActionRow>
            </Card>
          ) : restore !== 'none' && status !== 'unknown' ? (
            <ActionRow>
              <QuietButton label={restore === 'running' ? 'Looking for purchases' : 'Restore purchases'} loading={restore === 'running'} testID="membership-restore"
                onPress={runRestore} style={s.grow} />
              <QuietButton label="Redeem a code" testID="membership-open-redeem" onPress={() => setRedeeming(true)} style={s.grow} />
            </ActionRow>
          ) : status === 'unknown' ? (
            <LinkAction label="Redeem a code" trailing="chevron-right" testID="membership-open-redeem" onPress={() => setRedeeming(true)} />
          ) : null}
        </Stack>
      ) : null}
    </FlowScreen>
  );
}

function Included() {
  return (
    <View style={s.included}>
      {INCLUDED.map((item) => (
        <View key={item.text} style={s.includedRow}>
          <View style={s.includedIcon}><Icon name={item.icon} size="notice" color={t.color.action} /></View>
          <T style={s.flex}>{item.text}</T>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  inline: { alignSelf: 'auto' },
  /** Beside each other when they fit; each takes the full row when they wrap. */
  grow: { flexGrow: 1 },
  top: { alignItems: 'flex-start' },
  memberCard: {
    minHeight: flow.member.cardMinHeight, borderRadius: flow.member.cardRadius, borderCurve: 'continuous', padding: flow.member.cardPadding,
    gap: flow.member.cardGap, justifyContent: 'space-between', backgroundColor: t.color.surface, boxShadow: flow.shadow.raised,
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: flow.member.rowGap },
  cardMark: {
    width: flow.member.markSize, height: flow.member.markSize, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.color.surface, boxShadow: flow.shadow.card,
  },
  cardText: { gap: flow.member.textGap },
  hint: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.frame.tightGap },
  plansHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: flow.member.rowGap },
  plansHeadStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  planList: { gap: flow.member.planGap },
  plan: {
    flexDirection: 'row', alignItems: 'flex-start', gap: flow.member.rowGap, padding: flow.member.planPadding, borderRadius: flow.member.planRadius,
    borderCurve: 'continuous', borderWidth: flow.member.planBorder, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
  },
  planOn: { borderColor: t.color.ink, boxShadow: `inset 0 0 0 ${flow.member.planBorder}px ${t.color.ink}` },
  planPressed: { backgroundColor: t.color.selection },
  planText: { flex: 1, minWidth: 0, gap: flow.member.textGap },
  price: {
    alignSelf: 'flex-start', marginTop: flow.frame.hairGap, paddingHorizontal: flow.tag.paddingX, paddingVertical: flow.tag.paddingY,
    borderRadius: flow.tag.radius, borderWidth: flow.tag.borderWidth, borderStyle: 'dashed', borderColor: flow.color.control, maxWidth: '100%',
  },
  indicator: {
    width: flow.member.indicator, height: flow.member.indicator, borderRadius: t.radius.capsule, borderWidth: flow.member.indicatorBorder,
    borderColor: t.color.controlBorder, alignItems: 'center', justifyContent: 'center',
  },
  indicatorOn: { borderColor: t.color.action },
  indicatorDot: { width: flow.member.indicatorDot, height: flow.member.indicatorDot, borderRadius: t.radius.capsule, backgroundColor: t.color.action },
  included: { gap: flow.member.includeGap },
  includedRow: { flexDirection: 'row', alignItems: 'flex-start', gap: flow.member.includeGap },
  includedIcon: { marginTop: flow.member.includeIconTop },
});
