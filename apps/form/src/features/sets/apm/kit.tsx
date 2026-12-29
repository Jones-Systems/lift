// The few parts all versions are made of, in Open Mat's type, spacing and controls. Layout belongs to each version.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextProps, type TextStyle, type ViewProps, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { hasIcon, Icon, type IconName } from '../../shared/icons';
import { useX } from './store';
import { FADE, MOVE, SIZE, type Look } from './tokens';

const toneOf = (look: Look, c: string | undefined): string | undefined => (c && c in look ? String(look[c as keyof Look]) : c);
/** Reading sizes follow the reader closely; large lettering is already large and grows less. */
export const grow = (size: number, scale: number): number => Math.round(size * (size <= 20 ? 1 + (scale - 1) * 0.6 : size <= 34 ? 1 + (scale - 1) * 0.32 : 1 + (scale - 1) * 0.12));
/** The browser and new React Native both read these; elsewhere the change is simply immediate. */
export const melt = (what: string, ms: number, calm: boolean): ViewStyle => (calm || Platform.OS !== 'web' ? {} : { transitionProperty: what, transitionDuration: `${ms}ms`, transitionTimingFunction: 'cubic-bezier(.3,.1,.2,1)' } as unknown as ViewStyle);

/* ---- space ---- */
export type Space = {
  p?: number; px?: number; py?: number; pt?: number; pb?: number; pl?: number; pr?: number; mt?: number; mb?: number; ml?: number; g?: number; r?: number; bg?: string; f?: number; w?: ViewStyle['width']; h?: ViewStyle['height']; minH?: number; maxH?: number;
  row?: boolean; wrap?: boolean; mid?: boolean; spread?: boolean; centre?: boolean; end?: boolean; fill?: boolean; clip?: boolean; line?: string; lineW?: number;
};
const KEYS: readonly string[] = ['p', 'px', 'py', 'pt', 'pb', 'pl', 'pr', 'mt', 'mb', 'ml', 'g', 'r', 'bg', 'f', 'w', 'h', 'minH', 'maxH', 'row', 'wrap', 'mid', 'spread', 'centre', 'end', 'fill', 'clip', 'line', 'lineW'];
export function box(look: Look, b: Space): ViewStyle {
  return {
    padding: b.p, paddingHorizontal: b.px, paddingVertical: b.py, paddingTop: b.pt, paddingBottom: b.pb, paddingLeft: b.pl, paddingRight: b.pr, marginTop: b.mt, marginBottom: b.mb, marginLeft: b.ml, gap: b.g, borderRadius: b.r, backgroundColor: toneOf(look, b.bg), flex: b.f, width: b.w, height: b.h, minHeight: b.minH, maxHeight: b.maxH,
    ...(b.row ? { flexDirection: 'row' as const } : null), ...(b.wrap ? { flexWrap: 'wrap' as const } : null), ...(b.mid ? { alignItems: 'center' as const } : null), ...(b.end ? { justifyContent: 'flex-end' as const } : null), ...(b.spread ? { justifyContent: 'space-between' as const } : null), ...(b.centre ? { alignItems: 'center' as const, justifyContent: 'center' as const } : null),
    ...(b.fill ? { position: 'absolute' as const, top: 0, right: 0, bottom: 0, left: 0 } : null), ...(b.clip ? { overflow: 'hidden' as const } : null), ...(b.line ? { borderWidth: b.lineW ?? 1, borderColor: toneOf(look, b.line) } : null),
  };
}
/** The inside of a row that scrolls sideways, or of a list with its own spacing. */
export const inside = (px: number, g: number, pt = 0, pb = 0): ViewStyle => ({ paddingHorizontal: px, gap: g, paddingTop: pt, paddingBottom: pb });
/** Lets a sideways row run to the edges of the screen. */
export const bleed = (by: number): ViewStyle => ({ flexGrow: 0, marginHorizontal: -by });
function split<P extends object>(props: P): [Space, Omit<P, keyof Space>] {
  const space: Record<string, unknown> = {}, rest: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) if (KEYS.includes(k)) space[k] = v; else rest[k] = v;
  return [space as Space, rest as Omit<P, keyof Space>];
}
export function B({ style, ...props }: Space & ViewProps & { style?: StyleProp<ViewStyle> }) { const { look } = useX(), [space, rest] = split(props); return <View {...rest} style={[box(look, space), style]} />; }

