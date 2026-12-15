import React, { createContext, useContext, useId, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Journey, Tab } from '../model';
import type { JourneyPort } from '../port';
import { Fade } from '../shared/Fade';
import { Icon, type SymbolName } from './Icon';
import { color, measures, ramp, s, type } from './tokens';

export const Layout = createContext({ width: measures.phone, large: false, scale: 1 });
export const useLayout = () => useContext(Layout);

export function T({ kind = 'body', style, ...props }: TextProps & { kind?: keyof typeof type }) {
  const { scale } = useLayout();
  const face = type[kind];
  const larger = scale > 1 ? { fontSize: face.fontSize * scale, lineHeight: face.lineHeight * scale } : null;
  return <Text dynamicTypeRamp={ramp[kind]} style={[face, larger, style]} {...props} />;
}

export function Brand() {
  return <View style={s.brand}>
    <T kind="sub">Form</T>
    <Icon name="mark" size={18} tint={color.action} />
  </View>;
}

export function Page({ children, tab, id }: { children: ReactNode; tab?: boolean; id: string }) {
  const insets = useSafeAreaInsets();
  return <ScrollView testID={id} style={[s.scroll, { marginTop: insets.top }]}
    contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled"
    contentContainerStyle={[s.page, { paddingBottom: tab ? measures.fade : Math.max(12, insets.bottom) }]}>
    {children}
  </ScrollView>;
}

export function pending(data: JourneyPort) {
  if (data.locked && data.problem) return 'Resolve the pending change before continuing.';
  if (data.busy || data.locked) return 'Waiting for confirmation.';
}

type ActionProps = {
  label: string; onPress: () => void; icon?: SymbolName;
  kind?: 'primary' | 'secondary' | 'link' | 'chip';
  reason?: string; testID?: string; hint?: string; style?: StyleProp<ViewStyle>;
};

export function Action({ label, onPress, icon, kind = 'primary', reason, hint, testID, style }: ActionProps) {
  const reasonId = useId();
  const primary = kind === 'primary';
  const tint = reason ? color.muted : primary ? color.surface : color.action;
  return <View style={style}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={reason || hint}
      accessibilityState={{ disabled: !!reason }} disabled={Platform.OS !== 'web' && !!reason} testID={testID}
      {...(Platform.OS === 'web' && reason ? { 'aria-describedby': reasonId, tabIndex: 0 as const } : {})}
      onPress={() => { if (!reason) onPress(); }}
      style={({ pressed }) => [s.button, s[kind], !!reason && s.disabled, pressed && !reason && (primary ? s.primaryPressed : s.pressed)]}>
      {icon && <Icon name={icon} size={primary ? 20 : 18} tint={tint} />}
      <T kind={primary ? 'action' : kind === 'chip' ? 'small' : 'label'} style={[s.shrink, s.centered, { color: tint }]}>{label}</T>
    </Pressable>
    {!!reason && <T kind="caption" nativeID={reasonId} style={s.why}>{reason}</T>}
  </View>;
}

export function CircleButton({ label, onPress, icon, reason }: Pick<ActionProps, 'label' | 'onPress' | 'reason'> & { icon: SymbolName }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!reason }}
    accessibilityHint={reason} disabled={Platform.OS !== 'web' && !!reason} onPress={() => { if (!reason) onPress(); }}
    style={({ pressed }) => [s.circle, !!reason && s.disabled, pressed && !reason && s.pressed]}>
    <Icon name={icon} tint={reason ? color.muted : color.ink} />
  </Pressable>;
}

const tabs = [
  ['today', 'Today'], ['plan', 'Plan'], ['progress', 'Progress'], ['coach', 'Coach'],
] as const satisfies ReadonlyArray<readonly [Tab, string]>;

export function Tabs({ j }: { j: Journey }) {
  const insets = useSafeAreaInsets();
  const { large } = useLayout();
  return <View>
    <Fade tint={color.surface} height={measures.fade} />
    <View testID="tabs" accessibilityRole="tablist" style={[s.nav, large && s.navLarge, { marginBottom: Math.max(12, insets.bottom) }]}>
      {tabs.map(([tab, label]) => {
        const active = j.tab === tab;
        return <Pressable key={tab} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }}
          onPress={() => j.select(tab)} style={({ pressed }) => [s.navTab, large && s.navTabLarge, active && s.tint, pressed && s.pressed]}>
          <Icon name={tab} size={24} tint={active ? color.action : color.muted} />
          <T kind="tab" style={[s.centered, active ? s.accent : s.muted]}>{label}</T>
        </Pressable>;
      })}
    </View>
  </View>;
}
