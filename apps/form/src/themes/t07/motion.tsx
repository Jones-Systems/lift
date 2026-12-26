// How Motion Color moves: springs with overshoot, colour that floods from the finger, numbers that roll, squash on press.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type AccessibilityRole, type AccessibilityState, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, {
  Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type WithSpringConfig,
} from 'react-native-reanimated';
import { ariaState } from '../core/aria';
import { useInView } from '../core/inview';
import { useThemeText } from '../core/useFormApp';
import { c, fade, sp, spring, time, type, type TypeRole } from './tokens';

/** The system's reduced-motion choice, for every kit part and screen. */
export const Calm = createContext(false);
export const useCalm = () => useContext(Calm);

/** Spring config for a named spring; the caller has already branched on `useCalm()`. */
export const springOf = (name: keyof typeof spring): WithSpringConfig => ({ ...spring[name], reduceMotion: ReduceMotion.Never });

/* ---------------- text ---------------- */

export type TxtProps = {
  role?: TypeRole;
  color?: string;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
  header?: boolean;
  /** Reads out when it changes. */
  live?: boolean;
  label?: string;
  hidden?: boolean;
  children: ReactNode;
};

export function useTypeRole(role: TypeRole): { style: TextStyle; cap: number; native: boolean } {
  const { scale, native } = useThemeText();
  const { cap, ...spec } = type[role];
  const by = Math.min(scale, cap);
  return { style: by === 1 ? spec : { ...spec, fontSize: spec.fontSize * by, lineHeight: spec.lineHeight * by }, cap, native };
}

/** Every word in this theme. Scales with the person's text size up to the role's cap. */
export function Txt({ role = 'body', color = c.ink, align, style, header, live, label, hidden, children }: TxtProps) {
  const spec = useTypeRole(role);
  return (
    <Text allowFontScaling={spec.native} maxFontSizeMultiplier={spec.cap} accessibilityRole={header ? 'header' : undefined}
      accessibilityLiveRegion={live ? 'polite' : undefined} accessibilityLabel={label} aria-hidden={hidden || undefined}
      style={[spec.style, { color, textAlign: align }, style]}>
      {children}
    </Text>
  );
}

/* ---------------- press ---------------- */

export type SquashProps = {
  onPress?: () => void;
  label?: string;
  hint?: string;
  role?: AccessibilityRole;
  state?: AccessibilityState;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** How far it squashes; big fields move less than balls. */
  give?: number;
  testID?: string;
  children?: ReactNode;
};

/** A pressable that squashes under the finger and springs back past its shape. The press acts at once. */
export function Squash({ onPress, label, hint, role = 'button', state, disabled, style, give = 0.06, testID, children }: SquashProps) {
  const calm = useCalm();
  const down = useSharedValue(0);
  const [focused, setFocused] = useState(false);
  const shape = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + down.value * give * 0.5 }, { scaleY: 1 - down.value * give }] }));
  return (
    <Reanimated.View style={[shape, StyleSheet.flatten(style)?.flex !== undefined ? s.grow : null]}>
      <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled, ...state }} {...ariaState(role, { disabled, ...state })}
        disabled={disabled} onPress={onPress}
        onPressIn={() => { down.value = calm ? 0 : withTiming(1, { duration: 70, reduceMotion: ReduceMotion.Never }); }}
        onPressOut={() => { down.value = calm ? 0 : withSpring(0, springOf('bounce')); }}
        onFocus={(e) => setFocused(keyboardFocus(e))} onBlur={() => setFocused(false)}
        style={[style, focused && s.focus, disabled && s.off]}>
        {children}
      </Pressable>
    </Reanimated.View>
  );
}
/** On the web only a keyboard shows the ring; a tap does not leave one behind. */
export function keyboardFocus(event: { target?: unknown }): boolean {
  if (Platform.OS !== 'web') return false;
  const target = event.target as { matches?: (selector: string) => boolean } | undefined;
  return target?.matches?.(':focus-visible') ?? false;
}

/* ---------------- entrances ---------------- */

/**
 * Slides or grows into its place with momentum when it first comes into view. Always fully visible: only position and
 * size move. `from` is where it swings in from; `order` staggers neighbours.
 */
export function Swing({ children, from = 'left', order = 0, style, distance = from === 'right' ? sp[18] : sp[28] }: {
  children: ReactNode; from?: 'left' | 'right' | 'below' | 'grow'; order?: number; style?: StyleProp<ViewStyle>; distance?: number;
}) {
  const calm = useCalm();
  const { ref, onLayout, seen } = useInView();
  const at = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (calm) { at.value = 1; return; }
    if (seen) at.value = withDelay(Math.min(order, 7) * time.stagger, withSpring(1, springOf('swing')));
  }, [seen, calm, order, at]);
  const move = useAnimatedStyle(() => {
    const away = 1 - at.value;
    if (from === 'grow') return { transform: [{ scale: 0.7 + 0.3 * at.value }] };
    if (from === 'below') return { transform: [{ translateY: away * distance }] };
    return { transform: [{ translateX: away * distance * (from === 'left' ? -1 : 1) }, { rotate: `${away * (from === 'left' ? -3 : 3)}deg` }] };
  });
  return <View ref={ref} onLayout={onLayout} style={style}><Reanimated.View style={move}>{children}</Reanimated.View></View>;
}

