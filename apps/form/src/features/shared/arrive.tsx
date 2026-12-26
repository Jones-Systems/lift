// Motion that waits for the reader. `Arrive` lands a block the first time any of it is on screen: with a short
// stagger when a step opens, or on its own when it is scrolled to. `Swap` rolls a value to its next one, `Wash`
// spreads a colour from the point that was tapped, `Unfold` opens a detail in place and `CountUp` runs a total up.
//
// Three rules hold for all of them. Everything is laid out and pressable from its first frame. A block that cannot be
// placed (no observer, no measurement) is shown at once, never left hidden. Reduce Motion shows the final state.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  Platform, StyleSheet, View, useWindowDimensions,
  type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle,
} from 'react-native';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import {
  fadeTiming, motionDistance, motionDuration, motionEasing, motionScale, motionTilt, springConfig, staggerDelay, timingConfig, type SpringPreset,
} from './motion';
import { useReduceMotion } from './motionProvider';

const unseen = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

/* ---------------- seen: is it on screen yet? ---------------- */

type ScrollFeed = { listen: (listener: () => void) => () => void };
const ScrollFeedContext = createContext<ScrollFeed | null>(null);

/**
 * Tells the blocks inside a ScrollView that it moved. Spread `scrollProps` on the ScrollView and wrap its content in
 * `Provider`. Web needs neither (the browser reports visibility itself); without them a native block shows at once.
 */
export function useArriveScroll() {
  const listeners = useRef(new Set<() => void>());
  const feed = useMemo<ScrollFeed>(() => ({
    listen: (listener) => {
      listeners.current.add(listener);
      return () => { listeners.current.delete(listener); };
    },
  }), []);
  return useMemo(() => ({
    scrollProps: Platform.OS === 'web' ? {} : {
      scrollEventThrottle: 16,
      onScroll: (_event: NativeSyntheticEvent<NativeScrollEvent>) => { for (const listener of [...listeners.current]) listener(); },
    },
    Provider: ({ children }: { children: ReactNode }) => <ScrollFeedContext.Provider value={feed}>{children}</ScrollFeedContext.Provider>,
  }), [feed]);
}

/** Longest a native block waits to be measured before it is simply shown. */
const MEASURE_GRACE_MS = 250;

/**
 * Calls `onSeen` once, the first time any part of the view is on screen. `opening` is true when that was already so on
 * mount, which is when a group should stagger; a block that is scrolled to starts at once.
 */
export function useSeen(ref: RefObject<View | null>, onSeen: (opening: boolean) => void, active = true) {
  const feed = useContext(ScrollFeedContext);
  const { height } = useWindowDimensions();
  const latest = useRef(onSeen);
  latest.current = onSeen;
  const done = useRef(false);

  useEffect(() => {
    if (!active || done.current) return undefined;
    let first = true;
    const see = () => {
      if (done.current) return;
      done.current = true;
      latest.current(first);
    };
    if (Platform.OS === 'web') {
      const node = ref.current as unknown as Element | null;
      if (!node || typeof IntersectionObserver === 'undefined') { see(); return undefined; }
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) { observer.disconnect(); see(); }
        first = false;
      });
      observer.observe(node);
      return () => observer.disconnect();
    }
    if (!feed || !ref.current) { see(); return undefined; }
    let answered = false;
    const measure = () => ref.current?.measureInWindow((_x, y) => {
      answered = true;
      if (!Number.isFinite(y) || y < height) see();
      first = false;
    });
    const stop = feed.listen(measure);
    const grace = setTimeout(() => { if (!answered) see(); }, MEASURE_GRACE_MS);
    measure();
    return () => { clearTimeout(grace); stop(); };
  }, [active, feed, height, ref]);
}

/** State form of {@link useSeen}: false until the view is first on screen, then true for good. */
export function useHasBeenSeen(ref: RefObject<View | null>): boolean {
  const [seen, setSeen] = useState(false);
  useSeen(ref, () => setSeen(true));
  return seen;
}

