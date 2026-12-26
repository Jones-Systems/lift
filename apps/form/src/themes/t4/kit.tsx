// Grounded Outdoors' materials: hillside panels, trail signs, slow rising motion and text. Screens build from these.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type AccessibilityRole, type LayoutChangeEvent, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { useDemo, useRoom } from '../t3t4-core/app';
import { rng, smooth, type P } from '../t3t4-core/draw';
import { useSeen } from '../t3t4-core/reveal';
import { c, growth, motion, size, sp, type, type Role } from './tokens';

export { Icon, type IconName };
export const breeze = Easing.bezier(...motion.curve);

export function Txt({ role = 'body', color = c.ink, center, style, children, ...rest }: Omit<TextProps, 'role'> & { role?: Role; color?: string; center?: boolean; style?: StyleProp<TextStyle> }) {
  const { fontScale } = useRoom();
  const base = type[role];
  const grow = Math.min(fontScale, growth[role] ?? fontScale);
  return <Text allowFontScaling={false} {...rest} style={[base, { color, fontSize: base.fontSize * grow, lineHeight: base.lineHeight * grow }, center && s.center, style]}>{children}</Text>;
}

/* ---------------- land ---------------- */

/** Points of a skyline across `w`, between 0 (highest) and `h` (lowest). More `peaks` is craggier; `soft` rolls like hills. */
export function skyline(seed: number, w: number, h: number, peaks = 5): P[] {
  const next = rng(seed);
  const n = peaks * 2;
  return Array.from({ length: n + 1 }, (_, i): P => [(i / n) * w, (i % 2 ? next() * 0.42 : 0.52 + next() * 0.48) * h]);
}
/** A filled ridge: the skyline closed down to `depth` below its box. */
export function ridgePath(seed: number, w: number, h: number, depth: number, peaks = 5, tension = 1): string {
  return `${smooth(skyline(seed, w, h, peaks), false, tension)} L${w} ${h + depth} L0 ${h + depth} Z`;
}
/** Nested contour lines around (x, y), as on a walking map. */
export function contourPaths(seed: number, x: number, y: number, rings: number, step: number, stretch = 1.5): string[] {
  const next = rng(seed);
  const bend = Array.from({ length: 9 }, () => 0.82 + next() * 0.36);
  return Array.from({ length: rings }, (_, ring) => smooth(bend.map((k, i): P => { const a = (i / bend.length) * Math.PI * 2; const r = (ring + 1) * step * k; return [x + Math.cos(a) * r * stretch, y + Math.sin(a) * r]; }), true));
}
/** A small pine standing on (x, y), `h` tall. */
export function pinePath(x: number, y: number, h: number): string {
  const w = h * 0.42;
  return `M${x} ${y - h} L${x + w * 0.62} ${y - h * 0.52} L${x + w * 0.3} ${y - h * 0.52} L${x + w} ${y - h * 0.12} L${x + w * 0.16} ${y - h * 0.12} L${x + w * 0.16} ${y} L${x - w * 0.16} ${y} L${x - w * 0.16} ${y - h * 0.12} L${x - w} ${y - h * 0.12} L${x - w * 0.3} ${y - h * 0.52} L${x - w * 0.62} ${y - h * 0.52} Z`;
}

