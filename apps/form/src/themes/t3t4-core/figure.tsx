// Moves Form's exercise rig with a theme's own drawing. The theme supplies the art for each body part; this file only
// solves the pose. The rig is a side view, so the figure cannot be turned: neither theme offers a turn control.
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { compileClip, mixPoses, sampleClip, type CompiledClip } from '../../features/shared/figure/clip';
import { celebrateTargetFor, clipForMovement, standingClip } from '../../features/shared/figure/exercises';
import squat from '../../features/shared/figure/exercises/squat.json';
import { clampAngles, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, solveRig } from '../../features/shared/figure/rig';
import type { Exercise } from './model';

/** The authored squat with both hands holding one weight at the chest. Legs, timing and contacts are unchanged. */
const gobletSquat = compileClip({ ...squat, id: 'goblet-squat', label: 'Goblet squat', keys: squat.keys.map((key) => ({ ...key, angles: { ...key.angles, shoulderNear: 38, elbowNear: 128, wristNear: 0, shoulderFar: 34, elbowFar: 126, wristFar: 0 } })) });
export const clipFor = (exercise: Exercise): CompiledClip => (exercise.id === 'goblet-squat' ? gobletSquat : clipForMovement(exercise.movement));

export type PartId = 'pelvis' | 'torso' | 'head' | 'upperArmNear' | 'forearmNear' | 'handNear' | 'upperArmFar' | 'forearmFar' | 'handFar' | 'thighNear' | 'shinNear' | 'footNear' | 'thighFar' | 'shinFar' | 'footFar';
/** Draws one part in rest-pose rig units: hip at (0, 0), y down, facing right. See RIG_PARTS for each pivot. */
export type DrawPart = (part: PartId, holding: 'none' | 'pair' | 'one') => ReactNode;

export type RigFigureProps = {
  exercise?: Exercise; clip?: CompiledClip;
  /** `demo` loops the exercise, `still` holds its telling pose, `celebrate` stands and lifts both arms again and again. */
  state: 'demo' | 'still' | 'celebrate';
  size: number; draw: DrawPart; reduceMotion: boolean;
  /** Poses per second for a stop-motion look; omit for smooth motion. */
  stepsPerSecond?: number;
};

/** Space around each pivot that a theme's art may use, in rig units. */
const REACH = 74;

export function RigFigure({ exercise, clip: given, state, size, draw, reduceMotion, stepsPerSecond }: RigFigureProps) {
  const clip = given ?? (exercise ? clipFor(exercise) : standingClip);
  const scale = size / RIG_BOX.width;
  const phase = useSharedValue(0);
  const cheer = useSharedValue(reduceMotion ? 1 : 0);
  const demo = state === 'demo' && !reduceMotion;
  useEffect(() => {
    cancelAnimation(phase);
    phase.value = 0;
    if (demo) phase.value = withRepeat(withTiming(1, { duration: clip.cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [demo, clip, phase]);
  useEffect(() => {
    cancelAnimation(cheer);
    if (state !== 'celebrate') return undefined;
    if (reduceMotion) { cheer.value = 1; return undefined; }
    cheer.value = 0;
    cheer.value = withDelay(250, withRepeat(withSequence(
      withTiming(1, { duration: 420, easing: Easing.out(Easing.back(1.6)), reduceMotion: ReduceMotion.Never }), withTiming(0.72, { duration: 380, reduceMotion: ReduceMotion.Never }),
      withTiming(1, { duration: 380, reduceMotion: ReduceMotion.Never }), withTiming(1, { duration: 900, reduceMotion: ReduceMotion.Never })), 4, false));
    return () => cancelAnimation(cheer);
  }, [state, reduceMotion, cheer]);

  const steps = stepsPerSecond ? Math.max(1, Math.round((clip.cycleMs / 1000) * stepsPerSecond)) : 0;
  const cheering = state === 'celebrate';
  const still = clip.keys[clip.keyPoseIndex];
  const stand = standingClip.keys[0];
  const raised = celebrateTargetFor(stand);
  const solved = useDerivedValue(() => {
    if (cheering) return solveRig(clampAngles(mixPoses(stand, raised, cheer.value)), standingClip.anchor, standingClip.at);
    const at = steps ? Math.floor(phase.value * steps) / steps : phase.value;
    return solveRig(clampAngles(demo ? sampleClip(clip, at) : still), clip.anchor, clip.at);
  }, [cheering, demo, clip, steps]);
  const holding = !exercise || exercise.kg <= 0 || cheering ? 'none' : exercise.each ? 'pair' : 'one';
  return (
    <View pointerEvents="none" accessible={false} style={{ width: size, height: (RIG_BOX.height * size) / RIG_BOX.width }}>
      {RIG_PAINT_ORDER.map((index) => <Part key={index} index={index} solved={solved} scale={scale}>{draw(RIG_PARTS[index].id as PartId, holding)}</Part>)}
    </View>
  );
}

function Part({ index, solved, scale, children }: { index: number; solved: SharedValue<number[]>; scale: number; children: ReactNode }) {
  const [px, py] = RIG_PARTS[index].pivot;
  const motion = useAnimatedStyle(() => ({ transform: [
    { translateX: (solved.value[index * 3] - REACH) * scale }, { translateY: (solved.value[index * 3 + 1] - REACH) * scale }, { rotate: `${solved.value[index * 3 + 2]}deg` },
  ] }), [index, scale]);
  const box = REACH * 2 * scale;
  return (
    <Reanimated.View style={[{ position: 'absolute', left: 0, top: 0, width: box, height: box }, motion]}>
      <Svg width={box} height={box} viewBox={`${px - REACH} ${py - REACH} ${REACH * 2} ${REACH * 2}`}>{children}</Svg>
    </Reanimated.View>
  );
}

/** A limb with round ends: radius `a` at (x, y0) easing to radius `b` at (x, y1). */
export function limb(y0: number, a: number, y1: number, b: number, x = 0): string {
  return `M${x - a} ${y0} A${a} ${a} 0 0 1 ${x + a} ${y0} L${x + b} ${y1} A${b} ${b} 0 0 1 ${x - b} ${y1} Z`;
}
