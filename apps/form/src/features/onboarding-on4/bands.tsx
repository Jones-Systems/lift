// The stripe. A bundle of flat bands that follows one line of points, sampled in a worklet so it can bend with
// the person's movement, morph from one answer to the next and draw itself on. One instance lives behind the
// whole flow: it is never swapped out, so the line made in the first minute is the one the plan hangs from.
// A band that joins grows from nothing and pushes its neighbours aside; one that leaves shrinks away.
import { useEffect, useMemo, useRef } from 'react';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { ReduceMotion, useAnimatedProps, useDerivedValue, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { StyleSheet, View } from 'react-native';
import type { BandShape, StripeColor } from './bandShapes';
import { bandPath, NODES, nodes, STRIPE_SPRING } from './shapes/curve';
import { stripe } from './tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const COLORS = Object.keys(stripe) as StripeColor[];

export type BandsProps = {
  shape: BandShape; width: number; height: number;
  /** 0–1: how far the person has moved. Blends `shape.points` towards `shape.lifted`. */
  drive?: SharedValue<number>;
  reduce: boolean;
  opacity?: number;
};

/** Keeps a leaving colour in its old place while it shrinks, so the others close the gap smoothly. */
function useOrder(colors: readonly StripeColor[]): StripeColor[] {
  const before = useRef<StripeColor[]>([]);
  return useMemo(() => {
    const next = [...colors];
    before.current.forEach((c, i) => { if (!next.includes(c)) next.splice(Math.min(i, next.length), 0, c); });
    before.current = next;
    return next;
  }, [colors]);
}

export function Bands({ shape, width, height, drive, reduce, opacity = 1 }: BandsProps) {
  const from = useSharedValue<number[]>(nodes(shape.points));
  const to = useSharedValue<number[]>(nodes(shape.points));
  const lifted = useSharedValue<number[]>(nodes(shape.lifted ?? shape.points));
  const mix = useSharedValue(1);
  const band = useSharedValue(shape.thick);
  const reveal = useSharedValue(reduce ? 1 : 0);
  const colors = shape.colors.join();
  const order = useOrder(useMemo(() => colors.split(',') as StripeColor[], [colors]));
  const weightOf = () => COLORS.map((c) => { const i = shape.colors.indexOf(c); return i < 0 ? 0 : shape.widths?.[i] ?? 1; });
  const weightFrom = useSharedValue<number[]>(weightOf());
  const weightTo = useSharedValue<number[]>(weightOf());
  const weightMix = useSharedValue(1);
  const widths = shape.widths?.join() ?? '';
  const key = shape.points.join() + (shape.lifted?.join() ?? '');

  const line = useDerivedValue(() => {
    const k = drive ? drive.value : 0;
    const out: number[] = [];
    for (let i = 0; i < NODES * 2; i += 1) {
      const target = to.value[i] + (lifted.value[i] - to.value[i]) * k;
      out.push(from.value[i] + (target - from.value[i]) * mix.value);
    }
    return out;
  }, [drive]);

  useEffect(() => { reveal.value = reduce ? 1 : withTiming(1, { duration: 900, reduceMotion: ReduceMotion.Never }); }, [reveal, reduce]);
  useEffect(() => {
    // Start from the line as it is drawn now, wherever the person had moved it to.
    from.value = [...line.value];
    to.value = nodes(shape.points);
    lifted.value = nodes(shape.lifted ?? shape.points);
    mix.value = 0;
    mix.value = reduce ? 1 : withSpring(1, STRIPE_SPRING);
    band.value = reduce ? shape.thick : withSpring(shape.thick, { stiffness: 120, damping: 15, mass: 1, reduceMotion: ReduceMotion.Never });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, shape.thick, reduce]);
  useEffect(() => {
    const m = weightMix.value;
    weightFrom.value = weightFrom.value.map((v, i) => v + (weightTo.value[i] - v) * m);
    weightTo.value = weightOf();
    weightMix.value = 0;
    weightMix.value = reduce ? 1 : withSpring(1, { stiffness: 70, damping: 13, mass: 1, reduceMotion: ReduceMotion.Never });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors, widths, reduce]);

  const weights = useDerivedValue(() => weightFrom.value.map((v, i) => Math.max(0, v + (weightTo.value[i] - v) * weightMix.value)));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>
        {order.map((c) => <Band key={c} color={c} order={order} line={line} band={band} weights={weights} full={weightTo} reveal={reveal} width={width} height={height} />)}
      </Svg>
    </View>
  );
}

function Band({ color, order, line, band, weights, full, reveal, width, height }: { color: StripeColor; order: readonly StripeColor[]; line: SharedValue<number[]>; band: SharedValue<number>; weights: SharedValue<number[]>; full: SharedValue<number[]>; reveal: SharedValue<number>; width: number; height: number }) {
  const slots = order.map((c) => COLORS.indexOf(c));
  const mine = order.indexOf(color);
  const props = useAnimatedProps(() => {
    let total = 0, before = 0, own = 0;
    for (let i = 0; i < slots.length; i += 1) {
      const w = weights.value[slots[i]];
      if (i < mine) before += w;
      if (i === mine) own = w;
      total += w;
    }
    const wide = band.value * own;
    const whole = full.value[slots[mine]] || 1;
    if (wide < 0.3) return { d: 'M0 0', strokeWidth: 0 };
    // A joining band shoots in along the line at nearly full width; a leaving one runs back the way it came.
    return { d: bandPath(line.value, width, height, (before + own / 2 - total / 2) * band.value * 0.97, Math.min(reveal.value, own / whole)), strokeWidth: Math.min(band.value * whole * 1.02, wide * 1.5 + 2) };
  }, [slots.join(), mine, width, height]);
  return <APath animatedProps={props} stroke={stripe[color]} fill="none" strokeLinejoin="round" strokeLinecap="butt" />;
}
