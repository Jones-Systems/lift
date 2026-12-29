// How this design moves: things settle once and stop. A block comes up a short way and slows down, bars and rings fill
// from their start, and the color behind the app warms as sets are logged. Nothing bounces, tilts or loops. Nothing is
// ever invisible while it waits, no press waits for an animation, and reduced motion shows the settled picture at once.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  Pressable, ScrollView, View, useWindowDimensions, type PressableProps, type ScrollViewProps, type StyleProp, type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';

export const settle = { stiffness: 170, damping: 27, mass: 0.95 };
/** A quick, firm answer to a finger. */
export const hop = { stiffness: 320, damping: 34, mass: 0.8 };
export const lift = Easing.bezier(0.16, 1, 0.3, 1);

type Sky = { watch(look: () => void): () => void; bottom(): number; top(): number; reveal(view: View | null, jump?: boolean): void };
const SkyContext = createContext<Sky | null>(null);

/** A scroll view whose <Rise> and <Fill> children start as they are reached. Every page that scrolls uses it. */
export function DawnScroll({ children, onScroll, onLayout, onContentSizeChange, ...rest }: ScrollViewProps & { children: ReactNode; ref?: Ref<ScrollView> }) {
  const { height } = useWindowDimensions();
  const looks = useRef(new Set<() => void>());
  const box = useRef<View>(null);
  const edge = useRef(height);
  const roof = useRef(0);
  const offset = useRef(0);
  const length = useRef(Infinity);
  const scroller = useRef<ScrollView>(null);
  const reduced = useReduceMotion();
  const sky = useMemo<Sky>(() => ({
    watch(look) { looks.current.add(look); return () => { looks.current.delete(look); }; },
    bottom: () => edge.current,
    top: () => roof.current,
    // Measured afresh, because the page may still have been rising when it was first laid out.
    reveal: (view, jump) => box.current?.measureInWindow((_x, top, _w, tall) => view?.measureInWindow((_vx, y, _vw, h) => {
      const move = Math.min(y - top, Math.max(0, y + h - top - tall));
      if (!h || Math.abs(move) < 1) return;
      const to = Math.max(0, Math.min(offset.current + move, length.current - tall));
      scroller.current?.scrollTo({ y: to, animated: !jump && !reduced });
      if (jump) offset.current = to;
    })),
  }), [reduced]);
  const lookAll = useCallback(() => looks.current.forEach(look => look()), []);
  return (
    <SkyContext.Provider value={sky}>
      <View ref={box} style={fill} onLayout={() => {
        box.current?.measureInWindow((_x, y, _w, h) => { if (h) { edge.current = y + h; roof.current = y; } lookAll(); });
      }}>
        <ScrollView ref={scroller} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} {...rest} onLayout={onLayout}
          onContentSizeChange={(w, h) => { length.current = h; offset.current = Math.max(0, Math.min(offset.current, h - (edge.current - roof.current))); onContentSizeChange?.(w, h); }}
          onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; onScroll?.(event); lookAll(); }}>
          {children}
        </ScrollView>
      </View>
    </SkyContext.Provider>
  );
}
const fill = { flex: 1, minHeight: 0 } as const;

/** Calls `begin` once, the first time the view is on screen. Outside a DawnScroll it begins at once. */
export function useFirstSight(begin: () => void, enabled = true) {
  const sky = useContext(SkyContext);
  const ref = useRef<View>(null);
  const run = useRef(begin);
  run.current = begin;
  useEffect(() => {
    if (!enabled) return;
    if (!sky) { run.current(); return; }
    let seen = false;
    let stop = () => {};
    const look = () => ref.current?.measureInWindow((_x, y, _w, h) => {
      if (seen || !h || y > sky.bottom() - Math.min(36, h / 3)) return;
      seen = true;
      stop();
      run.current();
    });
    stop = sky.watch(look);
    const first = requestAnimationFrame(look);
    return () => { cancelAnimationFrame(first); stop(); };
  }, [sky, enabled]);
  return ref;
}

/**
 * Brings a block into place when it is first seen. `index` staggers neighbours. `from="side"` slides it in along the row
 * it belongs to, for things that sit next to each other. `tilt` is accepted from older screens and has no effect.
 */
