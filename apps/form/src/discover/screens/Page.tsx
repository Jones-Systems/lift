import React, { type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNav } from '../nav';
import { Round } from '../paper/controls';
import { useSkin, Words } from '../theme';
import { bones, g } from './page.tokens';

export function Page({ title, after, right, back, children }: { title: string; /** Sits beside the title. */ after?: ReactNode; right?: ReactNode; back?: boolean; children: ReactNode }) {
  const nav = useNav();
  const skin = useSkin();
  const { top } = useSafeAreaInsets();
  return <ScrollView scrollEventThrottle={48} onScroll={({ nativeEvent }) => nav.scrolled(nativeEvent)} style={[g.fill, { backgroundColor: skin.page }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
    contentContainerStyle={[g.scroll, { paddingTop: Math.max(top, bones.top) }]}>
    <View style={g.head}>
      {back && <Round label="Back" icon="back" onPress={nav.back} />}
      <Words as="display">{title}</Words>
      {after}
      <View style={g.fill} />
      {right}
    </View>
    {children}
  </ScrollView>;
}
