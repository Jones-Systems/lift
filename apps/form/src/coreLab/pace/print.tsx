import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../features/shared/icons';
import type { Theme } from '../contract';

export const theme: Theme = {
  id: 'pace', paper: '#FFFAEF', card: '#FFFEFA', ink: '#13243D', muted: '#49566A', line: '#D9D3C7',
  action: '#BB331F', onAction: '#FFFFFF', soft: '#FCE3D7', accent: '#A22E1C',
  display: 'SchibstedGrotesk_900Black', body: 'AtkinsonNext400', bold: 'AtkinsonNext700', radius: 16,
};

export const colors = {
  tomato: '#F15839', peach: '#FF9675', mustard: '#FFCE56', pool: '#B5E4EB', denim: '#375878',
};
export const figures = 'BarlowSemiCondensed700';
export const gutter = 20;

// Measure the actual column. A preview column can be much narrower than the window.
export function useColumn() {
  const { width, height, fontScale } = useWindowDimensions();
  const [measured, setSize] = useState({ width: Math.min(width, 440), height });
  return {
    ...measured,
    large: fontScale > 1.2,
    onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      if (layout.width && layout.height && (layout.width !== measured.width || layout.height !== measured.height)) {
        setSize({ width: layout.width, height: layout.height });
      }
    },
  };
}

export function Page({ children, onLayout }: {
  children: ReactNode; onLayout(event: LayoutChangeEvent): void;
}) {
  return (
    <ScrollView style={s.page} contentContainerStyle={s.content} onLayout={onLayout} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

/** Three lanes turning into an F. */
export function Masthead({ title }: { title: string }) {
  return (
    <View style={s.brand} accessible accessibilityRole="header" accessibilityLabel={title}>
      <Svg width={38} height={32} viewBox="0 0 38 32" fill="none">
        <Path d="M3 31 9 14Q13 3 24 3H38 M11 31l5-14q2.5-7 9-7h10 M19 31l4-11q1-3 4-3h5"
          stroke={theme.action} strokeWidth={5} />
      </Svg>
      <Text maxFontSizeMultiplier={1.5} style={s.brandText}>{title}</Text>
    </View>
  );
}

type ButtonProps = { label: string; onPress(): void; icon?: IconName; testID?: string };

export function Primary({ label, onPress, testID }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} testID={testID}
      style={({ pressed }) => [s.primary, pressed && s.primaryPressed]}>
      <Text style={s.primaryLabel}>{label}</Text>
      <Icon name="arrow-right" size={25} color={theme.onAction} />
    </Pressable>
  );
}

export function Link({ label, onPress, icon, testID }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} testID={testID}
      style={({ pressed }) => [s.link, pressed && print.pressed]}>
      {icon && <Icon name={icon} color={theme.ink} size={21} />}
      <Text style={s.linkLabel}>{label}</Text>
    </Pressable>
  );
}

export const print = StyleSheet.create({
  inset: { paddingHorizontal: gutter },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  masthead: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center',
    columnGap: 12, paddingHorizontal: gutter, paddingTop: 4, minHeight: 56,
  },
  rule: { borderTopWidth: 1, borderColor: theme.line },
  pressed: { backgroundColor: theme.soft },
  body: { fontFamily: theme.body, color: theme.ink, fontSize: 18, lineHeight: 25 },
  strong: { fontFamily: theme.bold, color: theme.ink, fontSize: 18, lineHeight: 24 },
  detail: { fontFamily: theme.body, color: theme.muted, fontSize: 16, lineHeight: 22 },
  title: { fontFamily: theme.display, color: theme.ink, fontSize: 32, lineHeight: 38, letterSpacing: -1.1 },
});

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.paper },
  content: { flexGrow: 1, paddingBottom: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  brandText: { flexShrink: 1, color: theme.ink, fontFamily: theme.display, fontSize: 28, lineHeight: 36, letterSpacing: -1.2 },
  primary: {
    minHeight: 60, borderRadius: theme.radius, backgroundColor: theme.action, paddingVertical: 14,
    paddingHorizontal: 22, flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'space-between',
  },
  primaryPressed: { backgroundColor: '#932618' },
  primaryLabel: { flexShrink: 1, color: theme.onAction, fontFamily: theme.bold, fontSize: 20, lineHeight: 26 },
  link: { minHeight: 48, minWidth: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12 },
  linkLabel: { flexShrink: 1, color: theme.ink, fontFamily: theme.bold, fontSize: 17, lineHeight: 24, textDecorationLine: 'underline' },
});
