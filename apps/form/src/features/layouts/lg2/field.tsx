import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { ease, SLOW } from './kit';
import { useX } from './session';
import { U } from './tokens';

/** One colour from edge to edge. If the words outgrow the screen, the page scrolls instead of cutting them off. */
export function Field({ bg, children, pad = 26, style, still }: { bg?: string; children: ReactNode; pad?: number; style?: StyleProp<ViewStyle>; still?: boolean }) {
  const x = useX();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: bg ?? x.tone.bg }, still ? null : ease('background-color', SLOW, x.calm)]}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[{ minHeight: x.h, paddingHorizontal: pad, paddingTop: U.u12, paddingBottom: U.u22 }, style]}>{children}</ScrollView>
    </View>
  );
}

/** With large text, the height the words at the top and the controls at the bottom really need. Otherwise the screen's own. */
export function useSpan(between = 24) {
  const x = useX(), [head, setHead] = useState(0), [foot, setFoot] = useState(0), roomy = x.scale > 1;
  const read = (set: (h: number) => void) => (e: LayoutChangeEvent) => set(Math.ceil(e.nativeEvent.layout.height));
  return { roomy, head, foot, H: roomy ? Math.max(x.h, head + foot + between + 40) : x.h, onHead: read(setHead), onFoot: read(setFoot) };
}
/** A page made of layers that lie over one another, as tall as it needs to be. */
export function Layers({ bg, ms, H, children }: { bg: string; ms: number; H: number; children: ReactNode }) {
  const x = useX();
  return <ScrollView scrollEnabled={H > x.h} showsVerticalScrollIndicator={false} style={[StyleSheet.absoluteFill, { backgroundColor: bg }, ease('background-color', ms, x.calm)]}><View style={{ height: H }}>{children}</View></ScrollView>;
}
