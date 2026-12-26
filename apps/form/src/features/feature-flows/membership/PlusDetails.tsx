// How form plus would be paid for: two paper leaves with neither chosen for the person, one plain line about price, what is
// good to know before paying, and two actions of the same size. Nothing here can be bought in this build, and it says so.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { Icon, type IconName } from '../../shared/icons';
import { haptic, springConfig, staggerDelay } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { APP_NAME } from '../friendly/names';
import { friendly } from '../friendly/tokens';
import { QuietButton, T, useFlowEnv, useGlyph, useLineGlyph } from '../kit';
import { t } from '../tokens';
import { page } from './tokens';
import { LeafArt } from './paperArt';

export type PlanId = 'monthly' | 'yearly';

const PLANS: readonly { id: PlanId; name: string; cadence: string }[] = [
  { id: 'monthly', name: 'Monthly', cadence: 'Renews each month until you cancel' },
  { id: 'yearly', name: 'Yearly', cadence: 'Renews once a year until you cancel' },
];

const GOOD_TO_KNOW: readonly { icon: IconName; text: string }[] = [
  { icon: 'badge-check', text: 'Billed by the App Store.' },
  { icon: 'calendar-days', text: 'Cancel any time in your Apple account settings.' },
  { icon: 'heart', text: 'You keep plus until the period ends.' },
];

/** Paper unfolding downwards from its top edge. It is readable and tappable from its first frame. */
export function Unfold({ index = 0, children, style, testID }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const reduced = useReduceMotion();
  const turn = useSharedValue(reduced ? 0 : page.unfold.from);
  useEffect(() => { turn.value = reduced ? 0 : withDelay(staggerDelay(index, reduced), withSpring(0, { ...page.unfold.spring })); }, [reduced, index, turn]);
  const unfolding = useAnimatedStyle(() => ({ transform: [{ perspective: page.unfold.perspective }, { rotateX: `${turn.value}deg` }] }));
  return <Reanimated.View testID={testID} style={[s.unfold, unfolding, style]}>{children}</Reanimated.View>;
}

/** An action that isn't available yet: still clearly a button, resting on soft paper, with its reason beside it. */
export function RestingButton({ label, reason, sticker, testID, stickerTestID, style }: {
  label: string; reason?: string; sticker?: string; testID?: string; stickerTestID?: string; style?: StyleProp<ViewStyle>;
}) {
  const { large } = useFlowEnv();
  // Stuck on the corner; large text needs the whole width, so there it sits under the label instead.
  const tag = sticker ? <View style={[s.sticker, large ? null : s.stickerCorner]} pointerEvents="none" testID={stickerTestID}><T role="caption">{sticker}</T></View> : null;
  return (
    <View style={style}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason} accessibilityState={{ disabled: true }} aria-disabled disabled style={s.resting}>
        <T role="button" style={s.restingLabel}>{label}</T>
        {large ? tag : null}
      </Pressable>
      {large ? null : tag}
    </View>
  );
}

