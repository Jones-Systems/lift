// The look and the small parts every version is built from: one theme, two typefaces, plain controls, the body with its lines.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View, type AccessibilityProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { Icon, type IconName } from '../../shared/icons';
import { COUNTS, SEE, SIDES, sideWord, type Action, type CountId, type LookId, type Side, type State } from './model';
import { Person } from './person/Person';
import type { Joint, Lean, PersonProps, Points } from './person/types';

export type Theme = Readonly<{
  bg: string; panel: string; tint: string; press: string; ink: string; soft: string; line: string; /** The one accent, and words on it. */ accent: string; onAccent: string; accentSoft: string;
  main: string; onMain: string; left: string; right: string; scrim: string; shade: string; radius: number;  dress: PersonProps['dress']; tintBody: string;
}>;
/** Form's own two typefaces: one for titles and large numbers, one for everything that is read. */
const TITLE = 'Bricolage700', READ = ['AtkinsonNext400', 'AtkinsonNext600', 'AtkinsonNext700'] as const;
export const STEEL: Theme = {
  bg: '#edf2f6', panel: '#ffffff', tint: '#dfe8ef', press: '#cbd9e4', ink: '#1a2f40', soft: '#4a6072', line: '#bccbd7', accent: '#ad4e2e', onAccent: '#ffffff', accentSoft: '#f5e8e1',
  main: '#2a5674', onMain: '#ffffff', left: '#3d7196', right: '#ad4e2e', scrim: '#1a2f4059', shade: '#1a2f401f', radius: 28, dress: 'steel', tintBody: '#c4683f',
};
export const Look = createContext<Theme>(STEEL);
export const useLook = () => useContext(Look);

export type Flow = Readonly<{ s: State; act: Dispatch<Action>; calm: boolean; scale: number; small: boolean; big: boolean; wide: number; tall: number; top: number; /** Kept free at the foot, for the phone's own edge and the credit. */ bottom: number; see: () => void }>;
const FlowContext = createContext<Flow | null>(null);
export const FlowProvider = FlowContext.Provider;
export const useFlow = () => { const f = useContext(FlowContext); if (!f) throw new Error('Outside the flow'); return f; };

type TProps = TextProps & { size?: number; w?: 0 | 1 | 2; color?: string; num?: boolean; centre?: boolean; /** The most this text grows. */ most?: number; children: ReactNode };
export function T({ size = 17, w = 0, color, num, centre, most = 2.35, style, children, ...rest }: TProps) {
  const c = useLook(), k = Math.min(useFlow().scale, size > 24 ? Math.min(most, 1.4) : most), px = Math.round(size * k), title = (w === 2 && size >= 20) || (num && size >= 24);
  return <Text {...rest} allowFontScaling={false} style={[{ fontFamily: title ? TITLE : READ[num ? 1 : w], fontSize: px, lineHeight: Math.round(px * (size > 40 ? 1.04 : size > 24 ? 1.16 : 1.34)), color: color ?? c.ink, letterSpacing: size > 40 ? -1 : title ? -0.3 : 0 }, num && k_.figures, centre && k_.centre, style as StyleProp<TextStyle>]}>{children}</Text>;
}

