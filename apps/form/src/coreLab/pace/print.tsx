import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../features/shared/icons';
import type { Theme } from '../contract';
import { p } from './pace.tokens';

export const theme: Theme = { id: 'pace', ...p.theme };

// The signed-in edition draws its lanes with these names.
export const colors = { ...v3.paceArt, mustard: p.color.sun, tomato: p.color.coral, pool: p.color.sky, mint: p.color.mint, peach: p.color.lilac };
export const figures = p.font.figure;
export const gutter = v3.space.s20;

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

/** Three lanes turning into an f, and the name written the casual way, with a small f. */
export function Masthead({ title }: { title: string }) {
  return (
    <View style={s.brand} accessible accessibilityRole="header" accessibilityLabel={title}>
      <Svg width={38} height={32} viewBox="0 0 38 32" fill="none">
        <Path d="M3 31 9 14Q13 3 24 3H38 M11 31l5-14q2.5-7 9-7h10 M19 31l4-11q1-3 4-3h5"
          stroke={theme.action} strokeWidth={4.5} strokeLinecap="round" />
      </Svg>
      <Text maxFontSizeMultiplier={1.5} style={s.brandText}>{title === 'Form' ? 'form' : title}</Text>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12 },
  masthead: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center',
    columnGap: v3.space.s12, paddingHorizontal: gutter, paddingTop: v3.space.s4, minHeight: v3.size.pt56,
  },
  rule: { borderTopWidth: v3.stroke.line, borderColor: theme.line },
  pressed: { backgroundColor: theme.soft },
  body: { fontFamily: theme.body, color: theme.ink, fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt25 },
  strong: { fontFamily: theme.bold, color: theme.ink, fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt24 },
  detail: { fontFamily: theme.body, color: theme.muted, fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt22 },
  title: { fontFamily: theme.display, color: theme.ink, fontSize: v3.typeSize.pt32, lineHeight: v3.leading.pt38 },
});

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.paper },
  content: { flexGrow: 1, paddingBottom: v3.space.s16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, flexShrink: 1 },
  brandText: { flexShrink: 1, color: theme.ink, fontFamily: theme.display, fontSize: v3.typeSize.pt28, lineHeight: v3.leading.pt36, letterSpacing: p.type.title[2] },
  primary: {
    minHeight: v3.size.pt60, borderRadius: v3.radius.r36, backgroundColor: theme.action, paddingVertical: v3.space.s14,
    paddingHorizontal: v3.space.s22, flexDirection: 'row', gap: v3.space.s12, alignItems: 'center', justifyContent: 'space-between',
  },
  primaryPressed: { backgroundColor: p.color.actionPressed },
  primaryLabel: { flexShrink: 1, color: theme.onAction, fontFamily: p.font.strong, fontSize: v3.typeSize.pt20, lineHeight: v3.leading.pt26 },
  link: { minHeight: v3.size.pt48, minWidth: v3.size.pt48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s8, borderRadius: v3.radius.r12 },
  linkLabel: { flexShrink: 1, color: theme.ink, fontFamily: theme.bold, fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt24 },
});
