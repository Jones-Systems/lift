import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { Easing, ReduceMotion, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useApp, useTheme } from '../app';
import { gradient, mix, shadow } from '../parts/paint';
import { T, Tap } from '../parts/ui';
import { useGrow } from '../parts/motion';
import { part } from '../theme.tokens';
import { plot, s } from './progress.tokens';

/** A small choice kept with the page, so turning to the other version or coming back finds it unchanged. */
export function useKept(name: string, first = 0): [number, (n: number) => void] {
  const { scroll, route } = useApp();
  const key = route.key + ':' + name;
  const [value, set] = useState(() => scroll.get(key) ?? first);
  return [value, n => { scroll.set(key, n); set(n); }];
}
/** The width a page's own content has. */
export function useWidth() {
  const { width, height } = useWindowDimensions(), { space } = useTheme();
  const page = Math.min(width, part.phone.maxWidth);
  return { page, inner: page - space.gutter * 2, height: Math.min(height, part.phone.maxHeight) };
}

/** One of a few. Composed underlines a word in brass; Friendly slides a pill beneath it. */
export function Choice({ options, value, onChange, label, style }: { options: string[]; value: number; onChange: (n: number) => void; label: string; style?: StyleProp<ViewStyle> }) {
  const { c, composed, motion } = useTheme(), { calm } = useApp();
  const [at, place] = useState<Record<number, { x: number; w: number }>>({});
  const x = useSharedValue(-1), w = useSharedValue(0), here = at[value];
  useEffect(() => {
    if (!here) return;
    const first = x.value < 0, to = (v: number) => first || calm ? v : composed ? withTiming(v, { duration: motion.settle, easing: Easing.bezier(...motion.curve), reduceMotion: ReduceMotion.Never }) : withSpring(v, { stiffness: 260, damping: 24, reduceMotion: ReduceMotion.Never });
    x.value = to(here.x) as number; w.value = to(here.w) as number;
  }, [here?.x, here?.w, composed, calm]);
  const mark = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, x.value) }], width: w.value }));
  return <View role="tablist" aria-label={label} style={[composed ? s.choice : [s.pillTrack, { backgroundColor: c.deep }], style]}>
    <Reanimated.View pointerEvents="none" style={[composed ? [s.choiceMark, { backgroundColor: c.accent }] : [s.pillMark, { backgroundColor: c.raised }, shadow('0 2px 8px #193D3826')], mark]} />
    {options.map((o, i) => <View key={o} style={!composed && s.fill} onLayout={e => { const { x: left, width } = e.nativeEvent.layout; place(p => p[i]?.x === left && p[i]?.w === width ? p : { ...p, [i]: { x: left, w: width } }); }}>
      <Tap role="tab" selected={i === value} label={o} onPress={() => onChange(i)} style={composed ? s.choiceItem : s.pillItem}>
        <T role={composed ? 'subheading' : 'label'} tone={i === value ? 'ink' : 'soft'} numberOfLines={1}>{o}</T>
      </Tap>
    </View>)}
  </View>;
}

/** One column of a chart. `parts` stack upward; `open` marks a period that is not over. */
export type Column = { key: string; parts: number[]; value?: string; soft?: string; axis: string; axis2?: string; open?: boolean; best?: boolean };
const SLOTS = 15;
/**
 * Columns counted from the right, so the current period keeps its place while the others
 * re-form around it. Fifteen always exist; the ones a span does not need fold away.
 */
