// The figure of Motion Color: a bold pictogram of round-ended strokes that leaves coloured echoes of itself as it moves,
// like a multiple-exposure photograph. Flat side view, so it plays but never turns.
import { memo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedProps, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { EXERCISES, type ExerciseId } from '../core/library';
import { FIGURE_BOX, keyPoints, P, pointsAt, useCheerPoints, useFigurePoints, useRepClock } from '../core/figure';
import { useCalm } from './motion';
import { c, type Hue } from './tokens';

const APath = Reanimated.createAnimatedComponent(Path);
type Points = SharedValue<number[]>;

const LIMB = 15;
const TORSO = 27;
const HEAD = 30;
/** How far apart the echoes are, as shares of one repetition. */
const ECHOES = [0.045, 0.09, 0.145] as const;

/** A polyline through named points. */
function line(points: readonly number[], indexes: readonly number[]): string {
  'worklet';
  let d = '';
  for (let i = 0; i < indexes.length; i += 1) d += `${i ? 'L' : 'M'}${points[indexes[i] * 2].toFixed(1)} ${points[indexes[i] * 2 + 1].toFixed(1)}`;
  return d;
}
const ARM_N = [P.shoulder, P.elbowN, P.handN];
const ARM_F = [P.shoulder, P.elbowF, P.handF];
const LEG_N = [P.hip, P.kneeN, P.ankleN, P.toeN];
const LEG_F = [P.hip, P.kneeF, P.ankleF, P.toeF];
/** The trunk stops short of the shoulder joint so the arm reads as its own shape. */
const TRUNK = [P.shoulder, P.hip];

function Stroke({ points, parts, color, width, opacity = 1 }: { points: Points; parts: readonly (readonly number[])[]; color: string; width: number; opacity?: number }) {
  const props = useAnimatedProps(() => ({ d: parts.map((part) => line(points.value, part)).join('') }));
  return <APath animatedProps={props} d="" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={opacity} />;
}
/** A dot is a stroke with no length, so everything on the figure updates the same single attribute. */
function Dot({ points, at, color, width, opacity = 1, dy = 0 }: { points: Points; at: number; color: string; width: number; opacity?: number; dy?: number }) {
  const props = useAnimatedProps(() => { const x = points.value[at * 2].toFixed(1); const y = (points.value[at * 2 + 1] + dy).toFixed(1); return { d: `M${x} ${y}L${x} ${y}` }; });
  return <APath animatedProps={props} d="" stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" opacity={opacity} />;
}
/** A dumbbell seen from the side along `dx, dy`, centred on a hand. */
function Dumbbell({ points, at, dx, dy, color, core }: { points: Points; at: number; dx: number; dy: number; color: string; core: string }) {
  const bar = useAnimatedProps(() => { const x = points.value[at * 2]; const y = points.value[at * 2 + 1]; return { d: `M${x - dx} ${y - dy}L${x + dx} ${y + dy}` }; });
  const ends = useAnimatedProps(() => { const x = points.value[at * 2]; const y = points.value[at * 2 + 1]; return { d: `M${x - dx} ${y - dy}L${x - dx} ${y - dy}M${x + dx} ${y + dy}L${x + dx} ${y + dy}` }; });
  return (
    <>
      <APath animatedProps={bar} d="" stroke={core} strokeWidth={6} strokeLinecap="round" fill="none" />
      <APath animatedProps={ends} d="" stroke={color} strokeWidth={17} strokeLinecap="round" fill="none" />
    </>
  );
}

const frames: Partial<Record<ExerciseId, string>> = {};
/** A square around everything the body reaches in a repetition. */
function frameOf(id: ExerciseId): string {
  const known = frames[id];
  if (known) return known;
  const { clip, held } = EXERCISES[id];
  const all = clip.keys.flatMap((_, i) => pointsAt(clip, held, i / clip.keys.length)).concat(keyPoints(id));
  const xs = all.filter((_, i) => i % 2 === 0);
  const ys = all.filter((_, i) => i % 2 === 1);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 14, Math.max(...xs) + 14, Math.min(...ys) - 14, Math.max(...ys) + 10];
  const side = Math.max(x1 - x0, y1 - y0, 130);
  return (frames[id] = `${(x0 + x1 - side) / 2} ${(y0 + y1 - side) / 2} ${side} ${side}`);
}

