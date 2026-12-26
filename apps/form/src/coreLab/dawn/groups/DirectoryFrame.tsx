// The page shell for finding, joining and managing a group: a scrolling page with an optional dock that stays in reach.
import { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Back, DockEdge, useScrollEdge } from '../../kit';
import { s } from '../../groups/ui';
import { useStudioFontScale } from '../../typeScale';

/** The page's side margin, and whether there is room for things side by side. */
export function useRoom() {
  const { width, height } = useWindowDimensions();
  const scale = useStudioFontScale();
  const gutter = width < 365 || scale > 1.3 ? v3.space.s16 : v3.space.s24;
  return { width, height, scale, gutter, inner: width - gutter * 2, large: scale > 1.3, short: height < 640, narrow: width < 350 };
}

export function Frame({ theme, back, backLabel, trailing, header, children, dock, testID }: {
  theme: Theme; back?(): void; backLabel?: string; trailing?: ReactNode;
  /** Edge to edge, above the page's own margins. It scrolls with the page. */
  header?: ReactNode; children: ReactNode; dock?: ReactNode; testID: string;
}) {
  const { gutter } = useRoom();
  const edge = useScrollEdge(testID);
  return (
    <View style={s.fill} testID={testID}>
      {back && (
        <View style={[s.nav, { paddingHorizontal: gutter }]}>
          <Back theme={theme} label={backLabel} onPress={back} />
          {trailing}
        </View>
      )}
      <ScrollView key={testID} {...edge.scrollProps} keyboardShouldPersistTaps="handled">
        {header}
        <View style={[styles.page, !header && styles.top, { paddingHorizontal: gutter }]}>{children}</View>
      </ScrollView>
      {dock && (
        <View style={[styles.dock, { paddingHorizontal: gutter, backgroundColor: theme.paper }]}>
          <DockEdge theme={theme} beneath={edge.beneath} />
          {dock}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: v3.space.s16, paddingBottom: v3.space.s28 },
  top: { paddingTop: v3.space.s4 },
  dock: { paddingTop: v3.space.s10, paddingBottom: v3.space.s12, gap: v3.space.s8 },
});
