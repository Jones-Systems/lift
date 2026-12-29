import React, { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { s, spring } from './tokens';
import { line, todayKit, weekMove } from './today.tokens';
import { T } from './ui';

const unfoldFallback = 200;
/** The web build only reads aria state, so a chosen button says so there too. */
export const chosenState = (on: boolean) => ({ accessibilityState: { selected: on }, ...(Platform.OS === 'web' ? { 'aria-pressed': on } : {}) });

/** Detail that opens in place, and settles at a new height when its content changes. */
export function Unfold({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const [free, setFree] = useState(quiet);
  const tall = useSharedValue(0);
  useEffect(() => {
    if (quiet) { setFree(true); return; }
    // If this platform never reports a size, the detail simply shows at its natural height.
    const late = setTimeout(() => { if (!tall.value) setFree(true); }, unfoldFallback);
    return () => clearTimeout(late);
  }, [quiet, tall]);
  const moving = useAnimatedStyle(() => ({ height: Math.max(0, tall.value) }));
  return <Animated.View style={[style, !free && todayKit.unfold, !free && moving]}>
    <View onLayout={event => { if (!quiet) tall.value = withSpring(event.nativeEvent.layout.height, spring.settle); }}>{children}</View>
  </Animated.View>;
}

/** What a change did, where it happened. The words follow their place by a moment, so a screen reader reads them out. */
export function News({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const [said, say] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => {
      say(text);
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
    }, weekMove.say);
    return () => clearTimeout(timer);
  }, [text]);
  return <T kind="detail" accessibilityLiveRegion="polite" style={[s.shrink, style]}>{said || '\u00a0'}</T>;
}

/** A mark travels a short way along the week's line and settles on its own day. It is always there to see. */
export function Along({ index = 0, children, style }: { index?: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => { at.value = quiet ? 1 : withDelay(index * line.step, withSpring(1, spring.stretch)); }, [at, index, quiet]);
  const moving = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * at.value, transform: [{ translateX: (at.value - 1) * line.travel }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}
