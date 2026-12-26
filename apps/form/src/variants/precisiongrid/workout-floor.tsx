// The floor of dots a figure stands on. It is the same still water on every page of the workout.
import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { clipFor } from '../session/catalog';
import { useStage } from '../session/stage';
import { rigBox } from '../session/useRig';
import { FIGURE } from './figure.tokens';
import { C, R } from './tokens';
import { W } from './workout.tokens';

/** How high the floor line of a picture sits above its bottom edge, for a `Mover` drawn in the same box. */
export function groundOf(exerciseId: string, width: number, height: number, standing?: boolean) {
  const box = standing ? FIGURE.standingBox : rigBox(clipFor(exerciseId), FIGURE.pad);
  return (box.y + box.height - FIGURE.ground) * Math.min(width / box.width, height / box.height);
}

/** The floor under the feet. Each repetition sends a ripple out through it, like a step on still water. */
export const Floor = memo(function Floor({ width, left = 0, height, from, period, beat = 0, color = C.planned }: {
  width: number; left?: number;
  /** How far the floor line sits above the bottom of the picture. */
  height: number;
  /** Where the feet are, in points from the left edge of the floor. */
  from: number;
  /** One ripple in this many ms, in time with the movement above it. */
  period: number;
  /** Starts the ripple again when it changes. */
  beat?: number; color?: string;
}) {
  const { reduceMotion } = useStage();
  const wave = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(wave);
    wave.value = reduceMotion ? 1 : 0;
    if (reduceMotion) return undefined;
    wave.value = withRepeat(withTiming(1, { duration: period, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false);
    return () => cancelAnimation(wave);
  }, [wave, period, reduceMotion, beat]);
  const F = W.stage;
  const columns = Math.floor(width / F.floorPitch);
  const pitch = width / columns;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left, width, bottom: 0, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {Array.from({ length: F.floorRows * columns }, (_, index) => {
        const row = Math.floor(index / columns);
        const x = ((index % columns) + 0.5) * pitch;
        return <FloorDot key={index} x={x - F.floorDot / 2} y={row * F.floorRowGap} color={color} away={(Math.abs(x - from) + row * F.floorRowGap) / width} wave={wave} />;
      })}
    </View>
  );
});

function FloorDot({ x, y, away, wave, color }: { x: number; y: number; away: number; wave: SharedValue<number>; color: string }) {
  const motion = useAnimatedStyle(() => {
    const front = wave.value * 1.5 - away;
    const lift = Math.max(0, 1 - Math.abs(front - 0.06) * W.stage.floorReach);
    return { transform: [{ translateX: x }, { translateY: y }, { scale: 1 + lift * W.stage.floorSwell }] };
  });
  return <Reanimated.View style={[s.dot, { backgroundColor: color }, motion]} />;
}

const s = StyleSheet.create({
  dot: { position: 'absolute', left: 0, top: 0, width: W.stage.floorDot, height: W.stage.floorDot, borderRadius: R.full },
});
