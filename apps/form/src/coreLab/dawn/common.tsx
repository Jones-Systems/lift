import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../features/shared/icons';
import { tokens } from '../../variants/a/tokens';
import type { Theme } from '../contract';

const { color, font } = tokens;
export const theme: Theme = {
  id: 'dawn', paper: '#FCFBF7', card: color.surface, ink: color.ink,
  muted: '#48645E', line: color.line, action: color.action, onAction: color.onAction,
  soft: color.selection, accent: '#96502D', display: font.display, body: font.textRegular, bold: font.textBold, radius: 24,
};

export function usePage() {
  const { width, height, fontScale } = useWindowDimensions();
  // An embedded preview can be narrower than the window.
  const [size, setSize] = useState({ width, height });
  const measure = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setSize(old => old.width === layout.width && old.height === layout.height ? old : layout);
  const large = fontScale > 1.25;
  const narrow = size.width < 365;
  const compact = large || size.height < 630;
  const gutter = narrow ? 18 : 24;
  return { ...size, compact, narrow, large, gutter, measure };
}

export function Mark() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={36} height={32} viewBox="0 0 36 32">
        <Path fill="#F5A83C" d="M9 17C7 8 12 3 19 3Q26 4 27 12L23 21Z" />
        <Path fill="#FFD977" d="M11 9Q15 2 21 4L18 16Z" />
        <Path fill="#559789" d="M1 10Q15 10 21 27Q5 29 1 10Z" />
        <Path fill={theme.action} d="M5 27Q18 10 35 12Q32 29 5 27Z" />
        <Path fill={theme.ink} d="M5 27L35 12Q31 29 5 27Z" />
      </Svg>
    </View>
  );
}

export function Link({ label, onPress, icon, testID }: {
  label: string; onPress(): void; icon?: IconName; testID?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} testID={testID} onPress={onPress}
      style={({ pressed }) => [s.link, pressed && s.pressed]}>
      {icon && <Icon name={icon} color={theme.action} size={21} />}
      <Text style={s.linkText}>{label}</Text>
    </Pressable>
  );
}

export function Row({ title, detail, icon, onPress, testID }: {
  title: string; detail?: string; icon: IconName; onPress(): void; testID?: string;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} testID={testID}
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      style={({ pressed }) => [s.row, pressed && s.pressed]}>
      <Icon name={icon} color={theme.action} />
      <View style={s.rowText}>
        <Text style={s.rowTitle}>{title}</Text>
        {!!detail && <Text style={s.detail}>{detail}</Text>}
      </View>
      <Icon name="chevron-right" color={theme.muted} size={21} />
    </Pressable>
  );
}

export function countText(n: number, singular: string) {
  return `${n} ${singular}${n === 1 ? '' : 's'}`;
}

export function duration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return [mins && `${mins} min`, (rest || !mins) && `${rest} sec`].filter(Boolean).join(' ');
}

export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.paper },
  content: { flexGrow: 1, paddingTop: 8, paddingBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 52 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  brandText: { color: theme.ink, fontFamily: theme.display, fontSize: 33, lineHeight: 39, letterSpacing: -1.4, flexShrink: 1 },
  heading: { color: theme.ink, fontFamily: theme.display, fontSize: 39, lineHeight: 43, letterSpacing: -1.4 },
  smallHeading: { fontSize: 32, lineHeight: 37, letterSpacing: -0.95 },
  lead: { color: theme.muted, fontFamily: theme.body, fontSize: 19, lineHeight: 26 },
  pressed: { opacity: 0.6 },
  link: { minWidth: 48, minHeight: 50, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 8, paddingVertical: 8 },
  linkText: { color: theme.action, fontFamily: theme.bold, fontSize: 17, lineHeight: 23, textAlign: 'center', flexShrink: 1 },
  row: { borderTopColor: theme.line, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15, minHeight: 62 },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { color: theme.ink, fontFamily: theme.bold, fontSize: 18, lineHeight: 23 },
  detail: { color: theme.muted, fontFamily: theme.body, fontSize: 16, lineHeight: 21 },
});
