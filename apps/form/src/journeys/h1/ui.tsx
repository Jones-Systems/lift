import React from 'react';
import { Platform, Pressable, ScrollView, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type Glyph } from '../shared/Icon';
import { useForm, type Screen as Name } from './store';
import { cast, tabular, useLight, wash, type Experience } from './theme';

type Kind = 'hero' | 'title' | 'head' | 'body' | 'label' | 'note' | 'number' | 'giant';
const SIZE: Record<Kind, [number, number]> = { giant: [76, 78], hero: [36, 39], title: [27, 31], number: [32, 36], head: [20, 25], body: [17, 24], label: [16, 21], note: [15, 20] };
/** All text. The light picks the lettering, the kind picks the size. */
export function T({ kind = 'body', color, soft, center, style, children, ...rest }: TextProps & { kind?: Kind; color?: string; soft?: boolean; center?: boolean; style?: StyleProp<TextStyle> }) {
  const light = useLight(), { s } = useForm(), k = s.large ? (kind === 'giant' ? 1.05 : 1.22) : 1, [size, line] = SIZE[kind], cool = light.id === 'clinical';
  const family = kind === 'hero' || kind === 'title' || kind === 'head' ? light.font.head : kind === 'number' || kind === 'giant' ? light.font.number : kind === 'label' ? light.font.strong : light.font.text;
  return <Text {...rest} accessibilityRole={rest.accessibilityRole ?? (kind === 'hero' || kind === 'title' ? 'header' : undefined)}
    style={[{ fontFamily: family, fontSize: size * k, lineHeight: line * k, color: color ?? (soft ? light.soft : light.ink), letterSpacing: cool && size > 24 ? -size * 0.022 : size > 30 ? -0.5 : 0, textAlign: center ? 'center' : undefined }, (kind === 'number' || kind === 'giant') && tabular, style]}>{children}</Text>;
}
/** The same thing said in each light. */
export const useSay = () => { const { id } = useLight(); return <A,>(warm: A, cool: A): A => id === 'friendly' ? warm : cool; };

export function Press({ onPress, label, hint, selected, disabled, style, children, testID, role = 'button' }: { onPress: () => void; label?: string; hint?: string; selected?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; children: React.ReactNode; testID?: string; role?: 'button' | 'tab' | 'radio' | 'link' | 'switch' }) {
  const warm = useLight().id === 'friendly';
  return <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} accessibilityState={{ selected, disabled, ...(role === 'radio' || role === 'switch' ? { checked: selected } : {}) }} onPress={onPress}
    style={({ pressed }) => [{ minHeight: 48, minWidth: 48 }, Platform.OS === 'web' && { transition: `transform ${warm ? 260 : 90}ms ${warm ? 'cubic-bezier(.3,1.7,.5,1)' : 'ease-out'}`, cursor: 'pointer' } as never, style, pressed && { transform: [{ scale: warm ? 0.96 : 0.985 }] }, disabled && { opacity: 0.5 }]}>{children}</Pressable>;
}
export function Button({ label, onPress, tone = 'main', icon, style, testID }: { label: string; onPress: () => void; tone?: 'main' | 'soft' | 'bare' | 'signal'; icon?: Glyph; style?: StyleProp<ViewStyle>; testID?: string }) {
  const l = useLight(), ink = tone === 'main' ? l.onAction : tone === 'signal' ? l.onSignal : tone === 'soft' ? l.onActionSoft : l.action;
  return <Press testID={testID} label={label} onPress={onPress} style={[{ minHeight: 56, borderRadius: l.round.button, paddingHorizontal: 22, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: tone === 'main' ? l.action : tone === 'signal' ? l.signal : tone === 'soft' ? l.actionSoft : 'transparent' }, style]}>
    {icon && <Icon name={icon} color={ink} size={20} />}<T kind="label" color={ink} center style={{ fontSize: 18, flexShrink: 1 }}>{label}</T>
  </Press>;
}
export function Plate({ children, style, tone = 'plate', pad = 18 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'plate' | 'tint' | 'well' | 'stage'; pad?: number }) {
  const l = useLight();
  return <View style={[{ borderRadius: l.round.plate, padding: pad }, tone === 'stage' ? wash(l.stage) : { backgroundColor: l[tone] }, tone !== 'well' && cast(l.shadow), style]}>{children}</View>;
}
export function Round({ icon, label, onPress, tone = 'soft', size = 48 }: { icon: Glyph; label: string; onPress: () => void; tone?: 'soft' | 'plate' | 'main'; size?: number }) {
  const l = useLight();
  return <Press label={label} onPress={onPress} style={{ width: size, height: size, borderRadius: l.id === 'friendly' ? size / 2 : 16, alignItems: 'center', justifyContent: 'center', backgroundColor: tone === 'main' ? l.action : tone === 'plate' ? l.plate : l.actionSoft }}><Icon name={icon} color={tone === 'main' ? l.onAction : l.onActionSoft} size={22} /></Press>;
}