export function Columns({ list, width, height, max, on, chosen, onChoose, label, summary, tones, valueRole, axisHeight, headroom, children, tag }: {
  list: Column[]; width: number; height: number; max: number; on: boolean; chosen: number | null; onChoose: (n: number | null) => void;
  label: string; summary: string; tones: string[]; valueRole: 'subheading' | 'note'; axisHeight: number; headroom: number; children?: ReactNode; tag?: { title: string; note: string } | null;
}) {
  const { c, composed } = useTheme();
  const n = list.length, slot = width / n, bar = Math.min(plot.most, slot * plot.share);
  const pick = useMemo(() => {
    const at = (x: number) => Math.max(0, Math.min(n - 1, Math.floor(x / slot)));
    const drag = Gesture.Pan().runOnJS(true).activeOffsetX([-8, 8]).failOffsetY([-14, 14]).onStart(e => onChoose(at(e.x))).onUpdate(e => onChoose(at(e.x)));
    const tap = Gesture.Tap().runOnJS(true).maxDuration(600).onEnd((e, ok) => { if (ok) { const i = at(e.x); onChoose(i === chosen ? null : i); } });
    return Gesture.Race(drag, tap);
  }, [n, slot, chosen, onChoose]);
  const step = (by: number) => onChoose(Math.max(0, Math.min(n - 1, (chosen ?? n) + by)));
  const sum = (i: number) => list[i].parts.reduce((a, b) => a + b, 0);
  const tall = (i: number) => max > 0 ? sum(i) / max * height : 0;
  return <GestureDetector gesture={pick} touchAction="pan-y">
    <View accessible accessibilityRole="adjustable" aria-label={label + ' ' + summary} aria-valuetext={tag ? tag.title + ', ' + tag.note : 'Nothing chosen'} accessibilityHint="Swipe up or down to read one mark at a time"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      tabIndex={0} {...keys(step)} style={{ width, height: headroom + height + axisHeight }}>
      <View style={[s.baseline, { top: headroom + height, backgroundColor: c.edge }]} />
      {children}
      {Array.from({ length: SLOTS }, (_, r) => { const i = n - 1 - r, col = i >= 0 ? list[i] : undefined;
        return <Upright key={r} col={col} x={slot * i + slot / 2} slot={slot} bar={bar} heights={col ? col.parts.map(v => max > 0 ? v / max * height : 0) : tones.map(() => 0)}
          floor={axisHeight} on={on} delay={Math.max(0, i) * (composed ? 60 : 45)} tones={tones} dim={chosen !== null && chosen !== i} lit={chosen === i} valueRole={valueRole} />; })}
      {tag && chosen !== null && <Tag x={slot * chosen + slot / 2} width={width} {...tag} drop={Math.max(0, headroom + height - tall(chosen))} />}
    </View>
  </GestureDetector>;
}
/** Arrow keys on the web; screen readers on a phone use the actions above. */
const keys = (step: (by: number) => void) => ({ onKeyDown: (e: { key: string; preventDefault(): void }) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); step(by); } } }) as object;

/** Composed draws the upright like a pen and then lets the ink spread; Friendly springs up. */
function Upright({ col, x, slot, bar, heights, floor, on, delay, tones, dim, lit, valueRole }: {
  col?: Column; x: number; slot: number; bar: number; heights: number[]; floor: number; on: boolean; delay: number; tones: string[]; dim: boolean; lit: boolean; valueRole: 'subheading' | 'note';
}) {
  const { c, composed } = useTheme();
  const grow = useGrow(on, delay);
  const X = useEased(x), W = useEased(bar), A = useEased(heights[0] ?? 0), B = useEased(heights[1] ?? 0), D = useEased(dim ? 0.34 : 1, 160);
  const shown = useEased(col ? 1 : 0);
  const place = useAnimatedStyle(() => ({ width: slot, transform: [{ translateX: X.value - slot / 2 }], opacity: shown.value }));
  const up = (v: number) => { 'worklet'; return composed ? 1 - (1 - Math.min(1, v / 0.72)) ** 2 : Math.max(0, v); };
  const side = (v: number) => { 'worklet'; return composed ? plot.stem + (W.value - plot.stem) * Math.max(0, Math.min(1, (v - 0.4) / 0.6)) : W.value; };
  const first = useAnimatedStyle(() => ({ height: A.value * up(grow.value), width: side(grow.value), left: (slot - side(grow.value)) / 2, opacity: D.value }));
  const second = useAnimatedStyle(() => ({ height: Math.max(0, B.value * up(grow.value) - (A.value > 0 ? plot.gap : 0)), bottom: floor + A.value * up(grow.value) + (A.value > 0 ? plot.gap : 0), width: side(grow.value), left: (slot - side(grow.value)) / 2, opacity: D.value }));
  const ride = useAnimatedStyle(() => ({ bottom: floor + (A.value + B.value) * up(grow.value) + 3, opacity: lit ? 0 : D.value < 1 ? 0.62 : 1 }));
  const round = composed ? s.barInk : { borderRadius: bar / 2 };
  const ink = (tone: string) => col?.open ? [s.barOpen, { borderColor: tone, backgroundColor: composed ? c.raised : mix(tone, c.raised, 0.8) }]
    : { backgroundColor: tone, ...(composed ? gradient(`linear-gradient(180deg, ${tone} 0%, ${mix(tone, c.page, 0.16)} 100%)`) : null) };
  const tone = col?.best ? c.chart2 : tones[0];
  return <Reanimated.View pointerEvents="none" style={[s.column, place]}>
    <Reanimated.View style={[s.bar, { bottom: floor }, round, ink(tone), first]} />
    {tones.length > 1 && <Reanimated.View style={[s.bar, round, ink(tones[1]), second]} />}
    {col?.value !== undefined && <Reanimated.View style={[s.value, ride]}>
      {col.soft && <T role="note" tone="soft" numberOfLines={1}>{col.soft}</T>}
      <T role={valueRole} numberOfLines={1}>{col.value}</T>
    </Reanimated.View>}
    {col && <View style={[s.axisText, { top: undefined, bottom: 0, height: floor - 5 }]}>
      <T role="note" tone={lit ? 'ink' : 'soft'} numberOfLines={1}>{col.axis}</T>
      {!!col.axis2 && <T role="note" tone="soft" numberOfLines={1} style={[s.axisSecond, slot < 30 && s.axisStart]}>{col.axis2}</T>}
    </View>}
  </Reanimated.View>;
}
/** Eases to each new value; the first one is simply where it starts. */
export function useEased(to: number, ms?: number): SharedValue<number> {
  const { calm } = useApp(), { motion, composed } = useTheme();
  const v = useSharedValue(to);
  useEffect(() => {
    if (calm) { v.value = to; return undefined; }
    v.value = composed || ms ? withTiming(to, { duration: ms ?? motion.settle * 1.25, easing: Easing.bezier(...motion.curve), reduceMotion: ReduceMotion.Never })
      : withSpring(to, { stiffness: 170, damping: 19, reduceMotion: ReduceMotion.Never });
    return () => cancelAnimation(v);
  }, [to, calm, composed, ms, motion, v]);
  return v;
}

