import React, { useEffect, useRef, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { coachMotion as m, coachStyle as c, string } from './coach.tokens';
import { color, spring } from './tokens';

/** Your words are flung off the band below. */
export function Fling({ children, fresh, style }: { children: ReactNode; fresh: boolean; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(fresh && !quiet ? 0 : 1);
  useEffect(() => { at.value = quiet ? 1 : withSpring(1, spring.settle); }, [at, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * m.launch }, { scaleY: 1 + (1 - at.value) * m.squash }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}

/** Coach's words arrive on a band that is let go: it shoots out, overshoots and settles at a lean. */
export function Release({ children, fresh, style, back }: { children: ReactNode; fresh: boolean; style?: StyleProp<ViewStyle>; back: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(fresh && !quiet ? 0 : 1);
  useEffect(() => { at.value = quiet ? 1 : withSpring(1, spring.snap); }, [at, quiet]);
  const band = useAnimatedStyle(() => ({ transform: [{ scaleX: interpolate(at.value, [0, 1], [m.start, 1]) },
    { skewX: `${interpolate(at.value, [0, 1], [m.lean, m.rest])}deg` }] }));
  const words = useAnimatedStyle(() => ({ transform: [{ translateX: (at.value - 1) * -m.lean }] }));
  return <View style={style}>
    <Animated.View style={[back, band]} />
    <Animated.View style={!quiet && words}>{children}</Animated.View>
  </View>;
}

function Beat({ index }: { index: number }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(0);
  useEffect(() => {
    if (quiet) return;
    at.value = withDelay(index * 110, withRepeat(withSequence(withTiming(1, { duration: 170 }), withSpring(0, spring.snap), withDelay(260, withTiming(0, { duration: 0 }))), -1));
    return () => cancelAnimation(at);
  }, [at, index, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + at.value * 0.8 }, { skewX: '-20deg' }] }));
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
