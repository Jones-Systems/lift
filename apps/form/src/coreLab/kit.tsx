import { tokens as v3 } from '../features/shared/editions.tokens';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { Icon } from '../features/shared/icons';
import type { Theme } from './contract';

const sizes = {
  display: { fontSize: v3.typeSize.pt36, lineHeight: v3.leading.pt40, letterSpacing: v3.tracking.tight125 },
  title: { fontSize: v3.typeSize.pt24, lineHeight: v3.leading.pt29, letterSpacing: v3.tracking.tight55 },
  body: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23 },
  strong: { fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt24 },
  caption: { fontSize: v3.typeSize.pt15, lineHeight: v3.leading.pt20 },
} as const;

export function Type({ theme, children, role = 'body', color, style }: {
  theme: Theme; children: ReactNode; role?: keyof typeof sizes; color?: string; style?: StyleProp<TextStyle>;
}) {
  const heading = role === 'display' || role === 'title';
  const fontFamily = heading ? theme.display : role === 'strong' ? theme.bold : theme.body;
  return (
    <Text accessibilityRole={heading ? 'header' : undefined}
      style={[sizes[role], { color: color ?? theme.ink, fontFamily }, style]}>
      {children}
    </Text>
  );
}

export function Action({ theme, label, onPress, kind = 'primary', disabled = false, testID, hint }: {
  theme: Theme; label: string; onPress(): void; kind?: 'primary' | 'quiet' | 'outline';
  disabled?: boolean; testID?: string; hint?: string;
}) {
  const primary = kind === 'primary';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} testID={testID}
      accessibilityState={{ disabled }} onPress={onPress}
      style={({ pressed }) => [s.button, {
        minHeight: kind === 'quiet' ? 46 : 55,
        backgroundColor: disabled && primary ? theme.soft : primary ? theme.action : 'transparent',
        borderWidth: kind === 'outline' ? 1.5 : 0,
        borderColor: theme.action,
        borderRadius: theme.id === 'pace' ? theme.radius : 36,
        opacity: pressed ? 0.75 : 1,
      }]}>
      <Type theme={theme} role="strong" color={disabled ? theme.muted : primary ? theme.onAction : theme.action}
        style={s.center}>{label}</Type>
    </Pressable>
  );
}

export function Back({ theme, onPress, label = 'Back' }: {
  theme: Theme; onPress(): void; label?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [s.back, { opacity: pressed ? 0.6 : 1 }]}>
      <Icon name="chevron-left" size={22} color={theme.ink} />
      <Type theme={theme} role="strong" style={s.backText}>{label}</Type>
    </Pressable>
  );
}

export function Tick({ theme, checked }: { theme: Theme; checked: boolean }) {
  return (
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
      style={[s.tick, { backgroundColor: checked ? theme.action : 'transparent', borderColor: checked ? theme.action : theme.muted }]}>
      {checked ? <Icon name="check" color={theme.onAction} size={16} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s11 },
  center: { textAlign: 'center' },
  back: { alignSelf: 'flex-start', alignItems: 'center', flexDirection: 'row', minHeight: v3.size.pt46, minWidth: v3.size.pt46, paddingRight: v3.space.s8 },
  backText: { fontSize: v3.typeSize.pt17, flexShrink: 1 },
  tick: { width: v3.size.pt24, height: v3.size.pt24, borderRadius: v3.radius.r12, borderWidth: v3.stroke.outline, alignItems: 'center', justifyContent: 'center' },
});