function Leaf({ plan, on, onChoose }: { plan: (typeof PLANS)[number]; on: boolean; onChoose: () => void }) {
  const { large, compact } = useFlowEnv();
  const reduced = useReduceMotion();
  const lift = useSharedValue(on ? 1 : 0);
  useEffect(() => { lift.value = withSpring(on ? 1 : 0, springConfig('lively', reduced)); }, [on, lift, reduced]);
  const raised = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value * page.pay.onLift }] }));
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: lift.value }] }));
  return (
    <Reanimated.View style={[large ? null : s.leafShare, raised]}>
      <Pressable testID={`membership-plan-${plan.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on}
        accessibilityLabel={`${plan.name}. ${plan.cadence}.`} onPress={() => { haptic('selection'); onChoose(); }}
        style={({ pressed }) => [s.leaf, on && s.leafOn, pressed && !on && s.leafPressed]}>
        <View style={s.leafHead}>
          <View style={[s.mark, on && s.markOn]}><Reanimated.View style={[s.markDot, dot]} /></View>
          <T role="bodyStrong" style={s.flex}>{plan.name}</T>
        </View>
        <T role="meta" tone="secondary">{plan.cadence}</T>
      </Pressable>
      <View style={s.leafArt} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><LeafArt id={plan.id} size={compact ? page.pay.artCompact : page.pay.art} /></View>
    </Reanimated.View>
  );
}

export function PlusDetails({ plan, onPlan, onStay }: { plan: PlanId | null; onPlan: (plan: PlanId) => void; onStay: () => void }) {
  const { large, stacked } = useFlowEnv();
  const [open, setOpen] = useState(false);
  const chevron = useGlyph('inline');
  const info = useLineGlyph('inline', 'meta');
  return (
    <View style={s.root} testID="membership-plans">
      <View>
        <View style={s.payHead}>
          <T role="bodyStrong" accessibilityRole="header">How you’d pay</T>
          <Pressable testID="membership-good-to-know" accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
            onPress={() => { haptic('selection'); setOpen(!open); }} style={({ pressed }) => [s.more, pressed && s.morePressed]}>
            <T role="bodyStrong" tone="action">Good to know</T>
            <View><Icon name={open ? 'chevron-up' : 'chevron-down'} size={chevron} color={friendly.color.action} /></View>
          </Pressable>
        </View>
        {open ? <Unfold><View style={s.good}>{GOOD_TO_KNOW.map((item) => <GoodLine key={item.text} {...item} />)}</View></Unfold> : null}
      </View>
      <Unfold>
        <View accessibilityRole="radiogroup" accessibilityLabel="How you’d pay" style={[s.leaves, large && s.column]}>
          {PLANS.map((item) => <Leaf key={item.id} plan={item} on={item.id === plan} onChoose={() => onPlan(item.id)} />)}
        </View>
      </Unfold>
      <T role="meta" tone="secondary" testID="membership-preview-note">Prices come from the App Store and aren’t shown in this preview.</T>
      <View style={[s.actions, stacked && s.column]}>
        <View style={stacked ? null : s.share}><QuietButton label={`Stay with ${APP_NAME}`} testID="membership-stay" onPress={onStay} style={s.stay} /></View>
        <RestingButton label="Subscribe" reason="This is a preview, so nothing can be bought here." sticker="Preview" testID="membership-subscribe"
          stickerTestID="membership-preview-tag" style={stacked ? null : s.share} />
      </View>
      <View style={s.reason}>
        <View style={{ marginTop: info.top }}><Icon name="info" size={info.size} color={friendly.color.secondary} /></View>
        <T role="meta" tone="secondary" style={s.flex} testID="membership-subscribe-reason">This is a preview, so nothing can be bought here.</T>
      </View>
    </View>
  );
}

function GoodLine({ icon, text }: { icon: IconName; text: string }) {
  const glyph = useLineGlyph('inline');
  return (
    <View style={s.goodLine}>
      <View style={{ marginTop: glyph.top }}><Icon name={icon} size={glyph.size} color={friendly.color.leaf} /></View>
      <T style={s.flex}>{text}</T>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  unfold: { transformOrigin: 'top center' },
  root: { gap: page.pay.gap },
  payHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: page.button.gap },
  more: { flexDirection: 'row', alignItems: 'center', gap: friendly.space.hair, minHeight: friendly.target, borderRadius: friendly.radius.pill },
  morePressed: { backgroundColor: friendly.color.hillFar },
  column: { flexDirection: 'column' },
  leaves: { flexDirection: 'row', gap: page.pay.cardGap },
  leafShare: { flex: 1, minWidth: 0 },
  leaf: {
    flexGrow: 1, padding: page.pay.padding, borderRadius: page.pay.radius, borderCurve: 'continuous', gap: page.pay.textGap,
    backgroundColor: friendly.color.white, boxShadow: friendly.shadow.paper,
  },
  leafOn: { backgroundColor: friendly.color.sunSoft, boxShadow: friendly.shadow.lifted },
  leafPressed: { backgroundColor: friendly.color.dawn },
  leafHead: { flexDirection: 'row', alignItems: 'center', gap: friendly.space.tight },
  /** Tucked over the corner, like a leaf clipped to the page. */
  leafArt: { position: 'absolute', top: page.pay.artTop, right: page.pay.artRight },
  mark: {
    width: page.pay.mark, height: page.pay.mark, borderRadius: friendly.radius.pill, borderWidth: page.pay.markBorder, borderColor: page.color.mark,
    alignItems: 'center', justifyContent: 'center', backgroundColor: friendly.color.white,
  },
  markOn: { borderColor: page.color.on },
  markDot: { width: page.pay.markDot, height: page.pay.markDot, borderRadius: friendly.radius.pill, backgroundColor: page.color.on },
  good: { marginBottom: page.good.below, gap: page.good.gap, padding: page.good.padding, borderRadius: page.good.radius, borderCurve: 'continuous', backgroundColor: friendly.color.hillFar },
  goodLine: { flexDirection: 'row', alignItems: 'flex-start', gap: page.good.gap },
  actions: { flexDirection: 'row', gap: page.button.gap },
  share: { flex: 1, minWidth: 0 },
  stay: { paddingHorizontal: page.button.paddingX },
  resting: {
    minHeight: page.button.minHeight, borderRadius: page.button.radius, borderCurve: 'continuous', paddingHorizontal: page.button.paddingX,
    paddingVertical: page.already.paddingY, gap: page.button.stickerGap, alignItems: 'center', justifyContent: 'center', backgroundColor: friendly.color.sunSoft,
  },
  restingLabel: { color: friendly.color.secondary, textAlign: 'center' },
  sticker: {
    paddingHorizontal: page.tag.paddingX, paddingVertical: page.tag.paddingY,
    borderRadius: page.tag.radius, backgroundColor: t.color.surface, boxShadow: friendly.shadow.paper,
  },
  stickerCorner: { position: 'absolute', top: page.button.stickerTop, right: page.button.stickerRight },
  reason: { flexDirection: 'row', alignItems: 'flex-start', gap: page.button.reasonGap },
});