/* ---------------- arrive ---------------- */

/**
 * How a block arrives. `rise`: a small lift for text. `card`: a paper card laid down with a slight tilt that settles.
 * `step`: from the side you are walking towards. `pop`: small marks. `stamp`: a tag pressed on. `draw`: a line from the
 * left. `grow`: a bar from its baseline.
 */
export type ArriveFrom = 'rise' | 'card' | 'step' | 'pop' | 'stamp' | 'draw' | 'grow';

const SPRING: Record<ArriveFrom, SpringPreset> = {
  rise: 'smooth', card: 'land', step: 'smooth', pop: 'bouncy', stamp: 'snappy', draw: 'gentle', grow: 'gentle',
};

export function Arrive({ from = 'rise', index = 0, delay = 0, side = 1, children, style, testID }: {
  from?: ArriveFrom;
  /** Place in reading order; sets the stagger when the group opens together. */
  index?: number;
  /** Extra wait in milliseconds, for a mark that lands after the card it sits on. */
  delay?: number;
  /** `step`: 1 arrives from the right, -1 from the left, 0 does not travel. */
  side?: number;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const reduce = useReduceMotion();
  const ref = useRef<View>(null);
  const travel = useSharedValue(reduce ? 1 : 0);
  const fade = useSharedValue(reduce ? 1 : 0);

  useSeen(ref, (opening) => {
    const wait = (opening ? staggerDelay(index, false) : 0) + delay;
    travel.value = withDelay(wait, withSpring(1, springConfig(SPRING[from], false)));
    // Everything is readable at once; only the landing is staggered. A stamp is the exception: it waits for its card.
    fade.value = withDelay(from === 'stamp' ? wait : delay, withTiming(1, fadeTiming(false, from === 'stamp' || from === 'pop' ? motionDuration.press : motionDuration.quick)));
  }, !reduce);
  useEffect(() => {
    if (!reduce) return;
    travel.value = 1;
    fade.value = 1;
  }, [reduce, travel, fade]);

  const tilt = index % 2 === 0 ? -motionTilt.card : motionTilt.card;
  const { card, step, entrance } = motionDistance;
  const { pop, stamp } = motionScale;
  const animated = useAnimatedStyle(() => {
    const left = 1 - travel.value;
    switch (from) {
      case 'card': return { opacity: fade.value, transform: [{ translateY: card * left }, { rotate: `${tilt * left}deg` }] };
      case 'step': return { opacity: fade.value, transform: [{ translateX: step * side * left }] };
      case 'pop': return { opacity: fade.value, transform: [{ scale: pop + (1 - pop) * travel.value }] };
      case 'stamp': return { opacity: fade.value, transform: [{ scale: stamp + (1 - stamp) * travel.value }] };
      case 'draw': return { opacity: 1, transform: [{ scaleX: Math.min(1, travel.value) }] };
      case 'grow': return { opacity: 1, transform: [{ scaleY: Math.min(1, travel.value) }] };
      default: return { opacity: fade.value, transform: [{ translateY: entrance * 2 * left }] };
    }
  });
  return (
    <Reanimated.View ref={ref} testID={testID} style={[style, from === 'draw' && s.fromLeft, from === 'grow' && s.fromBase, animated]}>{children}</Reanimated.View>
  );
}

/* ---------------- answers to a tap ---------------- */

/** A quick spring back to size whenever `trigger` changes: the thing you tapped gives a little and returns. */
export function Bounce({ trigger, children, style }: { trigger: unknown; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const scale = useSharedValue(1);
  const last = useRef(trigger);
  useEffect(() => {
    if (Object.is(last.current, trigger)) return;
    last.current = trigger;
    if (reduce) return;
    scale.value = motionScale.give;
    scale.value = withSpring(1, springConfig('bouncy', false));
  }, [trigger, reduce, scale]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Reanimated.View style={[style, animated]}>{children}</Reanimated.View>;
}

/** Shows what a reminder feels like: a short, shrinking wiggle each time `on` turns true after the first render. */
export function Wiggle({ on, children, style }: { on: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const angle = useSharedValue(0);
  const was = useRef(on);
  useEffect(() => {
    const turned = on && !was.current;
    was.current = on;
    if (!turned || reduce) return;
    const swing = timingConfig(motionDuration.press, false, motionEasing.inOut);
    const { wiggle } = motionTilt;
    angle.value = withDelay(motionDuration.press, withSequence(
      withTiming(-wiggle, swing), withTiming(wiggle, swing), withTiming(-wiggle / 2, swing), withTiming(wiggle / 2, swing), withTiming(0, swing),
    ));
  }, [on, reduce, angle]);
  const animated = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  return <Reanimated.View style={[style, animated]}>{children}</Reanimated.View>;
}

/** Turns its child half a turn when open, so one chevron serves both states. */
export function Turn({ open, children }: { open: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => { turn.value = withSpring(open ? 1 : 0, springConfig('snappy', reduce)); }, [open, reduce, turn]);
  const animated = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));
  return <Reanimated.View style={animated}>{children}</Reanimated.View>;
}

/* ---------------- swap ---------------- */

/**
 * Rolls one line to its next value: the old one leaves as the new one follows it, up when the value grows and down
 * when it shrinks (`order`). The new value is in place and readable at once, and a quick second change replaces the first.
 */
export function Swap<T extends string | number>({ value, order, children, style }: {
  value: T;
  /** Number that decides the direction; omit to always roll up. */
  order?: number;
  children: (value: T) => ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReduceMotion();
  const rank = order ?? 0;
  const [roll, setRoll] = useState<{ now: T; before: T | null; rank: number; up: boolean; turn: number }>({ now: value, before: null, rank, up: true, turn: 0 });
  if (roll.now !== value) setRoll({ now: value, before: roll.now, rank, up: rank >= roll.rank, turn: roll.turn + 1 });
  const { now, before, up, turn } = roll;
  if (reduce) return <View style={style}>{children(value)}</View>;
  return (
    <View style={style}>
      {before !== null ? <Roll key={`out-${turn}`} leaving up={up} onDone={() => setRoll((r) => (r.turn === turn ? { ...r, before: null } : r))}>{children(before)}</Roll> : null}
      <Roll key={`in-${turn}`} up={up} still={turn === 0}>{children(now)}</Roll>
    </View>
  );
}

function Roll({ leaving = false, up, still = false, onDone, children }: { leaving?: boolean; up: boolean; still?: boolean; onDone?: () => void; children: ReactNode }) {
  const progress = useSharedValue(still ? 1 : 0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (still) return;
    const finish = () => done.current?.();
    progress.value = withTiming(1, timingConfig(leaving ? motionDuration.quick : motionDuration.confirm, false), (finished) => {
      'worklet';
      if (finished && leaving) runOnJS(finish)();
    });
  }, [progress, still, leaving]);
  const direction = up ? 1 : -1;
  const travel = motionDistance.valueTick * 2;
  const animated = useAnimatedStyle(() => (leaving
    ? { opacity: 1 - progress.value, transform: [{ translateY: -direction * travel * progress.value }] }
    : { opacity: progress.value, transform: [{ translateY: direction * travel * (1 - progress.value) }] }));
  return leaving
    ? <Reanimated.View style={[StyleSheet.absoluteFill, animated]} {...unseen}>{children}</Reanimated.View>
    : <Reanimated.View style={animated}>{children}</Reanimated.View>;
}

/* ---------------- wash ---------------- */

/**
 * Colour that spreads across a card from its mark (`inset` points in from the `from` edge) when `on` turns true, and
 * fades when it turns false. Sits behind the card's content; the card clips it. A card that starts chosen starts filled.
 */
export function Wash({ on, color, from = 'right', inset, radius }: { on: boolean; color: string; from?: 'left' | 'right'; inset: number; radius: number }) {
  const reduce = useReduceMotion();
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const spread = useSharedValue(on ? 1 : 0);
  const shade = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    if (on) {
      if (shade.value < 1) spread.value = reduce ? 1 : 0;
      shade.value = 1;
      spread.value = withTiming(1, timingConfig(motionDuration.page, reduce));
    } else {
      shade.value = withTiming(0, fadeTiming(reduce));
    }
  }, [on, reduce, spread, shade]);
  const animated = useAnimatedStyle(() => ({ opacity: shade.value, transform: [{ scale: spread.value }] }));
  const reach = box ? Math.hypot(box.width, box.height) : 0;
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setBox((now) => (now && now.width === width && now.height === height ? now : { width, height }));
  };
  return (
    <View style={[StyleSheet.absoluteFill, s.clip, { borderRadius: radius }]} onLayout={measure} {...unseen}>
      {box ? (
        <Reanimated.View style={[s.free, {
          width: reach * 2, height: reach * 2, borderRadius: reach, left: (from === 'left' ? inset : box.width - inset) - reach, top: box.height / 2 - reach, backgroundColor: color,
        }, animated]} />
      ) : on ? <View style={[StyleSheet.absoluteFill, { backgroundColor: color }]} /> : null}
    </View>
  );
}

