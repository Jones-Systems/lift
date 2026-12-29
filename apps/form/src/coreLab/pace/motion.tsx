import {
  createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject,
} from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type AccessibilityRole, type AccessibilityState,
  type ScrollViewProps, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence,
  withSpring, withTiming,
} from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import { haptic, type HapticIntent } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { webChoice } from '../../features/shared/webChoice';
import { p } from './pace.tokens';
import { useSkin } from './skin';
import { previewText, useTextScale } from './textSize';

/*
 * How Pace moves: calm and steady. Bars and lines draw from their start, blocks slide a short way and settle without a
 * bounce, and numbers roll over. Nothing starts invisible, so content is readable and pressable from its first frame.
 * With Reduce Motion every piece is simply in its final place.
 */

/** One light settle shared by every stride and hop. */
export const stride = { stiffness: 170, damping: 26, mass: 1, reduceMotion: ReduceMotion.Never } as const;
/** A calmer settle for large surfaces such as sheets. */
export const settle = { stiffness: 240, damping: 27, mass: 1, reduceMotion: ReduceMotion.Never } as const;
export const run = (duration: number, easing = Easing.out(Easing.cubic)) =>
  // A first frame can arrive a moment before the start. It holds still instead of stepping backwards.
  ({ duration, easing: (t: number) => { 'worklet'; return easing(Math.max(0, t)); }, reduceMotion: ReduceMotion.Never }) as const;

/** The live Reduce Motion setting. */
export const useStill = useReduceMotion;

/* ---------- things come to life when they are reached ---------- */

type Watch = (check: () => void) => () => void;
const Scrolled = createContext<Watch | null>(null);

/** A scroll view that tells the marks inside it when they have come into view. */
export function PaceScroll({ children, onScroll, onLayout, scrollRef, ...rest }: ScrollViewProps & { scrollRef?: RefObject<ScrollView | null> }) {
  const checks = useRef(new Set<() => void>());
  const pending = useRef(false);
  const look = () => {
    if (pending.current || !checks.current.size) return;
    pending.current = true;
    requestAnimationFrame(() => {
      pending.current = false;
      checks.current.forEach(check => check());
    });
  };
  const watch = useMemo<Watch>(() => check => {
    checks.current.add(check);
    return () => { checks.current.delete(check); };
  }, []);
  return (
    <Scrolled.Provider value={watch}>
      <ScrollView ref={scrollRef} scrollEventThrottle={32} keyboardShouldPersistTaps="handled" {...rest}
        onLayout={event => { onLayout?.(event); look(); }} onScroll={event => { onScroll?.(event); look(); }}>
        {children}
      </ScrollView>
    </Scrolled.Provider>
  );
}

/**
 * True once the element has been on screen. Outside a PaceScroll it is true from the start.
 * Give `ref` to a plain View around the marks that should wake up.
 */
export function useSeen() {
  const ref = useRef<View>(null);
  const watch = useContext(Scrolled);
  const { height } = useWindowDimensions();
  const [seen, setSeen] = useState(!watch);
  useEffect(() => {
    if (seen || !watch) return;
    const check = () => ref.current?.measureInWindow?.((_x, y, _w, tall) => {
      if (tall > 0 && y < height - 90 && y + tall > 0) setSeen(true);
    });
    const stop = watch(check);
    const first = requestAnimationFrame(check);
    return () => { stop(); cancelAnimationFrame(first); };
  }, [seen, watch, height]);
  return { ref, seen };
}

