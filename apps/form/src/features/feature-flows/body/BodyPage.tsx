// The page every Body screen sits on: the deep ground with its window light, a slim row at the top (the two views, and a way
// to film), and one scrolling column. The ground stays still while the column moves over it.
import { type ReactNode, type RefObject } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../shared/motion';
import { useFlowEnv } from '../kit';
import { CameraGlyph } from './BodyIcons';
import { tone } from './tone.tokens';
import { Ground, W } from './ui';

const G = tone.space;
export type BodyTab = 'review' | 'measure';

/** The two views of Body, plus a button that opens the filming guide. It never starts the camera. */
export function BodyTabs({ value, onChange, onFilm }: { value: BodyTab; onChange: (tab: BodyTab) => void; onFilm?: () => void }) {
  const { compact, large } = useFlowEnv();
  const short = compact || large;
  return (
    <View style={s.tabs}>
      <View testID="body-tabs" accessibilityRole="radiogroup" accessibilityLabel="Body view" style={s.views}>
        {([['review', 'Form review', 'Review'], ['measure', 'Measurements', 'Measure']] as const).map(([view, name, brief]) => {
          const on = view === value;
          return (
            <Pressable key={view} testID={`body-tabs-${view}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={name}
              onPress={() => { haptic('selection'); onChange(view); }} style={({ pressed }) => [s.view, on && s.viewOn, pressed && s.pressed]}>
              <W kind="strong" cap={1.35} ink={on ? 'cream' : 'soft'} numberOfLines={1}>{short ? brief : name}</W>
            </Pressable>
          );
        })}
      </View>
      {onFilm ? (
        <Pressable testID="body-film" accessibilityRole="button" accessibilityLabel="Film a set" accessibilityHint="Opens the filming guide. The camera stays off until you turn it on."
          onPress={() => { haptic('selection'); onFilm(); }} style={({ pressed }) => [s.film, pressed && s.pressed]}>
          <CameraGlyph color={tone.color.cream} />{compact && large ? null : <W kind="strong" cap={1.35}>Film</W>}
        </Pressable>
      ) : null}
    </View>
  );
}

export function BodyPage({ top, children, overlay, testID, scrollRef, light, flush }: {
  /** The tabs row. It scrolls with the page. */
  top?: ReactNode; children: ReactNode; overlay?: ReactNode; testID: string; scrollRef?: RefObject<ScrollView | null>;
  /** Where the window light falls, as shares of the screen. */ light?: { x?: number; y?: number; size?: number; strength?: number };
  /** The last thing on the page is a sheet that reaches the bottom edge and keeps its own room there. */ flush?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { gutter } = useFlowEnv();
  return (
    <View testID={testID} style={s.screen}>
      <Ground {...light} />
      <ScrollView ref={scrollRef} testID={`${testID}-scroll`} style={s.fill} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={[s.content, flush ? null : { paddingBottom: G.s32 + insets.bottom }]}>
        {top ? <View style={{ paddingHorizontal: gutter }}>{top}</View> : null}
        {children}
      </ScrollView>
      {overlay ?? null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: tone.color.mid, overflow: 'hidden' }, fill: { flex: 1 }, pressed: { opacity: tone.opacityPressed },
  // The words of the first view start on the page's own margin, so the pill reaches a little past it.
  views: { flex: 1, minWidth: 0, flexDirection: 'row', marginLeft: -G.s12 }, view: { minHeight: tone.target, paddingHorizontal: G.s12, borderRadius: tone.radius.pill, justifyContent: 'center' }, viewOn: { backgroundColor: tone.color.raised },
  film: { minHeight: tone.target, paddingHorizontal: G.s12, borderRadius: tone.radius.pill, borderWidth: tone.edge, borderColor: tone.color.line, flexDirection: 'row', alignItems: 'center', gap: G.s6 },
  content: { flexGrow: 1, paddingTop: G.s8 },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: G.s4 },
});