type HillProps = { color?: string; seed?: number; crest?: number; flush?: boolean; /** Faint contour lines in the ground. */ lines?: string; style?: StyleProp<ViewStyle>; children?: ReactNode; testID?: string };
/** A panel cut from a hillside: its top edge rolls, its foot is level. `flush` drops the lower corners for full-width ground. */
export function Hill({ color = c.mist, seed = 1, crest = size.crest, flush, lines, style, children, testID }: HillProps) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const measure = (event: LayoutChangeEvent) => { const { width, height } = event.nativeEvent.layout; setBox((was) => (Math.abs(was.w - width) < 0.5 && Math.abs(was.h - height) < 0.5 ? was : { w: width, h: height })); };
  const land = useMemo(() => {
    if (!box.w) return null;
    const next = rng(seed); const { w, h } = box; const r = flush ? 0 : 26;
    const top: P[] = [[flush ? 0 : 6, crest * (0.55 + next() * 0.45)], [w * (0.2 + next() * 0.12), crest * next() * 0.35], [w * (0.52 + next() * 0.1), crest * (0.5 + next() * 0.4)], [w * (0.78 + next() * 0.08), crest * next() * 0.4], [w - (flush ? 0 : 6), crest * (0.55 + next() * 0.45)]];
    const edge = smooth(top, false);
    const body = flush ? `L${w} ${h} L0 ${h} Z` : `C${w} ${crest * 1.4} ${w} ${crest * 2} ${w} ${crest * 2.6} L${w} ${h - r} Q${w} ${h} ${w - r} ${h} L${r} ${h} Q0 ${h} 0 ${h - r} L0 ${crest * 2.6} C0 ${crest * 2} 0 ${crest * 1.4} 6 ${top[0][1]} Z`;
    return { d: `${edge} ${body}`, rings: lines ? contourPaths(seed + 4, w * 0.86, h * 0.3, 6, 22, 1.7) : [] };
  }, [box, seed, crest, flush, lines]);
  return (
    <View testID={testID} onLayout={measure} style={[s.hill, !land && { backgroundColor: color }, style]}>
      {land ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.under]}><Svg width={box.w} height={box.h}><Path d={land.d} fill={color} />{land.rings.map((d, i) => <Path key={i} d={d} stroke={lines} strokeWidth={1.4} fill="none" />)}</Svg></View> : null}
      {children}
    </View>
  );
}

/* ---------------- motion ---------------- */

/** Comes up over the ridge the first time it is seen: a slow level rise with no bounce, readable throughout. */
export function Rise({ order = 0, from = motion.travel, style, children }: { order?: number; from?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { reduceMotion } = useDemo();
  const { ref, seen } = useSeen(0.1);
  const up = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) up.value = 1;
    else if (seen) up.value = withDelay(order * motion.stagger, withTiming(1, { duration: motion.rise, easing: breeze }));
  }, [seen, reduceMotion, order, up]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * from }] }), [from]);
  return <Reanimated.View ref={ref as never} style={[style, moved]}>{children}</Reanimated.View>;
}

type PressProps = { onPress?: () => void; label?: string; hint?: string; role?: AccessibilityRole; selected?: boolean; expanded?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode; testID?: string };
/** Anything you can press: it sinks a little, like a footstep, and acts at once. */
export function Press({ onPress, label, hint, role = 'button', selected, expanded, disabled, style, children, testID }: PressProps) {
  const { reduceMotion } = useDemo();
  const down = useSharedValue(0);
  const moved = useAnimatedStyle(() => ({ opacity: 1 - down.value * 0.1, transform: [{ translateY: down.value * 3 }] }));
  const set = (to: number) => { down.value = reduceMotion ? to : withTiming(to, { duration: to ? 60 : 240, easing: breeze }); };
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected, expanded, disabled }} aria-expanded={expanded}
      disabled={disabled} onPress={onPress} onPressIn={() => set(1)} onPressOut={() => set(0)} style={style}><Reanimated.View style={moved}>{children}</Reanimated.View></Pressable>
  );
}

/* ---------------- signs ---------------- */

