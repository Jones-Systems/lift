// One body that goes from pose to pose, for the moments a repetition is not playing: through the movements of a workout
// before it starts, and from the last repetition to standing still. Echoes trail it and fold back in as it settles.
import { memo, useEffect } from 'react';
import { View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useDerivedValue, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { standingClip } from '../../features/shared/figure/exercises';
import { FIGURE_BOX, keyPoints, P, pointsAt, pointsOf, type PointName } from '../core/figure';
import { EXERCISES, type ExerciseId, type HeldLoad } from '../core/library';
import { useCalm } from './kit';

const APath = Reanimated.createAnimatedComponent(Path);
const never = { reduceMotion: ReduceMotion.Never } as const;
type Points = SharedValue<number[]>;

/** At ease, both arms hanging together. */
export const STANDING: number[] = pointsOf(standingClip.keys[0], standingClip, 'none');
for (const [far, near] of [[P.elbowF, P.elbowN], [P.wristF, P.wristN], [P.handF, P.handN]]) STANDING.splice(far * 2, 2, STANDING[near * 2], STANDING[near * 2 + 1]);
/** Bent at the hips with the hands low: where a weight is put down from. */
export const BENT: number[] = keyPoints('romanian-deadlift');
const FLOOR = 216;

/** Half the thickness of what is drawn round a point. */
const ROUND: Partial<Record<PointName, number>> = { head: 15, hip: 13, handN: 9, handF: 9 };
const bounds: Partial<Record<ExerciseId, { top: number; left: number }>> = {};
/** How high and how far back the body and its weights get in a repetition, in the figure's own 240 units. */
export function boundsOf(id: ExerciseId): { top: number; left: number } {
  const known = bounds[id];
  if (known) return known;
  const { clip, held } = EXERCISES[id];
  let [top, left] = [240, 240];
  for (let i = 0; i < 24; i += 1) {
    const points = pointsAt(clip, held, i / 24);
    for (const name of Object.keys(P) as PointName[]) {
      const round = ROUND[name] ?? 8;
      left = Math.min(left, points[P[name] * 2] - round);
      top = Math.min(top, points[P[name] * 2 + 1] - round);
    }
  }
  return (bounds[id] = { top, left });
}

/** Bones from the hip outward, so each one hangs from a joint already placed. */
const BONES: readonly (readonly [number, number])[] = [
  [P.hip, P.shoulder], [P.shoulder, P.neck], [P.neck, P.head], [P.shoulder, P.elbowN], [P.elbowN, P.wristN], [P.wristN, P.handN],
  [P.shoulder, P.elbowF], [P.elbowF, P.wristF], [P.wristF, P.handF],
  // Legs from here on.
  [P.hip, P.kneeN], [P.kneeN, P.ankleN], [P.ankleN, P.toeN], [P.ankleN, P.heelN],
  [P.hip, P.kneeF], [P.kneeF, P.ankleF], [P.ankleF, P.toeF], [P.ankleF, P.heelF],
];

const ARMS_FROM = 3;
const LEGS_FROM = 9;

/** Between two poses the limbs turn and keep their length, and the body stays on the floor. */
function turn(from: readonly number[], to: readonly number[], t: number): number[] {
  'worklet';
  if (t <= 0) return [...from];
  if (t >= 1) return [...to];
  const out = from.map((v, i) => v + (to[i] - v) * t);
  for (let i = 0; i < BONES.length; i += 1) {
    const [a, b] = BONES[i];
    const x0 = from[b * 2] - from[a * 2]; const y0 = from[b * 2 + 1] - from[a * 2 + 1];
    const x1 = to[b * 2] - to[a * 2]; const y1 = to[b * 2 + 1] - to[a * 2 + 1];
    const start = Math.atan2(y0, x0);
    let sweep = Math.atan2(y1, x1) - start;
    if (sweep > Math.PI) sweep -= Math.PI * 2;
    if (sweep < -Math.PI) sweep += Math.PI * 2;
    // Arms going from overhead to the sides, or back, pass in front of the body, both of them.
    if (i >= ARMS_FROM && i < LEGS_FROM && Math.abs(sweep) > 1.6 && Math.cos(start + sweep / 2) < 0) sweep -= Math.sign(sweep) * Math.PI * 2;
    const length = Math.hypot(x0, y0) * (1 - t) + Math.hypot(x1, y1) * t;
    out[b * 2] = out[a * 2] + Math.cos(start + sweep * t) * length;
    out[b * 2 + 1] = out[a * 2 + 1] + Math.sin(start + sweep * t) * length;
  }
  let low = 0; let low0 = 0; let low1 = 0;
  for (let i = 1; i < out.length; i += 2) { low = Math.max(low, out[i]); low0 = Math.max(low0, from[i]); low1 = Math.max(low1, to[i]); }
  const shift = low0 + (low1 - low0) * t - low;
  for (let i = 1; i < out.length; i += 2) out[i] += shift;
  return out;
}

/** The points on their way to `pose`, `lag` ms behind. `start` is where the first journey begins. */
function useTurn(pose: readonly number[], start: readonly number[], ms: number, lag: number): Points {
  const calm = useCalm();
  const from = useSharedValue([...start]);
  const to = useSharedValue([...pose]);
  const at = useSharedValue(calm || start === pose ? 1 : 0);
  useEffect(() => {
    const here = calm ? [...pose] : turn(from.value, to.value, at.value);
    from.value = here;
    to.value = [...pose];
    at.value = calm ? 1 : 0;
    if (!calm) at.value = withDelay(lag, withTiming(1, { duration: ms, easing: Easing.inOut(Easing.cubic), ...never }));
  }, [pose, calm, ms, lag, from, to, at]);
  return useDerivedValue(() => turn(from.value, to.value, at.value));
}

function line(points: readonly number[], indexes: readonly number[]): string {
  'worklet';
  let d = '';
  for (let i = 0; i < indexes.length; i += 1) d += `${i ? 'L' : 'M'}${points[indexes[i] * 2].toFixed(1)} ${points[indexes[i] * 2 + 1].toFixed(1)}`;
  return d;
}
const TRUNK = [P.shoulder, P.hip];
const HEAD = [P.head, P.head];
const NEAR = { arm: [P.shoulder, P.elbowN, P.handN], leg: [P.hip, P.kneeN, P.ankleN, P.toeN] };
const FAR = [[P.shoulder, P.elbowF, P.handF], [P.hip, P.kneeF, P.ankleF, P.toeF]];

function Stroke({ points, parts, color, width, opacity = 1 }: { points: Points; parts: readonly (readonly number[])[]; color: string; width: number; opacity?: number }) {
  const props = useAnimatedProps(() => ({ d: parts.map((part) => line(points.value, part)).join('') }));
  return <APath animatedProps={props} d="" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={opacity} />;
}

/** One dumbbell, in the hand or, once let go of, on the floor below where the hand was. */
function Weight({ points, hand, drop, load, plate, bar }: { points: Points; hand: number; drop: SharedValue<number>; load: HeldLoad; plate: string; bar: string }) {
  const [dx, dy] = load === 'goblet' ? [0, 12] : [load === 'single' ? 13 : 9, 0];
  const at = useDerivedValue(() => {
    const x = points.value[hand * 2]; const y = points.value[hand * 2 + 1];
    // Let go of while bent over, and rolls clear of the feet as it lands, the far one a little behind.
    if (drop.value <= 0) return [x, y];
    const [aside, back] = hand === P.handF ? [46, 7] : [24, 0];
    return [BENT[hand * 2] + aside * drop.value, BENT[hand * 2 + 1] + (FLOOR - back - dy - BENT[hand * 2 + 1]) * drop.value];
  });
  const rod = useAnimatedProps(() => ({ d: `M${at.value[0] - dx} ${at.value[1] - dy}L${at.value[0] + dx} ${at.value[1] + dy}` }));
  const ends = useAnimatedProps(() => { const [x, y] = at.value; return { d: `M${x - dx} ${y - dy}L${x - dx} ${y - dy}M${x + dx} ${y + dy}L${x + dx} ${y + dy}` }; });
  return (
    <>
      <APath animatedProps={rod} d="" stroke={bar} strokeWidth={6} strokeLinecap="round" fill="none" />
      <APath animatedProps={ends} d="" stroke={plate} strokeWidth={17} strokeLinecap="round" fill="none" />
    </>
  );
}

export type Look = Readonly<{ body: string; shirt: string; behind: string; plate: string; echo: string }>;

function Echo({ pose, start, ms, lag, color, opacity }: { pose: readonly number[]; start: readonly number[]; ms: number; lag: number; color: string; opacity: number }) {
  const points = useTurn(pose, start, ms, lag);
  return <><Stroke points={points} parts={[NEAR.arm, NEAR.leg, TRUNK]} color={color} width={14} opacity={opacity} /><Stroke points={points} parts={[HEAD]} color={color} width={29} opacity={opacity} /></>;
}

/** Decorative: the words beside it say what it shows. `down` leaves the weights on the floor. */
export const Posed = memo(function Posed({ pose, start = pose, load, down = false, look, size, ms = 380 }: {
  pose: readonly number[]; start?: readonly number[]; load: HeldLoad; down?: boolean; look: Look; size: number; ms?: number;
}) {
  const calm = useCalm();
  const points = useTurn(pose, start, ms, 0);
  const drop = useSharedValue(down ? 1 : 0);
  useEffect(() => { drop.value = calm || !down ? Number(down) : withTiming(1, { duration: 260, easing: Easing.in(Easing.quad), ...never }); }, [down, calm, drop]);
  const { body, shirt, behind, plate } = look;
  const weight = (hand: number) => <Weight points={points} hand={hand} drop={drop} load={load} plate={down && hand === P.handF ? look.echo : plate} bar={body} />;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={size} height={size} viewBox={`0 0 ${FIGURE_BOX.width} ${FIGURE_BOX.height}`}>
        <Path d="M22 233L218 233" stroke={body} strokeOpacity={0.18} strokeWidth={9} strokeLinecap="round" />
        {calm ? null : [3, 2, 1].map((n) => <Echo key={n} pose={pose} start={start} ms={ms} lag={n * ms * 0.16} color={look.echo} opacity={0.4 - n * 0.09} />)}
        <Stroke points={points} parts={FAR} color={body} width={15} opacity={0.5} />
        {load === 'pair' ? weight(P.handF) : null}
        <Stroke points={points} parts={[NEAR.leg]} color={behind} width={21} />
        <Stroke points={points} parts={[TRUNK]} color={shirt} width={27} />
        <Stroke points={points} parts={[NEAR.leg]} color={body} width={16} />
        <Stroke points={points} parts={[HEAD]} color={body} width={30} />
        <Stroke points={points} parts={[NEAR.arm]} color={behind} width={20} />
        <Stroke points={points} parts={[NEAR.arm]} color={body} width={14} />
        {load === 'none' ? null : weight(P.handN)}
      </Svg>
    </View>
  );
});