/** A block that strides in from one side and settles. It is fully visible and pressable while it does. */
export function Stride({ children, index = 0, from = 'left', far = 26, play = true, style, testID }: {
  children: ReactNode; index?: number; from?: 'left' | 'right' | 'below'; far?: number; play?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const still = useStill();
  const { ref, seen } = useSeen();
  const away = useSharedValue(still || !play ? 0 : 1);
  useEffect(() => {
    if (still) { away.value = 0; return; }
    if (seen) away.value = withDelay(Math.min(index, 6) * 55, withSpring(0, stride));
    return () => cancelAnimation(away);
  }, [away, index, seen, still]);
  const motion = useAnimatedStyle(() => {
    const x = from === 'below' ? 0 : (from === 'left' ? -far : far) * away.value;
    return { transform: [{ translateX: x }, { translateY: from === 'below' ? far * away.value : 0 }] };
  });
  return <View ref={ref} collapsable={false} style={style} testID={testID}><Animated.View style={motion}>{children}</Animated.View></View>;
}

/** A bar that grows up from its foot when it is reached. */
export function Rise({ height, index = 0, play = true, style }: { height: number; index?: number; play?: boolean; style?: StyleProp<ViewStyle> }) {
  const still = useStill();
  const up = useSharedValue(still ? height : 0);
  useEffect(() => { if (still) up.value = height; else if (play) up.value = withDelay(index * 60, withTiming(height, run(700))); }, [height, index, play, still, up]);
  const grow = useAnimatedStyle(() => ({ height: up.value }));
  return <Animated.View style={[style, grow]} />;
}

/** Hops once every time `beat` changes, like a foot leaving the ground. It never plays on mount. */
export function Hop({ beat, height = 12, children, style }: { beat: unknown; height?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useStill();
  const lift = useSharedValue(0);
  const last = useRef(beat);
  useEffect(() => {
    if (last.current === beat) return;
    last.current = beat;
    if (still) return;
    lift.value = withSequence(withTiming(1, run(130)), withSpring(0, stride));
  }, [beat, lift, still]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: -height * 0.6 * lift.value }],
  }));
  return <Animated.View style={[style, motion]}>{children}</Animated.View>;
}

/** A slow in-and-out value from 0 to 1 and back, for things that breathe. It holds at 0.5 when still. */
export function useBreath(running = true, halfMs = 4000) {
  const still = useStill();
  const breath = useSharedValue(0.5);
  useEffect(() => {
    if (still || !running) { cancelAnimation(breath); breath.value = withTiming(0.5, run(still ? 0 : 500)); return; }
    breath.value = 0;
    breath.value = withRepeat(withTiming(1, run(halfMs, Easing.inOut(Easing.sin))), -1, true);
    return () => cancelAnimation(breath);
  }, [breath, halfMs, running, still]);
  return breath;
}

/* ---------- drawn lines ---------- */

const Drawn = Animated.createAnimatedComponent(Path);

/**
 * A line inside an Svg. `share` (0 to 1) of it is drawn, from its start. It grows from
 * where it was when `share` changes. `length` is the path's length in viewBox units.
 */
export function Line({ d, length, color, bed, width, share = 1, delay = 0, duration = 800, play = true, cap = 'round' }: {
  d: string; length: number; color: string; bed?: string; width: number; share?: number; delay?: number; duration?: number;
  /** Hold at the start until true, for lines that wait to be seen. */
  play?: boolean; cap?: 'round' | 'butt';
}) {
  const still = useStill();
  const filled = useSharedValue(still ? share : 0);
  useEffect(() => {
    if (still) filled.value = share;
    else if (play) filled.value = withDelay(delay, withTiming(share, run(duration)));
  }, [delay, duration, filled, play, share, still]);
  const drawn = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - filled.value),
    // A round cap would leave a dot at the start of an empty line.
    strokeOpacity: filled.value <= 0.002 ? 0 : 1,
  }));
  return (
    <>
      {bed && <Path d={d} fill="none" stroke={bed} strokeWidth={width} strokeLinecap={cap} />}
      <Drawn d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap={cap} strokeDasharray={[length, length + width * 2]} animatedProps={drawn} />
    </>
  );
}

/* ---------- rolling numbers ---------- */

