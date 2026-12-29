// The clinical look shared by all ten versions: the app's own lettering, pills and tab bar in steel blue and cool white.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import { nameOf, type NearId } from './data';
import { useStore } from './store';

/** Colours. One accent; everything else is a blue-grey neutral. */
export const c = {
  page: '#f6f9fc', white: '#ffffff', tint: '#e9f0f6', tintDeep: '#d5e1eb', steel: '#7d9ab3', steelDeep: '#4c6b86', ink: '#1b2d3e', soft: '#4a6074',
  accent: '#1f669c', accentDown: '#174f7a', onAccent: '#ffffff', accentTint: '#dbe9f4', scrim: '#1b2d3e4d', calm: '#cddce8', clear: '#ffffff00',
} as const;
/** Quiet clothes and natural colouring for the 3D person. */
export const cloth = {
  main: ['#7d9ab3', '#5d7f9c', '#4c6b86'], help: ['#a9bdcd', '#8fa8bc', '#7d9ab3'], halo: ['#cddce8', '#cddce8'],
  skin: '#c79a80', blush: '#bd8a72', hair: '#5a5450', face: '#33302f', top: '#8ba1b3', trim: '#a3b5c3', shorts: '#43566a', sock: '#e4e9ed', shoe: '#66788a', sole: '#dfe5ea',
  shadeTint: '#8894a3', shadow: '#33475a', shade: 0.26, steel: '#c9d3dc', plate: '#66788a', plateInner: '#8ba1b3', bench: '#66788a',
} as const;

export type Skin = { page: string; panel: string; track: string; ink: string; soft: string; barLine: boolean };
export const plain: Skin = { page: c.page, panel: c.white, track: c.tint, ink: c.ink, soft: c.soft, barLine: true };
const SkinCtx = createContext<Skin>(plain);
export const SkinProvider = SkinCtx.Provider;
export const useSkin = () => useContext(SkinCtx);

const ScaleCtx = createContext(1);
export const ScaleProvider = ScaleCtx.Provider;
export const useScale = () => useContext(ScaleCtx);
/** From here up, side-by-side things stack and pinned controls join the scroll. */
export const useBig = () => useScale() > 1.35;
export const useCalm = () => useReduceMotion();

const D = 'Bricolage700', B4 = 'AtkinsonNext400', B6 = 'AtkinsonNext600';
/** Size, line height, family and the most a role may grow. */
const TYPE = { huge: [76, 78, D, 1.25], num: [44, 46, D, 1.3], title: [30, 35, D, 1.4], head: [22, 27, D, 1.6], lead: [19, 26, B4, 2.4], body: [17, 24, B4, 2.4], strong: [17, 24, B6, 2.4], small: [16, 21, B4, 2.4], smallStrong: [16, 21, B6, 2.4], tab: [13, 16, B6, 1.15] } as const;
export type Role = keyof typeof TYPE;
export function T({ r = 'body', soft, color, center, lines, style, children, header, most }: { r?: Role; soft?: boolean; color?: string; center?: boolean; lines?: number; style?: StyleProp<TextStyle>; children: ReactNode; header?: boolean; most?: number }) {
  const k = useSkin(), [size, line, family, cap] = TYPE[r], x = Math.min(useScale(), most ?? cap);
  return <Text accessibilityRole={header ? 'header' : undefined} numberOfLines={lines} allowFontScaling={false} style={[{ fontFamily: family, fontSize: size * x, lineHeight: line * x, color: color ?? (soft ? k.soft : k.ink) }, center && z.center, r === 'num' || r === 'huge' ? z.tight : null, style]}>{children}</Text>;
}

/* ---------------- controls ---------------- */

