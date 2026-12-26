import React, { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Rest } from '../model';
import { play } from '../shared/alive';
import { ease } from '../shared/alive.tokens';
import { Sailboat } from './Bay';
import { lamp, painting } from './bay.tokens';
import { Copy, useHarbor } from './controls';
import { beams, bob, call, crossing, s, tempo } from './crossing.tokens';
import { Swell } from './Swell';
import { Vista } from './Vista';

/**
 * Rest is a crossing. The set just logged is a boat on its way home: it reaches the lighthouse as
 * the rest runs out, waits at anchor while paused, and drops back when time is added.
 */
export function Crossing({ rest, light, logged, children }: { rest: Rest; light: number; logged: number; children: ReactNode }) {
  const { contentWidth: width, quiet } = useHarbor();
  const [height, measure] = useState(0);
  const left = Math.min(1, rest.seconds / rest.total);
  const range = width * (crossing.start - crossing.home);
  const x = useSharedValue(range);
  useEffect(() => {
    // The clock ticks once a second. Sail to where the boat will be at the next tick, so it never steps.
    const ahead = rest.paused ? left : Math.max(0, left - 1 / rest.total);
    x.value = quiet ? range * left : withTiming(range * ahead, { duration: crossing.tick, easing: Easing.linear });
  }, [left, quiet, range, rest.paused, rest.total, x]);
  const sailing = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const near = !rest.paused && rest.seconds <= crossing.near;
  const k = width * crossing.painting / painting.width;
  const horizon = height - crossing.lap - (painting.height - painting.shore) * k;
  const at = { x: lamp.x * k - width * (crossing.painting - 1) * crossing.look, y: horizon - (painting.shore - lamp.y) * k };
  const moored = Math.min(crossing.moored, logged - 1);
  return <View style={s.view} onLayout={({ nativeEvent: { layout } }) => measure(layout.height)}>
    {height > 0 && <>
      <Vista height={height} horizon={horizon} zoom={crossing.painting} look={crossing.look} end="none"
        light={light} alive moored={false} flock={crossing.flock} />
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        {near && !quiet && <Animated.View style={[s.lamp, { left: at.x - crossing.beam / 2, top: at.y - crossing.beam / 2 },
          play(call, tempo.call, { loop: 'sway', ease: ease.swell })]}>
          <Svg width={crossing.beam} height={crossing.beam} viewBox="-150 -150 300 300"><Path d={beams} fill={lamp.core} opacity={0.7} /></Svg>
        </Animated.View>}
        {/* Boats already home wait by the lighthouse. */}
        {Array.from({ length: Math.max(0, moored) }, (_, i) => <View key={i} style={[s.lamp, {
          left: at.x + 18 + i * (crossing.small + 3), top: horizon + 14 + (i % 2) * 5 }]}>
          <Sailboat width={crossing.small} still />
        </View>)}
        <View style={s.sea}>
          <Swell index={0} width={width} quiet={quiet} />
        </View>
        <Animated.View style={[s.boat, { left: width * crossing.home, bottom: crossing.hull }, sailing]}>
          <Animated.View style={play(bob, tempo.bob, { quiet, loop: 'sway', ease: ease.swell })}>
            <Copy face="large" style={s.tag}>{rest.entry.reps ?? ''}</Copy>
            <View style={s.mirror}><Sailboat width={crossing.boat} wake /></View>
          </Animated.View>
        </Animated.View>
        <View style={s.sea}>
          <Swell index={1} width={width} quiet={quiet} />
          <Swell index={2} width={width} quiet={quiet} />
        </View>
      </View>
    </>}
    {children}
  </View>;
}
