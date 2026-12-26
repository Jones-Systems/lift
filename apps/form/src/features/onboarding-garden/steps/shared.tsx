// Pieces the screens share: the question in the sky, and the line in the earth that says what just grew.
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { layout as L, space } from '../tokens';
import { Txt, useGardenUi, WhyButton } from '../ui';

/** The question, sitting in the sky, with its small filled question mark. */
export function Question({ title, lead, whyLabel, onWhy }: { title: string; lead?: string; whyLabel?: string; onWhy?: () => void }) {
  return (
    <View style={s.question}>
      <View style={s.row}>
        <Txt role="title" accessibilityRole="header" style={s.fill}>{title}</Txt>
        {onWhy ? <View style={s.why}><WhyButton label={whyLabel ?? 'Why we ask this'} onPress={onWhy} testID="garden-why" /></View> : null}
      </View>
      {lead ? <Txt tone="soft">{lead}</Txt> : null}
    </View>
  );
}

/** Says what the last answer grew, in the earth right under the plant. Holds its height so nothing jumps. */
export function Grew({ mark, children, lines = 2 }: { mark?: ReactNode; children: string; lines?: 1 | 2 }) {
  const { clear, scale } = useGardenUi();
  const line = clear ? 25 : 21;
  return (
    <View style={[s.grew, { minHeight: line * lines * Math.max(1, scale) }]} accessibilityLiveRegion="polite" testID="garden-grew">
      {mark ? <View style={s.mark}>{mark}</View> : null}
      <Txt role="small" tone="earth" style={s.fill}>{children}</Txt>
    </View>
  );
}

/** The earth's own column. Sits a little closer on a small phone. */
export function Stack({ children, tight, radio, style }: { children: ReactNode; tight?: boolean; radio?: boolean; style?: StyleProp<ViewStyle> }) {
  const { short } = useGardenUi();
  return <View accessibilityRole={radio ? 'radiogroup' : undefined} style={[{ gap: short ? space.s8 : tight ? space.s10 : space.s12 }, style]}>{children}</View>;
}

/** A small heading inside the earth, for screens with two groups of answers. */
export function EarthLabel({ children }: { children: string }) {
  return <Txt role="label" tone="earthSoft" accessibilityRole="header">{children}</Txt>;
}

const s = StyleSheet.create({
  question: { gap: space.s4 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s10 },
  fill: { flex: 1 },
  why: { minHeight: L.why.size + space.s8, justifyContent: 'center' },
  grew: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  mark: { alignSelf: 'center' },
});