type PressProps = AccessibilityProps & { onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; down?: StyleProp<ViewStyle>; disabled?: boolean; children: ReactNode; label?: string };
export const Press = ({ style, down, children, label, ...rest }: PressProps) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} {...rest} style={({ pressed }) => [style, pressed && (down ?? k_.down)]}>{children}</Pressable>
);
type BtnProps = { label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'accent' | 'bare'; icon?: IconName; after?: IconName; testID?: string; style?: StyleProp<ViewStyle>; a11y?: string; small?: boolean; on?: boolean };
export function Btn({ label, onPress, kind = 'main', icon, after, testID, style, a11y, small, on }: BtnProps) {
  const c = useLook(), bg = kind === 'main' ? c.main : kind === 'accent' ? c.accent : kind === 'quiet' ? c.tint : 'transparent', ink = kind === 'main' ? c.onMain : kind === 'accent' ? c.onAccent : c.ink;
  return (
    <Press onPress={onPress} testID={testID} label={a11y ?? label} accessibilityState={on === undefined ? undefined : { selected: on }} style={[k_.btn, small && k_.btnSmall, kind === 'bare' && k_.bare, { backgroundColor: bg }, style]}>
      {icon ? <Icon name={icon} size={20} color={ink} /> : null}
      <T size={small || kind === 'bare' ? 16 : 18} w={1} color={ink} most={1.5} style={k_.shrink}>{label}</T>
      {after ? <Icon name={after} size={20} color={ink} /> : null}
    </Press>
  );
}
export function IconBtn({ icon, label, onPress, testID, style, color, bg, size = 22 }: { icon: IconName; label: string; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; color?: string; bg?: string; size?: number }) {
  const c = useLook();
  return <Press onPress={onPress} label={label} testID={testID} style={[k_.icon, { backgroundColor: bg ?? c.tint }, style]}><Icon name={icon} size={size} color={color ?? c.ink} /></Press>;
}
/** One choice of several. The chosen one is filled and has a mark, so it doesn't depend on colour. */
export function Pick({ label, on, onPress, testID, style, sub }: { label: string; on: boolean; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; sub?: string }) {
  const c = useLook();
  return (
    <Press onPress={onPress} testID={testID} label={sub ? `${label}. ${sub}` : label} accessibilityState={{ selected: on }} style={[k_.pick, { backgroundColor: on ? c.main : c.tint }, style]}>
      {on ? <Icon name="check" size={16} color={c.onMain} /> : null}
      <View style={k_.shrink}><T size={16} w={1} color={on ? c.onMain : c.ink} most={1.6}>{label}</T>{sub ? <T size={16} color={on ? c.onMain : c.soft} most={1.6}>{sub}</T> : null}</View>
    </Press>
  );
}
export function Stepper({ value, unit, name, onStep, testID, color }: { value: string; unit?: string; name: string; onStep: (by: 1 | -1) => void; testID?: string; color?: string }) {
  const near = useFlow().wide < 390 ? k_.near : null;
  return (
    <View style={[k_.stepper, near && k_.close]}>
      <IconBtn icon="minus" style={near} label={`Less, ${name}`} onPress={() => onStep(-1)} testID={testID && `${testID}-down`} />
      <View accessible accessibilityLabel={`${name}: ${value} ${unit ?? ''}`} accessibilityLiveRegion="polite" testID={testID} style={[k_.value, near && k_.valueNear]}>
        <T size={24} num color={color} most={1.3} numberOfLines={1}>{value}{unit ? <T size={16} most={1.3} color={color}> {unit}</T> : null}</T>
      </View>
      <IconBtn icon="plus" style={near} label={`More, ${name}`} onPress={() => onStep(1)} testID={testID && `${testID}-up`} />
    </View>
  );
}
/** Sits where the change happened. */
export function Undo({ at, style }: { at: string; style?: StyleProp<ViewStyle> }) {
  const { s, act } = useFlow(), c = useLook();
  if (!s.undo || !s.undo.at.startsWith(at)) return null;
  return (
    <Rise style={[k_.undo, style]}>
      <T size={16} color={c.soft} style={k_.shrink} accessibilityLiveRegion="polite">{s.undo.label}</T>
      <Press onPress={() => act({ type: 'undo' })} label={`Undo: ${s.undo.label}`} testID="ly1-undo" style={[k_.undoBtn, { backgroundColor: c.tint }]}><Icon name="undo-2" size={18} color={c.ink} /><T size={16} w={1} most={1.6}>Undo</T></Press>
    </Rise>
  );
}
/** Comes in once, from close by. */
export function Rise({ children, style, from = 10, delay = 0, k: key }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; delay?: number; k?: string | number }) {
  const { calm } = useFlow(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return undefined; } v.setValue(0); const a = Animated.timing(v, { toValue: 1, duration: 260, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }); a.start(); return () => a.stop(); }, [key, calm, delay, v]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}
