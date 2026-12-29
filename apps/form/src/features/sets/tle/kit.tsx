// The few controls the ten takes are made of. Every target is at least 44 high and everything grows with the text.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTextScale, useTypeStyle } from '../../../variants/a/theme';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import type { State } from './core';
import { enterMs, fade, gutter, large, palette, radius, short, target, type, type Role, type SkinId, z } from './tokens';

export const WEB = Platform.OS === 'web' && typeof window !== 'undefined';
export const Skin = createContext<{ id: SkinId; title: string }>({ id: 'standard', title: '' });
export const useColors = () => palette[useContext(Skin).id];
export const useRadius = () => radius[useContext(Skin).id];
/** Tells a page that frames the preview which version shows, on load and whenever its screen changes. */
export function useAnnounce(screen: string): void {
  const { title } = useContext(Skin);
  useEffect(() => { const later = setTimeout(() => { if (WEB && window.parent) window.parent.postMessage({ type: 'form-preview:screen', screen: title }, '*'); }, 0); return () => clearTimeout(later); }, [screen, title]);
}
/** The shared state with one step back. `where` says beside which thing the Undo belongs. */
export function useLog(start: State) {
  const [s, set] = useState(start);
  const act = useCallback((label: string | null, where: string, fn: (s: State) => State) => set((prev) => { const next = fn(prev); return { ...next, undo: label ? { label, where, prev: { ...prev, undo: null } } : null }; }), []);
  const undo = useCallback(() => set((prev) => prev.undo?.prev ?? prev), []);
  return { s, act, undo };
}
export type Act = ReturnType<typeof useLog>['act'];

/* ---- small layout helpers, so a screen reads as a layout ---- */
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start' };
export const wrap: ViewStyle = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' };
export const between: ViewStyle = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' };
export const center: ViewStyle = { alignItems: 'center', justifyContent: 'center' };
export const fill: ViewStyle = { flex: 1 };
/** Like `fill`, but never narrower than its words. */
export const grow: ViewStyle = { flexGrow: 1, flexShrink: 0, flexBasis: 'auto', maxWidth: '100%' };
export const shrink: ViewStyle = { flexShrink: 1 };
export const middle: TextStyle = { textAlign: 'center' };
export const gap = (n: number): ViewStyle => ({ gap: n });
export const pad = (v: number, h = v): ViewStyle => ({ paddingVertical: v, paddingHorizontal: h });
export const top = (n: number): ViewStyle => ({ marginTop: n });
export const bottom = (n: number): ViewStyle => ({ marginBottom: n });
export const box = (w: number, h = w): ViewStyle => ({ width: w, height: h });
export const high = (n: number): ViewStyle => ({ minHeight: n });
export const wide = (n: number): ViewStyle => ({ minWidth: n });
export const round = (n: number): ViewStyle => ({ borderRadius: n });
export const back = (color: string): ViewStyle => ({ backgroundColor: color });
export const edge = (color: string, n = 1.5): ViewStyle => ({ borderWidth: n, borderColor: color });
export const at = (p: { t?: number; r?: number; b?: number; l?: number }): ViewStyle => ({ position: 'absolute', top: p.t, right: p.r, bottom: p.b, left: p.l });
export const cover = StyleSheet.absoluteFill;
/** A finger that pulls sideways draws; up and down still scrolls. Without this a browser starts selecting words instead. */
export const drawable = WEB ? ({ touchAction: 'pan-y', userSelect: 'none', cursor: 'pointer' } as object) : null;

