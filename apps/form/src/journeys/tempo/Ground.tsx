import React, { createContext, useContext, useEffect, useId, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { color, mist } from './tokens';

export type ToneName = 'paper' | 'mist';
/** What the words and buttons stand on. Screens for moving take a cool, light mist; screens for planning and reading are paper. */
export const Tone = createContext<ToneName>('paper');
export const useTone = () => useContext(Tone);
export function OnMist({ children }: { children: ReactNode }) { return <Tone.Provider value="mist">{children}</Tone.Provider>; }
export function OnPaper({ children }: { children: ReactNode }) { return <Tone.Provider value="paper">{children}</Tone.Provider>; }

const stops = {
  paper: [[0, color.ground], [1, color.ground]],
  mist: [[0, mist.top], [0.42, mist.middle], [0.86, mist.low], [1, mist.low]],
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
 * The room behind every page. Going from planning to moving cools the light instead of cutting
 * to another colour, quickly enough that the new page's words are readable at once.
 */
export function Ground({ tone }: { tone: ToneName }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(tone === 'mist' ? 1 : 0);
  useEffect(() => {
    const to = tone === 'mist' ? 1 : 0;
    at.value = quiet ? to : withTiming(to, { duration: 110, easing: Easing.out(Easing.quad) });
  }, [at, quiet, tone]);
  const cool = useAnimatedStyle(() => ({ opacity: at.value }));
  return <Animated.View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Light tone="paper" />
    <Animated.View style={[StyleSheet.absoluteFill, cool]}><Light tone="mist" /></Animated.View>
  </Animated.View>;
}