/* ---- words ---- */
export type Face = 'text' | 'strong' | 'bold' | 'title' | 'number';
export type TProps = TextProps & { mt?: number; mb?: number; ml?: number; mr?: number; s?: number; f?: Face; c?: string; lh?: number; mid?: boolean; head?: boolean; under?: boolean; style?: StyleProp<TextStyle> };
export function T({ s = 17, f = 'text', c = 'ink', lh, mid, head, under, mt, mb, ml, mr, style, ...rest }: TProps) {
  const { look, scale } = useX(), px = grow(s, scale), serif = look.id === 'refined' && (f === 'title' || f === 'number');
  return <Text {...rest} allowFontScaling={false} accessibilityRole={head ? 'header' : rest.accessibilityRole}
    style={[{ marginTop: mt, marginBottom: mb, marginLeft: ml, marginRight: mr, fontFamily: look[f], fontSize: px, lineHeight: Math.round(px * (lh ?? (s >= 56 ? 1.04 : s >= 28 ? 1.14 : f === 'title' ? 1.22 : 1.4))), color: toneOf(look, c), letterSpacing: s >= 24 ? -px * (serif ? 0.004 : 0.014) : 0, textAlign: mid ? 'center' : undefined, fontVariant: f === 'number' ? ['lining-nums', 'tabular-nums'] : undefined }, under ? { textDecorationLine: 'underline', textDecorationColor: toneOf(look, 'edge') } : null, style]} />;
}

/* ---- pictures ---- */
const OWN: Record<string, { d: string[]; circle?: [number, number, number] }> = {
  // Lucide (ISC), the family the rest of the app uses.
  camera: { d: ['M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z'], circle: [12, 13, 3] },
  moon: { d: ['M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z'] },
  phone: { d: ['M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z', 'M12 18h.01'] },
};
export type Pic = IconName | 'camera' | 'moon' | 'phone';
export function I({ n, s = SIZE.icon, c = 'ink' }: { n: Pic; s?: number; c?: string }) {
  const { look } = useX(), color = toneOf(look, c)!, own = OWN[n];
  const keep = { width: s, height: s, flexShrink: 0 };
  if (!own) return hasIcon(n) ? <View style={keep}><Icon name={n} size={s} color={color} /></View> : null;
  return <Svg style={keep} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">{own.d.map((d) => <Path key={d} d={d} />)}{own.circle ? <Circle cx={own.circle[0]} cy={own.circle[1]} r={own.circle[2]} /> : null}</Svg>;
}
export const PIC = { health: 'moon', camera: 'camera', mic: 'mic', notify: 'bell' } as const satisfies Record<string, Pic>;

