// A workout as one line. Each movement is a length of ribbon in its colour with one wave for every set, and the wave is
// the real path of the body in one repetition: a deep squat waves deep, a held plank stays flat.
import { useEffect } from 'react';
import { View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedProps, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { travelOf, type PointName } from '../core/figure';
import type { ExerciseId } from '../core/library';
import { useCalm } from './kit';
import { hueOf, time } from './tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const SAMPLES = 20;
/** The hand when it travels; for a bridge or a calf raise, whatever part of the body goes furthest. */
const POINTS: readonly PointName[] = ['handN', 'hip', 'head', 'kneeN'];
const beats: Partial<Record<ExerciseId, readonly number[]>> = {};

/** Heights through one repetition, 0 at the lowest and up to 1 at the highest, starting and ending at the same place. */
export function beatOf(id: ExerciseId): readonly number[] {
  const known = beats[id];
  if (known) return known;
  const paths = POINTS.map((point) => {
    const ys = travelOf(id, point, SAMPLES).map(([, y]) => y);
    return { ys, low: Math.max(...ys), reach: Math.max(...ys) - Math.min(...ys) };
  });
  const best = paths[0].reach > 18 ? paths[0] : paths.reduce((a, b) => (b.reach > a.reach ? b : a));
  // Starting from the lowest moment makes every set begin and end in a dip.
  const first = best.ys.indexOf(best.low);
  const deep = Math.min(1, best.reach / 70 + 0.25);
  return (beats[id] = best.reach < 4 ? best.ys.map(() => 0.4) : best.ys.map((_, i) => ((best.low - best.ys[(first + i) % SAMPLES]) / best.reach) * deep));
}

export type Move = { key: string; id: ExerciseId; sets: number };

function Segment({ beat, sets, x, width, height, stroke, color, still, order }: {
  beat: readonly number[]; sets: number; x: number; width: number; height: number; stroke: number; color: string; still: boolean; order: number;
}) {
  const calm = useCalm();
  const up = useSharedValue(still && !calm ? 0 : 1);
  useEffect(() => { up.value = calm ? 1 : withDelay(order * time.stagger, withSpring(still ? 0 : 1, { stiffness: 120, damping: 14, mass: 1, reduceMotion: ReduceMotion.Never })); }, [still, calm, order, up]);
  const props = useAnimatedProps(() => {
    const steps = sets * SAMPLES;
    const floor = height - stroke / 2;
    let d = '';
    for (let i = 0; i <= steps; i += 1) {
      const rise = (0.4 + (beat[i % SAMPLES] - 0.4) * up.value) * (height - stroke);
      d += `${i ? 'L' : 'M'}${(x + stroke / 2 + ((width - stroke) * i) / steps).toFixed(1)} ${(floor - rise).toFixed(1)}`;
    }
    return { d };
  });
  return <APath animatedProps={props} d="" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
}

/** Decorative: the list beside it says the same in words. Only the first `reached` movements wave; the rest lie flat. */
export function Ribbon({ moves, width, height, stroke = 9, reached = moves.length, order = 0 }: { moves: readonly Move[]; width: number; height: number; stroke?: number; reached?: number; order?: number }) {
  const gap = 5;
  const total = moves.reduce((sum, move) => sum + move.sets, 0);
  const each = (width - gap * (moves.length - 1)) / total;
  let x = 0;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {moves.map((move, n) => {
          const from = x;
          x += each * move.sets + gap;
          return <Segment key={move.key} beat={beatOf(move.id)} sets={move.sets} x={from} width={each * move.sets} height={height} stroke={stroke} color={hueOf(move.id).base} still={n >= reached} order={order} />;
        })}
      </Svg>
    </View>
  );
}
