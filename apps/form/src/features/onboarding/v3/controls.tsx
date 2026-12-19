// v3 selection controls, composed from the foundation's `PressFeedback` and `haptic()` because `ui.tsx`'s
// `ChoiceRow` and `ChipChoice` fire a selection haptic before they know whether anything changed. Here `onPress`
// answers first: a `selection` haptic fires only when the selection really changed, and a refusal (a cap) fires
// one `warning` haptic instead, dropped when another refusal fired in the last 1200 ms.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Pressable, Text, View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Txt } from '../../../variants/a/primitives';
import { maxMultiplier, useEssentialOutline, useTextScale, useTypeStyle } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { haptic, motionScale, springConfig } from '../../shared/motion';
import { Highlight, Shake } from '../../shared/motionFeedback';
import { useReduceMotion } from '../../shared/motionProvider';
import { PressFeedback } from '../../shared/motionPrimitives';
import { Gutter } from '../../shared/ui';
import { actionText, L, t, variantTheme } from '../../shared/tokens';
import { REFUSAL_WINDOW_MS } from './motionLocal';

/** What a control's `onPress` reports. Nothing fires until it has answered. */
export type PressOutcome = { changed: boolean; refused?: boolean };

/* ---------------- refusal gate ---------------- */

export type RefusalGate = {
  /** Increments each time a refusal's feedback actually played. Feed it to `RefusalFlash` as its trigger. */
  count: number;
  /** Plays the warning haptic and bumps `count`, unless one played in the last window. Returns whether it did. */
  refuse(): boolean;
};

const IDLE_GATE: RefusalGate = { count: 0, refuse: () => { haptic('warning'); return true; } };
const RefusalContext = createContext<RefusalGate>(IDLE_GATE);

/** One gate per flow: every control and the Week screen share it, so a refusal never doubles up. */
export function RefusalProvider({ children, now = Date.now }: { children: ReactNode; now?: () => number }) {
  const last = useRef(Number.NEGATIVE_INFINITY);
  const [count, setCount] = useState(0);
  const refuse = useCallback(() => {
    const at = now();
    if (at - last.current < REFUSAL_WINDOW_MS) return false;
    last.current = at;
    haptic('warning');
    setCount(value => value + 1);
    return true;
  }, [now]);
  const value = useMemo<RefusalGate>(() => ({ count, refuse }), [count, refuse]);
  return <RefusalContext.Provider value={value}>{children}</RefusalContext.Provider>;
}

export function useRefusal(): RefusalGate {
  return useContext(RefusalContext);
}

/**
 * A refusal's visible feedback: a shake (travel; absent under Reduce Motion) paired with a warning wash, which
 * stays under Reduce Motion so the refusal is never silent.
 */
export function RefusalFlash({ trigger, children, style, testID }: { trigger: number; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <Shake trigger={trigger || null} style={style} testID={testID}>
      <Highlight trigger={trigger} tone="warning">{children}</Highlight>
    </Shake>
  );
}

/** Settles a control's outcome: selection haptic on a real change, the shared refusal otherwise. */
function useOutcome(gate: RefusalGate) {
  return useCallback((outcome: PressOutcome) => {
    if (outcome.refused) gate.refuse();
    else if (outcome.changed) haptic('selection');
  }, [gate]);
}

/* ---------------- check glyph ---------------- */

/** The state-change mark: pops 0.6 to 1 on `snappy` when it appears. Under Reduce Motion it simply appears. */
function CheckGlyph({ on, size = 16, color = t.color.onAction }: { on: boolean; size?: number; color?: string }) {
  const reduce = useReduceMotion();
  const scale = useSharedValue(on ? 1 : motionScale.pop);
  useEffect(() => {
    if (!on) { scale.value = motionScale.pop; return; }
    scale.value = reduce ? 1 : withSpring(1, springConfig('snappy', reduce));
  }, [on, reduce]);
  const style = useAnimatedStyle(() => ({ opacity: on ? 1 : 0, transform: [{ scale: scale.value }] }));
  return <Reanimated.View style={style}><Icon name="check" size={size} color={color} /></Reanimated.View>;
}

