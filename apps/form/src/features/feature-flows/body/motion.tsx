// How the Body flow moves. Three ideas, used on purpose and nowhere else in the app:
//   1. Threads are drawn. The bar's path, a rep's little trace and the trend line are strokes that run from
//      their first point to their last, as if by a pen; the number lands when the pen arrives.
//   2. The paper figure folds. Between two reps or two poses it moves by its joints; it never cross-fades.
//   3. Things you hold settle. The tape and the replay follow the finger, then drop into a notch.
// There is no generic fade-up. Content is always present and readable from the first frame: only strokes, poses,
// numbers and small landings move. Reduce Motion shows every end state at once.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { Path, type PathProps } from 'react-native-svg';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, type TProps } from '../kit';
import { body } from './tokens';

const M = body.motion;
/** A pen's pace: it sets off quickly and slows into the last point. */
const PEN = Easing.bezier(0.45, 0.05, 0.2, 1);
const AnimatedPath = Reanimated.createAnimatedComponent(Path);

export type Pt = readonly [number, number];

/** Length of a polyline through `points`, for drawing it as a stroke. */
export function threadLength(points: readonly Pt[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return total;
}

/** SVG path data for a polyline. */
export function threadPath(points: readonly Pt[]): string {
  return points.map(([x, y], index) => `${index ? 'L' : 'M'} ${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`).join(' ');
}

/** 0 → 1 each time `playKey` changes while `play` is true. Reduce Motion (or `play` false) sits at 1 or 0 without travelling. */
export function usePen({ playKey, play = true, durationMs = M.penMs, delayMs = 0 }: {
  playKey?: string | number; play?: boolean; durationMs?: number; delayMs?: number;
}): SharedValue<number> {
  const reduce = useReduceMotion();
  const drawn = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    cancelAnimation(drawn);
    if (reduce) { drawn.value = 1; return undefined; }
    drawn.value = 0;
    if (play) drawn.value = withDelay(delayMs, withTiming(1, { duration: durationMs, easing: PEN }));
    return () => cancelAnimation(drawn);
  }, [playKey, play, reduce, durationMs, delayMs, drawn]);
  return drawn;
}

/** A stroke revealed from its first point to its last by `drawn` (0–1). `length` is the path's own length. */
export function Thread({ drawn, length, ...rest }: PathProps & { drawn: SharedValue<number>; length: number }) {
  const span = Math.max(1, length + 2);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: span * (1 - drawn.value) }));
  return <AnimatedPath fill="none" strokeLinecap="round" strokeLinejoin="round" {...rest} strokeDasharray={[span, span]} animatedProps={animatedProps} />;
}

/** A small mark landing on its spot when `playKey` changes. It is visible throughout; only its size settles. */
export function Land({ playKey, delayMs = 0, children, style, testID }: {
  playKey?: string | number; delayMs?: number; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const reduce = useReduceMotion();
  const size = useSharedValue(1);
  useEffect(() => {
    cancelAnimation(size);
    if (reduce) { size.value = 1; return undefined; }
    size.value = M.landFrom;
    size.value = withDelay(delayMs, withSpring(1, M.land));
    return () => cancelAnimation(size);
  }, [playKey, delayMs, reduce, size]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Reanimated.View testID={testID} style={[style, motion]}>{children}</Reanimated.View>;
}

/** A number that rolls to its value. Assistive tech always hears the final value. Follows the flow's text size. */
export function Count({ value, from, format, durationMs = M.countMs, style, ...rest }: Omit<TProps, 'children'> & {
  value: number; from?: number; format: (value: number) => string; durationMs?: number; style?: StyleProp<TextStyle>;
}) {
  const reduce = useReduceMotion();
  const shownRef = useRef(from ?? value);
  const [shown, setShown] = useState(reduce ? value : from ?? value);
  useEffect(() => {
    const start = shownRef.current;
    if (reduce || start === value) { shownRef.current = value; setShown(value); return undefined; }
    let startedAt: number | null = null;
    let frame = requestAnimationFrame(function tick(now: number) {
      startedAt ??= now;
      const u = Math.min(1, (now - startedAt) / durationMs);
      const next = u >= 1 ? value : start + (value - start) * (1 - (1 - u) ** 4);
      shownRef.current = next;
      setShown(next);
      if (u < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, reduce, durationMs]);
  return <T {...rest} style={[s.tabular, style]} accessibilityLabel={rest.accessibilityLabel ?? format(value)}>{format(shown)}</T>;
}

/* ---------------- arriving on scroll ---------------- */

type Seen = Readonly<{ bottom: number }>;
const SeenContext = createContext<{ subscribe: (listener: (seen: Seen) => void) => () => void; current: () => Seen } | null>(null);

/** Tracks how far a page has been scrolled so that a section can start its drawing when it comes into view. */
export function useSeenSource() {
  const seen = useRef<Seen>({ bottom: 0 });
  const listeners = useRef(new Set<(seen: Seen) => void>());
  const report = useCallback((offset: number, height: number) => {
    seen.current = { bottom: offset + height };
    for (const listener of listeners.current) listener(seen.current);
  }, []);
  const value = useMemo(() => ({
    subscribe: (listener: (next: Seen) => void) => { listeners.current.add(listener); return () => { listeners.current.delete(listener); }; },
    current: () => seen.current,
  }), []);
  return { value, report, Provider: SeenContext.Provider };
}

/**
 * Tells its children when it has first come into view, so a drawing can start then. The children are laid out and
 * readable all along. Use it as a direct child of `BodyPage` (its offset is measured in the page's own column).
 */
export function WhenSeen({ children, style, lead = 40 }: { children: (seen: boolean) => ReactNode; style?: StyleProp<ViewStyle>; lead?: number }) {
  const source = useContext(SeenContext);
  const reduce = useReduceMotion();
  const top = useRef<number | null>(null);
  const [seen, setSeen] = useState(source === null || reduce);
  const check = useCallback((next: Seen) => {
    if (top.current !== null && next.bottom > 0 && top.current + lead < next.bottom) setSeen(true);
  }, [lead]);
  useEffect(() => (source ? source.subscribe(check) : undefined), [source, check]);
  const onLayout = (event: LayoutChangeEvent) => {
    top.current = event.nativeEvent.layout.y;
    if (source) check(source.current());
  };
  return <View style={style} onLayout={onLayout}>{children(seen)}</View>;
}

const s = StyleSheet.create({ tabular: { fontVariant: ['tabular-nums'] } });
