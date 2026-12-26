import React, { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Dimensions, ScrollView, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { type CSSAnimationProperties } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { ease, frames, seen as sight, time } from './alive.tokens';
import { useVariant } from './ui';

type Look = () => void;
type Watch = { add(look: Look): () => void; bottom(): number };
const Scrolling = createContext<Watch | null>(null);

/** A scroll view that tells its content when it comes into view. It never moves or hides anything itself. */
export function LiveScroll({ children, onScroll, onLayout, onContentSizeChange, ...props }: ScrollViewProps) {
  const looks = useRef(new Set<Look>()).current;
  const frame = useRef<View>(null);
  const edge = useRef(0);
  const watch = useMemo<Watch>(() => ({
    add(look) { looks.add(look); return () => { looks.delete(look); }; },
    bottom: () => edge.current || Dimensions.get('window').height,
  }), [looks]);
  const look = () => looks.forEach(check => check());
  return <View ref={frame} style={[props.style, inner.frame]} onLayout={event => {
    onLayout?.(event);
    frame.current?.measureInWindow?.((_x, y, _w, height) => { if (height > 0) edge.current = y + height; look(); });
  }}>
    <ScrollView scrollEventThrottle={32} {...props} style={inner.fill}
      onScroll={event => { look(); onScroll?.(event); }}
      onContentSizeChange={(w, h) => { look(); onContentSizeChange?.(w, h); }}>
      <Scrolling.Provider value={watch}>{children}</Scrolling.Provider>
    </ScrollView>
  </View>;
}
const inner = { fill: { flex: 1 }, frame: { overflow: 'hidden' } } as const;

/**
 * True once the element has scrolled into view, and always true for reduced motion or outside a
 * LiveScroll. If the platform cannot measure, content plays at once rather than staying unplayed.
 */
export function useSeen(quiet: boolean) {
  const watch = useContext(Scrolling);
  const ref = useRef<View>(null);
  const [seen, see] = useState(false);
  const done = seen || quiet || !watch;
  useEffect(() => {
    if (done || !watch) return;
    let answered = false;
    const look = () => ref.current?.measureInWindow?.((_x, y, _w, height) => {
      answered = true;
      if (y + Math.min(height * sight.share, sight.most) < watch.bottom() && y + height > 0) see(true);
    });
    const stop = watch.add(look);
    const frame = requestAnimationFrame(look);
    const fallback = setTimeout(() => { if (!answered) see(true); }, sight.wait);
    return () => { stop(); cancelAnimationFrame(frame); clearTimeout(fallback); };
  }, [done, watch]);
  return [ref, done] as const;
}

type Rule = CSSAnimationProperties['animationName'];
type Options = {
  delay?: number; ease?: CSSAnimationProperties['animationTimingFunction'];
  /** Wait on the first frame, for content that has not scrolled into view. */
  hold?: boolean; quiet?: boolean; loop?: 'repeat' | 'sway'; paused?: boolean;
};
/** Style for one keyframe animation. Every animation ends on the element's own resting style. */
export function play(rule: object, duration: number, { delay = 0, ease: curve = ease.harbor, hold, quiet, loop, paused }: Options = {}) {
  if (quiet) return undefined;
  return {
    animationName: rule as Rule, animationDuration: duration, animationDelay: delay, animationTimingFunction: curve,
    animationFillMode: 'both', animationPlayState: hold || paused ? 'paused' : 'running',
    ...(loop && { animationIterationCount: 'infinite' as const,
      animationDirection: loop === 'sway' ? 'alternate' as const : 'normal' as const }),
  } as const;
}

/** Draws its content in from the left, like a line leaving a pen. */
function Sweep({ hold, children }: { hold: boolean; children: ReactNode }) {
  return <Animated.View style={[inner.frame, play(frames.sweepOut, time.sweep, { hold, ease: ease.sweep })]}>
    <Animated.View style={play(frames.sweepIn, time.sweep, { hold, ease: ease.sweep })}>{children}</Animated.View>
  </Animated.View>;
}

/** A chart arrives when it is first seen: Harbor draws the line, Tempo springs it up from the baseline. */
export function ChartEntrance({ children }: { children: ReactNode }) {
  const variant = useVariant();
  const quiet = useReduceMotion();
  const [ref, shown] = useSeen(quiet);
  return <View ref={ref} collapsable={false}>
    {quiet ? children : variant === 'harbor' ? <Sweep hold={!shown}>{children}</Sweep>
      : <Animated.View style={[origin.bottom, play(frames.spring, time.spring, { hold: !shown, ease: ease.tempo })]}>{children}</Animated.View>}
  </View>;
}
export const origin = { bottom: { transformOrigin: 'bottom' } } as const;

/** One figure steps up into its tile as the row scrolls into view. The words beside it never move. */
export function StepIn({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const variant = useVariant();
  const quiet = useReduceMotion();
  const [ref, shown] = useSeen(quiet);
  return <View ref={ref} collapsable={false} style={[style, !quiet && inner.frame]}>
    <Animated.View style={play(frames.step, time.step, { quiet, hold: !shown, ease: ease[variant] })}>{children}</Animated.View>
  </View>;
}

/** Counts up to a saved total. Readers and reduced motion get the total at once. */
export function useTally(total: number, quiet: boolean) {
  const [shown, show] = useState(quiet ? total : 0);
  useEffect(() => {
    if (quiet) { show(total); return; }
    let frame = 0;
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / time.tally);
      show(t === 1 ? total : Math.round(total * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [total, quiet]);
  return shown;
}
