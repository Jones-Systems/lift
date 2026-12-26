// Humanist Studio's hands: cut paper, laid-down motion, buttons and text. Screens build from these pieces.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type AccessibilityRole, type LayoutChangeEvent, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { useDemo, useRoom } from '../t3t4-core/app';
import { rng, smooth, type P } from '../t3t4-core/draw';
import { useSeen } from '../t3t4-core/reveal';
import { c, growth, motion, size, sp, type, type Role } from './tokens';

/* ---------------- text ---------------- */

export function Txt({ role = 'body', color = c.ink, center, style, children, ...rest }: Omit<TextProps, 'role'> & { role?: Role; color?: string; center?: boolean; style?: StyleProp<TextStyle> }) {
  const { fontScale } = useRoom();
  const base = type[role];
  const grow = Math.min(fontScale, growth[role] ?? fontScale);
  return (
    <Text allowFontScaling={false} {...rest}
      style={[base, { color, fontSize: base.fontSize * grow, lineHeight: base.lineHeight * grow, fontVariant: ['lining-nums'] }, center && s.center, style]}>{children}</Text>
  );
}
export { Icon, type IconName };

/* ---------------- cut paper ---------------- */

/** A piece of paper cut freehand to roughly w × h: soft uneven corners, edges that wander a little. */
export function cutPath(w: number, h: number, seed = 1, r = 26, wander = 3): string {
  const next = rng(seed);
  const jig = () => (next() - 0.5) * 2 * wander;
  const radius = Math.min(r, w * 0.35, h * 0.35);
  const points: P[] = [];
  const corner = (cx: number, cy: number, from: number) => {
    const rr = radius * (0.82 + next() * 0.36);
    for (let i = 0; i <= 2; i += 1) { const a = ((from + i * 45) * Math.PI) / 180; points.push([cx + (cx < w / 2 ? 1 : -1) * (rr - radius) + Math.cos(a) * rr, cy + (cy < h / 2 ? 1 : -1) * (rr - radius) + Math.sin(a) * rr]); }
  };
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 110);
    const flat = Math.abs(y1 - y0) < 1;
    for (let i = 1; i <= n; i += 1) { const k = i / (n + 1); points.push([x0 + (x1 - x0) * k + (flat ? 0 : Math.abs(jig()) * (x0 < w / 2 ? 1 : -1)), y0 + (y1 - y0) * k + (flat ? Math.abs(jig()) * (y0 < h / 2 ? 1 : -1) : 0)]); }
  };
  corner(radius, radius, 180); edge(radius * 1.2, 0, w - radius * 1.2, 0);
  corner(w - radius, radius, 270); edge(w, radius * 1.2, w, h - radius * 1.2);
  corner(w - radius, h - radius, 0); edge(w - radius * 1.2, h, radius * 1.2, h);
  corner(radius, h - radius, 90); edge(0, h - radius * 1.2, 0, radius * 1.2);
  return smooth(points, true, 1);
}
/** A loose pebble, for marks and backdrops. */
export function pebblePath(w: number, h: number, seed = 1, wobble = 0.12, corners = 7): string {
  const next = rng(seed);
  return smooth(Array.from({ length: corners }, (_, i): P => {
    const a = (i / corners) * Math.PI * 2 + (next() - 0.5) * 0.25; const k = 1 - next() * wobble * 2;
    return [w / 2 + Math.cos(a) * (w / 2) * k, h / 2 + Math.sin(a) * (h / 2) * k];
  }), true);
}

type PaperProps = { color?: string; seed?: number; r?: number; wander?: number; lift?: boolean; pebble?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode; testID?: string };
/** A container drawn as a cut sheet. `lift` adds the soft shadow of paper resting on paper; `pebble` cuts a round shape. */
export function Paper({ color = c.paper, seed = 1, r = 28, wander = 3, lift = true, pebble, style, children, testID }: PaperProps) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setBox((was) => (Math.abs(was.w - width) < 0.5 && Math.abs(was.h - height) < 0.5 ? was : { w: width, h: height }));
  };
  const d = useMemo(() => (box.w ? (pebble ? pebblePath(box.w, box.h, seed) : cutPath(box.w, box.h, seed, r, wander)) : ''), [box, seed, r, wander, pebble]);
  return (
    <View testID={testID} onLayout={measure} style={[!box.w && { backgroundColor: color, borderRadius: r }, style]}>
      {box.w ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.under]}>
          <Svg width={box.w} height={box.h + sp[12]} style={s.sheet}>
            {lift ? <Path d={d} fill={c.shadeSoft} transform="translate(1 7)" /> : null}
            {lift ? <Path d={d} fill={c.shade} transform="translate(0 2)" /> : null}
            <Path d={d} fill={color} />
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
}

/* ---------------- motion ---------------- */

/**
 * Lays its content down like a sheet of paper the first time it is seen: a small slide, a small turn, one settle.
 * `order` staggers neighbours. Content is readable from the first frame, and Reduce Motion simply shows it in place.
 */
