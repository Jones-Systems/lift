// Helpers for things that stand on the stripe or answer a tap: they use the stripe's own spring, so art and stripe
// move as one.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { bandPath, nodes, pointAt, STRIPE_SPRING } from '../shapes/curve';
import { round, sp, white } from '../tokens';
import { Tap, Txt, useUi } from '../ui';
import { q } from './questions.tokens';

const APath = Reanimated.createAnimatedComponent(Path);
/** One confident settle: it gives a little and is still. */
export const LAND = { stiffness: 260, damping: 29, mass: 1, reduceMotion: ReduceMotion.Never } as const;

/** Follows `target` with the stripe's spring, starting from wherever it is now, or from `from` when it first appears. */
export function useRide(target: number, reduce: boolean, from = target): SharedValue<number> {
  const v = useSharedValue(reduce ? target : from);
  const last = useRef(reduce ? target : from);
  useEffect(() => {
    if (last.current === target) return;
    last.current = target;
    // Setting the value first stops any running spring, as the stripe itself does when it gets a new shape.
    v.value = Number(v.value);
    v.value = reduce ? target : withSpring(target, STRIPE_SPRING);
  }, [target, reduce, v]);
  return v;
}

/** A line of points that moves exactly as the stripe does. It comes up from `below` (a share of the picture's height)
 *  while the stripe arrives from the screen before, so ground and stripe meet and settle together. */
export function useLand(points: readonly number[], reduce: boolean, below = 0): SharedValue<number[]> {
  const enter = below && !reduce;
  const from = useSharedValue(nodes(points).map((v, i) => (enter && i % 2 ? v + below : v)));
  const to = useSharedValue(nodes(points));
  const mix = useSharedValue(enter ? 0 : 1);
  const key = points.join();
  const first = useRef(key);
  useEffect(() => { if (enter) mix.value = withSpring(1, STRIPE_SPRING); /* once, on arrival */ }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (first.current === key) return;
    first.current = key;
    const m = mix.value;
    from.value = from.value.map((v, i) => v + (to.value[i] - v) * m);
    to.value = nodes(points);
    mix.value = 0;
    mix.value = reduce ? 1 : withSpring(1, STRIPE_SPRING);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reduce]);
  return useDerivedValue(() => from.value.map((v, i) => v + (to.value[i] - v) * mix.value));
}

/** Solid ground under the stripe. */
export function Ground({ land, width, height, depth, offset, color }: { land: SharedValue<number[]>; width: number; height: number; depth: number; offset: number; color: string }) {
  const props = useAnimatedProps(() => {
    return { d: `${bandPath(land.value, width, height, offset, 1)}L${(width * 1.2).toFixed(0)} ${depth}L${(-width * 0.2).toFixed(0)} ${depth}Z` };
  }, [width, height, depth, offset]);
  return <Svg pointerEvents="none" width={width} height={depth} style={s.over}><APath animatedProps={props} fill={color} /></Svg>;
}

/** The colour of an answer runs both ways along the stripe from where it was picked, then thins into its own band. */
export function Splash({ points, at, times, color, wide, width, height }: { points: readonly number[]; at: number; times: number; color: string; wide: number; width: number; height: number }) {
  const p = useSharedValue(1);
  useEffect(() => {
    if (!times) return;
    p.value = 0;
    p.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never });
  }, [times, p]);
  const key = points.join();
  const props = useAnimatedProps(() => {
    if (p.value >= 1) return { d: 'M0 0', strokeWidth: 0 };
    const reach = 0.012 + p.value * 1.05;
    return { d: stretch(points, width, height, Math.max(0, at - reach), Math.min(1, at + reach)), strokeWidth: wide * 1.1 * (1 - p.value ** 3) };
  }, [key, at, wide, width, height]);
  return <Svg pointerEvents="none" width={width} height={height} style={s.over}><APath animatedProps={props} stroke={color} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}
/** The part of the line between two shares of its length, as one smooth path. */
function stretch(line: readonly number[], w: number, h: number, from: number, to: number): string {
  'worklet';
  const n = line.length / 2 - 1;
  const [ax, ay] = pointAt(line, from), [zx, zy] = pointAt(line, to);
  const q: number[] = [ax * w, ay * h];
  for (let i = Math.ceil(from * n + 0.2); i <= to * n - 0.2; i += 1) q.push(line[i * 2] * w, line[i * 2 + 1] * h);
  q.push(zx * w, zy * h);
  const last = q.length / 2 - 1;
  let d = `M${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  for (let i = 0; i < last; i += 1) {
    const b = Math.max(0, i - 1) * 2, a = i * 2, c = a + 2, e = Math.min(last, i + 2) * 2;
    d += `C${(q[a] + (q[c] - q[b]) / 6).toFixed(1)} ${(q[a + 1] + (q[c + 1] - q[b + 1]) / 6).toFixed(1)} ${(q[c] - (q[e] - q[a]) / 6).toFixed(1)} ${(q[c + 1] - (q[e + 1] - q[a + 1]) / 6).toFixed(1)} ${q[c].toFixed(1)} ${q[c + 1].toFixed(1)}`;
  }
  return d;
}

/** Swells a little and settles whenever `on` changes. The first drawing stays still. */
export function Hop({ on, children, style, by = 0.06 }: { on: string | number | boolean; children: ReactNode; style?: StyleProp<ViewStyle>; by?: number }) {
  const { reduce } = useUi();
  const v = useSharedValue(0);
  const last = useRef(on);
  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    if (reduce) return;
    v.value = 1;
    v.value = withSpring(0, LAND);
  }, [on, reduce, v]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: 1 + v.value * by }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}

/** One of a few answers side by side: a round shape that turns green, with no tick to push the words about. */
export function Choice({ label, detail, name, on, onPress, testID, children, style }: { label: string; detail?: string; name?: string; on: boolean; onPress: () => void; testID: string; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const ui = useUi();
  return (
    <View style={style}>
      <Tap role="radio" on={on} label={name ?? label} onPress={onPress} testID={testID} style={[s.choice, { backgroundColor: on ? ui.action : white, borderColor: ui.ink, borderWidth: ui.easier ? q.slim : 0 }, detail ? s.roomy : null]}>
        {children}
        <Txt role="strong" align="center" tone={on ? 'white' : 'ink'}>{label}</Txt>
        {detail ? <Txt role="meta" align="center" tone={on ? 'white' : 'soft'}>{detail}</Txt> : null}
      </Tap>
    </View>
  );
}

const s = StyleSheet.create({
  over: { position: 'absolute', left: 0, top: 0 },
  choice: { minHeight: sp.s48, borderRadius: round.l, paddingHorizontal: sp.s2, paddingVertical: sp.s8, alignItems: 'center', justifyContent: 'center', gap: sp.s2 }, roomy: { paddingHorizontal: sp.s16 },
});