export function Rise({ children, index = 0, distance = 18, from = 'below', style, testID }: {
  children: ReactNode; index?: number; tilt?: number; distance?: number; from?: 'below' | 'side'; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced ? 1 : 0);
  const ref = useFirstSight(() => { up.value = withDelay(Math.min(index, 7) * 45, withSpring(1, settle)); }, !reduced);
  useEffect(() => {
    if (reduced) up.value = 1;
    return () => cancelAnimation(up);
  }, [reduced, up]);
  const motion = useAnimatedStyle(() => {
    const left = (1 - up.value) * distance;
    return { opacity: 0.35 + 0.65 * Math.min(1, up.value), transform: [from === 'side' ? { translateX: left * 1.6 } : { translateY: left }] };
  });
  return <View ref={ref} testID={testID} collapsable={false} style={style}><Animated.View style={motion}>{children}</Animated.View></View>;
}

/** A bar that fills from its start to `share` (0 to 1) once it is seen, and moves on when the share changes. */
export function Fill({ share, color, back, height, wait = 0, there = false, style }: {
  share: number; color: string; back: string; height: number; wait?: number; /** Already at its share when it appears. */ there?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReduceMotion();
  const [seen, see] = useState(reduced || there);
  const ref = useFirstSight(() => see(true), !reduced && !there);
  const x = useSharedValue(reduced || there ? share : 0);
  useEffect(() => {
    x.value = reduced ? share : withDelay(wait, withTiming(seen ? share : 0, { duration: 620, easing: lift }));
    return () => cancelAnimation(x);
  }, [reduced, seen, share, wait, x]);
  const filled = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, x.value)) * 100}%` }));
  return (
    <View ref={ref} collapsable={false} style={[{ height, borderRadius: height / 2, backgroundColor: back, overflow: 'hidden' }, style]}>
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color }, filled]} />
    </View>
  );
}

/** Counts up to a value once it is seen. The spoken label should always carry the final value. */
export function useCount(value: number, play = true, duration = 720) {
  const reduced = useReduceMotion();
  const still = reduced || !play;
  const [shown, show] = useState(still ? value : 0);
  const from = useRef(still ? value : 0);
  useEffect(() => {
    if (still) { from.current = value; show(value); return; }
    const start = from.current;
    const began = Date.now();
    let frame = 0;
    const step = () => {
      const p = Math.min(1, (Date.now() - began) / duration);
      const next = start + (value - start) * (1 - (1 - p) ** 3);
      from.current = next;
      show(p === 1 ? value : next);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, still, duration]);
  return shown;
}

/** Any pressable surface. It gives a little under the finger. The press itself fires at once. */
export function Tap({ children, style, depth = 0.98, onPressIn, onPressOut, ...rest }: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode; style?: StyleProp<ViewStyle>; depth?: number;
}) {
  const reduced = useReduceMotion();
  const press = useSharedValue(1);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  return (
    <AnimatedPressable accessibilityRole="button" {...rest} style={[style, motion]}
      onPressIn={event => { if (!reduced) press.value = withTiming(depth, { duration: 70 }); onPressIn?.(event); }}
      onPressOut={event => { if (!reduced) press.value = withSpring(1, hop); onPressOut?.(event); }}>
      {children}
    </AnimatedPressable>
  );
}
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Turns the page: the new screen comes up a short way and is settled within a third of a second. It can be tapped from the first frame. */
export function PageRise({ children }: { children: ReactNode }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withTiming(1, { duration: 340, easing: lift });
    return () => cancelAnimation(up);
  }, [reduced, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 14 }] }));
  return <Animated.View style={[fill, motion]}>{children}</Animated.View>;
}

/** Whether a view is on screen now, so a moving figure can rest while it is scrolled away. */
export function useOnScreen() {
  const sky = useContext(SkyContext);
  const ref = useRef<View>(null);
  const [seen, see] = useState(true);
  useEffect(() => {
    if (!sky) return;
    const look = () => ref.current?.measureInWindow((_x, y, _w, h) => see(!h || (y < sky.bottom() && y + h > sky.top())));
    look();
    return sky.watch(look);
  }, [sky]);
  return [ref, seen] as const;
}

/** Scrolls the surrounding DawnScroll just far enough to show a view that has opened. `jump` keeps up with one still growing. */
export function useReveal() {
  const sky = useContext(SkyContext);
  return useCallback((view: View | null, jump?: boolean) => sky?.reveal(view, jump), [sky]);
}