/* ---- touch ---- */
type TapProps = Space & { onPress: () => void; label?: string; hint?: string; id?: string; role?: 'button' | 'radio' | 'switch' | 'link' | 'tab'; on?: boolean; open?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; children?: ReactNode };
export function Tap({ onPress, label, hint, id, role = 'button', on, open, disabled, style, children, ...space }: TapProps) {
  const { look, calm } = useX(), picks = role === 'radio' || role === 'switch';
  return <Pressable testID={id} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ checked: picks ? !!on : undefined, selected: role === 'tab' ? !!on : undefined, expanded: open, disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [box(look, { minH: SIZE.target, ...space }), melt('background-color,opacity,border-color', MOVE.quick, calm), style, pressed && { opacity: FADE.pressed }, disabled && { opacity: FADE.off }]}>{children}</Pressable>;
}
type BtnProps = { label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'line'; id?: string; small?: boolean; style?: StyleProp<ViewStyle>; hint?: string; disabled?: boolean; pic?: Pic };
export function Btn({ label, onPress, kind = 'main', id, small, style, hint, disabled, pic }: BtnProps) {
  const { look } = useX(), c = kind === 'main' ? 'onMain' : 'ink';
  return <Tap id={id} label={label} hint={hint} onPress={onPress} disabled={disabled} row centre g={10} minH={small ? SIZE.target : 56} px={small ? 18 : 22} py={8} r={look.button} bg={kind === 'main' ? 'main' : kind === 'quiet' ? 'mist' : 'card'} line={kind === 'line' ? 'edge' : undefined} style={style}>
    {pic ? <I n={pic} c={c} /> : null}<T s={small ? 17 : 18} f="bold" c={c} mid lh={1.22} style={{ flexShrink: 1 }}>{label}</T></Tap>;
}
/** A quiet button that is only words. */
export function Word({ label, onPress, id, c = 'ink', s = 17, hint, mt, px, style }: { mt?: number; px?: number; label: string; onPress: () => void; id?: string; c?: string; s?: number; hint?: string; style?: StyleProp<ViewStyle> }) {
  return <Tap id={id} label={label} hint={hint} onPress={onPress} mt={mt} px={px} style={[{ justifyContent: 'center', alignSelf: 'flex-start', minWidth: SIZE.target }, style]}><T s={s} f="strong" c={c} under>{label}</T></Tap>;
}
export function Round({ n, label, onPress, id, bg = 'mist', c = 'ink', size = SIZE.target }: { n: Pic; label: string; onPress: () => void; id?: string; bg?: string; c?: string; size?: number }) {
  return <Tap id={id} label={label} onPress={onPress} centre w={size} h={size} r={size} bg={bg}><I n={n} c={c} s={size >= 56 ? 26 : SIZE.icon} /></Tap>;
}
/** Less, the value, more. Its parts never move. */
export function Step({ name, value, unit, less, more, id, size = 32 }: { name: string; value: string; unit: string; less: () => void; more: () => void; id: string; size?: number }) {
  return <B row mid spread f={1} g={4}>
    <Round n="minus" id={`${id}-less`} label={`Less ${name}`} onPress={less} />
    <View style={{ alignItems: 'center', flexShrink: 1 }} accessibilityLiveRegion="polite" accessible accessibilityLabel={`${name}: ${value} ${unit}`}><T s={size} f="bold" lh={1.08}>{value}</T><T s={16} c="soft" lh={1.2}>{unit}</T></View>
    <Round n="plus" id={`${id}-more`} label={`More ${name}`} onPress={more} />
  </B>;
}
export function Switch({ label, on, onPress, id, note }: { label: string; on: boolean; onPress: () => void; id?: string; note?: string }) {
  const { calm } = useX();
  return <Tap role="switch" on={on} id={id} label={label} hint={note} onPress={onPress} row mid spread g={14} py={8} minH={56}>
    <View style={{ flex: 1 }}><T s={17} f="strong">{label}</T>{note ? <T s={16} c="soft">{note}</T> : null}</View>
    <B w={54} h={32} r={32} p={5} bg={on ? 'main' : 'edge'} style={melt('background-color', MOVE.quick, calm)}><B w={SIZE.knob} h={SIZE.knob} r={SIZE.knob} bg="card" style={[{ transform: [{ translateX: on ? SIZE.knob : 0 }] }, melt('transform', MOVE.quick, calm)]} /></B>
  </Tap>;
}
export function Pill({ label, on, onPress, id, grow: wide }: { label: string; on: boolean; onPress: () => void; id?: string; grow?: boolean }) {
  return <Tap role="radio" on={on} id={id} label={label} onPress={onPress} centre px={16} r={24} bg={on ? 'deep' : 'card'} line={on ? 'ink' : 'edge'} f={wide ? 1 : undefined}><T s={16} f="strong" mid lh={1.2}>{label}</T></Tap>;
}
export function Field({ value, onChange, onDone, hint, id }: { value: string; onChange: (t: string) => void; onDone: () => void; hint: string; id: string }) {
  const { look, scale } = useX();
  return <TextInput testID={id} value={value} onChangeText={onChange} onSubmitEditing={onDone} placeholder={hint} accessibilityLabel={hint} placeholderTextColor={look.soft} returnKeyType="done"
    style={[box(look, { bg: 'card', r: 24, px: 18, py: 10, f: 1, minH: SIZE.field, line: 'edge' }), { minWidth: 0, fontFamily: look.text, fontSize: grow(17, scale), color: look.ink }]} />;
}