type Tone = 'main' | 'quiet' | 'line' | 'bare';
export function Btn({ label, onPress, tone = 'main', icon, small, on, disabled, id, style, a11y }: { label: string; onPress: () => void; tone?: Tone; icon?: IconName; small?: boolean; on?: boolean; disabled?: boolean; id?: string; style?: StyleProp<ViewStyle>; a11y?: string }) {
  const k = useSkin(), ink = tone === 'main' ? c.onAccent : tone === 'bare' || on ? c.accent : k.ink;
  return (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ disabled: !!disabled, selected: on }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [z.btn, small && z.btnSmall, tone === 'main' ? { backgroundColor: pressed ? c.accentDown : c.accent } : tone === 'quiet' ? { backgroundColor: pressed ? c.tintDeep : on ? c.accentTint : k.track } : tone === 'line' ? { backgroundColor: pressed ? c.tint : k.panel, borderWidth: 1.5, borderColor: on ? c.accent : c.tintDeep } : [z.bare, pressed && z.dim], disabled && z.faded, style]}>
      {icon ? <Icon name={icon} size={20} color={ink} /> : null}
      <T r="strong" center color={ink} style={z.shrink}>{label}</T>
    </Pressable>
  );
}
export function IconBtn({ icon, label, onPress, id, on, tone = 'bare', style }: { icon: IconName; label: string; onPress: () => void; id?: string; on?: boolean; tone?: 'bare' | 'quiet' | 'main'; style?: StyleProp<ViewStyle> }) {
  const k = useSkin();
  return (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress}
      style={({ pressed }) => [z.icon, tone === 'quiet' && { backgroundColor: k.track }, tone === 'main' && { backgroundColor: c.accent }, pressed && z.dim, style]}>
      <Icon name={icon} size={22} color={tone === 'main' ? c.onAccent : on ? c.accent : k.ink} />
    </Pressable>
  );
}
/** A choice in a set. */
export function Pick({ label, note, on, onPress, id, full, icon, face }: { label: string; note?: string; on: boolean; onPress: () => void; id?: string; full?: boolean; icon?: IconName; /** Fill while not chosen. */ face?: string }) {
  const k = useSkin();
  return (
    <Pressable testID={id} accessibilityRole="radio" accessibilityState={{ checked: on, selected: on }} accessibilityLabel={note ? `${label}. ${note}` : label} onPress={onPress}
      style={({ pressed }) => [full ? z.pickFull : z.pick, { backgroundColor: on ? c.accentTint : face ?? k.track }, icon && z.pickIcon, pressed && z.dim]}>
      {icon ? <Icon name={icon} size={20} color={k.ink} /> : null}{full ? <View style={[z.radio, on && z.radioOn]}>{on ? <View style={z.radioDot} /> : null}</View> : null}
      <View style={z.shrink}><T r="smallStrong" color={on ? c.accentDown : k.ink}>{label}</T>{note ? <T r="small" soft>{note}</T> : null}</View>
    </Pressable>
  );
}
export function Toggle({ label, note, on, onPress, id }: { label: string; note?: string; on: boolean; onPress: () => void; id?: string }) {
  return (
    <Pressable testID={id} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} style={z.toggle}>
      <View style={z.flex}><T r="strong">{label}</T>{note ? <T r="small" soft>{note}</T> : null}</View>
      <View style={[z.switch, on && z.switchOn]}><View style={z.knob} /></View>
    </Pressable>
  );
}
/** A person as their first letter. No face stands in for anyone. */
export function Mark({ id, size = 40, on, plainTone }: { id: NearId; size?: number; on?: boolean; plainTone?: string }) {
  const you = id === 'you';
  return <View accessibilityElementsHidden aria-hidden style={[z.mark, { width: size, height: size, borderRadius: size / 2.6, backgroundColor: on ? c.accent : plainTone ?? (you ? c.accentTint : c.tintDeep) }]}><Text allowFontScaling={false} style={{ fontFamily: B6, fontSize: Math.max(16, size * 0.42), color: on ? c.onAccent : you ? c.accentDown : c.ink }}>{nameOf(id)[0]}</Text></View>;
}

/* ---------------- change, and take it back ---------------- */

export const useChanged = (where: string) => useStore().last?.where === where;
/** The result of a change, where it happened, with Undo beside it. */
export function Undo({ at, style }: { at: string; style?: StyleProp<ViewStyle> }) {
  const { last, undo } = useStore();
  if (last?.where !== at) return null;
  return (
    <Ease key={last.label} style={[z.undo, style]}>
      <View accessibilityLiveRegion="polite" style={z.undoText}><Icon name="check" size={20} color={c.accent} /><T r="smallStrong" style={z.shrink}>{last.label}</T></View>
      <Btn small tone="bare" label="Undo" icon="undo-2" onPress={undo} id="undo" />
    </Ease>
  );
}