export function useScale(): { scale: number; own: boolean; big: boolean } {
  const { fontScale } = useTextScale(), { noNativeScaling: own } = useTypeStyle('body');
  return { scale: own ? fontScale : 1, own, big: fontScale >= large };
}
/** Things side by side. At large text they go onto a second line instead of squeezing their words. */
export function useSide(): { line: StyleProp<ViewStyle>; item: ViewStyle } {
  const { big } = useScale(); return { line: [big ? wrap : row, gap(8)], item: big ? grow : fill };
}
/** A small phone, where the pictures give way to the words. */
export const useShort = (): boolean => useWindowDimensions().height < short;
const DISPLAY: readonly Role[] = ['title', 'number', 'say'];
function useSized(as: Role): TextStyle {
  const { id } = useContext(Skin), { scale } = useScale(), small = useShort() && as === 'say' ? 0.9 : 1, by = (DISPLAY.includes(as) ? Math.min(scale, large) : scale) * small, spec = type[id][as];
  return { fontFamily: spec.fontFamily, fontSize: spec.fontSize * by, lineHeight: spec.lineHeight * by };
}
export type Tone = 'ink' | 'soft' | 'accent' | 'onAccent' | 'careInk';
export function T({ as = 'body', tone = 'ink', style, children, lines, live, onPress }: { as?: Role; tone?: Tone; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; live?: boolean; onPress?: () => void }) {
  const c = useColors(), { own } = useScale(), sized = useSized(as);
  return <Text accessibilityRole={as === 'title' ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} numberOfLines={lines} allowFontScaling={!own} onPress={onPress} style={[sized, { color: c[tone] }, style]}>{children}</Text>;
}
export function Press({ label, hint, onPress, style, down, children, role = 'button', on, open, off, testID }: { label: string; hint?: string; onPress: () => void; style?: StyleProp<ViewStyle>; /** Fill while pressed; without it the thing fades a little. */ down?: string; children: ReactNode; role?: 'button' | 'radio' | 'checkbox' | 'tab'; on?: boolean; open?: boolean; off?: boolean; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={off} onPress={onPress}
      accessibilityState={{ disabled: !!off, ...(role === 'button' ? {} : role === 'tab' ? { selected: !!on } : { checked: !!on }), ...(open === undefined ? {} : { expanded: open }) }}
      style={({ pressed }) => [k.press, style, pressed && (down ? back(down) : k.pressed), off && k.off]}>{children}</Pressable>
  );
}
export function Btn({ label, icon, kind = 'main', onPress, style, off, a11y, testID }: { label: string; icon?: IconName; kind?: 'main' | 'soft' | 'line' | 'field'; onPress: () => void; style?: StyleProp<ViewStyle>; off?: boolean; a11y?: string; testID?: string }) {
  const c = useColors(), r = useRadius(), look = { main: [c.accent, c.accentDown], soft: [c.tint, c.tintDown], line: [c.none, c.quietDown], field: [c.field, c.quietDown] }[kind], tone: Tone = kind === 'main' ? 'onAccent' : 'ink';
  return (
    <Press testID={testID} label={a11y ?? label} onPress={onPress} off={off} down={look[1]} style={[row, center, gap(8), pad(10, 16), high(52), round(r.control), back(look[0]), kind === 'line' && edge(c.edge), k.within, style]}>
      {icon ? <Icon name={icon} size={18} color={c[tone]} /> : null}<T as="label" tone={tone} style={[middle, shrink]}>{label}</T>
    </Press>
  );
}
/** A word you can tap. No box, but the target is as large as a button's. */
export function Link({ label, icon, after, tone = 'accent', onPress, a11y, open, style, testID }: { label: string; icon?: IconName; after?: IconName; tone?: Tone; onPress: () => void; a11y?: string; open?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const c = useColors();
  return (
    <Press testID={testID} label={a11y ?? label} onPress={onPress} open={open} style={[row, gap(7), wide(44), style]}>
      {icon ? <Icon name={icon} size={18} color={c[tone]} /> : null}<T as="label" tone={tone} style={shrink}>{label}</T>{after ? <Icon name={after} size={18} color={c.soft} /> : null}
    </Press>
  );
}
export function IconBtn({ name, label, onPress, tone = 'ink', style, testID }: { name: IconName; label: string; onPress: () => void; tone?: Tone; style?: StyleProp<ViewStyle>; testID?: string }) {
  const c = useColors();
  return <Press testID={testID} label={label} onPress={onPress} style={[center, box(target), style]}><Icon name={name} size={24} color={c[tone]} /></Press>;
}
/** One choice out of a few, side by side. The chosen one is filled and says so. */
export function Pick<V extends string | number>({ label, options, value, onPick, style, itemStyle }: { label: string; options: readonly { id: V; name: string }[]; value: V | null; onPick: (v: V) => void; style?: StyleProp<ViewStyle>; itemStyle?: StyleProp<ViewStyle> }) {
  const c = useColors(), r = useRadius(), { big } = useScale();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[wrap, gap(8), style]}>
      {options.map((o) => <Press key={String(o.id)} role="radio" label={o.name} on={o.id === value} onPress={() => onPick(o.id)} style={[center, pad(9, 15), wide(48), high(target), round(r.control), back(o.id === value ? c.accent : c.quiet), k.within, itemStyle, big && !!itemStyle && grow]}><T as="label" tone={o.id === value ? 'onAccent' : 'ink'} style={middle}>{o.name}</T></Press>)}
    </View>
  );
}
/** Several out of a few. */
export function Many<V extends string>({ label, options, value, onChange, style }: { label: string; options: readonly { id: V; name: string }[]; value: readonly V[]; onChange: (v: V[]) => void; style?: StyleProp<ViewStyle> }) {
  const c = useColors(), r = useRadius();
  return (
    <View accessibilityLabel={label} style={[wrap, gap(8), style]}>
      {options.map((o) => { const on = value.includes(o.id); return (
        <Press key={o.id} role="checkbox" label={o.name} on={on} onPress={() => onChange(on ? value.filter((v) => v !== o.id) : [...value, o.id])} style={[row, gap(6), pad(9, 13), high(target), round(r.control), back(on ? c.tint : c.none), edge(on ? c.accent : c.line), k.within]}>
          {on ? <Icon name="check" size={16} color={c.accent} /> : null}<T as="label">{o.name}</T>
        </Press>
      ); })}
    </View>
  );
}
/** Less and more, with the value between them. */
export function Step({ label, value, onLess, onMore, style, as = 'strong' }: { label: string; value: string; onLess: () => void; onMore: () => void; style?: StyleProp<ViewStyle>; as?: Role }) {
  const c = useColors(), r = useRadius(), side = [center, box(target), round(r.control), back(c.quiet)];
  return (
    <View style={[between, gap(8), style]}>
      <Press label={`${label}: less`} onPress={onLess} down={c.quietDown} style={side}><Icon name="minus" size={20} color={c.ink} /></Press>
      <T as={as} live style={[middle, fill]}>{value}</T>
      <Press label={`${label}: more`} onPress={onMore} down={c.quietDown} style={side}><Icon name="plus" size={20} color={c.ink} /></Press>
    </View>
  );
}
export function Field({ as = 'body', style, inputRef, bare, ...props }: TextInputProps & { as?: Role; inputRef?: Ref<TextInput>; /** No box: words straight on the page. */ bare?: boolean }) {
  const c = useColors(), r = useRadius(), { own } = useScale(), sized = useSized(as);
  return <TextInput ref={inputRef} placeholderTextColor={c.soft} allowFontScaling={!own} {...props} style={[sized, { color: c.ink }, bare ? pad(6, 0) : [pad(12, 14), high(target), round(r.control), back(c.field), edge(c.edge, 1)], WEB && ({ outlineColor: bare ? 'transparent' : c.accent } as object), style]} />;
}
/** New things arrive with one short rise, then stay still. With reduced motion they are simply there. */
export function Rise({ children, style, from = 12, id }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; /** Change this to play the arrival again. */ id?: string }) {
  const still = useReduceMotion(), v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => { if (still) { v.setValue(1); return; } v.setValue(0); Animated.timing(v, { toValue: 1, duration: enterMs, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start(); }, [v, still, id]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}
/** A page: paper to every edge, a scrolling middle and, where there is one, a foot that never moves. */
export function Page({ children, head, foot, onTop, style, scrollRef }: { children: ReactNode; head?: ReactNode; foot?: ReactNode; /** Lies over everything, such as a panel. */ onTop?: ReactNode; style?: StyleProp<ViewStyle>; scrollRef?: Ref<ScrollView> }) {
  const c = useColors(), safe = useSafeAreaInsets();
  return (
    <View style={[fill, back(c.paper)]}>
      <View style={{ height: safe.top }} />
      {head}
      <ScrollView ref={scrollRef} style={fill} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[pad(8, gutter), bottom(20), style]}>{children}</ScrollView>
      {foot}
      {foot ? <View style={{ height: safe.bottom * 0.5 }} /> : null}
      {onTop}
    </View>
  );
}
/** A panel from the foot of the screen. Tapping beside it closes it. */
export function Panel({ children, onClose, label, style }: { children: ReactNode; onClose: () => void; label: string; style?: StyleProp<ViewStyle> }) {
  const c = useColors(), r = useRadius(), safe = useSafeAreaInsets();
  return (
    <View style={[cover, k.end]} accessibilityViewIsModal>
      <Pressable accessibilityLabel={`Close ${label}`} accessibilityRole="button" onPress={onClose} style={[cover, back(c.scrim)]} />
      <Rise from={60} style={[back(c.paper), k.tall, { borderTopLeftRadius: r.sheet, borderTopRightRadius: r.sheet, paddingBottom: safe.bottom * 0.6 }]}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[pad(18, gutter), gap(14), style]}>{children}</ScrollView>
      </Rise>
    </View>
  );
}
export type TabId = 'Today' | 'Plan' | 'Coach' | 'Progress';
const TABS: readonly { id: TabId; icon: IconName }[] = [{ id: 'Today', icon: 'house' }, { id: 'Plan', icon: 'calendar' }, { id: 'Coach', icon: 'message-square' }, { id: 'Progress', icon: 'activity' }];
/** Form's own tab bar. A tab this preview does not hold says so instead of doing nothing. */
export function Tabs({ now, onTab, add }: { now: TabId; onTab?: Partial<Record<TabId, () => void>>; add?: { label: string; onPress: () => void; open: boolean } }) {
  const c = useColors(), { scale, own } = useScale(), [said, say] = useState('');
  useEffect(() => { if (!said) return undefined; const t = setTimeout(() => say(''), 2200); return () => clearTimeout(t); }, [said]);
  const tab = (t: (typeof TABS)[number]) => (
    <Press key={t.id} role="tab" on={t.id === now} label={t.id} onPress={() => { if (t.id === now) return; const go = onTab?.[t.id]; if (go) go(); else say(`${t.id} isn’t part of this preview.`); }} style={[center, fill, gap(2), high(54)]}>
      <Icon name={t.icon} size={23} color={t.id === now ? c.accent : c.soft} />
      <Text allowFontScaling={false} style={[{ color: t.id === now ? c.accent : c.soft, fontFamily: type.standard.smallStrong.fontFamily, fontSize: z.s13 * (own ? Math.min(scale, 1.15) : 1) }]}>{t.id}</Text>
    </Press>
  );
  return (
    <View style={[back(c.paper), { borderTopWidth: z.s1, borderTopColor: c.line }]}>
      {said ? <View style={[center, pad(8, gutter), back(c.quiet)]}><T as="small" live>{said}</T></View> : null}
      <View accessibilityRole="tablist" style={[row, pad(4, 10)]}>
        {TABS.slice(0, 2).map(tab)}
        {add ? <Press label={add.label} open={add.open} onPress={add.onPress} down={c.accentDown} style={[center, box(54), round(18), back(c.accent)]}><Icon name={add.open ? 'x' : 'plus'} size={26} color={c.onAccent} /></Press> : null}
        {TABS.slice(2).map(tab)}
      </View>
    </View>
  );
}
/** What just happened, where it happened, with Undo beside it. */
export function Done({ text, onUndo, style }: { text: string; onUndo?: () => void; style?: StyleProp<ViewStyle> }) {
  return <Rise style={[between, gap(12), style]}><T as="smallStrong" live style={shrink}>{text}</T>{onUndo ? <Link label="Undo" icon="undo-2" onPress={onUndo} /> : null}</Rise>;
}
/** Pain leads to a person, never to a change in the plan. */
export function SeeSomeone({ where, style }: { where: string; style?: StyleProp<ViewStyle> }) {
  const c = useColors(), r = useRadius();
  return (
    <View style={[pad(16, 18), gap(6), round(r.panel), back(c.care), style]}>
      <T as="strong" tone="careInk">Please see someone about the pain{where ? ` in your ${where}` : ''}</T>
      <T as="small">Form won’t plan around pain, so nothing in your plan has changed. A doctor or physiotherapist can look at it before you train that part again. If it is severe, came on suddenly, or you feel numb or weak, get medical help now.</T>
    </View>
  );
}
const k = StyleSheet.create({
  press: { minHeight: z.s44, justifyContent: 'center' }, within: { maxWidth: '100%' }, pressed: { opacity: fade.pressed }, off: { opacity: fade.off }, end: { justifyContent: 'flex-end' }, tall: { maxHeight: z.p86 },
});