/** A trail sign: square to the post on the left, pointing the way on the right. */
export function signPath(w: number, h: number, point = 20): string {
  return `M9 1 L${w - point} 1 Q${w - point + 5} 1 ${w - point + 9} 6 L${w - 3} ${h / 2 - 5} Q${w} ${h / 2} ${w - 3} ${h / 2 + 5} L${w - point + 9} ${h - 6} Q${w - point + 5} ${h - 1} ${w - point} ${h - 1} L9 ${h - 1} Q1 ${h - 1} 1 ${h - 9} L1 9 Q1 1 9 1 Z`;
}
const TONES = { main: [c.ochre, c.pine, c.ochreDeep], forest: [c.forest, c.onForest, c.night], quiet: [c.mist, c.ink, c.sage], clear: [c.day, c.ink, c.line] } as const;
export type Tone = keyof typeof TONES;
/** The one shape for "go this way". `point={false}` squares it off for actions that do not lead anywhere. */
export function SignButton({ label, onPress, tone = 'main', icon, point = true, disabled, small, hint, style, testID }: { label: string; onPress?: () => void; tone?: Tone; icon?: IconName; point?: boolean; disabled?: boolean; small?: boolean; hint?: string; style?: StyleProp<ViewStyle>; testID?: string }) {
  const [fill, ink, under] = TONES[tone];
  const [box, setBox] = useState({ w: 0, h: 0 });
  const d = box.w ? (point ? signPath(box.w, box.h) : `M12 1 L${box.w - 12} 1 Q${box.w - 1} 1 ${box.w - 1} 12 L${box.w - 1} ${box.h - 12} Q${box.w - 1} ${box.h - 1} ${box.w - 12} ${box.h - 1} L12 ${box.h - 1} Q1 ${box.h - 1} 1 ${box.h - 12} L1 12 Q1 1 12 1 Z`) : '';
  return (
    <Press onPress={onPress} label={label} hint={hint} disabled={disabled} testID={testID} style={[style, disabled && s.off]}>
      <View onLayout={(event) => setBox({ w: event.nativeEvent.layout.width, h: event.nativeEvent.layout.height })} style={[small ? s.signSmall : s.sign, !box.w && { backgroundColor: fill }]}>
        {box.w ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.under]}><Svg width={box.w} height={box.h + 5} style={s.visible}><Path d={d} fill={under} transform="translate(0 4)" /><Path d={d} fill={fill} /></Svg></View> : null}
        {icon ? <View style={s.fixed}><Icon name={icon} size={22} color={ink} /></View> : null}
        <Txt role={small ? 'noteStrong' : 'button'} color={ink} center style={s.shrink}>{label}</Txt>
      </View>
    </Press>
  );
}
export function RoundButton({ icon, label, onPress, color = c.mist, ink = c.ink, dim = 48, disabled, testID }: { icon: IconName; label: string; onPress?: () => void; color?: string; ink?: string; dim?: number; disabled?: boolean; testID?: string }) {
  return <Press onPress={onPress} label={label} disabled={disabled} testID={testID} style={disabled ? s.off : undefined}><View style={[s.round, { width: dim, height: dim, backgroundColor: color }]}><Icon name={icon} size={22} color={ink} /></View></Press>;
}
/** A choice on a line of ground: chosen ones carry a painted trail blaze under the word instead of a filled box. */
export function Choice({ label, selected, onPress, ink = c.ink, blaze = c.clay, role = 'tab' }: { label: string; selected?: boolean; onPress: () => void; ink?: string; blaze?: string; role?: AccessibilityRole }) {
  const { reduceMotion } = useDemo();
  const on = useSharedValue(selected ? 1 : 0);
  useEffect(() => { on.value = reduceMotion ? (selected ? 1 : 0) : withTiming(selected ? 1 : 0, { duration: motion.step, easing: breeze }); }, [selected, on, reduceMotion]);
  const painted = useAnimatedStyle(() => ({ transform: [{ scaleX: on.value }] }));
  return (
    <Press onPress={onPress} label={label} selected={selected} role={role}>
      <View style={s.choice}><Txt role={selected ? 'strong' : 'body'} color={ink}>{label}</Txt><Reanimated.View style={[s.blaze, { backgroundColor: blaze }, painted]} /></View>
    </Press>
  );
}

const s = StyleSheet.create({
  /** Behind bare SVG siblings too: on web an absolute layer would otherwise paint over them. */
  under: { zIndex: -1 },
  center: { textAlign: 'center' }, shrink: { flexShrink: 1 }, fixed: { flexShrink: 0 }, visible: { overflow: 'visible' }, off: { opacity: size.dim },
  hill: { overflow: 'hidden' },
  sign: { minHeight: size.button, paddingLeft: sp[24], paddingRight: sp[32], paddingVertical: sp[12], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp[10] },
  signSmall: { minHeight: size.touch, paddingLeft: sp[18], paddingRight: sp[28], paddingVertical: sp[10], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp[8] },
  round: { borderRadius: size.round, alignItems: 'center', justifyContent: 'center' },
  choice: { minHeight: size.touch, paddingHorizontal: sp[12], paddingVertical: sp[12], alignItems: 'center', justifyContent: 'center' },
  blaze: { position: 'absolute', left: sp[12], right: sp[12], bottom: sp[6], height: sp[6], borderRadius: size.round },
});
