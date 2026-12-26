// The page every Body screen sits on: a slim row at the top (the two views, and a way to film), one scrolling column
// that can hold full-width scenes, and an optional dock. The top row stays one line at every width and text size, so
// the movement itself starts high on the screen.
import { type ReactNode, type RefObject } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LightBackdrop } from '../../shared/light';
import { haptic } from '../../shared/motion';
import { typeStyles } from '../../../variants/a/theme';
import { Dock, T, useFlowEnv } from '../kit';
import { flow, t } from '../tokens';
import { CameraGlyph } from './BodyIcons';
import { useSeenSource } from './motion';
import { body } from './tokens';

export type BodyTab = 'review' | 'measure';
const TABS: readonly { value: BodyTab; label: string; short: string }[] = [
  { value: 'review', label: 'Form review', short: 'Review' },
  { value: 'measure', label: 'Measurements', short: 'Measure' },
];

/** The two views of Body, plus a round camera button that opens the filming guide. It never starts the camera. */
export function BodyTabs({ value, onChange, onFilm }: { value: BodyTab; onChange: (tab: BodyTab) => void; onFilm?: () => void }) {
  const { compact, large, emulated, fontScale } = useFlowEnv();
  const short = compact || large;
  // The row is fixed chrome: its words grow with the text size up to a cap, so the two views always sit side by side.
  const grown = emulated ? {
    fontSize: (typeStyles.bodyStrong.fontSize ?? 0) * Math.min(fontScale, body.tabs.textMaxScale),
    lineHeight: (typeStyles.bodyStrong.lineHeight ?? 0) * Math.min(fontScale, body.tabs.textMaxScale),
  } : null;
  return (
    <View style={s.tabsRow}>
      <View testID="body-tabs" accessibilityRole="radiogroup" accessibilityLabel="Body view" style={s.tabs}>
        {TABS.map((item) => {
          const on = item.value === value;
          return (
            <Pressable key={item.value} testID={`body-tabs-${item.value}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
              accessibilityLabel={item.label} onPress={() => { haptic('selection'); onChange(item.value); }}
              style={({ pressed }) => [s.tab, on && s.tabOn, pressed && !on && s.tabPressed]}>
              <T role="bodyStrong" tone={on ? 'ink' : 'secondary'} maxFontSizeMultiplier={body.tabs.textMaxScale} style={[s.tabLabel, grown]}>{short ? item.short : item.label}</T>
            </Pressable>
          );
        })}
      </View>
      {onFilm ? (
        <Pressable testID="body-film" accessibilityRole="button" accessibilityLabel="Film a set" accessibilityHint="Opens the filming guide. The camera stays off until you turn it on."
          onPress={() => { haptic('selection'); onFilm(); }} style={({ pressed }) => [s.film, pressed && s.filmPressed]}>
          <CameraGlyph color={t.color.onAction} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function BodyPage({ top, children, dock, overlay, testID, scrollRef }: {
  /** The tabs row or a scan header. It scrolls with the page. */
  top?: ReactNode; children: ReactNode; dock?: ReactNode; overlay?: ReactNode; testID: string; scrollRef?: RefObject<ScrollView | null>;
}) {
  const insets = useSafeAreaInsets();
  const { gutter } = useFlowEnv();
  const { value, report, Provider } = useSeenSource();
  return (
    <View testID={testID} style={s.screen}>
      <LightBackdrop />
      <Provider value={value}>
        <ScrollView ref={scrollRef} testID={`${testID}-scroll`} style={s.fill} keyboardShouldPersistTaps="handled" scrollEventThrottle={32}
          onLayout={(event) => report(0, event.nativeEvent.layout.height)}
          onScroll={(event) => report(event.nativeEvent.contentOffset.y, event.nativeEvent.layoutMeasurement.height)}
          contentContainerStyle={[s.content, { paddingBottom: body.page.bottom + (dock ? 0 : insets.bottom) }]}>
          {top ? <View style={{ paddingHorizontal: gutter }}>{top}</View> : null}
          {children}
        </ScrollView>
      </Provider>
      {dock ? <Dock testID={`${testID}-dock`}>{dock}</Dock> : null}
      {overlay ?? null}
    </View>
  );
}

/** Page content with the column's side margins. Scenes that run edge to edge go straight into `BodyPage` instead. */
export function Gutter({ children, gap = 'normal', testID }: { children: ReactNode; gap?: 'normal' | 'tight' | 'none'; testID?: string }) {
  const { gutter } = useFlowEnv();
  return <View testID={testID} style={[{ paddingHorizontal: gutter }, gap === 'normal' ? s.gap : gap === 'tight' ? s.gapTight : null]}>{children}</View>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: flow.color.page },
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingTop: body.page.top, gap: body.page.gapTight },
  gap: { gap: body.page.gap },
  gapTight: { gap: body.page.gapTight },
  tabsRow: { flexDirection: 'row', alignItems: 'center', gap: body.tabs.rowGap },
  tabs: {
    flex: 1, minWidth: 0, flexDirection: 'row', padding: body.tabs.pad, gap: body.tabs.gap, borderRadius: body.radius.pill, backgroundColor: t.color.selection,
  },
  tab: {
    flex: 1, minWidth: 0, minHeight: body.tabs.height, paddingHorizontal: body.tabs.padX, borderRadius: body.radius.pill, alignItems: 'center', justifyContent: 'center',
  },
  tabOn: { backgroundColor: t.color.surface, boxShadow: flow.shadow.card },
  tabLabel: { textAlign: 'center' },
  tabPressed: { backgroundColor: t.color.line },
  film: {
    width: body.tabs.camera + body.tabs.pad * 2, height: body.tabs.camera + body.tabs.pad * 2, borderRadius: body.radius.pill, alignItems: 'center',
    justifyContent: 'center', backgroundColor: t.color.action, boxShadow: flow.shadow.disc,
  },
  filmPressed: { backgroundColor: t.color.actionPressed, boxShadow: flow.shadow.discPressed },
});
