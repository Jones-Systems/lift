import React from 'react';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type Glyph } from '../shared/Icon';
import { useForm, type Screen as Name } from './store';
import { border, fade, fixed, round, size, space, type, wordmark } from './tokens';
import { cast, tabular, useLight, wash, type Experience, type Light } from './theme';

export type Kind = keyof typeof type;
const HEADS: Kind[] = ['hero', 'title', 'head'], NUMBERS: Kind[] = ['giant', 'big', 'clock', 'number'], STRONG: Kind[] = ['label', 'button', 'tab'];
/** All text. The light picks the lettering, the kind picks the size. */
export function T({ kind = 'body', color, soft, center, style, children, ...rest }: TextProps & { kind?: Kind; color?: string; soft?: boolean; center?: boolean; style?: StyleProp<TextStyle> }) {
  const light = useLight(), { s } = useForm(), { fontSize, lineHeight } = type[kind], k = s.large ? fontSize > 50 || kind === 'tab' ? 1.05 : fontSize > 30 ? 1.14 : 1.22 : 1, cool = light.id === 'clinical';
  const family = HEADS.includes(kind) ? light.font.head : NUMBERS.includes(kind) ? light.font.number : STRONG.includes(kind) ? light.font.strong : light.font.text;
  return <Text {...rest} accessibilityRole={rest.accessibilityRole ?? (kind === 'hero' || kind === 'title' ? 'header' : undefined)}
    style={[{ fontFamily: family, fontSize: fontSize * k, lineHeight: lineHeight * k, color: color ?? (soft ? light.soft : light.ink), letterSpacing: cool && fontSize > 24 ? -fontSize * 0.022 : fontSize > 30 ? -0.5 : 0, textAlign: center ? 'center' : undefined }, NUMBERS.includes(kind) && tabular, style]}>{children}</Text>;
}
/** The same thing said in each light. */
export const useSay = () => { const { id } = useLight(); return <A,>(warm: A, cool: A): A => id === 'friendly' ? warm : cool; };

export function Press({ onPress, label, hint, selected, expanded, disabled, style, children, testID, role = 'button' }: { onPress: () => void; label?: string; hint?: string; selected?: boolean; /** Opens something where it stands. */ expanded?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; children: React.ReactNode; testID?: string; role?: 'button' | 'tab' | 'radio' | 'link' | 'switch' }) {
  const warm = useLight().id === 'friendly';
  return <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} aria-disabled={disabled} aria-expanded={expanded} {...(role === 'radio' || role === 'switch' ? { 'aria-checked': !!selected } : role === 'tab' ? { 'aria-selected': !!selected } : selected === undefined ? {} : { 'aria-pressed': selected, accessibilityState: { selected } })} onPress={onPress}
    style={({ pressed }) => [{ minHeight: size.touch, minWidth: size.touch }, Platform.OS === 'web' && { transition: `transform ${warm ? 260 : 90}ms ${warm ? 'cubic-bezier(.3,1.7,.5,1)' : 'ease-out'}`, cursor: 'pointer' } as never, style, pressed && { transform: [{ scale: warm ? 0.96 : 0.985 }] }, disabled && { opacity: fade.off }]}>{children}</Pressable>;
}
export function Button({ label, onPress, tone = 'main', icon, style, testID }: { label: string; onPress: () => void; tone?: 'main' | 'soft' | 'bare' | 'signal'; icon?: Glyph; style?: StyleProp<ViewStyle>; testID?: string }) {
  const l = useLight(), ink = tone === 'main' ? l.onAction : tone === 'signal' ? l.onSignal : tone === 'soft' ? l.onActionSoft : l.action;
  return <Press testID={testID} label={label} onPress={onPress} style={[{ minHeight: size.control, borderRadius: l.round.button, paddingHorizontal: space.wide, paddingVertical: space.medium, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.cosy, backgroundColor: tone === 'main' ? l.action : tone === 'signal' ? l.signal : 'transparent' }, tone === 'soft' && quiet(l), style]}>
    {icon && <Icon name={icon} color={ink} size={20} />}<T kind="button" color={ink} center style={{ flexShrink: 1 }}>{label}</T>
  </Press>;
}
/** The ground of a quiet control. Steel on steel would disappear, so Clinical by day sets it in white with a fine edge. */
export const quiet = (l: Light): ViewStyle => l.id === 'clinical' && !l.night ? { backgroundColor: l.plate, boxShadow: `inset 0 0 0 1px ${l.edge}` } : { backgroundColor: l.actionSoft };
/** Puts the keyboard and the screen reader where something new begins. */
export const focusOn = (id: string) => { if (Platform.OS === 'web') requestAnimationFrame(() => (document.getElementById(id) ?? document.querySelector<HTMLElement>(`[data-testid="${id}"]`))?.focus({ preventScroll: true })); };
export function Plate({ children, style, tone = 'plate', pad = 18 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'plate' | 'tint' | 'well' | 'stage'; pad?: number }) {
  const l = useLight();
  return <View style={[{ borderRadius: l.round.plate, padding: pad }, tone === 'stage' ? wash(l.stage) : { backgroundColor: l[tone] }, tone !== 'well' && cast(l.shadow), style]}>{children}</View>;
}
export function Round({ icon, label, onPress, expanded, tone = 'soft', size: side = size.touch }: { icon: Glyph; label: string; onPress: () => void; expanded?: boolean; tone?: 'soft' | 'plate' | 'main'; size?: number }) {
  const l = useLight();
  return <Press label={label} expanded={expanded} onPress={onPress} style={{ width: side, height: side, borderRadius: l.id === 'friendly' ? side / 2 : round.medium, alignItems: 'center', justifyContent: 'center', backgroundColor: tone === 'main' ? l.action : tone === 'plate' ? l.plate : l.actionSoft }}><Icon name={icon} color={tone === 'main' ? l.onAction : l.onActionSoft} size={22} /></Press>;
}