/* ---------------- unfold ---------------- */

/** Opens and closes a detail in place, so what sits below moves with it instead of jumping. */
export function Unfold({ open, children, testID }: { open: boolean; children: ReactNode; testID?: string }) {
  const reduce = useReduceMotion();
  const [present, setPresent] = useState(open);
  const [height, setHeight] = useState<number | null>(null);
  const progress = useSharedValue(open ? 1 : 0);
  if (open && !present) setPresent(true);
  useEffect(() => {
    if (reduce) {
      progress.value = open ? 1 : 0;
      if (!open) setPresent(false);
      return;
    }
    if (open) { progress.value = withSpring(1, springConfig('sheet', false)); return; }
    const gone = () => setPresent(false);
    progress.value = withTiming(0, timingConfig(motionDuration.quick, false), (finished) => {
      'worklet';
      if (finished) runOnJS(gone)();
    });
  }, [open, reduce, progress]);
  const animated = useAnimatedStyle(() => (height === null ? { opacity: progress.value } : { opacity: progress.value, height: height * progress.value }));
  if (!present) return null;
  if (reduce) return <View testID={testID}>{children}</View>;
  return (
    <Reanimated.View testID={testID} style={[s.clip, animated]}>
      <View style={height === null ? undefined : s.sheet} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>{children}</View>
    </Reanimated.View>
  );
}