/* ---------------- choice card (Class B) ---------------- */

const selectedColor = variantTheme ? { color: variantTheme.color.selectedInk } : undefined;
const unselectedBorder = variantTheme?.color.controlBorder ?? t.color.line;

/** A whole-row choice: Goals, Experience, Equipment, Check. Min height 56 (64 at Large). */
export function ChoiceCard({ title, detail, selected, multi, onPress, testID, accessibilityHint }: {
  title: string; detail?: string | null; selected: boolean; multi?: boolean;
  onPress: () => PressOutcome; testID: string; accessibilityHint?: string;
}) {
  const { large } = useTextScale();
  const outline = useEssentialOutline();
  const gate = useRefusal();
  const settle = useOutcome(gate);
  return (
    <PressFeedback kind="card" testID={testID} accessibilityRole={multi ? 'checkbox' : 'radio'} accessibilityState={{ checked: selected }}
      accessibilityLabel={detail ? `${title}. ${detail}` : title} accessibilityHint={accessibilityHint}
      onPress={() => settle(onPress())}
      style={[s.card, large && s.cardLarge, selected ? s.cardOn : s.cardOff, outline]}>
      <View style={s.cardText}>
        <Txt role="bodyStrong" style={selected ? selectedColor : undefined}>{title}</Txt>
        {detail ? <Txt role="meta" tone="secondary" style={selected ? selectedColor : undefined}>{detail}</Txt> : null}
      </View>
      <View style={[s.indicator, multi ? s.indicatorBox : s.indicatorDot, selected && s.indicatorOn]}>
        <CheckGlyph on={selected} color={variantTheme?.color.selectedFill ?? t.color.onAction} />
      </View>
    </PressFeedback>
  );
}

/* ---------------- option tile (Class B) ---------------- */

/**
 * A tile in a wrapping row (Days, Length). It never has a fixed height, and its minimum width grows with the
 * text scale so the row reflows from four across to 2 x 2 by itself.
 */
export function OptionTile({ label, selected, onPress, testID, accessibilityLabel }: {
  label: string; selected: boolean; onPress: () => PressOutcome; testID: string; accessibilityLabel?: string;
}) {
  const { large, scaleFor } = useTextScale();
  const outline = useEssentialOutline();
  const gate = useRefusal();
  const settle = useOutcome(gate);
  return (
    <PressFeedback kind="card" testID={testID} accessibilityRole="radio" accessibilityState={{ checked: selected }}
      accessibilityLabel={accessibilityLabel ?? label} onPress={() => settle(onPress())}
      style={[s.tile, large && s.tileLarge, { minWidth: 64 * scaleFor('bodyStrong') }, selected ? s.tileOn : s.tileOff, outline]}>
      <Txt role="bodyStrong" tone={selected ? 'onAction' : 'ink'} style={s.center}>{label}</Txt>
    </PressFeedback>
  );
}

/* ---------------- area chip (Class A) ---------------- */

/** A work-around chip. Class A: the press changes colour only; the check pops when the selection changes. */
export function AreaChip({ label, selected, onPress, testID }: {
  label: string; selected: boolean; onPress: () => PressOutcome; testID: string;
}) {
  const { large } = useTextScale();
  const outline = useEssentialOutline();
  const gate = useRefusal();
  const settle = useOutcome(gate);
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={label}
      onPress={() => settle(onPress())}
      style={({ pressed }) => [s.chip, large && s.chipLarge, selected ? s.chipOn : s.chipOff, pressed && s.chipPressed, outline]}>
      {selected ? <CheckGlyph on size={14} color={actionText} /> : null}
      <Txt role="bodyStrong">{label}</Txt>
    </Pressable>
  );
}

/* ---------------- step title (focus target) ---------------- */

/**
 * The screen title, as a heading `Text` that takes a ref so VoiceOver focus can move to it when the step
 * changes. `ui.tsx`'s `Title` forwards no ref.
 */
