// A soft change of light across the whole screen. It has no edge and no shape, so nothing competes with the words on it.
import { useEffect, useId, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { lungs } from './clock';
import { swell, w } from './tokens';

function Band({ both, strength }: { /** Fades out at the lower end too. */ both?: boolean; strength: number }): ReactNode {
  const id = `light${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={swell.color} stopOpacity={0} />
          <Stop offset={both ? '0.5' : '1'} stopColor={swell.color} stopOpacity={strength} />
          <Stop offset="1" stopColor={swell.color} stopOpacity={both ? 0 : strength} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Rises from below with a breath in and sinks with a breath out. */
export function BreathLight({ clock }: { clock: SharedValue<number> }) {
  const motion = useAnimatedStyle(() => {
    const full = lungs(clock.value);
    return { opacity: 0.35 + 0.65 * full, transform: [{ translateY: `${(1 - full) * 34}%` }] };
  });
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, s.clip]}>
      <Animated.View style={[StyleSheet.absoluteFill, motion]}><Band strength={swell.rest} /></Animated.View>
    </View>
  );
}

/** One wide band of light that passes upward once. */
export function PassingLight({ delay }: { delay: number }) {
  const reduced = useReduceMotion();
  const { height } = useWindowDimensions();
  const tall = height * w.finish.sweep;
  const up = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    up.value = withDelay(delay, withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }));
    return () => cancelAnimation(up);
  }, [delay, reduced, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: height - (height + tall) * up.value }] }));
  if (reduced) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, s.clip]}>
      <Animated.View style={[{ height: tall }, motion]}><Band both strength={swell.finish} /></Animated.View>
    </View>
  );
}

const s = StyleSheet.create({ clip: { overflow: 'hidden' } });
