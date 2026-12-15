import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../features/shared/icons';
import { Type } from '../kit';
import { theme } from './theme';

export function usePage() {
  const { width, height, fontScale } = useWindowDimensions();
  const [bounds, setBounds] = useState({ width: Math.min(width, 440), height: Math.min(height, 840) });
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.width && layout.height && (layout.width !== bounds.width || layout.height !== bounds.height)) {
      setBounds({ width: layout.width, height: layout.height });
    }
  };
  const large = fontScale > 1.3;
  const compact = bounds.height < 620 || large;
  return { onLayout, ...bounds, large, compact, gutter: bounds.width < 365 || large ? 16 : 24 };
}

export function Page({ children, header, onLayout }: {
  children: ReactNode; header?: ReactNode; onLayout(event: LayoutChangeEvent): void;
}) {
  return (
    <View style={styles.page} onLayout={onLayout}>
      {header}
      <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </View>
  );
}

export function Sprig({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path fill={theme.action} d="M18 34C19 24 6 28 3 11Q18 11 18 23C16 11 24 5 34 3Q34 17 24 20Q19 22 20 34Z" />
      <Path fill="#86A943" d="M20 28Q23 19 34 22Q29 30 20 28Z" />
      <Path fill="#F9993D" d="M9 4Q16 1 17 8Q15 13 10 11Q6 9 9 4Z" />
    </Svg>
  );
}

export function Masthead({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        <Sprig />
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={styles.wordmark}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export function Link({ icon, label, onPress, accessibilityLabel }: {
  icon?: IconName; label: string; onPress(): void; accessibilityLabel?: string;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      {icon && <Icon name={icon} color={theme.action} size={20} />}
      <Type theme={theme} color={theme.action} style={styles.label}>{label}</Type>
    </Pressable>
  );
}

export function quantity(value: number, word: string) {
  return `${value} ${word}${value === 1 ? '' : 's'}`;
}

export function duration(seconds: number) {
  const elapsed = Math.max(0, Math.floor(seconds));
  return `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
}

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.paper },
  content: { flexGrow: 1, paddingTop: v3.space.s4, paddingBottom: v3.space.s12 },
  header: { minHeight: v3.size.pt52, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: v3.space.s12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s5 },
  wordmark: { color: theme.ink, fontFamily: theme.display, fontSize: v3.typeSize.pt29, lineHeight: v3.leading.pt35, letterSpacing: v3.tracking.tight110 },
  link: { minHeight: v3.size.pt48, minWidth: v3.size.pt48, flexDirection: 'row', gap: v3.space.s6, alignItems: 'center', justifyContent: 'center', maxWidth: '100%', paddingVertical: v3.space.s4 },
  label: { fontFamily: theme.bold, flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: v3.alpha.a65 },
  center: { textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s28, justifyContent: 'center' },
  rule: { borderTopWidth: v3.stroke.line, borderTopColor: theme.line },
});