/** The one switch between the two lights. It sits in the same place on every screen. */
export function LightSwitch() {
  const { s, act } = useForm(), l = useLight(), narrow = useWindowDimensions().width < 350;
  const side = (as: Experience, word: string) => { const on = s.as === as; return <Press key={as} role="radio" selected={on} label={`${word} experience`} onPress={() => act({ do: 'as', as })} testID={`light-${as}`}
    style={{ minHeight: size.segment, minWidth: 0, paddingHorizontal: narrow ? space.small : space.medium, justifyContent: 'center', borderRadius: round.large, backgroundColor: on ? l.night ? l.actionSoft : l.plate : 'transparent', ...(on ? cast(fixed.liftShadow) : {}) }}><T kind="note" color={on ? l.ink : l.soft}>{word}</T></Press>; };
  return <View accessibilityRole="radiogroup" accessibilityLabel="Experience" style={{ flexDirection: 'row', borderRadius: round.touch, padding: space.hair, backgroundColor: l.id === 'friendly' ? 'rgba(255,214,130,0.42)' : l.well }}>{side('friendly', 'Friendly')}{side('clinical', 'Clinical')}</View>;
}

const TABS: { to: Name; label: string; icon: Glyph }[] = [{ to: 'today', label: 'Today', icon: 'day' }, { to: 'confirm', label: 'Workout', icon: 'weight' }, { to: 'progress', label: 'Progress', icon: 'chart' }, { to: 'plan', label: 'Plan', icon: 'list' }, { to: 'settings', label: 'Settings', icon: 'options' }];
export function Tabs() {
  const { s, act } = useForm(), l = useLight(), inset = useSafeAreaInsets();
  return <View accessibilityRole="tablist" style={[{ flexDirection: 'row', paddingHorizontal: space.snug, paddingTop: space.snug, paddingBottom: Math.max(8, inset.bottom), backgroundColor: l.plate, borderTopLeftRadius: l.round.plate, borderTopRightRadius: l.round.plate }, cast(l.night ? '0 -8px 24px rgba(0,0,0,0.25)' : '0 -6px 24px rgba(40,60,80,0.08)')]}>
    {TABS.map(({ to, label, icon }) => { const on = s.screen === to || (to === 'progress' && s.screen === 'history'); return <Press key={to} role="tab" selected={on} label={label} testID={`tab-${to}`} onPress={() => act({ do: 'go', screen: to === 'confirm' && s.live && !s.live.pausedAt ? 'set' : to })} style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: space.hair, paddingVertical: space.tight }}>
      <View style={{ paddingHorizontal: space.large, paddingVertical: space.tight, borderRadius: round.medium, backgroundColor: on ? l.actionSoft : 'transparent' }}><Icon name={icon} color={on ? l.onActionSoft : l.soft} size={22} /></View>
      <T kind="tab" color={on ? l.onActionSoft : l.soft} numberOfLines={1} style={{ fontFamily: on ? l.font.bold : l.font.strong }}>{label}</T></Press>; })}
  </View>;
}
/** The frame every screen shares: title and switch on top, the screen, then what it asks for at the bottom. */
export function Screen({ title, back, children, foot, tabs = true, scroll = true, right }: { title?: string; back?: () => void; children: React.ReactNode; foot?: React.ReactNode; tabs?: boolean; scroll?: boolean; right?: React.ReactNode }) {
  const l = useLight(), inset = useSafeAreaInsets(), { s } = useForm(), narrow = useWindowDimensions().width < 350;
  return <View style={[{ flex: 1 }, wash(l.page, l.pageFlat)]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.cosy, paddingHorizontal: space.page, paddingTop: Math.max(10, inset.top), paddingBottom: space.small }}>
      {back && <Round icon="back" label="Back" onPress={back} tone="plate" />}
      <View nativeID="h1-title" tabIndex={-1} style={{ flex: 1 }}>{title ? <T accessibilityRole="header" kind={s.large && (title.length > 9 || back && narrow) ? 'label' : 'head'} numberOfLines={2}>{title}</T> : <T kind="title" accessibilityLabel="Form" style={{ ...wordmark }}>form</T>}</View>
      {right}<LightSwitch />
    </View>
    {scroll ? <ScrollView key={s.screen} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space.page, paddingTop: space.tight, paddingBottom: space.huge, gap: space.large }} showsVerticalScrollIndicator={false}>{children}</ScrollView> : <View style={{ flex: 1, paddingHorizontal: space.page }}>{children}</View>}
    {foot && <View style={{ paddingHorizontal: space.page, paddingTop: space.small, paddingBottom: tabs ? 10 : Math.max(16, inset.bottom) }}>{foot}</View>}
    {tabs && <Tabs />}
  </View>;
}