/* ---------------- motion ---------------- */

/** Fades in with a short rise, once. */
export function Ease({ children, style, from = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number }) {
  const calm = useCalm(), v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [v]);
  return <Animated.View style={[style, { opacity: v, transform: calm ? [] : [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}
/** A number that glides to its new value and stops. */
export function useGlide(to: number, ms = 320): Animated.Value {
  const calm = useCalm(), v = useRef(new Animated.Value(to)).current;
  useEffect(() => { if (calm) v.setValue(to); else Animated.timing(v, { toValue: to, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [to, calm, ms, v]);
  return v;
}
/** A filled length, 0 to 1. */
export function Bar({ value, color = c.accent, track, high = 10 }: { value: number; color?: string; track?: string; high?: number }) {
  const k = useSkin(), v = useGlide(value);
  return <View style={{ height: high, borderRadius: high / 2, backgroundColor: track ?? k.track, overflow: 'hidden' }}><Animated.View style={{ height: high, borderRadius: high / 2, backgroundColor: color, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /></View>;
}

/* ---------------- frame ---------------- */

const TABS: readonly { label: string; icon: IconName }[] = [{ label: 'Today', icon: 'house' }, { label: 'Workout', icon: 'dumbbell' }, { label: 'Community', icon: 'users-round' }, { label: 'Coach', icon: 'message-circle' }, { label: 'Progress', icon: 'chart-no-axes-combined' }];
function Tabs() {
  const [asked, setAsked] = useState<string | null>(null), k = useSkin();
  useEffect(() => { if (!asked) return undefined; const id = setTimeout(() => setAsked(null), 2600); return () => clearTimeout(id); }, [asked]);
  return (
    <View style={[z.tabs, { backgroundColor: k.barLine ? c.white : k.page }, k.barLine && z.tabsLine]}>
      {asked ? <View accessibilityLiveRegion="polite" style={z.tabNote}><T r="small" center>{asked} is not part of this preview.</T></View> : null}
      {TABS.map((t) => { const on = t.label === 'Community'; return (
        <Pressable key={t.label} testID={`tab-${t.label}`} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => setAsked(on ? null : t.label)} style={z.tab}>
          <View style={[z.tabPill, on && { backgroundColor: k.page === c.calm ? c.white : c.accentTint }]}><Icon name={t.icon} size={22} color={on ? c.accent : c.ink} /></View>
          <T r="tab" color={on ? c.accent : c.ink} lines={1}>{t.label}</T>
        </Pressable>); })}
    </View>
  );
}
/** Title row, body, tab bar. `pinned` stays under the thumb; at large text it joins the scroll instead. */
export function Screen({ title, note, right, pinned, children, scroll = true, bare, pad = true }: { title: string; note?: string; right?: ReactNode; pinned?: ReactNode; children: ReactNode; scroll?: boolean; bare?: boolean; pad?: boolean }) {
  const { open } = useStore(), k = useSkin(), big = useBig(), inner = [pad && z.pad, z.grow];
  const head = (
    <View style={z.header}>
      <View style={z.flex}><T r="title" header>{title}</T>{note ? <T r="small" soft>{note}</T> : null}</View>
      {right}<IconBtn icon="settings-2" label="Sharing, reporting and leaving" id="open-settings" tone="quiet" onPress={() => open('settings')} />
    </View>
  );
  return (
    <View style={[z.flex, { backgroundColor: k.page }]}>
      {bare && !big ? null : big ? null : head}
      {scroll || big
        ? <ScrollView style={z.flex} contentContainerStyle={inner} showsVerticalScrollIndicator={false}>{big ? <View style={pad ? z.unpad : null}>{head}</View> : null}{children}{big && pinned ? <View style={[z.pinBig, !pad && z.pad]}>{pinned}</View> : null}</ScrollView>
        : <View style={[z.flex, pad && z.pad]}>{children}</View>}
      {pinned && !big ? <View style={[z.pin, { backgroundColor: k.page }]}>{pinned}</View> : null}
      <Tabs />
    </View>
  );
}
export const Row = ({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => { const big = useBig(); return <View style={[big ? { gap } : { flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>; };
export const Panel = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[z.panel, { backgroundColor: useSkin().panel }, style]}>{children}</View>;
/** Words for the reader's own message. */
export function Field({ value, onChange, hint, id, onSend, style }: { value: string; onChange: (v: string) => void; hint: string; id?: string; onSend?: () => void; style?: StyleProp<ViewStyle> }) {
  const x = Math.min(useScale(), 2.4);
  return (
    <View style={[z.field, style]}>
      <TextInput testID={id} accessibilityLabel={hint} placeholder={hint} placeholderTextColor={c.soft} value={value} onChangeText={onChange} onSubmitEditing={onSend} allowFontScaling={false} style={[z.input, { fontSize: 17 * x, minHeight: 48 * Math.min(x, 1.5) }]} />
      {onSend ? <IconBtn icon="send" label="Send" id={id ? `${id}-send` : undefined} tone={value.trim() ? 'main' : 'quiet'} onPress={() => { if (value.trim()) onSend(); }} /> : null}
    </View>
  );
}
/** Shown where someone's words were before the reader hid them. */
export function HiddenNote({ id }: { id: NearId }) {
  const { s, act, last } = useStore();
  // Right after hiding, the change itself is on screen with Undo.
  if (!s.hidden.includes(id) || last?.where === 'people') return null;
  return <View style={z.undo}><T r="small" soft style={z.shrink}>{nameOf(id)} is hidden for you.</T><Btn small tone="bare" label="Show again" id={`show-${id}`} onPress={() => act('people', `${nameOf(id)} is back`, { hidden: s.hidden.filter((x) => x !== id) })} /></View>;
}

const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, grow: { flexGrow: 1, paddingBottom: 14 }, shrink: { flexShrink: 1, minWidth: 0 }, center: { textAlign: 'center' }, tight: { letterSpacing: -0.6, fontVariant: ['tabular-nums'] }, dim: { opacity: 0.65 }, faded: { opacity: 0.45 },
  btn: { minHeight: 54, borderRadius: 27, paddingHorizontal: 20, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, btnSmall: { minHeight: 46, borderRadius: 23, paddingHorizontal: 16, paddingVertical: 6 }, bare: { backgroundColor: c.clear, paddingHorizontal: 10 },
  icon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  pick: { maxWidth: '100%', minHeight: 46, borderRadius: 23, paddingHorizontal: 16, paddingVertical: 8, justifyContent: 'center' }, pickFull: { minHeight: 52, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pickIcon: { flexDirection: 'row', alignItems: 'center', gap: 8 }, radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: c.steelDeep, alignItems: 'center', justifyContent: 'center' }, radioOn: { borderColor: c.accent }, radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 4 }, switch: { width: 52, height: 32, borderRadius: 16, backgroundColor: c.steel, padding: 3, alignItems: 'flex-start' }, switchOn: { backgroundColor: c.accent, alignItems: 'flex-end' }, knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: c.white },
  mark: { alignItems: 'center', justifyContent: 'center' }, undo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }, undoText: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  tabs: { flexDirection: 'row', paddingTop: 6, paddingBottom: 12, paddingHorizontal: 4 }, tabsLine: { borderTopWidth: 1, borderTopColor: c.tint }, tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 52 }, tabPill: { width: 54, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tabNote: { position: 'absolute', left: 16, right: 16, bottom: '100%', marginBottom: 8, padding: 12, borderRadius: 20, backgroundColor: c.tintDeep, zIndex: 5 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 10 }, pad: { paddingHorizontal: 20 }, unpad: { marginHorizontal: -20 },
  pin: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10, gap: 8 }, pinBig: { gap: 10, paddingTop: 16 }, panel: { borderRadius: 26, padding: 18 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 27, borderWidth: 1.5, borderColor: c.tintDeep, backgroundColor: c.white, paddingRight: 4, paddingVertical: 2 }, input: { flex: 1, minWidth: 0, paddingHorizontal: 18, fontFamily: B4, color: c.ink, outlineWidth: 0 } as TextStyle,
});
