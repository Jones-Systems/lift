import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { measure, useAnimatedRef, useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { stills } from './body/stills';
import { beatsOf, clearestOf, COLUMNS, loopMs, phaseOf, ROWS } from './loops';
import { SMALL, type MovingProps } from './Moving.contract';
import { sheets } from './sheets';

/** How often a picture looks whether it is still on the screen, in milliseconds. */
const LOOK = 250;

/**
 * A small moving picture on a phone build: a ready-made sheet slid behind a window on the UI thread. While it is scrolled away
 * or paused only a still picture is held in memory, because one sheet takes as much room as about nine stills.
 */
export function Moving({ id, size, playing }: MovingProps) {
  const { height } = useWindowDimensions(), box = useAnimatedRef<View>(), clearest = clearestOf(id), [near, setNear] = useState(false), [ready, setReady] = useState(false);
  const beats = useMemo(() => beatsOf(id).map(([frame, at]) => [frame, at]), [id]), duration = loopMs(id), from = phaseOf(id, clearest) * duration;
  const frame = useSharedValue(clearest), clock = useSharedValue(from), looked = useSharedValue(LOOK), seen = useSharedValue(false);
  const sight = useCallback((now: boolean) => { setNear(now); if (!now) setReady(false); }, []);
  const moving = playing && near, shown = moving && ready;
  const loop = useFrameCallback(({ timeSincePreviousFrame }) => {
    const passed = timeSincePreviousFrame ?? 0;
    looked.value += passed;
    if (looked.value >= LOOK) {
      looked.value = 0;
      const place = measure(box), now = !!place && place.pageY < height && place.pageY + place.height > 0;
      if (now !== seen.value) { seen.value = now; scheduleOnRN(sight, now); }
    }
    if (!seen.value || !shown) return;
    clock.value = (clock.value + passed) % duration;
    const now = clock.value / duration;
    let next = 0;
    for (const [drawing, at] of beats) { if (at > now) break; next = drawing; }
    if (next !== frame.value) frame.value = next;
  }, false);
  useEffect(() => {
    loop.setActive(playing);
    if (!playing) { frame.value = clearest; clock.value = from; seen.value = false; looked.value = LOOK; sight(false); }
    return () => loop.setActive(false);
  }, [playing, loop, clearest, from, frame, clock, seen, looked, sight]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -(frame.value % COLUMNS) * size }, { translateY: -Math.floor(frame.value / COLUMNS) * size }] }));
  return <View ref={box} collapsable={false} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.window, { width: size, height: size }]}>
    {shown ? null : <Image accessible={false} source={stills[id][0]} style={{ width: size, height: size }} />}
    {moving ? <Animated.Image accessible={false} source={sheets[id][size > SMALL ? 1 : 0]} fadeDuration={0} onLoad={() => setReady(true)} style={[s.sheet, { width: size * COLUMNS, height: size * ROWS }, slide]} /> : null}
  </View>;
}
const s = StyleSheet.create({ window: { overflow: 'hidden' }, sheet: { position: 'absolute', top: 0, left: 0 } });
