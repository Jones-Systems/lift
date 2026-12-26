// The figure's motion: one looping phase, one blend for changing movement, and one solved frame that every piece
// reads on the UI thread. Nothing here re-renders while the person moves.
import { useEffect, useRef } from 'react';
import { cancelAnimation, Easing, ReduceMotion, runOnUI, useDerivedValue, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { sampleClip } from '../../shared/figure/clip';
import type { Movement } from './clips';
import { timing } from './figureTokens';
import { BOARD, frameOf, mixPose } from './solve';

/** Every piece's place for the current instant (see ROW in solve.ts). */
export function useBody(movement: Movement, moving: boolean, calm: boolean): SharedValue<number[]> {
  const current = useSharedValue(movement);
  const resting = useSharedValue(!moving);
  const phase = useSharedValue(0);
  const blend = useSharedValue(1);
  const from = useSharedValue<number[]>([]);
  const pose = useDerivedValue(() => {
    const { clip } = current.value;
    const target = resting.value ? clip.keys[clip.stillIndex] : sampleClip(clip, phase.value);
    return blend.value < 1 && from.value.length ? mixPose(from.value, target, blend.value) : target.slice();
  });
  const frame = useDerivedValue(() => {
    const { hold, anchor } = current.value;
    return frameOf(pose.value, hold, anchor ? anchor[0] : 0, anchor ? BOARD.floor - anchor[1] : 0);
  });

  const started = useRef(false);
  useEffect(() => {
    const cut = calm || !started.current;
    started.current = true;
    runOnUI((next: Movement, rest: boolean, snap: boolean) => {
      'worklet';
      cancelAnimation(phase);
      cancelAnimation(blend);
      const now = pose.value;
      const goal = rest ? next.clip.keys[next.clip.stillIndex] : next.clip.keys[0];
      const travel = Math.abs(goal[0] - now[0]) + Math.abs(goal[1] - now[1]) + Math.abs(goal[2] - now[2]) * 0.4;
      const ms = snap ? 0 : Math.min(timing.longest, timing.settle + timing.perUnit * travel);
      from.value = now.slice();
      current.value = next;
      resting.value = rest;
      phase.value = 0;
      blend.value = snap ? 1 : 0;
      if (!snap) blend.value = withTiming(1, { duration: ms, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.Never });
      if (!rest) {
        // The first repetition begins as the person settles, so arriving and starting are one movement.
        phase.value = withDelay(ms * 0.85, withRepeat(withTiming(1, { duration: next.clip.cycleMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false, undefined, ReduceMotion.Never), ReduceMotion.Never);
      }
    })(movement, !moving, cut);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movement, moving, calm]);
  useEffect(() => () => { cancelAnimation(phase); cancelAnimation(blend); }, [phase, blend]);
  return frame;
}
