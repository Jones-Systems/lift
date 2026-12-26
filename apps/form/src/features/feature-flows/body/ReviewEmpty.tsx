// No set yet. Rather than an empty box, the figure shows what a review looks like: it does one squat on arrival while the
// bar's path is drawn beside it. Tap it to see it again.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { ActionButton, T, useFlowEnv } from '../kit';
import { Gutter } from './BodyPage';
import { FormStage, stageHeight } from './FormStage';
import { review } from './review.tokens';
import { SAMPLE_SET, type Lens, type RepReview } from './reviewModel';
import { useReviewPlayer } from './reviewPlayer';
import { LensGlyph } from './ReviewMore';
import { Ripple } from './ReviewStage';

/** The three readings of a replay, each with its own little drawing. */
const SHOWS: readonly [Lens, string][] = [['path', 'Where the bar travels'], ['depth', 'How deep you sit'], ['pace', 'How fast each part is']];
const SAMPLE = SAMPLE_SET.reps.slice(0, 1) as readonly RepReview[];

export function EmptyReview({ onFilm }: { onFilm: () => void }) {
  const { width, large } = useFlowEnv();
  const reduce = useReduceMotion();
  const player = useReviewPlayer(SAMPLE, { index: 0 });
  useEffect(() => {
    if (reduce) return undefined;
    const timer = setTimeout(() => player.replay(), review.time.arriveMs);
    return () => clearTimeout(timer);
  }, [player, reduce]);
  return (
    <View testID="review-empty" style={s.empty}>
      <Pressable testID="review-empty-figure" accessibilityRole="button" accessibilityLabel="Show a sample squat again" onPress={() => { haptic('selection'); player.toggle(); }}
        style={{ width, height: stageHeight(width) }}>
        <FormStage player={player} lens={null} width={width} label="A paper figure doing one squat, seen from the side, with the bar’s path drawn beside it." under={<Ripple player={player} width={width} />} />
      </Pressable>
      <Gutter>
        <View style={s.words}>
          <T role="sectionTitle" accessibilityRole="header">No set to review yet</T>
          <T tone="secondary">Film a set from the side with your whole body in view. It appears here as a replay you can move through, one rep at a time.</T>
        </View>
        <ActionButton label="Film a set" testID="review-empty-how" onPress={onFilm} />
        <View style={s.trioBlock}>
          <T role="bodyStrong" accessibilityRole="header">Your replay will show</T>
          <View style={[s.trio, large && s.trioStacked]}>
            {SHOWS.map(([lens, words], index) => (
              <View key={lens} style={[s.item, large && s.itemStacked]}>
                <LensGlyph lens={lens} order={index} size={review.empty.glyph} />
                <T role="meta" style={large ? s.itemWords : s.itemWordsCentred}>{words}</T>
              </View>
            ))}
          </View>
        </View>
        <T role="meta" tone="secondary">The replay is drawn as a paper figure. Your video stays on your phone and is never shown to anyone.</T>
      </Gutter>
    </View>
  );
}

const s = StyleSheet.create({
  empty: { gap: review.empty.gap },
  words: { gap: review.empty.gap },
  trioBlock: { gap: review.empty.trioGap, marginTop: review.empty.trioTop },
  trio: { flexDirection: 'row', gap: review.empty.trioGap },
  trioStacked: { flexDirection: 'column' },
  item: { flex: 1, minWidth: 0, alignItems: 'center', gap: review.empty.trioItemGap },
  itemStacked: { flexGrow: 0, flexBasis: 'auto', flexDirection: 'row', gap: review.empty.trioGap },
  itemWords: { flex: 1, minWidth: 0 },
  itemWordsCentred: { textAlign: 'center' },
});