/** A number that moves to its new value, then stands. */
export function useGlide(to: number, ms = 420): Animated.Value {
  const { calm } = useFlow(), v = useRef(new Animated.Value(calm ? to : 0)).current;
  useEffect(() => { const a = Animated.timing(v, { toValue: to, duration: calm ? 0 : ms, easing: Easing.out(Easing.cubic), useNativeDriver: false }); a.start(); return () => a.stop(); }, [to, ms, calm, v]);
  return v;
}
/** How long, or how many, as a length. The same scale for left and right, so the two can be compared by eye. */
export function Bar({ value, most, color, height = 10, back, from = 'left' }: { value: number; most: number; color: string; height?: number; back?: string; from?: 'left' | 'right' }) {
  const c = useLook(), v = useGlide(Math.max(0.02, Math.min(1, value / most)));
  return <View style={{ height, borderRadius: height / 2, backgroundColor: back ?? c.tint, overflow: 'hidden', alignItems: from === 'right' ? 'flex-end' : 'flex-start' }}><Animated.View style={{ height, borderRadius: height / 2, backgroundColor: color, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /></View>;
}

export type Running = Readonly<{ id: CountId; side: Side }> | null;
/** Seconds count themselves. Reps follow a steady beat, one every two seconds, so nobody has to hold the phone. */
export function useCounter() {
  const { act } = useFlow(), [running, setRunning] = useState<Running>(null), [n, setN] = useState(0), began = useRef(0), live = useRef<Running>(null);
  const read = useCallback((id: CountId) => { const sec = (Date.now() - began.current) / 1000; return id === 'stand' ? sec : sec / 2; }, []);
  useEffect(() => { live.current = running; if (!running) return undefined; const t = setInterval(() => setN(Math.min(COUNTS[running.id].most, read(running.id))), 100); return () => clearInterval(t); }, [running, read]);
  const begin = useCallback((id: CountId, side: Side) => { began.current = Date.now(); setN(0); setRunning({ id, side }); }, []);
  const stop = useCallback(() => { const r = live.current; if (!r) return; act({ type: 'count', ...r, n: Math.max(1, Math.floor(read(r.id))) }); setRunning(null); }, [act, read]);
  const cancel = useCallback(() => setRunning(null), []);
  return { running, n: Math.floor(n), part: n % 1, begin, stop, cancel };
}
export const unitOf = (id: CountId, n: number) => (id === 'stand' ? 's' : n === 1 ? 'rep' : 'reps');
export const sideColor = (c: Theme, side: Side) => (side === 'L' ? c.left : c.right);

export const leanOf = (s: State): Lean => {
  const side = (id: LookId): Side | null => { const a = s.looks[id]; return a === 'L' || a === 'R' ? a : null; };
  return { shoulders: side('shoulders'), hips: side('hips'), knees: side('knees'), forward: s.looks.head === 'forward' };
};
type BodyProps = Omit<PersonProps, 'calm' | 'onPoints' | 'dress' | 'tint' | 'label'> & { label?: string; /** Drawn over the body, once it is known where the joints are. */ children?: (all: readonly Points[], box: readonly [number, number]) => ReactNode; style?: StyleProp<ViewStyle>; dress?: PersonProps['dress'] };
/** The 3D person in its box, with whatever sits on the body. */
export function Body({ children, style, label = 'A person standing', dress, ...rest }: BodyProps) {
  const { calm } = useFlow(), c = useLook(), [points, setPoints] = useState<readonly Points[] | null>(null), [box, setBox] = useState<readonly [number, number]>([0, 0]), was = useRef('');
  const take = useCallback((all: readonly Points[]) => { const key = all.map((p) => Object.values(p).map((j) => SIDES.map((x) => `${Math.round(j[x][0])},${Math.round(j[x][1])}`).join()).join()).join('|'); if (key !== was.current) { was.current = key; setPoints(all); } }, []);
  return (
    <View style={style} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setBox([width, height]); }}>
      <Person {...rest} dress={dress ?? c.dress} tint={c.tintBody} calm={calm} label={label} onPoints={children ? take : undefined} />
      {children && points && box[0] ? children(points, box) : null}
    </View>
  );
}
/** A plumb line up from the ankle: what the ear and shoulder are compared with. */
export function Plumb({ p, box, color, side = 'L', dash = '5 6' }: { p: Points; box: readonly [number, number]; color?: string; side?: Side; dash?: string }) {
  const c = useLook(), x = p.shoulder[side][0], ear = p.ear[side];
  return (
    <Svg width={box[0]} height={box[1]} style={k_.over}>
      <Line x1={x} x2={x} y1={ear[1] - 34} y2={p.ankle[side][1] + 8} stroke={color ?? c.ink} strokeWidth={1.5} strokeDasharray={dash} opacity={0.65} />
      <Circle cx={ear[0]} cy={ear[1]} r={5} fill={c.accent} /><Circle cx={x} cy={p.shoulder[side][1]} r={5} fill={color ?? c.ink} />
    </Svg>
  );
}
/** Lines through both shoulders, hips or knees. They tilt with the body. */
export function Levels({ p, box, at, color, reach = 34, strong }: { p: Points; box: readonly [number, number]; at: readonly Joint[]; color?: string; reach?: number; strong?: Joint | null }) {
  const c = useLook();
  return (
    <Svg width={box[0]} height={box[1]} style={k_.over}>
      {at.map((j) => {
        const [a, b] = [p[j].L, p[j].R], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l * reach, uy = dy / l * reach, on = strong === undefined || strong === j;
        return <Line key={j} x1={a[0] - ux} y1={a[1] - uy} x2={b[0] + ux} y2={b[1] + uy} stroke={strong === j ? c.accent : color ?? c.ink} strokeWidth={strong === j ? 2.5 : 1.5} strokeLinecap="round" opacity={on ? 0.9 : 0.35} />;
      })}
    </Svg>
  );
}
export const JOINT: Record<LookId, Joint> = { head: 'ear', shoulders: 'shoulder', hips: 'hip', knees: 'knee', feet: 'ankle' };

