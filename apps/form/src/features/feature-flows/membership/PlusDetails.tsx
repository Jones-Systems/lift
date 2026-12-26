// How form plus would be paid for: two paper leaves with neither chosen for the person, one plain line about price, what is
// good to know before paying, and two actions of the same size. Nothing here can be bought in this build, and it says so.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon, type IconName } from '../../shared/icons';
import { haptic, motionEasing, springConfig, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useChoiceKeys } from '../friendly/access';
import { APP_NAME, PLUS_NAME } from '../friendly/names';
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
  { icon: 'heart', text: `You keep ${PLUS_NAME} until the period ends.` },
];

/* ---------------- folding paper ---------------- */

const { fold } = page;
const GONE = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true, pointerEvents: 'none' as const };

/** Content that can be put out of reach while it still shows: of touch, of assistive tech, and of the Tab key on the web. */
export function Reach({ gone, children, ...rest }: { gone: boolean; children: ReactNode } & ViewProps) {
  const host = useRef<View>(null);
  useEffect(() => {
    if (Platform.OS === 'web' && host.current) (host.current as unknown as { inert: boolean }).inert = gone;
  }, [gone]);
  return <View ref={host} {...rest} {...(gone ? GONE : null)}>{children}</View>;
}

/** A new sheet of paper settling into place from its top edge. It is readable and tappable from its first frame. */
export function Unfold({ children, style, still }: { children: ReactNode; style?: StyleProp<ViewStyle>; still?: boolean }) {
  const reduced = useReduceMotion();
  const open = useSharedValue(reduced || still ? 1 : fold.turnFrom);
  useEffect(() => { open.value = reduced ? 1 : withTiming(1, timingConfig(fold.openMs, false)); }, [reduced, open]);
  const turning = useAnimatedStyle(() => ({ transform: [{ perspective: fold.perspective }, { rotateX: `${(open.value - 1) * fold.closed}deg` }] }));
  return <Reanimated.View style={[s.hinge, turning, style]}>{children}</Reanimated.View>;
}

/**
 * Paper that folds down out of the line above it and back up into it. It takes up only the height it shows, so what follows moves
 * with its edge. `children` is told when it is on its way out, to leave its name behind.
 */
export function Fold({ open, children }: { open: boolean; children: (live: boolean) => ReactNode }) {
  const reduced = useReduceMotion();
  const [shown, setShown] = useState(open);
  const kept = useRef(children);
  if (open) kept.current = children;
  const height = useSharedValue(0);
  const part = useSharedValue(open ? 1 : fold.start);
  useEffect(() => {
    if (open) {
      setShown(true);
      part.value = reduced ? 1 : withTiming(1, timingConfig(fold.openMs, false));
    } else if (reduced) {
      part.value = fold.start;
      setShown(false);
    } else {
      part.value = withTiming(0, timingConfig(fold.closeMs, false, motionEasing.inOut), (done) => { if (done) { part.value = fold.start; scheduleOnRN(setShown, false); } });
    }
  }, [open, reduced, part]);
  const room = useAnimatedStyle(() => ({ height: height.value * Math.cos(((1 - part.value) * fold.closed * Math.PI) / 180) }));
  const turning = useAnimatedStyle(() => ({
    opacity: interpolate(part.value, [0, fold.goneBelow], [0, 1], 'clamp'),
    transform: [{ perspective: fold.perspective }, { rotateX: `${(part.value - 1) * fold.closed}deg` }],
  }));
  if (!open && !shown) return null;
  return (
    <Reanimated.View style={room}>
      <Reanimated.View style={[s.hinge, turning]} onLayout={(event) => { height.value = event.nativeEvent.layout.height; }}>
        <Reach gone={!open}>{kept.current(open)}</Reach>
      </Reanimated.View>
    </Reanimated.View>
  );
}

/**
 * Two panels of one sheet, folded like a map: they open out from the line above and fold back up into it. While it is leaving it
 * takes no room, so the page under it is already in place.
 */
function MapFold({ leaving, still, onGone, children }: { leaving: boolean; still: boolean; onGone: () => void; children: readonly [ReactNode, ReactNode] }) {
  const reduced = useReduceMotion();
  const part = useSharedValue(reduced || still ? 1 : fold.start);
  const first = useSharedValue<number>(fold.panel);
  const gone = useRef(onGone);
  gone.current = onGone;
  useEffect(() => {
    const end = () => gone.current();
    if (reduced) { part.value = 1; if (leaving) end(); return; }
    part.value = leaving
      ? withTiming(0, timingConfig(fold.closeMs, false, motionEasing.inOut), (done) => { if (done) scheduleOnRN(end); })
      : withTiming(1, timingConfig(fold.openMs, false));
  }, [leaving, reduced, part]);
  const upper = useAnimatedStyle(() => ({
    opacity: interpolate(part.value, [0, fold.goneBelow], [0, 1], 'clamp'),
    transform: [{ perspective: fold.perspective }, { rotateX: `${(part.value - 1) * fold.closed}deg` }],
  }));
  const lower = useAnimatedStyle(() => ({
    opacity: interpolate(part.value, [0, fold.goneBelow], [0, 1], 'clamp'),
    transform: [
      { translateY: first.value * (Math.cos(((1 - part.value) * fold.closed * Math.PI) / 180) - 1) },
      { perspective: fold.perspective }, { rotateX: `${(1 - part.value) * fold.closed}deg` },
    ],
  }));
  return (
    <View style={leaving ? s.noRoom : null}>
      <Reach gone={leaving} style={leaving ? s.over : null}>
        <Reanimated.View style={[s.hinge, upper]} onLayout={(event) => { first.value = event.nativeEvent.layout.height; }}>{children[0]}</Reanimated.View>
        <Reanimated.View style={[s.hinge, lower]}>{children[1]}</Reanimated.View>
      </Reach>
    </View>
  );
}