function Echo({ id, phase, delay, color, opacity }: { id: ExerciseId; phase: SharedValue<number>; delay: number; color: string; opacity: number }) {
  const points = useFigurePoints(id, true, phase, delay);
  return (
    <>
      <Stroke points={points} parts={[ARM_N, LEG_N, TRUNK]} color={color} width={LIMB} opacity={opacity} />
      <Dot points={points} at={P.head} color={color} width={HEAD} opacity={opacity} />
    </>
  );
}

export type MoverProps = {
  id: ExerciseId;
  size: number;
  /** Plays repetitions. Off: holds the one frame that says what the movement is. */
  playing?: boolean;
  /** Colours to draw with: on its own field (default), or on white. */
  ground?: 'field' | 'white';
  hue: Hue;
  echoes?: boolean;
  floor?: boolean;
  /** Zooms to the body, for small round marks where empty headroom would leave a speck at the bottom. */
  fit?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Decorative: the words beside it carry the instruction. */
export const Mover = memo(function Mover({ id, size, playing = false, ground = 'field', hue, echoes = true, floor = true, fit, style }: MoverProps) {
  const calm = useCalm();
  const moving = playing && !calm;
  const phase = useRepClock(id, moving);
  const points = useFigurePoints(id, moving, phase);
  const field = ground === 'field';
  const body = field ? hue.on : c.ink;
  const behind = field ? hue.base : c.white;
  const shirt = field ? (hue.on === c.white ? hue.tint : c.white) : hue.base;
  const echo = field ? c.white : hue.tint;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={style}>
      <Svg width={size} height={size} viewBox={fit ? frameOf(id) : `0 0 ${FIGURE_BOX.width} ${FIGURE_BOX.height}`}>
        {floor ? <Path d="M22 233L218 233" stroke={body} strokeOpacity={0.18} strokeWidth={9} strokeLinecap="round" /> : null}
        <Wall id={id} color={body} />
        {moving && echoes ? ECHOES.map((delay, i) => (
          <Echo key={delay} id={id} phase={phase} delay={delay} color={echo} opacity={0.34 - i * 0.1} />
        )).reverse() : null}
        <Body points={points} id={id} body={body} shirt={shirt} behind={behind} field={field} />
      </Svg>
    </View>
  );
});

function Wall({ id, color }: { id: ExerciseId; color: string }) {
  const { prop } = EXERCISES[id].clip;
  return prop ? <Path d={`M${prop.x + 8} 40L${prop.x + 8} 226`} stroke={color} strokeOpacity={0.3} strokeWidth={12} strokeLinecap="round" /> : null;
}

function Body({ points, id, body, shirt, behind, field }: { points: Points; id: ExerciseId | null; body: string; shirt: string; behind: string; field: boolean }) {
  const held = id ? EXERCISES[id].held : 'none';
  const plate = field ? (body === c.white ? c.ink : c.white) : c.ink;
  return (
    <>
      <Stroke points={points} parts={[ARM_F, LEG_F]} color={body} width={LIMB} opacity={0.5} />
      {held === 'pair' ? <Dumbbell points={points} at={P.handF} dx={7} dy={0} color={plate} core={body} /> : null}
      <Stroke points={points} parts={[LEG_N]} color={behind} width={LIMB + 6} />
      <Stroke points={points} parts={[TRUNK]} color={shirt} width={TORSO} />
      <Stroke points={points} parts={[LEG_N]} color={body} width={LIMB + 1} />
      <Dot points={points} at={P.head} color={body} width={HEAD} />
      <Stroke points={points} parts={[ARM_N]} color={behind} width={LIMB + 5} />
      <Stroke points={points} parts={[ARM_N]} color={body} width={LIMB - 1} />
      {held === 'goblet' ? <Dumbbell points={points} at={P.handN} dx={0} dy={12} color={plate} core={body} /> : null}
      {held === 'pair' || held === 'single' ? <Dumbbell points={points} at={P.handN} dx={held === 'single' ? 13 : 9} dy={0} color={plate} core={body} /> : null}
    </>
  );
}

/** Arms up with an overshoot: the finish. */
export function Cheer({ size, hue, style }: { size: number; hue: Hue; style?: StyleProp<ViewStyle> }) {
  const calm = useCalm();
  const points = useCheerPoints(!calm);
  const shown = useDerivedValue(() => points.value);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={style}>
      <Svg width={size} height={size} viewBox={`0 0 ${FIGURE_BOX.width} ${FIGURE_BOX.height}`}>
        <Circle cx={120} cy={232} r={0} />
        <Body points={shown} id={null} body={hue.on} shirt={hue.on === c.white ? hue.tint : c.white} behind={hue.base} field />
      </Svg>
    </View>
  );
}
