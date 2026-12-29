// iPhone, Android and tests: the start and the far end of the rep, one after the other. Turning needs a browser's 3D drawing.
import React, { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { snackStarts, starts } from '../pictures';
import { kit } from '../tokens';
import type { LiveProps } from './liveProps';

const HOLD = 1100, CHANGE = 420;
export function Live({ name, still, movement, person, playing, phase, calm, breathe }: LiveProps) {
  const at = useSharedValue(0), moves = playing && !calm && !breathe && phase === undefined;
  useEffect(() => {
    if (moves) at.value = withRepeat(withSequence(withDelay(HOLD, withTiming(1, { duration: CHANGE })), withDelay(HOLD, withTiming(0, { duration: CHANGE }))), -1);
    else { cancelAnimation(at); if (breathe || phase !== undefined) at.value = phase !== undefined && phase > 0.25 && phase < 0.75 ? 1 : 0; }
    return () => cancelAnimation(at);
  }, [at, breathe, moves, phase]);
  const far = useAnimatedStyle(() => ({ opacity: at.value })), near = useAnimatedStyle(() => ({ opacity: 1 - at.value }));
  return <View accessible accessibilityRole="image" accessibilityLabel={name + ' demonstration'} style={kit.figureFill}>
    <Animated.View style={[StyleSheet.absoluteFill, near]}><Image source={person === 'one' && snackStarts[movement] || starts[movement]} resizeMode="contain" accessible={false} style={kit.figureStill} /></Animated.View>
    <Animated.View style={[StyleSheet.absoluteFill, far]}>{still}</Animated.View>
  </View>;
}