/* ---------------- choosing a plan ---------------- */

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

function Leaf({ plan, on, live, onChoose }: { plan: (typeof PLANS)[number]; on: boolean; live: boolean; onChoose: () => void }) {
  const { large, compact } = useFlowEnv();
  const reduced = useReduceMotion();
  const lift = useSharedValue(on ? 1 : 0);
  useEffect(() => { lift.value = withSpring(on ? 1 : 0, springConfig('snappy', reduced)); }, [on, lift, reduced]);
  const raised = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value * page.pay.onLift }] }));
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: lift.value }] }));
  return (
    <Reanimated.View style={[large ? null : s.leafShare, raised]}>
      <Pressable testID={live ? `membership-plan-${plan.id}` : undefined} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on}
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

/** `leaving` while it folds away; `still` when the page opened on it, so there is nothing to unfold from. */
export function PlusDetails({ plan, leaving, still, onPlan, onStay, onGone, onReveal }: {
  plan: PlanId | null; leaving: boolean; still: boolean; onPlan: (plan: PlanId) => void; onStay: () => void; onGone: () => void;
  /** What is good to know opened at the foot of the page, which may be off screen. */
  onReveal: () => void;
}) {
  const { large, stacked, height } = useFlowEnv();
  const tight = height < page.scene.short && !large;
  const [open, setOpen] = useState(false);
  const chevron = useGlyph('inline');
  const info = useLineGlyph('inline', 'meta');
  const live = !leaving;
  const keys = useChoiceKeys();
  const id = (name: string) => (live ? name : undefined);
  return (
    <MapFold leaving={leaving} still={still} onGone={onGone}>
      <View style={[s.upper, tight && s.tight]} testID={id('membership-plans')}>
        <T role="bodyStrong" accessibilityRole="header" aria-level={2}>Choose a plan</T>
        <View ref={keys} accessibilityRole="radiogroup" accessibilityLabel="Choose a plan" style={[s.leaves, large && s.column]}>
          {PLANS.map((item) => <Leaf key={item.id} plan={item} on={item.id === plan} live={live} onChoose={() => onPlan(item.id)} />)}
        </View>
      </View>
      <View style={[s.lower, tight && s.tightLower]}>
        <T role="meta" tone="secondary" testID={id('membership-preview-note')}>App Store prices aren’t shown in this preview.</T>
        <View style={[s.actions, stacked && s.column]}>
          <View style={stacked ? null : s.share}><QuietButton label={`Stay with ${APP_NAME}`} testID={id('membership-stay')} onPress={onStay} style={s.stay} /></View>
          <RestingButton label="Subscribe" reason="Preview only. Nothing can be bought here." sticker="Preview" testID={id('membership-subscribe')}
            stickerTestID={id('membership-preview-tag')} style={stacked ? null : s.share} />
        </View>
        <View>
          <View style={[s.last, stacked && s.lastStacked]}>
            <View style={[s.reason, stacked ? null : s.flex]}>
              <View style={{ marginTop: info.top }}><Icon name="info" size={info.size} color={friendly.color.secondary} /></View>
              <T role="meta" tone="secondary" style={s.flex} testID={id('membership-subscribe-reason')}>Preview only. Nothing can be bought here.</T>
            </View>
            <Pressable testID={id('membership-good-to-know')} accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
              onPress={() => { haptic('selection'); setOpen(!open); if (!open) onReveal(); }} style={({ pressed }) => [s.more, pressed && s.morePressed]}>
              <T role="bodyStrong" tone="action">Good to know</T>
              <View><Icon name={open ? 'chevron-up' : 'chevron-down'} size={chevron} color={friendly.color.action} /></View>
            </Pressable>
          </View>
          <Fold open={open}>{() => <View style={s.goodRoom}><View style={s.good}>{GOOD_TO_KNOW.map((item) => <GoodLine key={item.text} {...item} />)}</View></View>}</Fold>
        </View>
      </View>
    </MapFold>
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
  hinge: { transformOrigin: 'top center' },
  noRoom: { height: 0 },
  over: { position: 'absolute', left: 0, right: 0, top: 0 },
  upper: { gap: page.pay.gap, paddingTop: page.pay.top },
  lower: { gap: page.pay.gap, paddingTop: page.pay.gap },
  tight: { gap: page.pay.tightGap },
  tightLower: { gap: page.pay.tightGap, paddingTop: page.pay.tightGap },
  last: { flexDirection: 'row', alignItems: 'center', gap: page.button.rowGap, marginTop: page.pay.rowGap - page.pay.gap },
  lastStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 0, marginTop: 0 },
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
  goodRoom: { paddingTop: page.good.topGap },
  good: { gap: page.good.gap, padding: page.good.padding, borderRadius: page.good.radius, borderCurve: 'continuous', backgroundColor: friendly.color.hillFar },
  goodLine: { flexDirection: 'row', alignItems: 'flex-start', gap: page.good.gap },
  actions: { flexDirection: 'row', gap: page.button.gap, marginTop: page.pay.actionsTop },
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