function Cell({ mark, style, high, wide, index, fresh, limit }: {
  mark: string; limit: number; style: StyleProp<TextStyle>; high: number; wide?: number; index: number; fresh: boolean;
}) {
  const still = useStill();
  const [shown, setShown] = useState({ now: mark, was: fresh && !still ? ' ' : mark });
  if (shown.now !== mark) setShown({ now: mark, was: shown.now });
  const turn = useSharedValue(shown.now === shown.was ? 1 : 0);
  const { now, was } = shown;
  useEffect(() => {
    if (now === was) return;
    if (still) { turn.value = 1; return; }
    turn.value = 0;
    turn.value = withDelay(fresh ? index * 45 : 0, withSpring(1, { ...stride, damping: 20 }));
    // Each new mark turns the wheel once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, was]);
  // A short way up while the old figure goes, so no edge ever cuts through one.
  const entering = useAnimatedStyle(() => ({ opacity: turn.value, transform: [{ translateY: high * 0.3 * (1 - turn.value) }] }));
  const leaving = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, turn.value * 1.6), transform: [{ translateY: -high * 0.3 * turn.value }] }));
  return (
    <View style={[s.cell, { height: high }, wide !== undefined && { minWidth: wide }]}>
      <Animated.View style={entering}><Text style={style} maxFontSizeMultiplier={limit}>{now}</Text></Animated.View>
      {was !== now && was !== ' ' && <Animated.View style={[StyleSheet.absoluteFill, s.center, leaving]}><Text style={style} maxFontSizeMultiplier={limit}>{was}</Text></Animated.View>}
    </View>
  );
}

/**
 * A number that turns over: only the figures that changed move. Use a new `key` when it starts to count something else. Figures sit in equal
 * cells that widen for a wider typeface, so a running clock never jitters. Screen readers get `label`, or the plain text.
 */
export function Counter({ value, size, color, label, fresh = false, align = 'left', maxScale = 1.4, testID }: {
  value: string; size: number; color?: string; label?: string;
  /** Roll into place on mount. */
  fresh?: boolean; align?: 'left' | 'center' | 'right'; maxScale?: number; testID?: string;
}) {
  const { theme } = useSkin();
  const scale = Math.min(maxScale, Math.max(1, useTextScale()));
  const high = Math.ceil(size * scale * 1.22);
  // On a phone the system scales the drawn text itself, up to the same limit as the cells.
  const drawn = size * (previewText > 1 ? scale : 1);
  const style = {
    fontFamily: p.font.figure, fontSize: drawn, lineHeight: Math.ceil(drawn * 1.22), color: color ?? theme.ink, letterSpacing: -drawn * 0.02, textAlign: 'center' as const,
  };
  return (
    <View accessible accessibilityLabel={label ?? value} testID={testID}
      style={[s.counter, align === 'center' && s.middle, align === 'right' && s.end]}>
      {[...value].map((mark, i) => (
        // Count places from the right, so 9 becoming 10 rolls the units and adds a ten.
        <Cell key={value.length - i} mark={mark} limit={maxScale} index={i} fresh={fresh} high={high} style={style}
          wide={/\d/.test(mark) ? Math.ceil(size * scale * 0.6) : undefined} />
      ))}
    </View>
  );
}

/* ---------- touch ---------- */

const Squish = Animated.createAnimatedComponent(Pressable);

/** Every Pace control gives a little under the finger and springs back. */
export function Tap({ children, onPress, label, hint, role = 'button', state, feel, disabled = false, style, testID, give = 0.96, hitSlop }: {
  children: ReactNode; onPress?(): void; label?: string; hint?: string; role?: AccessibilityRole; state?: AccessibilityState;
  feel?: HapticIntent; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string; give?: number; hitSlop?: number;
}) {
  const still = useStill();
  const pressed = useSharedValue(0);
  // A dimmed control stays dimmed while Reduce Motion answers a press with a change of tone.
  const shown = Number(StyleSheet.flatten(style)?.opacity ?? 1);
  const motion = useAnimatedStyle(() => still ? { opacity: shown * (1 - pressed.value * 0.2) } : { transform: [{ scale: 1 - (1 - give) * pressed.value }] });
  return (
    <Squish {...webChoice(role, state)} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint}
      accessibilityState={disabled ? { ...state, disabled } : state} disabled={disabled} testID={testID} hitSlop={hitSlop}
      aria-expanded={state?.expanded}
      onPressIn={() => { pressed.value = withTiming(1, run(80)); }} onPressOut={() => { pressed.value = still ? withTiming(0, run(80)) : withSpring(0, stride); }}
      onPress={() => { if (feel) haptic(feel); onPress?.(); }} style={[style, motion]}>
      {children}
    </Squish>
  );
}

const s = StyleSheet.create({
  counter: { flexDirection: 'row', alignItems: 'flex-end' },
  middle: { justifyContent: 'center' },
  end: { justifyContent: 'flex-end' },
  cell: { overflow: 'hidden', alignItems: 'center' },
  center: { alignItems: 'center' },
});
