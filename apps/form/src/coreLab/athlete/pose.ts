import { useEffect, useMemo, useRef } from 'react';
import {
  cancelAnimation, Easing, ReduceMotion, useDerivedValue, useSharedValue,
  withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { mixPoses, sampleClip } from '../../features/shared/figure/clip';
import { celebrateTargetFor, clipStandsStill, nodTargetFor, standingClip } from '../../features/shared/figure/exercises';
import { nodPlays, PAPER_HINGE_SPRING } from '../../features/shared/figure/PaperRigSvg';
import { clampAngles, solveRig } from '../../features/shared/figure/rig';
import type { FigureRendererProps } from '../../features/shared/illustration';
import { motionSpring } from '../../features/shared/motion';
import { calfPose } from './calf';
import { gobletPose } from './goblet';

function nodAnimation() {
  return withSequence(
    withSpring(1, { ...motionSpring.snappy, reduceMotion: ReduceMotion.Never }),
    withSpring(0, { ...motionSpring.gentle, reduceMotion: ReduceMotion.Never }),
  );
}

// PaperFigure has already resolved Reduce Motion. The studio supplies rep progress
// for interactive scenes. Only an untimed demo (e.g. the plan detail) needs a clock.
export function usePose({ clip, state, stillPose, progress, paused, reaction }: FigureRendererProps, goblet: boolean) {
  const loop = useSharedValue(0);
  const finish = useSharedValue(0);
  const nod = useSharedValue(0);
  const looping = state === 'demo' && !progress && !paused;
  const keepGrip = goblet || clip.movement === 'calf';
  useEffect(() => {
    loop.value = 0;
    if (looping) {
      loop.value = withRepeat(withTiming(1, {
        duration: clip.cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never,
      }), -1, false);
    }
    return () => cancelAnimation(loop);
  }, [clip, loop, looping]);

  useEffect(() => {
    finish.value = 0;
    if (state === 'celebrate') {
      // Keep the hands on the weight or rail while acknowledging the set.
      finish.value = keepGrip ? nodAnimation() : withSpring(1, { ...PAPER_HINGE_SPRING, reduceMotion: ReduceMotion.Never });
    }
    return () => cancelAnimation(finish);
  }, [state, finish, keepGrip]);

  const key = reaction?.key;
  const lastKey = useRef(key);
  const lastNod = useRef(-Infinity);
  useEffect(() => {
    const previous = lastKey.current;
    lastKey.current = key;
    if (key === undefined || state !== 'still' || paused) {
      cancelAnimation(nod);
      nod.value = 0;
      return;
    }
    const now = Date.now();
    if (!nodPlays(previous, key, state, !!paused, now - lastNod.current)) return;
    lastNod.current = now;
    nod.value = nodAnimation();
  }, [key, state, paused, nod]);

  const base = state === 'celebrate' && !clipStandsStill(clip) ? standingClip : clip;
  const at = base.anchor === clip.anchor ? clip.at : base.at;
  const still = base.keys[state === 'still' && stillPose === 'key' ? base.keyPoseIndex : base.stillIndex];
  const raised = useMemo(() => celebrateTargetFor(still), [still]);
  const bowed = useMemo(() => nodTargetFor(still, clipStandsStill(base)), [still, base]);
  const solved = useDerivedValue(() => {
    let angles = still;
    if (state === 'demo') angles = sampleClip(clip, progress ? progress.value : loop.value);
    else if (state === 'celebrate') angles = mixPoses(still, keepGrip ? bowed : raised, finish.value);
    else if (key !== undefined && nod.value !== 0) angles = mixPoses(still, bowed, nod.value);
    if (base.movement === 'calf') angles = calfPose(angles, base);
    else if (goblet) angles = gobletPose(angles);
    return solveRig(clampAngles(angles), base.anchor, at);
  });
  const move = state === 'celebrate' && !keepGrip ? 'stand' : base.movement;
  return { solved, base, at, move };
}