/** The one switch between the two lights. It sits in the same place on every screen. */
export function LightSwitch() {
  const { s, act } = useForm(), l = useLight();
  const side = (as: Experience, word: string) => { const on = s.as === as; return <Press key={as} role="radio" selected={on} label={`${word} experience`} onPress={() => act({ do: 'as', as })} testID={`light-${as}`}
    style={{ minHeight: 44, minWidth: 0, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 22, backgroundColor: on ? l.plate : 'transparent', ...(on ? cast('0 1px 4px rgba(20,40,60,0.16)') : {}) }}><T kind="label" color={on ? l.ink : l.soft} style={{ fontSize: 15, lineHeight: 20 }}>{word}</T></Press>; };
  return <View accessibilityRole="radiogroup" accessibilityLabel="Experience" style={{ flexDirection: 'row', borderRadius: 24, padding: 2, backgroundColor: l.id === 'friendly' ? 'rgba(255,214,130,0.42)' : l.well }}>{side('friendly', 'Friendly')}{side('clinical', 'Clinical')}</View>;
}

const TABS: { to: Name; label: string; icon: Glyph }[] = [{ to: 'today', label: 'Today', icon: 'day' }, { to: 'confirm', label: 'Workout', icon: 'weight' }, { to: 'progress', label: 'Progress', icon: 'chart' }, { to: 'plan', label: 'Plan', icon: 'list' }, { to: 'settings', label: 'Settings', icon: 'options' }];
export function Tabs() {
  const { s, act } = useForm(), l = useLight(), inset = useSafeAreaInsets();
  return <View accessibilityRole="tablist" style={[{ flexDirection: 'row', paddingHorizontal: 6, paddingTop: 6, paddingBottom: Math.max(8, inset.bottom), backgroundColor: l.plate, borderTopLeftRadius: l.round.plate, borderTopRightRadius: l.round.plate }, cast(l.night ? '0 -8px 24px rgba(0,0,0,0.25)' : '0 -6px 24px rgba(40,60,80,0.08)')]}>
    {TABS.map(({ to, label, icon }) => { const on = s.screen === to || (to === 'progress' && s.screen === 'history'); return <Press key={to} role="tab" selected={on} label={label} testID={`tab-${to}`} onPress={() => act({ do: 'go', screen: to === 'confirm' && s.live && !s.live.pausedAt ? 'set' : to })} style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 5 }}>
      <View style={{ paddingHorizontal: 14, paddingVertical: 4, borderRadius: 16, backgroundColor: on ? l.actionSoft : 'transparent' }}><Icon name={icon} color={on ? l.onActionSoft : l.soft} size={22} /></View>
      <T kind="note" color={on ? l.onActionSoft : l.soft} numberOfLines={1} style={{ fontFamily: on ? l.font.bold : l.font.strong, fontSize: 13, lineHeight: 17 }}>{label}</T></Press>; })}
  </View>;
}
/** The frame every screen shares: title and switch on top, the screen, then what it asks for at the bottom. */
export function Screen({ title, back, children, foot, tabs = true, scroll = true, right }: { title?: string; back?: () => void; children: React.ReactNode; foot?: React.ReactNode; tabs?: boolean; scroll?: boolean; right?: React.ReactNode }) {
  const l = useLight(), inset = useSafeAreaInsets(), { s } = useForm();
  return <View style={[{ flex: 1 }, wash(l.page, l.pageFlat)]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: Math.max(10, inset.top), paddingBottom: 8 }}>
      {back && <Round icon="back" label="Back" onPress={back} tone="plate" />}
      <View style={{ flex: 1 }}>{title ? <T kind="head" numberOfLines={1}>{title}</T> : <T kind="title" accessibilityLabel="Form" style={{ fontFamily: 'Bricolage700', letterSpacing: -0.6 }}>form</T>}</View>
      {right}<LightSwitch />
    </View>
    {scroll ? <ScrollView key={s.screen} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 28, gap: 14 }} showsVerticalScrollIndicator={false}>{children}</ScrollView> : <View style={{ flex: 1, paddingHorizontal: 16 }}>{children}</View>}
    {foot && <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: tabs ? 10 : Math.max(16, inset.bottom) }}>{foot}</View>}
    {tabs && <Tabs />}
  </View>;
}