/** What a finger is on, read above it where the hand cannot cover it. */
function Tag({ x, width, title, note, drop }: { x: number; width: number; title: string; note: string; drop: number }) {
  const { c, shape, composed } = useTheme();
  const wide = Math.min(plot.tagWidth, width), left = Math.max(0, Math.min(width - wide, x - wide / 2));
  const L = useEased(left, 180), X = useEased(x, 120);
  const box = useAnimatedStyle(() => ({ transform: [{ translateX: L.value }] }));
  const thread = useAnimatedStyle(() => ({ transform: [{ translateX: X.value - 0.75 }] }));
  return <>
    <Reanimated.View pointerEvents="none" style={[s.thread, { top: 0, height: drop, backgroundColor: composed ? c.deep : c.action }, thread]} />
    <Reanimated.View pointerEvents="none" style={[s.tag, composed ? shape.small : shape.small, { width: wide, backgroundColor: composed ? c.deep : c.action }, shadow('0 6px 18px #2B1D1333'), box]}>
      <T role="subheading" color={composed ? c.onDeep : c.onAction}>{title}</T>
      <T role="note" color={composed ? c.onDeepSoft : c.onAction}>{note}</T>
    </Reanimated.View>
  </>;
}

/** A smooth line that never dips between two points that rise. */
function smooth(points: [number, number][]) {
  const n = points.length, d = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0]));
  const m = points.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return points.reduce((path, p, i) => {
    if (!i) return `M${p[0]} ${p[1]}`;
    const a = points[i - 1], h = (p[0] - a[0]) / 3;
    return path + `C${a[0] + h} ${a[1] + m[i - 1] * h} ${p[0] - h} ${p[1] - m[i] * h} ${p[0]} ${p[1]}`;
  }, '');
}
/** A line drawn from left to right by a small nib that rests at its end. */
export function PenLine({ points, width, height, on, delay = 0, tone, wash, ms = 1500 }: { points: [number, number][]; width: number; height: number; on: boolean; delay?: number; tone: string; wash?: string; ms?: number }) {
  const { calm } = useApp(), { c } = useTheme();
  const v = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (!on) return undefined;
    if (calm) { v.value = 1; return undefined; }
    v.value = withDelay(delay, withTiming(1, { duration: ms, easing: Easing.bezier(0.45, 0.05, 0.25, 1), reduceMotion: ReduceMotion.Never }));
    return () => cancelAnimation(v);
  }, [on, calm, delay, ms, v]);
  const line = smooth(points), end = points[points.length - 1], xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const shown = useAnimatedStyle(() => ({ width: xs[0] + (width - xs[0]) * v.value }));
  const nib = useAnimatedStyle(() => {
    const x = Math.min(end[0], xs[0] + (width - xs[0]) * v.value);
    let i = 1; while (i < xs.length - 1 && xs[i] < x) i += 1;
    const u = (x - xs[i - 1]) / Math.max(1, xs[i] - xs[i - 1]);
    return { transform: [{ translateX: x }, { translateY: ys[i - 1] + (ys[i] - ys[i - 1]) * u }, { scale: 0.7 + 0.3 * v.value }], opacity: v.value > 0.01 ? 1 : 0 };
  });
  const id = 'pen' + tone.slice(1) + Math.round(height);
  return <View pointerEvents="none" style={{ width, height }}>
    <Reanimated.View style={[s.clipLeft, shown]}>
      <Svg width={width} height={height}>
        {wash && <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={wash} stopOpacity={0.34} /><Stop offset="1" stopColor={wash} stopOpacity={0.05} /></LinearGradient></Defs>}
        {wash && <Path d={line + `L${end[0]} ${height}L${xs[0]} ${height}Z`} fill={`url(#${id})`} />}
        <Path d={line} stroke={tone} strokeWidth={plot.line} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Reanimated.View>
    <Reanimated.View style={[s.nib, { backgroundColor: c.chart2 }, shadow(`0 0 0 2.5px ${c.page}`), nib]} />
  </View>;
}