export function StepTitle({ text, testID = 'a-question', display, titleRef }: { text: string; testID?: string; display?: boolean; titleRef?: Ref<Text> }) {
  const role = display ? 'display' : 'pageTitle';
  const { style: typeStyle, noNativeScaling } = useTypeStyle(role);
  return (
    <Text ref={titleRef} testID={testID} accessibilityRole="header" maxFontSizeMultiplier={maxMultiplier(role)}
      {...(noNativeScaling ? { allowFontScaling: false } : {})} style={[typeStyle, s.titleInk]}>
      {text}
    </Text>
  );
}

/* ---------------- screen head and body ---------------- */

/** The title block of a screen: an optional eyebrow, the heading and an optional lead line. */
export function ScreenHead({ title, sub, eyebrow, display, titleRef, titleTestID }: {
  title: string; sub?: string; eyebrow?: string; display?: boolean; titleRef?: Ref<Text>; titleTestID?: string;
}) {
  return (
    <Gutter style={s.head}>
      {eyebrow ? <Txt role="meta" tone="secondary">{eyebrow}</Txt> : null}
      <StepTitle text={title} display={display} titleRef={titleRef} testID={titleTestID} />
      {sub ? <Txt role="body" tone="secondary">{sub}</Txt> : null}
    </Gutter>
  );
}

/** The content block under a head, at the page gutter. */
export function ScreenBody({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Gutter style={[s.body, style]}>{children}</Gutter>;
}

const s = StyleSheet.create({
  head: { gap: t.space.s8, paddingTop: t.space.s8, paddingBottom: t.space.s16 },
  body: { gap: t.space.s12 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s12 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: L.choice.gap, minHeight: L.choice.minHeight,
    paddingHorizontal: L.choice.paddingX, paddingVertical: L.choice.paddingY, borderRadius: t.radius.field, borderWidth: t.stroke.selection,
  },
  cardLarge: { minHeight: L.onboardingV3.rowMinHeight },
  cardOn: { backgroundColor: variantTheme?.color.selectedFill ?? t.color.selection, borderColor: actionText },
  cardOff: { backgroundColor: t.color.surface, borderColor: unselectedBorder },
  cardText: { flex: 1, gap: t.space.s2 },
  indicator: { width: L.choice.indicator, height: L.choice.indicator, alignItems: 'center', justifyContent: 'center', borderWidth: t.stroke.control, borderColor: t.color.controlBorder },
  indicatorBox: { borderRadius: t.radius.small / 2 },
  indicatorDot: { borderRadius: t.radius.capsule },
  indicatorOn: { backgroundColor: variantTheme?.color.selectedInk ?? t.color.action, borderColor: variantTheme?.color.selectedInk ?? t.color.action },
  tile: {
    flexGrow: 1, flexBasis: 0, minHeight: L.onboardingV3.chipMinHeight, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: t.space.s12, paddingVertical: t.space.s12, borderRadius: t.radius.field, borderWidth: t.stroke.selection,
  },
  tileLarge: { minHeight: L.onboardingV3.rowMinHeight },
  tileOn: { backgroundColor: t.color.action, borderColor: variantTheme?.color.actionBorder ?? t.color.action },
  tileOff: { backgroundColor: t.color.surface, borderColor: unselectedBorder },
  center: { textAlign: 'center' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: t.layout.frame.minimumTarget,
    paddingHorizontal: t.space.s16, borderRadius: t.radius.chip, borderWidth: t.stroke.selection,
  },
  chipLarge: { minHeight: L.onboardingV3.chipMinHeight },
  chipOn: { backgroundColor: t.color.selection, borderColor: actionText },
  chipOff: { backgroundColor: t.color.surface, borderColor: unselectedBorder },
  chipPressed: { backgroundColor: t.color.selection },
  titleInk: { color: t.color.ink },
});

/** A row that wraps its children onto more lines as the text grows (Days and Length tiles, the area chips). */
export function WrapRow({ children, testID }: { children: ReactNode; testID?: string }) {
  return <View testID={testID} style={s.wrapRow}>{children}</View>;
}