/* ---- change ---- */
/** New content rises a little into place, then holds still. */
export function Rise({ id, children, style, by = 10 }: { id?: string | number; children: ReactNode; style?: StyleProp<ViewStyle>; by?: number }) {
  const { calm } = useX(), at = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { at.setValue(1); return undefined; } at.setValue(0); const run = Animated.timing(at, { toValue: 1, duration: MOVE.calm, easing: Easing.bezier(0.2, 0.7, 0.2, 1), useNativeDriver: Platform.OS !== 'web' }); run.start(); return () => run.stop(); }, [id, calm, at]);
  return <Animated.View style={[style, { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [by, 0] }) }] }]}>{children}</Animated.View>;
}
/** What just changed, with Undo beside it. */
export function Said({ bg = 'mist', mt, style }: { bg?: string; mt?: number; style?: StyleProp<ViewStyle> }) {
  const { s, go } = useX(); if (!s.said) return null;
  return <Rise id={s.said.text} style={style}><B row mid spread mt={mt} bg={bg} r={18} pl={16} pr={4} g={8} minH={52} accessibilityLiveRegion="polite"><T s={16} style={{ flex: 1 }}>{s.said.text}</T><Tap id="undo" label="Undo" onPress={() => go({ type: 'undo' })} centre px={12}><T s={16} f="strong" under>Undo</T></Tap></B></Rise>;
}
/** A page that scrolls under a fixed foot. */
export function Page({ bg = 'paper', head, foot, children, id, gutter = 22, g = 0, footGap }: { footGap?: number; bg?: string; head?: ReactNode; foot?: ReactNode; children: ReactNode; id?: string; gutter?: number; g?: number }) {
  const { top, bottom, look, calm } = useX(), scroll = useRef<ScrollView>(null);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [id]);
  return <B f={1} bg={bg} style={melt('background-color', MOVE.calm, calm)}>
    <B pt={top} px={gutter}>{head}</B>
    <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={[box(look, { px: gutter, pt: 6, pb: foot ? 20 : bottom + 20, g }), { flexGrow: 1 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    {foot ? <B bg={bg} px={gutter} pt={10} pb={footGap ?? bottom}>{foot}</B> : null}
  </B>;
}
export function Back({ label, onPress, right }: { label: string; onPress: () => void; right?: ReactNode }) {
  return <B row mid spread minH={52}><Tap id="back" label={`Back to ${label}`} onPress={onPress} row mid g={4} pr={12} ml={-6}><I n="chevron-left" s={24} /><T s={17} f="strong">{label}</T></Tap>{right}</B>;
}
/** One line that leads somewhere. */
export function Go({ label, note, onPress, id, pic }: { label: string; note?: string; onPress: () => void; id?: string; pic?: Pic }) {
  return <Tap id={id} label={label} hint={note} onPress={onPress} row mid g={12} py={8}>{pic ? <I n={pic} /> : null}<View style={{ flex: 1 }}><T s={17} f="strong">{label}</T>{note ? <T s={16} c="soft">{note}</T> : null}</View><I n="chevron-right" c="soft" s={20} /></Tap>;
}
/** The app's own tab bar, with only the places a version has. */
export type Tab = { id: string; label: string; pic: Pic };
export function Tabs({ tabs, at, onPick }: { tabs: readonly Tab[]; at: string; onPick: (id: string) => void }) {
  const { bottom } = useX();
  return <B row bg="card" pt={8} px={8} pb={Math.max(8, bottom - 12)} line="hair" style={{ borderLeftWidth: 0, borderRightWidth: 0, borderBottomWidth: 0 }} accessibilityRole="tablist">{tabs.map((t) => <Tap key={t.id} id={`tab-${t.id}`} role="tab" on={t.id === at} label={t.label} onPress={() => onPick(t.id)} f={1} centre g={2}><B px={18} py={4} r={16} bg={t.id === at ? 'mist' : undefined}><I n={t.pic} c={t.id === at ? 'main' : 'soft'} /></B><T s={13} f="strong" c={t.id === at ? 'main' : 'soft'} lh={1.2}>{t.label}</T></Tap>)}</B>;
}
/** Goes up once a beat while it is on, for samples that play. */
export function useBeat(on: boolean, ms: number): number { const [n, set] = useState(0); useEffect(() => { if (!on) return undefined; set(0); const t = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(t); }, [on, ms]); return n; }
