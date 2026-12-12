import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { Icon } from '../features/shared/icons';
import type { Theme } from './contract';

const sizes = {
  display: { fontSize: 36, lineHeight: 40, letterSpacing: -1.25 },
  title: { fontSize: 24, lineHeight: 29, letterSpacing: -0.55 },
  body: { fontSize: 17, lineHeight: 23 },
  strong: { fontSize: 18, lineHeight: 24 },
  caption: { fontSize: 15, lineHeight: 20 },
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
  button: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 11 },
  center: { textAlign: 'center' },
  back: { alignSelf: 'flex-start', alignItems: 'center', flexDirection: 'row', minHeight: 46, minWidth: 46, paddingRight: 8 },
  backText: { fontSize: 17, flexShrink: 1 },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
