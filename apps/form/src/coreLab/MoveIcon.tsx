import { memo, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import type { CompiledClip } from '../features/shared/figure/clip';
import { clipForMovement } from '../features/shared/figure/exercises';
import { PaperFigure } from '../features/shared/illustration';
import { useReduceMotion } from '../features/shared/motionProvider';
import { PlannedGrip } from './athlete/PlannedGrip';
import type { Move } from './contract';
import { sowing } from './pieces/Flower';

// Up from the ground with a small overshoot, like the flowers.
const plant = { stiffness: 190, damping: 15, mass: 1 };

/** How far through one repeat the pose that says which exercise it is comes, from 0 to 1. */
function telling({ holds, travels, keyPoseIndex, cycleMs }: CompiledClip) {
  const before = holds.slice(0, keyPoseIndex).concat(travels.slice(0, keyPoseIndex)).reduce((sum, ms) => sum + ms, 0);
  return (before + holds[keyPoseIndex] * 0.9) / cycleMs;
}

/**
 * The paper figure of one exercise, small enough for a list. It comes up from the ground, moves into the pose that
 * names the exercise and holds it. With reduced motion, or without `arrive`, it is simply in that pose. When `playing`
 * turns true it does the exercise once and holds the pose again.
 */
export const MoveIcon = memo(function MoveIcon({ move, size, order = 0, arrive = true, playing = false }: {
  move: Move; size: number; /** Its place in the list. Later ones follow a moment later. */ order?: number; arrive?: boolean; playing?: boolean;
}) {
  const calm = useReduceMotion();
  const clip = clipForMovement(move.movement);
  const pose = telling(clip);
  const still = calm || !arrive;
  const height = useSharedValue(still ? 1 : 0);
  const phase = useSharedValue(still ? pose : 0);
  useEffect(() => {
    if (still) { height.value = 1; phase.value = pose; return undefined; }
    height.value = 0;
    phase.value = 0;
    height.value = withDelay(sowing(order), withSpring(1, plant));
    phase.value = withDelay(sowing(order) + 260, withTiming(pose, { duration: Math.min(1100, pose * clip.cycleMs), easing: Easing.linear }));
    return () => { cancelAnimation(height); cancelAnimation(phase); };
    // Another exercise in the same place arrives like a new one.
  }, [clip, height, move.id, order, phase, pose, still]);
  const played = useRef(playing);
  useEffect(() => {
    const begins = playing && !played.current;
    played.current = playing;
    if (!begins || calm) return;
    phase.value = pose;
    phase.value = withTiming(pose + 1, { duration: clip.cycleMs, easing: Easing.linear });
  }, [calm, clip, phase, playing, pose]);
  const repeat = useDerivedValue(() => phase.value % 1);
  const rising = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.001, height.value) }] }));
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[s.rooted, rising]}>
        <PlannedGrip move={move}>
          <PaperFigure movement={move.movement} size={size} state="demo" progress={repeat} decorative />
        </PlannedGrip>
      </Animated.View>
    </View>
  );
});

const s = StyleSheet.create({ rooted: { transformOrigin: 'bottom' } });
