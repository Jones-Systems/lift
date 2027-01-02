// The page shell for finding, joining and managing a group: a scrolling page with an optional dock that stays in reach.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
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

export function Frame({ theme, back, backLabel, trailing, header, children, dock, testID, start, scrolled }: {
  theme: Theme; back?(): void; backLabel?: string; trailing?: ReactNode;
  /** A landscape edge to edge. It scrolls with the page, and the way back floats over it on its own bit of paper. */
  header?: { height: number; art: ReactNode }; children: ReactNode; dock?: ReactNode; testID: string;
  /** Where the page opens: this far down, or at its foot. Left out, it opens at the top. */
  start?: number | 'foot'; scrolled?(y: number): void;
}) {
  const { gutter } = useRoom();
  const edge = useScrollEdge(testID);
  const [past, setPast] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const [opened] = useState(start);
  useEffect(() => {
    if (!opened) return;
    const frame = requestAnimationFrame(() => {
      if (opened === 'foot') scroll.current?.scrollToEnd({ animated: false }); else scroll.current?.scrollTo({ y: opened, animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [opened]);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    edge.scrollProps.onScroll(event);
    scrolled?.(event.nativeEvent.contentOffset.y);
    if (header) setPast(event.nativeEvent.contentOffset.y > header.height - v3.size.pt88);
  };
  const nav = back && (
    <View style={[s.nav, { paddingHorizontal: gutter }, !!header && styles.over, past && { backgroundColor: theme.paper }]}
      pointerEvents={header && !past ? 'box-none' : 'auto'}>
      <View style={!!header && [styles.paper, { backgroundColor: theme.paper }]}><Back theme={theme} label={backLabel} onPress={back} /></View>
      {trailing}
    </View>
  );
  // The landscape comes first in the page and the way back lies over it, so reading order still starts with Back.
  return (
    <View style={s.fill} testID={testID}>
      {nav}
      <ScrollView key={testID} ref={scroll} {...edge.scrollProps} onScroll={onScroll} keyboardShouldPersistTaps="handled">
        {header?.art}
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
  over: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 1 },
  // Pulled left by its own padding, so the arrow keeps the page's margin.
  paper: { borderRadius: v3.radius.r24, paddingHorizontal: v3.space.s8, marginLeft: -v3.space.s8 },
  dock: { paddingTop: v3.space.s10, paddingBottom: v3.space.s12, gap: v3.space.s8 },
});
