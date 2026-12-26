import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { coachMotion as m, coachStyle as c, string } from './coach.tokens';
import { color, pull, spring } from './tokens';

/** Tall messages lean less, so their words always stay on the band. */
const leanFor = (height: number) => Math.max(m.rest, -Math.atan(m.reach / Math.max(1, height)) * 180 / Math.PI);
export function Lean({ style }: { style: StyleProp<ViewStyle> }) {
  const [height, measure] = useState(0);
  return <View style={[style, { transform: [{ skewX: `${leanFor(height)}deg` }] }]} onLayout={event => measure(event.nativeEvent.layout.height)} />;
}

/** Art that loses its room lets go upwards and fades, rather than blinking out. */
export function Bow({ children, gone, size, done }: { children: ReactNode; gone: boolean; size?: number; done(): void }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(0);
  const finish = useRef(done);
  finish.current = done;
  useEffect(() => {
    at.value = gone && !quiet ? withTiming(1, { duration: m.bow }) : 0;
    if (!gone) return;
    const end = setTimeout(() => finish.current(), quiet ? 0 : m.bow);
    return () => clearTimeout(end);
  }, [at, gone, quiet]);
  const moving = useAnimatedStyle(() => ({ opacity: 1 - at.value, transform: [{ translateY: -m.rise * at.value }, { scale: 1 - at.value * m.shrink }] }));
  return <Animated.View pointerEvents="none" style={[gone ? c.bowing : c.fill, size !== undefined && { height: size }, moving]}>{children}</Animated.View>;
}

/** 0 to 1, slowing to a stop without swinging past. */
function useRest(fresh: boolean, wait = 0) {
  const quiet = useReduceMotion();
  const at = useSharedValue(fresh && !quiet ? 0 : 1);
  useEffect(() => { at.value = quiet ? 1 : withDelay(wait, withSpring(1, m.rests)); }, [at, quiet, wait]);
  return { at, quiet };
}
/** Your words are let go from the band below. */
export function Fling({ children, fresh, style }: { children: ReactNode; fresh: boolean; style?: StyleProp<ViewStyle> }) {
  const { at, quiet } = useRest(fresh);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * m.launch }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}
/** What Coach offers next rises into place under the words, one after another. */
export function Offer({ children, index }: { children: ReactNode; index: number }) {
  const { at, quiet } = useRest(true, index * pull.stagger);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * m.launch }] }));
  return <Animated.View style={!quiet && moving}>{children}</Animated.View>;
}
/** Coach's words lie on a band that eases out to its full length. The words themselves hold still to be read. */
export function Release({ children, fresh, style, back }: { children: ReactNode; fresh: boolean; style?: StyleProp<ViewStyle>; back: StyleProp<ViewStyle> }) {
  const { at, quiet } = useRest(fresh);
  const [height, measure] = useState(0);
  const rest = leanFor(height);
  const band = useAnimatedStyle(() => ({ transform: [{ scaleX: interpolate(at.value, [0, 1], [m.start, 1]) },
    { skewX: `${interpolate(at.value, [0, 1], [m.lean, rest])}deg` }] }), [rest]);
  const whole = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * m.lift }] }));
  return <Animated.View style={[style, !quiet && whole]} onLayout={event => measure(event.nativeEvent.layout.height)}>
    <Animated.View style={[back, band]} />
    {children}
  </Animated.View>;
}

function Beat({ index }: { index: number }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(0);
  useEffect(() => {
    if (quiet) return;
    at.value = withDelay(index * 110, withRepeat(withSequence(withTiming(1, { duration: 170 }), withSpring(0, spring.snap), withDelay(260, withTiming(0, { duration: 0 }))), -1));
    return () => cancelAnimation(at);
  }, [at, index, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + at.value * 0.5 }, { skewX: '-20deg' }] }));
  return <Animated.View style={[c.beat, index === 2 && c.warm, moving]} />;
}
/** Three marks beating while Coach composes. */
export const Beats = () => <>{[0, 1, 2].map(index => <Beat key={index} index={index} />)}</>;

const line = `M-20 ${string.mid}Q${string.width / 2} ${string.mid + string.sag * 2} ${string.width + 20} ${string.mid}`;
/**
 * The band between the conversation and the writing area. It is plucked by every message,
 * held taut while Coach is thinking and is otherwise still.
 */
export function PluckedBand({ mark, waiting }: { mark: string | undefined; waiting: boolean }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(1);
  const last = useRef(mark);
  useEffect(() => {
    if (quiet) { at.value = 1; return; }
    if (last.current === mark) return;
    last.current = mark;
    at.value = withSequence(withTiming(m.drop, { duration: 90 }), withSpring(waiting ? m.sway : 1, m.pluck));
  }, [at, mark, quiet, waiting]);
  const moving = useAnimatedStyle(() => ({ transform: [{ scaleY: at.value }] }));
  return <View style={c.band} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
    <Animated.View style={[c.fill, moving]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${string.width} ${string.height}`} preserveAspectRatio="none">
        <Path d={line} fill="none" stroke={color.done} strokeWidth={string.weight} vectorEffect="non-scaling-stroke" />
        <Path d={line} fill="none" stroke={color.limeInk} strokeOpacity={0.35} strokeWidth={string.edge} transform={`translate(0 ${string.weight / 2})`} vectorEffect="non-scaling-stroke" />
        <Path d={line} fill="none" stroke={color.surface} strokeOpacity={0.7} strokeWidth={string.edge} transform={`translate(0 ${-string.weight / 4})`} vectorEffect="non-scaling-stroke" />
      </Svg>
    </Animated.View>
  </View>;
}
