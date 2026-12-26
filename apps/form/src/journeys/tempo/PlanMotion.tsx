import React, { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Squeeze } from './motion';
import { planMotion } from './plan.tokens';
import { pull, spring } from './tokens';

/** One of a set of choices. The web only gives buttons the space bar, so radios, checkboxes and tabs get it here. */
export function Choice({ onPress, ...props }: Omit<ComponentProps<typeof Squeeze>, 'onPress'> & { onPress(): void }) {
  const key = (event: { key: string; repeat?: boolean; preventDefault(): void }) => {
    if (event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) onPress();
  };
  return <Squeeze {...props} onPress={onPress} {...(Platform.OS === 'web' ? { onKeyDown: key } : {})} />;
}

/** Keeps an item where the eye left it, then lets it spring to its new place in the list. */
export function Glide({ children, style, still }: { children: ReactNode; style?: StyleProp<ViewStyle>; still?: boolean }) {
  const quiet = useReduceMotion();
  const ref = useRef<View>(null);
  const place = useRef<number | undefined>(undefined);
  const at = useSharedValue(0);
  const moved = (y: number) => {
    const from = place.current;
    place.current = y;
    if (from === undefined || quiet || still || Math.abs(from - y) < 1) return;
    at.value = at.value + from - y;
    at.value = withSpring(0, spring.settle);
  };
  useLayoutEffect(() => {
    const node = ref.current as unknown;
    if (Platform.OS === 'web' && node instanceof HTMLElement) moved(node.offsetTop);
  });
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: at.value }] }));
  return <Animated.View ref={ref as never} style={[style, !quiet && moving]}
    onLayout={event => { if (Platform.OS !== 'web') moved(event.nativeEvent.layout.y); }}>{children}</Animated.View>;
}

/** Opens like a band pulled down by its lower edge. The content is there from the first frame. */
export function Unroll({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => { at.value = quiet ? 1 : withSpring(1, spring.settle); }, [at, quiet]);
  const moving = useAnimatedStyle(() => ({ transformOrigin: 'top', transform: [{ scaleY: interpolate(at.value, [0, 1], [planMotion.unroll, 1]) }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}

/** Things in a sideways row are tossed in one after another, including the one still half off the edge. */
export function Toss({ children, index = 0, style }: { children: ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => { at.value = quiet ? 1 : withDelay(Math.min(index, 5) * pull.stagger, withSpring(1, spring.settle)); }, [at, index, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - at.value) * pull.row }, { skewX: `${(1 - at.value) * pull.lean}deg` }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}

/** A day's band: pulled taller when it is chosen, slack when it is not. */
export function Pulled({ on, children, style }: { on: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(on ? 1 : 0);
  useEffect(() => { at.value = quiet ? Number(on) : withSpring(Number(on), spring.snap); }, [at, on, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [
    { scaleY: interpolate(at.value, [0, 1], [planMotion.slack, planMotion.tall]) },
    { scaleX: interpolate(at.value, [0, 1], [planMotion.slack, planMotion.thin]) }] }));
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}

function Leaving({ children, done, style }: { children: ReactNode; done(): void; style?: StyleProp<ViewStyle> }) {
  const at = useSharedValue(0);
  const finish = useRef(done);
  finish.current = done;
  useEffect(() => {
    at.value = withTiming(1, { duration: planMotion.gone });
    const gone = setTimeout(() => finish.current(), planMotion.gone);
    return () => clearTimeout(gone);
  }, [at]);
  const moving = useAnimatedStyle(() => ({ opacity: interpolate(at.value, [0, 0.3, 0.8], [1, 0.8, 0], 'clamp'), transform: [
    { translateX: -planMotion.away * at.value }, { skewX: `${-planMotion.tilt * at.value}deg` },
    { scaleX: 1 + 0.25 * at.value }] }));
  return <Animated.View pointerEvents="none" aria-hidden style={[style, StyleSheet.absoluteFill, moving]}>{children}</Animated.View>;
}

/** Trades one thing for another: the old one is let go to the left while the new one springs in from the right. */
export function Exchange({ mark, children, style, ghost = true }: { mark: string; children: ReactNode; style?: StyleProp<ViewStyle>; ghost?: boolean }) {
  const quiet = useReduceMotion();
  const shown = useRef({ mark, children });
  const [old, leave] = useState<{ mark: string; children: ReactNode } | null>(null);
  const at = useSharedValue(1);
  useLayoutEffect(() => {
    if (shown.current.mark !== mark && !quiet) {
      if (ghost) leave(shown.current);
      at.value = 0;
      at.value = withSpring(1, spring.settle);
    }
    shown.current = { mark, children };
  });
  const moving = useAnimatedStyle(() => {
    const away = 1 - at.value;
    return { transform: [{ translateX: away * planMotion.away }, { skewX: `${away * planMotion.tilt}deg` }, { scaleX: 1 + Math.abs(away) * 0.12 }] };
  });
  return <View style={style}>
    {old && <Leaving key={old.mark} style={style} done={() => leave(null)}>{old.children}</Leaving>}
    <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>
  </View>;
}

/** The strip that offers Undo is let go from below and settles above the tabs. */
export function Rise({ mark, children }: { mark: string; children: ReactNode }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    if (quiet) { at.value = 1; return; }
    at.value = 0;
    at.value = withSpring(1, spring.snap);
  }, [at, mark, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * pull.page }, { scaleX: interpolate(at.value, [0, 1], [0.86, 1]) }] }));
  return <Animated.View style={!quiet && moving}>{children}</Animated.View>;
}
