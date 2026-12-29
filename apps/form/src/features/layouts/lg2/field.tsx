import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { ease, SLOW } from './kit';
import { useX } from './session';

/** One colour from edge to edge. If the words outgrow the screen, the page scrolls instead of cutting them off. */
export function Field({ bg, children, pad = 26, style, still }: { bg?: string; children: ReactNode; pad?: number; style?: StyleProp<ViewStyle>; still?: boolean }) {
  const x = useX();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: bg ?? x.tone.bg }, still ? null : ease('background-color', SLOW, x.calm)]}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[{ minHeight: x.h, paddingHorizontal: pad, paddingTop: 12, paddingBottom: 22 }, style]}>{children}</ScrollView>
    </View>
  );
}
