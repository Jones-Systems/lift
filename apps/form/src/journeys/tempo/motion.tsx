import React, { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { color, kit, pull, spring } from './tokens';

/** Pages announce scrolling so a section below the fold can wait to settle until it is on screen. */
export const ScrollTicks = createContext<{ on(listener: () => void): () => void } | null>(null);
export function useScrollTicks() {
  return useMemo(() => {
    const listeners = new Set<() => void>();
    return { emit: () => listeners.forEach(tell => tell()),
      on(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; } };
  }, []);
}

/** True once the element has been on screen. It never controls whether content exists, only when it settles. */
export function useSeen(ref: React.RefObject<View | null>) {
  const ticks = useContext(ScrollTicks);
  const [seen, see] = useState(false);
  useEffect(() => {
    if (seen) return;
    const node = ref.current as unknown;
    if (Platform.OS === 'web' && typeof IntersectionObserver !== 'undefined' && node instanceof Element) {
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) see(true);
      }, { threshold: 0.15 });
      observer.observe(node);
      return () => observer.disconnect();
    }
    if (!ticks) { see(true); return; }
    const check = () => ref.current?.measureInWindow?.((_x, y) => { if (y < 900) see(true); });
    check();
    const late = setTimeout(() => see(true), pull.fallback);
    const off = ticks.on(check);
    return () => { clearTimeout(late); off(); };
  }, [ref, seen, ticks]);
  return seen;
}

type ArriveProps = { children?: ReactNode; index?: number; from?: 'right' | 'left' | 'below'; style?: StyleProp<ViewStyle>; testID?: string };
/**
 * A row travels a short way along the page and arrives without bouncing.
 * Always fully visible and tappable while it moves; still under reduced motion.
 */
export function Arrive({ children, index = 0, from = 'right', style, testID }: ArriveProps) {
  const quiet = useReduceMotion();
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    if (quiet) { at.value = 1; return; }
    if (seen) at.value = withDelay(Math.min(index, 7) * pull.stagger, withSpring(1, spring.settle));
  }, [at, index, quiet, seen]);
  const moving = useAnimatedStyle(() => {
    const away = 1 - at.value;
    if (from === 'below') return { transform: [{ translateY: away * pull.row }] };
    const side = from === 'left' ? -1 : 1;
    return { transform: [{ translateX: away * pull.row * side }] };
  });
  return <Animated.View ref={ref as never} testID={testID} style={[style, !quiet && moving]}>{children}</Animated.View>;
}

/** Whole pages follow the direction of travel, then settle. */
export function Pull({ children, direction, style }: { children: ReactNode; direction: number; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => { at.value = quiet ? 1 : withSpring(1, spring.settle); }, [at, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - at.value) * pull.page * direction }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}

const Touch = Animated.createAnimatedComponent(Pressable);
/** Browsers give only buttons the space bar; radios, checkboxes and tabs get it here. */
export function spaceBar({ accessibilityRole, onPress }: { accessibilityRole?: string; onPress?: unknown }) {
  if (Platform.OS !== 'web' || typeof onPress !== 'function' || !accessibilityRole || !['radio', 'checkbox', 'tab'].includes(accessibilityRole)) return null;
  return { onKeyDown: (event: { key: string; repeat?: boolean; preventDefault(): void }) => {
    if (event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) onPress(event);
  } };
}

/** A press answers at once by giving a little. The tap itself is never delayed. */
export function Squeeze({ style, children, ...props }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(0);
  const moving = useAnimatedStyle(() => ({ transform: [
    { scaleX: interpolate(at.value, [0, 1], [1, pull.spread]) }, { scaleY: interpolate(at.value, [0, 1], [1, pull.squeeze]) }] }));
  const to = (value: number) => { if (!quiet) at.value = withSpring(value, spring.press); };
  return <Touch {...spaceBar(props as { accessibilityRole?: string; onPress?: unknown })} {...props} onPressIn={event => { to(1); props.onPressIn?.(event); }} onPressOut={event => { to(0); props.onPressOut?.(event); }}
    style={[style, !quiet && moving]}>{children}</Touch>;
}

/** Pops a small mark when `mark` changes, for example a set tick turning lime. Still on first paint. */
export function Pop({ mark, children, style }: { mark: string | number | boolean; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(1);
  const first = useRef(mark);
  useEffect(() => {
    if (first.current === mark) return;
    first.current = mark;
    if (!quiet) at.value = withSequence(withTiming(1.14, { duration: 110 }), withSpring(1, spring.snap));
  }, [at, mark, quiet]);
  const moving = useAnimatedStyle(() => ({ transform: [{ scale: at.value }] }));
  return <Animated.View style={[style, !quiet && moving]}>{children}</Animated.View>;
}

/** Counts up to a number once it is on screen. Assistive technology always reads the final value through the parent label. */
export function useCount(value: number, seen = true) {
  const quiet = useReduceMotion();
  const [shown, show] = useState(quiet ? value : 0);
  const from = useRef(0);
  useEffect(() => {
    if (quiet) { show(value); from.current = value; return; }
    if (!seen) return;
    const begin = from.current, started = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - started) / pull.count);
      const next = t === 1 ? value : begin + (value - begin) * (1 - (1 - t) ** 3);
      from.current = next;
      show(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [quiet, seen, value]);
  return shown;
}

/**
 * One chart column. The bar stretches up from its base and its number rides on top.
 * `rest` draws a second portion (for example snacks) at the bottom of the same bar.
 */
export function Bar({ height, label, index = 0, seen, width = 32, tint = color.plan, rest = 0, restTint = color.snack }: {
  height: number; label?: ReactNode; index?: number; seen: boolean; width?: number; tint?: string; rest?: number; restTint?: string;
}) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? height : 0);
  useEffect(() => {
    if (quiet) at.value = height;
    else if (seen) at.value = withDelay(index * pull.grow, withSpring(height, spring.stretch));
  }, [at, height, index, quiet, seen]);
  const body = useAnimatedStyle(() => ({ height: Math.max(0, at.value) }));
  return <View style={kit.barBox}>
    {label}
    <Animated.View style={[kit.bar, { width, backgroundColor: tint }, body]}>
      {rest > 0 && <View style={{ height: rest, backgroundColor: restTint }} />}
    </Animated.View>
  </View>;
}

/** A track that fills from its start, 0 to 1. */
export function Fill({ value, seen = true, index = 0, style, children }: {
  value: number; seen?: boolean; index?: number; style?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? value : 0);
  useEffect(() => {
    if (quiet) at.value = value;
    else if (seen) at.value = withDelay(index * pull.grow, withSpring(value, spring.stretch));
  }, [at, index, quiet, seen, value]);
  const wide = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, at.value)) * 100}%` }));
  return <Animated.View style={[style, wide]}>{children}</Animated.View>;
}