/* ---------------- colour flood ---------------- */

let touch: { x: number; y: number } | null = null;
/** The shell records the last touch so a flood can grow from the finger. */
export const rememberTouch = (x: number, y: number) => { touch = { x, y }; };

/** A field whose colour changes by flooding in a growing circle from the last touch (or `origin`, as shares of its size). */
export function Flood({ color, origin, style, children }: { color: string; origin?: { x: number; y: number }; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const calm = useCalm();
  const box = useRef<View | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [under, setUnder] = useState(color);
  const [over, setOver] = useState<{ color: string; x: number; y: number } | null>(null);
  const grow = useSharedValue(0);
  const shown = useRef(color);
  useEffect(() => {
    if (shown.current === color) return;
    const previous = shown.current;
    shown.current = color;
    if (calm || !size.width) { setUnder(color); setOver(null); return; }
    setUnder(previous);
    const start = (x: number, y: number) => {
      setOver({ color, x, y });
      grow.value = 0;
      grow.value = withTiming(1, { duration: time.flood, easing: Easing.bezier(0.3, 0, 0.2, 1), reduceMotion: ReduceMotion.Never }, (done) => { if (done) runOnJS(setUnder)(color); });
    };
    const from = touch;
    touch = null;
    if (origin || !from) start(size.width * (origin?.x ?? 0.5), size.height * (origin?.y ?? 0.6));
    else box.current?.measureInWindow((x, y) => start(from.x - x, from.y - y));
    // Only a colour change floods.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [color]);
  // Far enough to cover the furthest corner, even from a touch outside the field.
  const reach = over ? Math.hypot(Math.max(Math.abs(over.x), Math.abs(size.width - over.x)), Math.max(Math.abs(over.y), Math.abs(size.height - over.y))) : 0;
  // A first frame stamped before the start would run the curve backwards.
  const circle = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0, grow.value) }] }));
  return (
    <View ref={box} onLayout={(e) => setSize(e.nativeEvent.layout)} style={[s.flood, style, { backgroundColor: under }]}>
      {over && over.color !== under ? (
        <Reanimated.View pointerEvents="none" style={[s.floodCircle, {
          left: over.x - reach, top: over.y - reach, width: reach * 2, height: reach * 2, borderRadius: reach, backgroundColor: over.color,
        }, circle]} />
      ) : null}
      {children}
    </View>
  );
}

/* ---------------- rolling numbers ---------------- */

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
/** Width of a digit as a share of its size in Lexend ExtraBold. */
const DIGIT_WIDTH = 0.66;

/** A number that rolls like an odometer when it changes. `from` rolls up from another value on first sight. */
export function Roll({ text, role = 'number', color = c.ink, label, start }: { text: string; role?: TypeRole; color?: string; label?: string; start?: boolean }) {
  const calm = useCalm();
  const spec = useTypeRole(role);
  const { ref, onLayout, seen } = useInView();
  if (calm) return <Txt role={role} color={color} label={label}>{text}</Txt>;
  const size = spec.style.fontSize ?? 0;
  const line = spec.style.lineHeight ?? 0;
  const chars = [...text];
  return (
    <View ref={ref} onLayout={onLayout} accessible accessibilityLabel={label ?? text} style={s.roll}>
      {chars.map((char, i) => {
        const digit = DIGITS.indexOf(char as (typeof DIGITS)[number]);
        // Keyed from the right, so ones stay ones when the number gets longer.
        const key = chars.length - i;
        const face = [spec.style, s.digit, { color, letterSpacing: 0 }];
        if (digit < 0) return <Text key={`t${key}`} allowFontScaling={false} aria-hidden style={[spec.style, { color }]}>{char}</Text>;
        return <Wheel key={key} digit={start && !seen ? 0 : digit} order={i} line={line} width={size * DIGIT_WIDTH} face={face} />;
      })}
    </View>
  );
}

function Wheel({ digit, order, line, width, face }: { digit: number; order: number; line: number; width: number; face: StyleProp<TextStyle> }) {
  const at = useSharedValue(digit);
  useEffect(() => { at.value = withDelay(order * 30, withSpring(digit, springOf('swing'))); }, [digit, order, at]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: -at.value * line }] }));
  return (
    <View style={{ width, height: line, overflow: 'hidden' }}>
      <Reanimated.View style={roll}>
        {DIGITS.map((d) => <Text key={d} allowFontScaling={false} aria-hidden style={[face, { height: line, width }]}>{d}</Text>)}
      </Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  // White next to the shape and ink round that: one of the two shows on every field.
  focus: { outlineWidth: sp[3], outlineColor: c.ink, outlineStyle: 'solid', outlineOffset: sp[3], boxShadow: `0px 0px 0px 3px ${c.white}, 0px 0px 0px 9px ${c.white}` },
  off: { opacity: fade.off },
  flood: { overflow: 'hidden' },
  floodCircle: { position: 'absolute' },
  roll: { flexDirection: 'row' },
  digit: { textAlign: 'center' },
});

/** The keyboard's ring, for a Pressable that is not a Squash. */
export const focusRing = s.focus;
