// Where the body is, for a themed figure renderer: the app's authored clips solved into named points, with the load in the
// hands. T7 and T8 draw these points in entirely different ways. The rig is a side view cut from flat cards, so it can
// play and be stepped but never turned; neither theme offers a turn control.
import { useEffect } from 'react';
import {
  cancelAnimation, Easing, ReduceMotion, useDerivedValue, useSharedValue, withRepeat, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { mixPoses, sampleClip, type CompiledClip } from '../../features/shared/figure/clip';
import { celebrateTargetFor, standingClip } from '../../features/shared/figure/exercises';
import { clampAngles, contactPoint, JOINTS, RIG_BOX, solveRig } from '../../features/shared/figure/rig';
import { EXERCISES, type ExerciseId, type HeldLoad } from './library';

export const FIGURE_BOX = RIG_BOX;

/** Point order in the flat `[x0, y0, x1, y1, …]` array, in rig units (240 × 240, floor at 226). N is near, F is far. */
export const P = {
  head: 0, neck: 1, shoulder: 2, elbowN: 3, wristN: 4, handN: 5, elbowF: 6, wristF: 7, handF: 8, hip: 9,
  kneeN: 10, ankleN: 11, toeN: 12, heelN: 13, kneeF: 14, ankleF: 15, toeF: 16, heelF: 17,
} as const;
export type PointName = keyof typeof P;

/** [card index in RIG_PARTS, offset from its pivot] for each point, in P order. */
const SOURCE: readonly (readonly [number, readonly [number, number]])[] = [
  [2, [0, -14]], [2, [0, 0]], [3, [0, 0]], [4, [0, 0]], [5, [0, 0]], [5, [0.5, 8]], [7, [0, 0]], [8, [0, 0]], [8, [0.5, 8]], [0, [0, 0]],
  [10, [0, 0]], [11, [0, 0]], [11, [22, 3]], [11, [-5, 3]], [13, [0, 0]], [14, [0, 0]], [14, [22, 3]], [14, [-5, 3]],
];
const J = (name: (typeof JOINTS)[number]) => JOINTS.indexOf(name);
const TRUNK = { pelvis: J('pelvis'), neck: J('neck'), hipN: J('hipNear'), hipF: J('hipFar') };
/** Share of the clip's forward lean a goblet squat keeps: a load at the chest lets the chest stay tall. */
const GOBLET_LEAN = 0.5;
const ARMS = { shoulderN: J('shoulderNear'), elbowN: J('elbowNear'), wristN: J('wristNear'), shoulderF: J('shoulderFar'), elbowF: J('elbowFar'), wristF: J('wristFar') };

/** The body's points for a set of joint angles. A goblet load straightens the trunk and folds both arms so the dumbbell sits at the chest. */
export function pointsOf(angles: readonly number[], clip: Pick<CompiledClip, 'anchor' | 'at'>, held: HeldLoad): number[] {
  'worklet';
  const pose = clampAngles(angles);
  if (held === 'goblet') {
    // The thighs hang from the pelvis, so they give back what the trunk gains.
    const upright = Math.max(0, pose[TRUNK.pelvis]) * (1 - GOBLET_LEAN);
    pose[TRUNK.pelvis] -= upright; pose[TRUNK.hipN] -= upright; pose[TRUNK.hipF] -= upright; pose[TRUNK.neck] *= GOBLET_LEAN;
    pose[ARMS.shoulderN] = 46; pose[ARMS.elbowN] = 112; pose[ARMS.wristN] = 0;
    pose[ARMS.shoulderF] = 52; pose[ARMS.elbowF] = 106; pose[ARMS.wristF] = 0;
  }
  const solved = solveRig(pose, clip.anchor, clip.at);
  const out: number[] = [];
  for (let i = 0; i < SOURCE.length; i += 1) {
    const [x, y] = contactPoint(solved, SOURCE[i][0], SOURCE[i][1]);
    out.push(x, y);
  }
  return out;
}

/** Points at `phase` (0..1, wraps) through one repetition. Pure, so an echo is the same call a little earlier. */
export function pointsAt(clip: CompiledClip, held: HeldLoad, phase: number): number[] {
  'worklet';
  return pointsOf(sampleClip(clip, phase), clip, held);
}

/** The clip's one telling frame: what a still or reduced-motion figure holds. */
export function keyPoints(id: ExerciseId): number[] {
  const { clip, held } = EXERCISES[id];
  return pointsOf(clip.keys[clip.keyPoseIndex], clip, held);
}

/** The path one point of the body travels through a repetition, as `[x, y]` samples. */
export function travelOf(id: ExerciseId, point: PointName, samples = 40): [number, number][] {
  const { clip, held } = EXERCISES[id];
  return Array.from({ length: samples }, (_, i) => {
    const points = pointsAt(clip, held, i / samples);
    return [points[P[point] * 2], points[P[point] * 2 + 1]];
  });
}

/** A repetition clock, 0..1 and round again, while `playing`. Holds the still frame otherwise. */
export function useRepClock(id: ExerciseId, playing: boolean): SharedValue<number> {
  const phase = useSharedValue(0);
  const { cycleMs } = EXERCISES[id].clip;
  useEffect(() => {
    phase.value = 0;
    if (!playing) return undefined;
    phase.value = withRepeat(withTiming(1, { duration: cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [cycleMs, playing, phase]);
  return phase;
}

/** Live points of an exercise. Not playing (off screen, paused or reduced motion) holds the telling frame. */
export function useFigurePoints(id: ExerciseId, playing: boolean, phase: SharedValue<number>, echo = 0): SharedValue<number[]> {
  const { clip, held } = EXERCISES[id];
  return useDerivedValue(() => (playing ? pointsAt(clip, held, phase.value - echo + 1) : pointsOf(clip.keys[clip.keyPoseIndex], clip, held)));
}

const CHEER = celebrateTargetFor(standingClip.keys[0]);
const CHEER_SPRING = { stiffness: 260, damping: 14, mass: 1, reduceMotion: ReduceMotion.Never } as const;
/** Standing, then arms up with an overshoot: the finish. `on` false or reduced motion stands with arms already up. */
export function useCheerPoints(moving: boolean): SharedValue<number[]> {
  const up = useSharedValue(moving ? 0 : 1);
  useEffect(() => {
    if (!moving) { up.value = 1; return undefined; }
    up.value = 0;
    up.value = withRepeat(withSpring(1, CHEER_SPRING), 1);
    return () => cancelAnimation(up);
  }, [moving, up]);
  return useDerivedValue(() => pointsOf(mixPoses(standingClip.keys[0], CHEER, up.value), standingClip, 'none'));
}
