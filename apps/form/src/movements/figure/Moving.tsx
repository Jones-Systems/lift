import React, { useEffect, useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { measure, useAnimatedRef, useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { beatsOf, clearestOf, COLUMNS, loopMs, phaseOf, ROWS } from './loops';
import { SMALL, type MovingProps } from './Moving.contract';
import { sheets } from './sheets';

/** How often a picture looks whether it is still on the screen, in milliseconds. */
const LOOK = 250;

/** A small moving picture on a phone build: a ready-made sheet slid behind a window on the UI thread, still while scrolled away. */
export function Moving({ id, size, playing }: MovingProps) {
  const { height } = useWindowDimensions(), box = useAnimatedRef<View>(), clearest = clearestOf(id);
  const beats = useMemo(() => beatsOf(id).map(([frame, at]) => [frame, at]), [id]), duration = loopMs(id), from = phaseOf(id, clearest) * duration;
  const frame = useSharedValue(clearest), clock = useSharedValue(from), looked = useSharedValue(LOOK), seen = useSharedValue(false);
  const loop = useFrameCallback(({ timeSincePreviousFrame }) => {
    const passed = timeSincePreviousFrame ?? 0;
    looked.value += passed;
    if (looked.value >= LOOK) { looked.value = 0; const place = measure(box); seen.value = !!place && place.pageY < height && place.pageY + place.height > 0; }
    if (!seen.value) return;
    clock.value = (clock.value + passed) % duration;
    const now = clock.value / duration;
    let next = 0;
    for (const [drawing, at] of beats) { if (at > now) break; next = drawing; }
    if (next !== frame.value) frame.value = next;
  }, false);
  useEffect(() => {
    loop.setActive(playing);
    if (!playing) { frame.value = clearest; clock.value = from; }
    return () => loop.setActive(false);
  }, [playing, loop, clearest, from, frame, clock]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -(frame.value % COLUMNS) * size }, { translateY: -Math.floor(frame.value / COLUMNS) * size }] }));
  return <View ref={box} collapsable={false} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, overflow: 'hidden' }}>
    <Animated.Image accessible={false} source={sheets[id][size > SMALL ? 1 : 0]} style={[{ width: size * COLUMNS, height: size * ROWS }, slide]} />
  </View>;
}