/* ---------------- count up ---------------- */

/**
 * A total that runs up from zero the first time it is on screen, then carries on from wherever it is when `value`
 * changes. Give the group its full spoken label on a parent; this only draws the digits.
 */
export function CountUp({ value, children, style }: { value: number; children: (shown: number) => ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<View>(null);
  const seen = useHasBeenSeen(ref);
  const shown = useCountUp(value, seen);
  return <View ref={ref} style={style}>{children(shown)}</View>;
}

function useCountUp(value: number, play: boolean): number {
  const reduce = useReduceMotion();
  const drawn = useRef<number | null>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const from = drawn.current ?? 0;
    if (!play) return undefined;
    if (reduce || from === value) { drawn.current = value; setShown(value); return undefined; }
    const began = Date.now();
    let frame = 0;
    const tick = () => {
      const part = Math.min(1, (Date.now() - began) / motionDuration.value);
      const next = part >= 1 ? value : from + (value - from) * motionEasing.settle(part);
      drawn.current = next;
      setShown(next);
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, play, reduce]);
  return reduce || !play ? value : shown;
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  free: { position: 'absolute' },
  sheet: { position: 'absolute', left: 0, right: 0, top: 0 },
  fromLeft: { transformOrigin: 'left center' },
  fromBase: { transformOrigin: 'center bottom' },
});
