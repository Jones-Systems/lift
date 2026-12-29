// Small moving parts that the plan and the workout share: numbers that roll, steppers, a section that opens from its own
// row, and the soft change of light on the green.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { P, TIME } from './plan-tokens';
import { DISPLAY_CAP, motion as M, size as Z, space as S, type, type TypeRole } from './tokens';
import { EASE, IconButton, T, useField, useUi, type Tone } from './ui';

/** Words or a number that roll to their new value: up when it grew, down when it shrank. */
export function Roll({ value, text, role = 'heading', tone, style, center }: { value: number; text: string; role?: TypeRole; tone?: Tone; style?: StyleProp<ViewStyle>; center?: boolean }) {
  const { calm, scale } = useUi(), at = useSharedValue(1), dir = useSharedValue(1), last = useRef({ value, text }), [old, setOld] = useState<string | null>(null);
  const display = role === 'display' || role === 'title' || role === 'heading' || role === 'figure', high = type[role].lineHeight * (display ? Math.min(scale, DISPLAY_CAP) : scale);
  useEffect(() => {
    if (last.current.text === text) return;
    const before = last.current; last.current = { value, text };
    if (calm) return;
    dir.value = value >= before.value ? 1 : -1; setOld(before.text); at.value = 0;
    at.value = withTiming(1, { duration: TIME.roll, easing: EASE }, (done) => { if (done) runOnJS(setOld)(null); });
  }, [value, text, calm, at, dir]);
  const coming = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * high * dir.value }] }));
  const going = useAnimatedStyle(() => ({ transform: [{ translateY: -at.value * high * dir.value }] }));
  return (
    <View style={[s.clip, style]}>
      <Reanimated.View style={coming}><T role={role} tone={tone} numberOfLines={1} style={center && s.center}>{text}</T></Reanimated.View>
      {old === null ? null : <Reanimated.View aria-hidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, going]}><T role={role} tone={tone} numberOfLines={1} style={center && s.center}>{old}</T></Reanimated.View>}
    </View>
  );
}

/** One number with a minus and a plus. `big` is the one used while training. */
export function Stepper({ value, onChange, step, min, max, unit, label, testID, big, sub }: {
  value: number; onChange: (next: number) => void; step: number; min: number; max: number; unit: string; label: string; testID: string; big?: boolean; /** Words in place of the unit, under the number. */ sub?: string;
}) {
  const { c, scale } = useUi(), field = useField(), k = Math.min(scale, DISPLAY_CAP);
  const change = (by: number) => { const next = Math.min(max, Math.max(min, value + by)); if (next !== value) onChange(next); };
  return (
    <View style={[s.stepper, big && s.stepperBig, { backgroundColor: big ? 'transparent' : field ? c.field : c.quiet }]} accessible={false}>
      <IconButton icon="minus" label={`Less: ${label}, now ${value} ${unit}`} disabled={value <= min} onPress={() => change(-step)} testID={`${testID}-less`} />
      <View style={[s.cell, { minWidth: (big ? P.stepCellWide : P.stepCell) * k }]} accessible accessibilityLabel={`${label}: ${value} ${unit}`} accessibilityLiveRegion="polite">
        <Roll value={value} text={String(value)} role={big ? 'figure' : 'heading'} center style={s.wide} />
        <T role="small" tone="soft" style={s.center} numberOfLines={1}>{sub ?? unit}</T>
      </View>
      <IconButton icon="plus" label={`More: ${label}, now ${value} ${unit}`} disabled={value >= max} onPress={() => change(step)} testID={`${testID}-more`} />
    </View>
  );
}

/** Opens downward from where it is: what is under it moves down to make room. Closed content is not kept. */
export function Grow({ open, children, onSettled }: { open: boolean; children: ReactNode; onSettled?: () => void }) {
  const { calm } = useUi(), [shown, setShown] = useState(open), [free, setFree] = useState(open), high = useRef(0), at = useSharedValue(open ? 1 : 0), full = useSharedValue(0), settled = useRef(onSettled);
  settled.current = onSettled;
  const done = (wasOpen: boolean) => { if (wasOpen) { setFree(true); settled.current?.(); } else setShown(false); };
  const go = (to: 0 | 1) => { at.value = withTiming(to, { duration: calm ? M.reduced : TIME.grow, easing: EASE }, (ok) => { if (ok) runOnJS(done)(to === 1); }); };
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setFree(false);
    if (open) { setShown(true); if (shown && high.current) go(1); } else go(0);
  }, [open]);
  const box = useAnimatedStyle(() => ({ height: at.value * full.value }));
  if (!shown) return null;
  return (
    <Reanimated.View style={[s.clip, free ? null : box]}>
      <View style={free ? null : s.measure} onLayout={(e) => { const h = e.nativeEvent.layout.height; if (!h) return; const fresh = !high.current; high.current = h; full.value = h; if (fresh && open && !free) go(1); }}>{children}</View>
    </Reanimated.View>
  );
}

/** One soft change of light on the green, toward the top right. No picture in it. */
export function FieldLight() {
  const { c } = useUi(), id = `why-light-${useId().replace(/\W/g, '')}`;
  return (
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs><RadialGradient id={id} cx="92" cy="26" r="78" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={c.fieldRaised} stopOpacity="0.95" /><Stop offset="0.5" stopColor={c.fieldRaised} stopOpacity="0.32" /><Stop offset="1" stopColor={c.fieldRaised} stopOpacity="0" /></RadialGradient></Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Counts from nothing to a value once, for totals. Calm people see the total. */
export function useCount(to: number, run: boolean): number {
  const { calm } = useUi(), [n, setN] = useState(calm ? to : 0);
  useEffect(() => {
    if (!run) return undefined;
    if (calm) { setN(to); return undefined; }
    let id = 0; const from = Date.now(), ease = Easing.out(Easing.cubic);
    const step = () => { const p = Math.min(1, (Date.now() - from) / TIME.count); setN(Math.round(to * ease(p))); if (p < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [to, run, calm]);
  return n;
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' }, center: { textAlign: 'center' }, wide: { alignSelf: 'stretch' }, measure: { position: 'absolute', left: 0, right: 0, top: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: Z.target / 2, minHeight: Z.target }, stepperBig: { gap: S.xs }, cell: { alignItems: 'center', justifyContent: 'center' },
});
