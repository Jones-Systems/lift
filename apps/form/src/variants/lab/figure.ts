// The moving figure, solved but not drawn. Each design draws the same 15 parts its own way (see RIG_PARTS for the part
// outlines and RIG_PAINT_ORDER for back-to-front). The rig is a flat side view: it cannot be turned, so no design offers
// a turn or a drag handle.
import { useEffect } from 'react';
import {
  cancelAnimation, Easing, ReduceMotion, useDerivedValue, useSharedValue, withRepeat, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { mixPoses, sampleClip, type CompiledClip } from '../../features/shared/figure/clip';
import { celebrateTargetFor, clipForMovement, clipStandsStill, standingClip } from '../../features/shared/figure/exercises';
import { clampAngles, solveRig } from '../../features/shared/figure/rig';
import { movement, type MoveId } from './data';

export { contactAt, RIG_BOX, RIG_PAINT_ORDER, RIG_PARTS, type PaperTone, type RigPart } from '../../features/shared/figure/rig';

/** `loop` repeats the movement, `still` holds its clearest pose, `celebrate` raises both arms once and stays there. */
export type FigureMode = 'loop' | 'still' | 'celebrate';
export const clipOf = (move: MoveId): CompiledClip => clipForMovement(movement(move).clip);

/** Part transforms at one moment of the movement (0–1), as [x, y, degrees] per part. For trails, stills and thumbnails. */
export function poseAt(clip: CompiledClip, phase: number): number[] {
  'worklet';
  return solveRig(clampAngles(sampleClip(clip, phase)), clip.anchor, clip.at);
}
export const stillPose = (clip: CompiledClip): number[] => solveRig(clampAngles(clip.keys[clip.keyPoseIndex]), clip.anchor, clip.at);

/**
 * The live figure. `solved` holds [x, y, degrees] for each part, ready for an animated style per part; `phase` is where
 * the loop is (0–1), so a design can sample `poseAt(clip, phase - 0.08)` for a trail. With `reduceMotion` it holds the
 * movement's clearest pose instead of looping.
 */
export function useFigure(move: MoveId, mode: FigureMode, reduceMotion: boolean): { clip: CompiledClip; phase: SharedValue<number>; solved: Readonly<SharedValue<number[]>> } {
  const authored = clipOf(move);
  const clip = mode === 'celebrate' && !clipStandsStill(authored) ? standingClip : authored;
  const phase = useSharedValue(0);
  const lift = useSharedValue(0);
  const looping = mode === 'loop' && !reduceMotion;
  useEffect(() => {
    phase.value = 0;
    if (looping) phase.value = withRepeat(withTiming(1, { duration: clip.cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(phase);
  }, [looping, clip, phase]);
  useEffect(() => {
    lift.value = 0;
    if (mode === 'celebrate') lift.value = reduceMotion ? 1 : withSpring(1, { stiffness: 260, damping: 15, mass: 1, reduceMotion: ReduceMotion.Never });
    return () => cancelAnimation(lift);
  }, [mode, reduceMotion, lift]);
  const rest = clip.keys[mode === 'still' || (mode === 'loop' && reduceMotion) ? clip.keyPoseIndex : clip.stillIndex];
  const up = celebrateTargetFor(rest);
  const solved = useDerivedValue(() => {
    const angles = mode === 'celebrate' ? mixPoses(rest, up, lift.value) : looping ? sampleClip(clip, phase.value) : rest;
    return solveRig(clampAngles(angles), clip.anchor, clip.at);
  }, [clip, mode, looping, rest, up]);
  return { clip, phase, solved };
}
