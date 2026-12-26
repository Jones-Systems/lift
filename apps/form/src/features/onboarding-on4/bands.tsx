// The stripe. A bundle of flat bands that follows one line of points, sampled in a worklet so it can bend with
// the person's movement, morph from one answer to the next and draw itself on. One instance lives behind the
// whole flow: it is never swapped out, so the line made in the first minute is the one the plan hangs from.
import { useEffect } from 'react';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { ReduceMotion, useAnimatedProps, useDerivedValue, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { StyleSheet, View } from 'react-native';
import { POINTS, type BandShape } from './bandShapes';
import { stripe } from './tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const SAMPLES = 52;
export const MAX_BANDS = 5;

/** Catmull-Rom through the control points, then offset sideways, as one polyline path. */
function linePath(points: readonly number[], w: number, h: number, offset: number, reveal: number): string {
  'worklet';
  const n = points.length / 2;
  let d = '';
  let px = 0, py = 0;
  const last = Math.max(2, Math.floor(SAMPLES * reveal));
  for (let i = 0; i <= last; i += 1) {
    const u = Math.min(n - 1.0001, (i / SAMPLES) * (n - 1));
    const k = Math.floor(u);
    const f = u - k;
    const a = Math.max(0, k - 1), b = k, c = Math.min(n - 1, k + 1), e = Math.min(n - 1, k + 2);
    const f2 = f * f, f3 = f2 * f;
    const w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = -1.5 * f3 + 2 * f2 + 0.5 * f, w3 = 0.5 * f3 - 0.5 * f2;
    const g0 = -1.5 * f2 + 2 * f - 0.5, g1 = 4.5 * f2 - 5 * f, g2 = -4.5 * f2 + 4 * f + 0.5, g3 = 1.5 * f2 - f;
    const x = (points[a * 2] * w0 + points[b * 2] * w1 + points[c * 2] * w2 + points[e * 2] * w3) * w;
    const y = (points[a * 2 + 1] * w0 + points[b * 2 + 1] * w1 + points[c * 2 + 1] * w2 + points[e * 2 + 1] * w3) * h;
    const tx = (points[a * 2] * g0 + points[b * 2] * g1 + points[c * 2] * g2 + points[e * 2] * g3) * w;
    const ty = (points[a * 2 + 1] * g0 + points[b * 2 + 1] * g1 + points[c * 2 + 1] * g2 + points[e * 2 + 1] * g3) * h;
    const len = Math.sqrt(tx * tx + ty * ty) || 1;
    const ox = x - (ty / len) * offset, oy = y + (tx / len) * offset;
    // Curve through the midpoints of neighbouring samples: round everywhere with few points.
    if (i === 0) d = `M${ox.toFixed(1)} ${oy.toFixed(1)}`;
    else if (i === last) d += `Q${px.toFixed(1)} ${py.toFixed(1)} ${ox.toFixed(1)} ${oy.toFixed(1)}`;
    else if (i === 1) d += `L${((px + ox) / 2).toFixed(1)} ${((py + oy) / 2).toFixed(1)}`;
    else d += `Q${px.toFixed(1)} ${py.toFixed(1)} ${((px + ox) / 2).toFixed(1)} ${((py + oy) / 2).toFixed(1)}`;
    px = ox; py = oy;
  }
  return d;
}

export type BandsProps = {
  shape: BandShape; width: number; height: number;
  /** 0–1: how far the person has moved. Blends `shape.points` towards `shape.lifted`. */
  drive?: SharedValue<number>;
  reduce: boolean;
  opacity?: number;
};

export function Bands({ shape, width, height, drive, reduce, opacity = 1 }: BandsProps) {
  const from = useSharedValue<number[]>([...shape.points]);
  const to = useSharedValue<number[]>([...shape.points]);
  const lifted = useSharedValue<number[]>([...(shape.lifted ?? shape.points)]);
  const mix = useSharedValue(1);
  const band = useSharedValue(shape.thick);
  const reveal = useSharedValue(reduce ? 1 : 0);
  const key = shape.points.join() + (shape.lifted?.join() ?? '');

  useEffect(() => { reveal.value = reduce ? 1 : withTiming(1, { duration: 900, reduceMotion: ReduceMotion.Never }); }, [reveal, reduce]);
  useEffect(() => {
    const m = mix.value;
    from.value = from.value.map((v, i) => v + (to.value[i] - v) * m);
    to.value = [...shape.points];
    lifted.value = [...(shape.lifted ?? shape.points)];
    mix.value = 0;
    mix.value = reduce ? 1 : withSpring(1, { stiffness: 90, damping: 13, mass: 1, reduceMotion: ReduceMotion.Never });
    band.value = reduce ? shape.thick : withSpring(shape.thick, { stiffness: 120, damping: 15, reduceMotion: ReduceMotion.Never });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, shape.thick, reduce]);

  const line = useDerivedValue(() => {
    const k = drive ? drive.value : 0;
    const out: number[] = [];
    for (let i = 0; i < POINTS * 2; i += 1) {
      const target = to.value[i] + (lifted.value[i] - to.value[i]) * k;
      out.push(from.value[i] + (target - from.value[i]) * mix.value);
    }
    return out;
  });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>
        {Array.from({ length: MAX_BANDS }, (_, i) => (
          <Band key={i} index={i} count={shape.colors.length} color={shape.colors[i]} line={line} band={band} reveal={reveal} width={width} height={height} />
        ))}
      </Svg>
    </View>
  );
}

function Band({ index, count, color, line, band, reveal, width, height }: { index: number; count: number; color?: keyof typeof stripe; line: SharedValue<number[]>; band: SharedValue<number>; reveal: SharedValue<number>; width: number; height: number }) {
  const props = useAnimatedProps(() => ({
    d: linePath(line.value, width, height, (index - (count - 1) / 2) * band.value * 0.97, reveal.value),
    strokeWidth: band.value,
  }), [index, count, width, height]);
  return <APath animatedProps={props} stroke={color ? stripe[color] : 'none'} fill="none" strokeLinejoin="round" strokeLinecap="butt" />;
}