/** A panel from the bottom. The page behind it stays where it was. */
export function Sheet({ children, onClose, title, testID }: { children: ReactNode; onClose: () => void; title: string; testID?: string }) {
  const c = useLook(), { bottom, tall } = useFlow();
  return (
    <View style={k_.cover} testID={testID}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]} />
      <Rise from={60} style={[k_.sheet, { backgroundColor: c.panel, maxHeight: tall * 0.86 }]}>
        <View style={k_.sheetHead}><T size={24} w={2} accessibilityRole="header" style={k_.fill}>{title}</T><IconBtn icon="x" label="Close" onPress={onClose} testID="ly1-close" /></View>
        <ScrollView contentContainerStyle={k_.sheetBody}>{children}</ScrollView><View style={{ height: bottom }} />
      </Rise>
    </View>
  );
}
export function SeeSheet({ onClose }: { onClose: () => void }) {
  const c = useLook();
  return (
    <Sheet title={SEE.title} onClose={onClose} testID="ly1-see-sheet">
      <T color={c.soft}>{SEE.lead}</T>
      <View style={k_.gap12}>{SEE.soon.map((x) => <View key={x} style={k_.row12}><View style={[k_.dot, { backgroundColor: c.left }]} /><T style={k_.shrink}>{x}</T></View>)}</View>
      <View style={[k_.now, { backgroundColor: c.accentSoft }]}><T w={1}>{SEE.now}</T></View>
    </Sheet>
  );
}
export function SeeLink({ style, color }: { style?: StyleProp<ViewStyle>; color?: string }) {
  const { see } = useFlow(), c = useLook();
  return <Press onPress={see} label={SEE.title} testID="ly1-see" style={[k_.link, style]}><Icon name="info" size={18} color={color ?? c.soft} /><T size={16} w={1} color={color ?? c.soft} most={1.6} style={k_.shrink}>{SEE.title}</T></Press>;
}
export const both = (f: (side: Side) => ReactNode) => SIDES.map(f);
export { Icon, sideWord, useMemo };

export const k_ = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, centre: { textAlign: 'center' }, figures: { fontVariant: ['tabular-nums'] }, down: { opacity: 0.62 }, over: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none', overflow: 'hidden' },
  row8: { flexDirection: 'row', alignItems: 'center', gap: 8 }, row12: { flexDirection: 'row', gap: 12 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, gap8: { gap: 8 }, gap12: { gap: 12 }, gap16: { gap: 16 }, base: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  btn: { minHeight: 56, borderRadius: 28, paddingHorizontal: 24, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, btnSmall: { minHeight: 46, borderRadius: 23, paddingHorizontal: 18 }, bare: { minHeight: 44, paddingHorizontal: 10 },
  icon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }, pick: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 }, value: { minWidth: 60, alignItems: 'center' }, near: { width: 44, height: 44 }, close: { gap: 0 }, valueNear: { minWidth: 54 }, steppers: { gap: 4, flexWrap: 'wrap' },
  undo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 }, undoBtn: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  cover: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end', zIndex: 50 }, sheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' }, sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 24, paddingRight: 16, paddingTop: 18, paddingBottom: 8 }, sheetBody: { paddingHorizontal: 24, paddingBottom: 12, gap: 16 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 8 }, now: { borderRadius: 22, padding: 18 }, link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
export const steady = Platform.OS === 'web' ? ({ userSelect: 'none' } as ViewStyle) : null;
