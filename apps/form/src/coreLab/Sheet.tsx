import { tokens as v3 } from '../features/shared/editions.tokens';
import { useEffect, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { springConfig } from '../features/shared/motion';
import { useReduceMotion } from '../features/shared/motionProvider';
import type { Theme } from './contract';
import { Type } from './kit';
import { useStudioFontScale } from './typeScale';

/**
 * A bottom sheet inside the page. The panel never grows past the page, its
 * actions stay in a fixed footer, and only the body scrolls. Tapping outside
 * closes it; the footer always offers the same choice to assistive technology.
 */
export function Sheet({ theme, title, detail, trailing, children, footer, onClose, scroll = true, testID }: {
  theme: Theme; title: string; detail?: string; trailing?: ReactNode; children: ReactNode; footer: ReactNode;
  onClose(): void; scroll?: boolean; testID?: string;
}) {
  const curve = theme.id === 'pace' ? v3.radius.r16 : v3.radius.r24;
  // At accessibility sizes a sheet title steps down so whole words still fit beside the content.
  const compact = useStudioFontScale() > 1.3;
  // Grove's sheet comes up the last bit of the way. It can be read and used from its first frame.
  const calm = useReduceMotion() || theme.id !== 'grove';
  const below = useSharedValue(calm ? 0 : 1);
  useEffect(() => {
    below.value = calm ? 0 : withSpring(0, springConfig('sheet', calm));
    return () => cancelAnimation(below);
  }, [below, calm]);
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: 72 * below.value }] }));
  return (
    <View style={[StyleSheet.absoluteFill, s.layer]} testID={testID} accessibilityViewIsModal onAccessibilityEscape={onClose}>
      <Pressable accessible={false} importantForAccessibility="no" onPress={onClose} style={[StyleSheet.absoluteFill, s.scrim]} />
      <Animated.View style={[s.panel, { backgroundColor: theme.paper, borderTopLeftRadius: curve, borderTopRightRadius: curve, borderColor: theme.line }, rising]}>
        <View style={s.head}>
          <View style={s.titles}>
            <Type theme={theme} role="title" style={compact && s.compact}>{title}</Type>
            {!!detail && <Type theme={theme} role="caption" color={theme.muted}>{detail}</Type>}
          </View>
          {trailing}
        </View>
        {scroll ? (
          <ScrollView style={s.body} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" alwaysBounceVertical={false}>
            {children}
          </ScrollView>
        ) : <View style={s.content}>{children}</View>}
        <View style={[s.footer, { borderColor: theme.line }]}>{footer}</View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  layer: { justifyContent: 'flex-end', zIndex: v3.layer.sheet },
  scrim: { backgroundColor: v3.color.scrim },
  panel: { maxHeight: `${v3.percent.p94}%` as const, borderTopWidth: v3.stroke.line, paddingTop: v3.space.s14 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s12, paddingHorizontal: v3.space.s20 },
  titles: { flexShrink: 1, gap: v3.space.s2 },
  compact: { fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt24 },
  body: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: v3.space.s20, paddingTop: v3.space.s10, paddingBottom: v3.space.s12, gap: v3.space.s12 },
  footer: { paddingHorizontal: v3.space.s20, paddingTop: v3.space.s10, paddingBottom: v3.space.s14, borderTopWidth: v3.stroke.line, gap: v3.space.s8 },
});
