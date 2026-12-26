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
import { SAMPLE_SET, type RepReview } from './reviewModel';
import { useReviewPlayer } from './reviewPlayer';
import { Ripple } from './ReviewStage';

const SAMPLE = SAMPLE_SET.reps.slice(0, 1) as readonly RepReview[];

export function EmptyReview({ onFilm }: { onFilm: () => void }) {
  const { width } = useFlowEnv();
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
        <T role="meta" tone="secondary">The replay is drawn as a paper figure. Your video stays on your phone and is never shown to anyone.</T>
      </Gutter>
    </View>
  );
}

const s = StyleSheet.create({
  empty: { gap: review.empty.gap },
  words: { gap: review.empty.gap },
});
