// A workout as one ribbon, like the profile of a walk. Each movement is a length of it in its own colour with one hill for
// every set, and the hill is the real path of the body in one repetition: a deep squat is steep, a held plank stays flat.
import { useEffect } from 'react';
import { View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedProps, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { travelOf, type PointName } from '../core/figure';
import type { ExerciseId } from '../core/library';
import { useCalm } from './kit';
import { hueOf } from './tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const SAMPLES = 24;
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
  const deep = Math.min(1, best.reach / 60 + 0.3);
  if (best.reach < 4) return (beats[id] = best.ys.map(() => 0));
  const raw = best.ys.map((_, i) => (best.low - best.ys[(first + i) % SAMPLES]) / best.reach);
  // The clip pauses at both ends; evened out over a few samples those pauses become the round top and foot of a hill.
  const even = raw.map((_, i) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].reduce((sum, k) => sum + raw[(i + k + SAMPLES) % SAMPLES], 0) / 9);
  const [low, high] = [Math.min(...even), Math.max(...even)];
  return (beats[id] = even.map((v) => ((v - low) / (high - low)) * deep));
}

export type Move = { key: string; id: ExerciseId; sets: number; reps?: number };

/** Softens the corners of the joins between a hill and the gap beside it. */
const SOFT = 4;
/** The ribbon's own thickness before any hill, as a share of its height. */
const FLAT = 0.14;

function Segment({ beat, sets, x, width, height, color, still }: { beat: readonly number[]; sets: number; x: number; width: number; height: number; color: string; still: boolean }) {
  const calm = useCalm();
  const up = useSharedValue(still && !calm ? 0 : 1);
  useEffect(() => { up.value = calm ? 1 : withSpring(still ? 0 : 1, { stiffness: 130, damping: 16, mass: 1, reduceMotion: ReduceMotion.Never }); }, [still, calm, up]);
  const props = useAnimatedProps(() => {
    const steps = sets * beat.length;
    const room = height - SOFT;
    const [left, right] = [x + SOFT / 2, x + width - SOFT / 2];
    let d = `M${left} ${height - SOFT / 2}`;
    for (let i = 0; i <= steps; i += 1) {
      const y = height - SOFT / 2 - room * (FLAT + (1 - FLAT) * beat[i % beat.length] * up.value);
      d += `L${(left + ((right - left) * i) / steps).toFixed(1)} ${y.toFixed(1)}`;
    }
    return { d: `${d}L${right} ${height - SOFT / 2}Z` };
  });
  return <APath animatedProps={props} d="" fill={color} stroke={color} strokeWidth={SOFT} strokeLinejoin="round" />;
}

/** Decorative: the list beside it says the same in words. Only the first `reached` movements have risen; the rest lie flat. */
export function Ribbon({ moves, width, height, reached = moves.length }: { moves: readonly Move[]; width: number; height: number; reached?: number }) {
  const gap = 4;
  const total = moves.reduce((sum, move) => sum + move.sets, 0);
  const each = (width - gap * (moves.length - 1)) / total;
  let x = 0;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {moves.map((move, n) => {
          const from = x;
          x += each * move.sets + gap;
          return <Segment key={move.key} beat={beatOf(move.id)} sets={move.sets} x={from} width={each * move.sets} height={height} color={hueOf(move.id).base} still={n >= reached} />;
        })}
      </Svg>
    </View>
  );
}
