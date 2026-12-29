// The two plans, side by side. The ordinary fixed plan is on paper and stands there before anything is answered, because no
// answer changes it. Form's side opens from the right as a deep green field and is the only side that ever moves.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { FIXED_PLAN } from './model';
import { motion as M, size as Z, space as S } from './tokens';
import { EASE, Info, OnField, T, useUi } from './ui';

export function FixedInfo() {
  return (
    <Info title="An ordinary fixed plan" testID="why-info-fixed">
      <T>A schedule written once, for everyone: a printed program, or an app that works like one.</T>
      <T>{`The one beside your plan is a typical example we wrote for this comparison: ${FIXED_PLAN.items.length} exercises, 3 sets of 10, Monday, Wednesday and Friday, for ${FIXED_PLAN.weeks} weeks. It isn’t any company’s plan.`}</T>
      <T>Fixed plans aren’t bad. Plenty of the studies here used one. They just can’t see what changes in your week.</T>
    </Info>
  );
}

/** `open` is whether Form's side has anything to answer yet. `prompt` stands in its place until then. */
export function Split({ open, prompt, fixed, form, undo, onUndo, grow = true }: { open: boolean; prompt: string; fixed: ReactNode; form: ReactNode; /** Something on Form's side just changed. */ undo?: boolean; onUndo?: () => void; grow?: boolean }) {
  const { c, stacked, calm } = useUi(), [w, setW] = useState(0), slide = useSharedValue(open ? 1 : 0);
  useEffect(() => { slide.value = withTiming(open ? 1 : 0, { duration: calm ? M.reduced : M.open, easing: EASE }); }, [open, slide, calm]);
  const move = useAnimatedStyle(() => ({ transform: stacked ? [{ translateY: (1 - slide.value) * 90 }] : [{ translateX: (1 - slide.value) * (w || 400) }], opacity: stacked ? slide.value : 1 }));
  const left = <View style={[s.side, stacked ? s.stackedSide : s.left]}><View style={s.head}><T role="smallStrong" tone="soft" style={s.shrink}>An ordinary fixed plan</T><FixedInfo /></View>{fixed}</View>;
  const right = (
    <OnField>
      <View style={[s.side, stacked ? s.stackedSide : s.right]} accessibilityLiveRegion="polite">
        <View style={s.head}><T role="smallStrong" tone="light" style={s.shrink}>Form</T>{undo && onUndo ? <UndoMark onPress={onUndo} /> : null}</View>
        {form}
      </View>
    </OnField>
  );
  if (stacked) return <View style={[grow && s.grow, { backgroundColor: c.paper }]}>{left}{open ? <Reanimated.View style={[s.stackedField, { backgroundColor: c.field }, move]}>{right}</Reanimated.View> : <View style={s.side}><T tone="soft">{prompt}</T></View>}</View>;
  return (
    <View style={[s.row, grow && s.grow, { backgroundColor: c.paper }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ width: `${Z.fixedShare * 100}%` }}>{left}</View>
      <View style={s.shrink}>
        {open ? null : <View style={[s.side, s.right, s.prompt]}><T tone="soft">{prompt}</T></View>}
        <Reanimated.View pointerEvents={open ? 'auto' : 'none'} aria-hidden={!open} style={[open ? s.field : s.waiting, { backgroundColor: c.field }, move]}>{open ? right : null}</Reanimated.View>
      </View>
    </View>
  );
}

function UndoMark({ onPress }: { onPress: () => void }) {
  return <Pressable testID="why-undo" accessibilityRole="button" accessibilityLabel="Undo the last change" hitSlop={S.m} onPress={onPress} style={({ pressed }) => [s.undo, pressed && s.faded]}><T role="smallStrong" tone="ink" style={s.underline}>Undo</T></Pressable>;
}

/** Form's side answers: new words arrive from where the last ones were heading. Never hides them, only moves them. */
export function Arrive({ k, children, order = 0, style }: { k: string; children: ReactNode; order?: number; style?: StyleProp<ViewStyle> }) {
  const { calm } = useUi(), at = useSharedValue(1), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (calm) return;
    at.value = 0; at.value = withDelay(order * M.stagger, withTiming(1, { duration: M.swap, easing: EASE }));
  }, [k, at, order, calm]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - at.value) * M.from }], opacity: 0.4 + at.value * 0.6 }));
  return <Reanimated.View style={[style, move]}>{children}</Reanimated.View>;
}

/** A row that travels to its new place in a list of rows with one height. */
export function Travel({ to, children, style }: { to: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useUi(), y = useSharedValue(to);
  useEffect(() => { y.value = withTiming(to, { duration: calm ? M.reduced : M.travel, easing: EASE }); }, [to, y, calm]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Reanimated.View style={[s.travel, style, move]}>{children}</Reanimated.View>;
}

/** A bar whose length is a number. Form's grow and shrink; the printed ones are simply there. */
export function Bar({ share, color, track, moves }: { share: number; color: string; track: string; moves?: boolean }) {
  const { calm } = useUi(), at = useSharedValue(moves && !calm ? 0 : share);
  useEffect(() => { at.value = withTiming(share, { duration: moves && !calm ? M.travel : M.reduced, easing: EASE }); }, [share, at, moves, calm]);
  const grow = useAnimatedStyle(() => ({ width: `${at.value * 100}%` }));
  return <View style={[s.track, { backgroundColor: track }]}><Reanimated.View style={[s.bar, { backgroundColor: color }, grow]} /></View>;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', overflow: 'hidden' }, grow: { flexGrow: 1 }, shrink: { flex: 1 },
  side: { gap: S.m, paddingTop: S.l, paddingBottom: S.xl }, left: { paddingLeft: Z.gutter, paddingRight: S.l }, right: { paddingLeft: S.l + S.hair, paddingRight: Z.gutter }, stackedSide: { paddingHorizontal: Z.gutter },
  head: { flexDirection: 'row', alignItems: 'center', gap: S.s, minHeight: Z.mark }, prompt: { paddingTop: S.xxl + S.xl },
  field: { flexGrow: 1, borderTopLeftRadius: Z.turn }, waiting: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderTopLeftRadius: Z.turn }, stackedField: { flexGrow: 1, borderTopLeftRadius: Z.turn, borderTopRightRadius: Z.turn },
  undo: { minHeight: Z.mark, justifyContent: 'center' }, underline: { textDecorationLine: 'underline' }, faded: { opacity: 0.6 },
  travel: { position: 'absolute', left: 0, right: 0, top: 0 }, track: { height: Z.bar, borderRadius: Z.bar / 2, overflow: 'hidden' }, bar: { height: Z.bar, borderRadius: Z.bar / 2 },
});
