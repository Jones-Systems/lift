import React, { createContext, useContext, useEffect, useId, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { color, deep } from './tokens';

export type ToneName = 'light' | 'deep';
/** What the words and buttons stand on. Screens for moving are deep; screens for planning and reading are light. */
export const Tone = createContext<ToneName>('light');
export const useTone = () => useContext(Tone);
export function OnDeep({ children }: { children: ReactNode }) { return <Tone.Provider value="deep">{children}</Tone.Provider>; }
export function OnLight({ children }: { children: ReactNode }) { return <Tone.Provider value="light">{children}</Tone.Provider>; }

const stops = {
  light: [[0, color.groundTop], [0.34, color.ground], [1, color.ground]],
  deep: [[0, deep.top], [0.42, deep.middle], [0.86, deep.low], [1, deep.low]],
} as const;
/** One full-screen tone with a soft change of light, and nothing drawn in it. */
export function Light({ tone }: { tone: ToneName }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
    <Defs><LinearGradient id={id} x1="0" x2="0" y1="0" y2="1">
      {stops[tone].map(([at, tint]) => <Stop key={at} offset={at} stopColor={tint} />)}
    </LinearGradient></Defs>
    <Rect width="100%" height="100%" fill={'url(#' + id + ')'} />
  </Svg>;
}
/**
 * The room behind every page. Going from planning to moving lowers the light instead of cutting
 * to another colour, quickly enough that the new page's words are readable at once.
 */
export function Ground({ tone }: { tone: ToneName }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(tone === 'deep' ? 1 : 0);
  useEffect(() => {
    const to = tone === 'deep' ? 1 : 0;
    at.value = quiet ? to : withTiming(to, { duration: 110, easing: Easing.out(Easing.quad) });
  }, [at, quiet, tone]);
  const evening = useAnimatedStyle(() => ({ opacity: at.value }));
  return <Animated.View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Light tone="light" />
    <Animated.View style={[StyleSheet.absoluteFill, evening]}><Light tone="deep" /></Animated.View>
  </Animated.View>;
}