export function Lay({ order = 0, turn = motion.turn, from = motion.travel, style, children }: { order?: number; turn?: number; from?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { reduceMotion } = useDemo();
  const { ref, seen } = useSeen(0.12);
  const down = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) down.value = 1;
    else if (seen) down.value = withDelay(order * motion.stagger, withSpring(1, motion.lay));
  }, [seen, reduceMotion, order, down]);
  const lean = order % 2 ? -turn : turn;
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - down.value) * from }, { rotate: `${(1 - down.value) * lean}deg` }] }), [from, lean]);
  return <Reanimated.View ref={ref as never} style={[style, moved]}>{children}</Reanimated.View>;
}

type PressProps = {
  onPress?: () => void; label?: string; hint?: string; role?: AccessibilityRole; selected?: boolean; expanded?: boolean; disabled?: boolean;
  /** How far the paper tips when pressed, in degrees. */
  tip?: number; style?: StyleProp<ViewStyle>; children: ReactNode; testID?: string;
};
/** Anything you can press: it dips and tips under the thumb at once, and never waits for motion before acting. */
export function Press({ onPress, label, hint, role = 'button', selected, expanded, disabled, tip = 0.8, style, children, testID }: PressProps) {
  const { reduceMotion } = useDemo();
  const down = useSharedValue(0);
  const moved = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * 0.035 }, { rotate: `${-down.value * tip}deg` }] }), [tip]);
  const set = (to: number) => { if (!reduceMotion) down.value = to ? withTiming(1, { duration: 70 }) : withSpring(0, motion.snip); };
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected, expanded, disabled }} aria-expanded={expanded}
      disabled={disabled} onPress={onPress} onPressIn={() => set(1)} onPressOut={() => set(0)} style={style}>
      <Reanimated.View style={[s.pressed, moved]}>{children}</Reanimated.View>
    </Pressable>
  );
}

/* ---------------- buttons ---------------- */

const TONES = { main: [c.terracotta, c.onDark], leaf: [c.leaf, c.onDark], quiet: [c.cream, c.ink], paper: [c.paper, c.ink] } as const;
export type Tone = keyof typeof TONES;
export function Button({ label, onPress, tone = 'main', icon, seed = 5, disabled, style, hint, testID, small }: { label: string; onPress?: () => void; tone?: Tone; icon?: IconName; seed?: number; disabled?: boolean; style?: StyleProp<ViewStyle>; hint?: string; testID?: string; small?: boolean }) {
  const [fill, ink] = TONES[tone];
  return (
    <Press onPress={onPress} label={label} hint={hint} disabled={disabled} testID={testID} style={[style, disabled && s.off]}>
      <Paper color={fill} seed={seed} r={small ? 20 : 26} wander={2} style={small ? s.buttonSmall : s.button}>
        {icon ? <Icon name={icon} size={22} color={ink} /> : null}
        <Txt role={small ? 'noteStrong' : 'button'} color={ink} center style={s.shrink}>{label}</Txt>
      </Paper>
    </Press>
  );
}
const ROUND_SEED = 3;
export function RoundButton({ icon, label, onPress, color = c.paper, ink = c.ink, dim = 48, disabled, testID }: { icon: IconName; label: string; onPress?: () => void; color?: string; ink?: string; /** Kept for callers; every round button is cut from the same calm shape. */ seed?: number; dim?: number; disabled?: boolean; testID?: string }) {
  return (
    <Press onPress={onPress} label={label} tip={3} disabled={disabled} testID={testID} style={disabled ? s.off : undefined}>
      <Paper color={color} seed={ROUND_SEED} pebble style={[s.round, { width: dim, height: dim }]}><Icon name={icon} size={22} color={ink} /></Paper>
    </Press>
  );
}
/** A small choice in a row: a pebble of paper that fills with colour when chosen. */
export function Choice({ label, selected, onPress, seed = 2, color = c.leaf, role = 'tab' }: { label: string; selected?: boolean; onPress: () => void; seed?: number; color?: string; role?: AccessibilityRole }) {
  return (
    <Press onPress={onPress} label={label} selected={selected} role={role} tip={2}>
      <Paper color={selected ? color : c.cream} seed={seed} r={22} wander={2} lift={!!selected} style={s.choice}><Txt role="noteStrong" color={selected ? c.onDark : c.ink}>{label}</Txt></Paper>
    </Press>
  );
}

const s = StyleSheet.create({
  /** Behind bare SVG siblings too: on web an absolute layer would otherwise paint over them. */
  under: { zIndex: -1 },
  center: { textAlign: 'center' },
  sheet: { overflow: 'visible' },
  pressed: { minHeight: 0 },
  shrink: { flexShrink: 1 },
  off: { opacity: size.dim },
  button: { minHeight: size.button, paddingHorizontal: sp[24], paddingVertical: sp[12], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp[10] },
  buttonSmall: { minHeight: size.touch, paddingHorizontal: sp[18], paddingVertical: sp[10], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp[8] },
  round: { alignItems: 'center', justifyContent: 'center' },
  choice: { minHeight: size.touch, paddingHorizontal: sp[18], alignItems: 'center', justifyContent: 'center' },
});
