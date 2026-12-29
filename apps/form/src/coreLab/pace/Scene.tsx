import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { cancelAnimation, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAppActive } from '../../features/onboarding/v3/useAppActive';
import { figureCycleMs, figureDemoCycles, IllustrationProvider, PaperFigure } from '../../features/shared/illustration';
import { motionEasing, timingConfig } from '../../features/shared/motion';
import { MotionProvider, useReduceMotion } from '../../features/shared/motionProvider';
import type { SceneProps } from '../contract';
import { paceFigures } from './Still';

/** The person on their own, for the shared screens that ask each design for a scene. Pages without a movement stay empty. */
export function Scene({ kind, height, reduced, count = 0, movement }: SceneProps) {
  const systemReduced = useReduceMotion();
  const still = reduced || systemReduced;
  const active = useAppActive();
  const phase = useSharedValue(0);
  const move = movement ?? (kind === 'practice' || kind === 'today' ? 'squat' : 'stand');
  const demo = active && !still && move !== 'stand' && (kind === 'welcome' || kind === 'today' || kind === 'workout' || (kind === 'practice' && count > 0));
  const reps = kind === 'workout' ? figureDemoCycles(move) ?? 2 : 1;
  const practice = kind === 'practice' ? count : 0;
  const previous = useRef(0);
  // New taps replace a repeat in flight and never queue behind it.
  useEffect(() => {
    phase.value = 0;
    const log = !practice || practice > previous.current;
    previous.current = practice;
    if (!demo || !log) return;
    const duration = figureCycleMs(move) * reps;
    phase.value = withTiming(reps, timingConfig(practice ? duration / 2 : duration, false, motionEasing.linear));
    return () => cancelAnimation(phase);
  }, [demo, move, phase, practice, reps]);
  const empty = kind === 'progress' || kind === 'plan' || kind === 'community';
  return (
    <View style={[s.frame, { height: empty ? 0 : height }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <IllustrationProvider renderers={paceFigures}>
        <MotionProvider reduceMotion={still}>
          {!empty && <PaperFigure decorative testID="scene" movement={move} size={height * 0.96} paused={!active} state={demo ? 'demo' : 'still'} progress={demo ? phase : undefined} />}
        </MotionProvider>
      </IllustrationProvider>
    </View>
  );
}

const s = StyleSheet.create({ frame: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } });
