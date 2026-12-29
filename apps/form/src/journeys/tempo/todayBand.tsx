import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { spring } from './tokens';
import { line, todayKit, weekBand } from './today.tokens';

const unfoldFallback = 200;
export const Strand = Animated.createAnimatedComponent(Path);
/** The web build only reads aria state, so a chosen button says so there too. */
export const chosenState = (on: boolean) => ({ accessibilityState: { selected: on }, ...(Platform.OS === 'web' ? { 'aria-pressed': on } : {}) });
/** Where a band is held (`x`) and how far it is pulled up there (`lift`). */
export type Pluck = { x: SharedValue<number>; lift: SharedValue<number>; spread: number };

/** Height of the band above its resting line at one point. */
export function rise(x: number, at: number, lift: number, spread: number) {
  'worklet';
  const away = (x - at) / spread;
  return lift * Math.exp(-away * away);
}
function trace(from: number, to: number, base: number, at: number, lift: number, spread: number, step: number) {
  'worklet';
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / step));
  let path = '';
  for (let i = 0; i <= steps; i++) {
    const x = from + (to - from) * i / steps;
    path += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + (base - rise(x, at, lift, spread)).toFixed(1);
  }
  return path;
}

/** The band is held at one point. Moving it slides the pull along the band; it dips, springs up and settles. */
export function usePluck(target: number, spread: number): Pluck {
  const quiet = useReduceMotion();
  const x = useSharedValue(target), lift = useSharedValue<number>(quiet ? weekBand.lift : 0);
  const last = useRef<number>(undefined);
  useEffect(() => {
    if (quiet) { x.value = target; lift.value = weekBand.lift; last.current = target; return; }
    x.value = withSpring(target, spring.settle);
    lift.value = last.current === undefined ? withDelay(weekBand.reach, withSpring(weekBand.lift, spring.snap))
      : withSequence(withTiming(weekBand.dip, { duration: weekBand.release }), withSpring(weekBand.lift, spring.snap));
    last.current = target;
  }, [lift, quiet, target, x]);
  return { x, lift, spread };
}

/** One stretch of a band, drawn from `from` toward `to` as it appears. */
export function Stretch({ pluck, from, to, base, thick, tint, index = 0 }: {
  pluck: Pluck; from: number; to: number; base: number; thick: number; tint: string; index?: number;
}) {
  const quiet = useReduceMotion();
  const out = useSharedValue(quiet || index < 0 ? 1 : 0);
  useEffect(() => { out.value = quiet || index < 0 ? 1 : withDelay(index * weekBand.reach, withSpring(1, spring.stretch)); }, [index, out, quiet]);
  const { x, lift, spread } = pluck;
  const moving = useAnimatedProps(() => {
    const grown = Math.max(0, out.value);
    return { d: trace(from, Math.max(from + 0.1, from + (to - from) * grown), base, x.value, lift.value, spread, weekBand.step),
      strokeWidth: thick * Math.min(1, grown * 1.6) };
  }, [base, from, thick, to]);
  return <Strand animatedProps={moving} stroke={tint} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
}

/** Rides on the band at `x`. */
export function Rider({ pluck, x, style, children }: { pluck: Pluck; x: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const { x: at, lift, spread } = pluck;
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: -rise(x, at.value, lift.value, spread) }] }), [x]);
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}

/** Pops in once, like a snap fastening. */
export function Snap({ index = 0, children, style }: { index?: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0.2);
  useEffect(() => { at.value = quiet ? 1 : withDelay(index * weekBand.reach, withSpring(1, spring.snap)); }, [at, index, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ scale: at.value }] }));
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}

/** Detail that stretches open in place, and to a new height when its content changes. */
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

/** A mark travels a short way along the week's line and settles on its own day. It is always there to see. */
export function Along({ index = 0, children, style }: { index?: number; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => { at.value = quiet ? 1 : withDelay(index * line.step, withSpring(1, spring.stretch)); }, [at, index, quiet]);
  const moving = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * at.value, transform: [{ translateX: (at.value - 1) * line.travel }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}
