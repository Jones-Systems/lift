import React, { useRef, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '../nav';
import { Round } from '../paper/controls';
import { fold, useUnfold } from '../paper/motion';
import { useSheetFocus } from '../paper/sheetFocus';
import { useSkin, Words } from '../theme';
import { g } from './page.tokens';
import { h } from './home.tokens';

/** A page that unfolds from the bottom edge, with a title and a way out. */
export function Sheet({ title, children, foot, onClose }: { title: string; children: ReactNode; foot?: ReactNode; onClose?(): void }) {
  const nav = useNav();
  const skin = useSkin();
  const { bottom } = useSafeAreaInsets();
  const value = useUnfold(true);
  const close = onClose ?? nav.close;
  const root = useRef<View>(null);
  useSheetFocus(root, close);
  return <View ref={root} style={h.cover} accessibilityViewIsModal>
    <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={[h.behind, { backgroundColor: skin.veil }]} />
    <View pointerEvents="box-none" style={h.dock}>
      <Animated.View style={[h.sheet, { backgroundColor: skin.page }, fold(value, 'bottom', 0, 1, 90)]}>
        <View style={[h.sheetBody, g.between]}>
          <Words as="title" style={h.shrink}>{title}</Words>
          <Round label="Close" icon="close" size={21} color={skin.quiet} onPress={close} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={h.sheetBody}>{children}<View /></ScrollView>
        <View style={[h.sheetBody, h.sheetFoot, { paddingBottom: Math.max(bottom, 16) }]}>{foot}</View>
      </Animated.View>
    </View>
  </View>;
}
