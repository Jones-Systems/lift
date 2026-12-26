// Moves the shared exercise rig and reports where every part is, frame by frame. Each design draws its own figure from it.
// The rig is a flat side view, so it cannot be turned around; no screen offers that.
import { useEffect, useMemo } from 'react';
import {
  cancelAnimation, Easing, ReduceMotion, useDerivedValue, useSharedValue, withRepeat, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { mixPoses, sampleClip, type CompiledClip } from '../../features/shared/figure/clip';
import { celebrateTargetFor, standingClip } from '../../features/shared/figure/exercises';
import { clampAngles, contactAt, RIG_BOX, RIG_PARTS, solveRig, type RigContact } from '../../features/shared/figure/rig';

/** `play` repeats the exercise, `hold` shows its clearest single pose, `rest` stands and breathes, `cheer` throws the arms up. */
export type RigMode = 'play' | 'hold' | 'rest' | 'cheer';
export type Solved = SharedValue<number[]>;

const SAMPLES = 24;
const BREATH_MS = 3800;
const CHEER_SPRING = { stiffness: 260, damping: 13, mass: 1, reduceMotion: ReduceMotion.Never } as const;

export type RigBox = { x: number; y: number; width: number; height: number };
const boxes = new Map<string, RigBox>();
/** The area the figure really uses through a whole repetition, with `pad` around it, down to just under the floor. */
export function rigBox(clip: CompiledClip, pad = 22): RigBox {
  const key = `${clip.id}:${pad}`;
  const known = boxes.get(key);
  if (known) return known;
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  const see = (x: number, y: number) => { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); };
  for (let index = 0; index < SAMPLES; index += 1) {
    const solved = solveRig(clampAngles(sampleClip(clip, index / SAMPLES)), clip.anchor, clip.at);
    for (let part = 0; part < RIG_PARTS.length; part += 1) see(solved[part * 3], solved[part * 3 + 1]);
    for (const contact of ['headTop', 'nearToe', 'farToe', 'nearHeel', 'farHeel', 'nearPalm', 'farPalm'] as const) see(...contactAt(solved, contact));
  }
  if (clip.prop) see(clip.prop.x + 8, top);
  const box = { x: left - pad, y: top - pad, width: right - left + pad * 2, height: RIG_BOX.ground - top + pad * 1.6 };
  boxes.set(key, box);
  return box;
}

/** Where one point of the body travels through a repetition, as evenly timed positions. */
export function rigTrace(clip: CompiledClip, contact: RigContact, count = SAMPLES): [number, number][] {
  return Array.from({ length: count }, (_, index) => contactAt(solveRig(clampAngles(sampleClip(clip, index / count)), clip.anchor, clip.at), contact));
}

export function useRig(clip: CompiledClip, mode: RigMode, reduceMotion: boolean): { solved: Solved; phase: SharedValue<number> } {
  const phase = useSharedValue(0);
  const cheer = useSharedValue(0);
  const moving = !reduceMotion && (mode === 'play' || mode === 'rest');
  useEffect(() => {
    cancelAnimation(phase);
    phase.value = 0;
    if (!moving) return undefined;
    phase.value = withRepeat(withTiming(1, { duration: mode === 'rest' ? BREATH_MS : clip.cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [clip, mode, moving, phase]);
  useEffect(() => {
    cancelAnimation(cheer);
    if (mode !== 'cheer') { cheer.value = 0; return undefined; }
    cheer.value = reduceMotion ? 1 : withSpring(1, CHEER_SPRING);
    return () => cancelAnimation(cheer);
  }, [mode, reduceMotion, cheer]);

  const standing = standingClip.keys[0];
  const finish = useMemo(() => celebrateTargetFor(standing), [standing]);
  const breathIn = useMemo(() => standing.map((angle, joint) => angle + (joint === 1 ? -3 : joint === 2 ? -5 : joint === 3 ? 9 : joint === 6 ? -7 : 0)), [standing]);
  const base = mode === 'rest' || mode === 'cheer' ? standingClip : clip;
  const solved = useDerivedValue(() => {
    let angles: readonly number[];
    if (mode === 'cheer') angles = mixPoses(standing, finish, cheer.value);
    else if (mode === 'rest') angles = mixPoses(standing, breathIn, (1 - Math.cos(phase.value * Math.PI * 2)) / 2);
    else if (mode === 'play' && moving) angles = sampleClip(clip, phase.value);
    else angles = clip.keys[clip.keyPoseIndex];
    return solveRig(clampAngles(angles), base.anchor, base.at);
  });
  return { solved, phase };
}
