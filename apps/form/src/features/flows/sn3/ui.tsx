// The few pieces every screen of this flow is made of.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View, type AccessibilityRole, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { inPart, left, type State } from './plan';
import { c, ms, s, type, z, type Role } from './tokens';

/** `scale` is the preview's text size (iPhone applies its own); `calm` is Reduce Motion. */
export const Env = createContext({ scale: 1, calm: false });
export const useEnv = () => useContext(Env);
export const useLarge = () => useContext(Env).scale > 1.3;

type TxtProps = { role?: Role; color?: string; children: ReactNode; style?: StyleProp<TextStyle>; header?: boolean; testID?: string; lines?: number; live?: boolean };
export function Txt({ role = 'body', color = c.ink, children, style, header, testID, lines, live }: TxtProps) {
  const { scale } = useEnv(), t = type[role], grow = t.fontSize > 24 ? Math.min(scale, 1.4) : scale;
  return (
    <Text testID={testID} numberOfLines={lines} accessibilityRole={header ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[{ fontFamily: t.fontFamily, fontSize: t.fontSize * grow, lineHeight: t.lineHeight * grow, color }, style]}>{children}</Text>
  );
}

const web = (style: object): object => (Platform.OS === 'web' ? style : {});
/** Colour and spacing changes glide on web; with Reduce Motion they are simply there. */
export const glide = (calm: boolean, what: string, time: number = ms.settle): object => web(calm ? {} : { transitionProperty: what, transitionDuration: `${time}ms`, transitionTimingFunction: 'ease-out' });

type PressProps = { onPress: () => void; label?: string; children: ReactNode; style?: StyleProp<ViewStyle>; pressed?: string; testID?: string; role?: AccessibilityRole; selected?: boolean; expanded?: boolean; hint?: string };
export function Press({ onPress, label, children, style, pressed = c.quietPressed, testID, role = 'button', selected, expanded, hint }: PressProps) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ selected, expanded }} aria-pressed={undefined}
      onPress={onPress} style={({ pressed: down }) => [u.press, style, down && { backgroundColor: pressed }]}>{children}</Pressable>
  );
}

export function Button({ label, onPress, kind = 'main', testID }: { label: string; onPress: () => void; kind?: 'main' | 'plain' | 'pale' | 'deep'; testID?: string }) {
  const look = { main: [c.green, c.ink, c.white], plain: [c.clear, c.quiet, c.green], pale: [c.paper, c.quietPressed, c.ink], deep: [c.clear, c.deepPressed, c.onDeep] }[kind];
  const quiet = kind === 'plain' || kind === 'deep';
  return (
    <Press testID={testID} onPress={onPress} pressed={look[1]} style={[quiet ? u.quietButton : u.button, { backgroundColor: look[0] }]}>
      <Txt role={quiet ? 'strong' : 'head'} color={look[2]} style={u.center}>{label}</Txt>
    </Press>
  );
}

export function Tick({ color = c.green, size = z.icon }: { color?: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden><Path d="M5 12.5l4.6 4.6L19 7.6" stroke={color} strokeWidth={z.stroke} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>;
}

/** Something that has just appeared settles in once. */
export function Settle({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useEnv(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (!calm) Animated.timing(v, { toValue: 1, duration: ms.quick, useNativeDriver: Platform.OS !== 'web' }).start(); }, [calm, v]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [z.rise, 0] }) }] }]}>{children}</Animated.View>;
}

/** Today's plan as one bar: a piece for every set, a gap between parts. The same bar is on every screen, so what is left always reads the same way. */
export function DayBar({ st, deep = false, high = z.bar, active }: { st: State; deep?: boolean; high?: number; /** The part to point out. */ active: string | null }) {
  const { calm } = useEnv(), groups = st.parts.map((p) => ({ p, rows: inPart(st, p.id) })).filter((g) => g.rows.length);
  const thin = high <= z.barThin, done = st.sets.filter((r) => r.log).length, out = st.sets.filter((r) => r.out).length;
  const tone = (row: State['sets'][number], part: string) => (row.log ? (deep ? c.deepDone : c.green) : part === active ? (deep ? c.deepNext : c.next) : deep ? c.deepTodo : c.todo);
  return (
    <View testID="sn3-bar" accessible accessibilityRole="progressbar" accessibilityLabel={`${done} of ${st.sets.length} sets done${out ? `, ${out} left out` : ''}`} accessibilityValue={{ min: 0, max: st.sets.length, now: done }} style={[u.bar, { height: high }]}>
      {groups.flatMap(({ p, rows }, gi) => rows.map((r, i) => (
        <View key={r.key} style={[u.seg, { marginLeft: i ? z.segGap : gi ? (thin ? z.partGapThin : z.partGap) : 0, borderRadius: high / 3 },
          left(r) || r.log ? { backgroundColor: tone(r, p.id) } : [u.segOut, { borderColor: deep ? c.onDeepSoft : c.out }], glide(calm, 'background-color, margin-left')]} />
      )))}
    </View>
  );
}

const u = StyleSheet.create({
  press: { minHeight: z.target, justifyContent: 'center' },
  button: { minHeight: z.button, borderRadius: z.pill, paddingHorizontal: s.x20, paddingVertical: s.x8, alignItems: 'center' },
  quietButton: { minHeight: z.target, borderRadius: z.pill, paddingHorizontal: s.x16, paddingVertical: s.x8, alignItems: 'center' },
  center: { textAlign: 'center' },
  bar: { flexDirection: 'row', width: '100%' },
  seg: { flex: 1, height: '100%' },
  segOut: { borderWidth: z.outline, borderStyle: 'dashed', backgroundColor: c.clear },
});
