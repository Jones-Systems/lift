// No set yet. The body does one sample squat, so the screen already shows what a review is, and one button starts the
// first film. Tap the body to see the squat again.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { Figure } from './figure/Figure';
import { review } from './review.tokens';
import { SAMPLE_SET, type RepReview } from './reviewModel';
import { useReviewPlayer } from './reviewPlayer';
import { FootShade, stageView, useLive } from './ReviewStage';
import { stagePlace } from './stageLayout';
import { tone } from './tone.tokens';
import { Button, W } from './ui';

const G = tone.space;
const SAMPLE = SAMPLE_SET.reps.slice(0, 1) as readonly RepReview[];
const AT_START = { index: 0, progress: 0 };

export function EmptyReview({ onFilm, note }: { onFilm: () => void; /** What has just been deleted, with its Undo. */ note?: ReactNode }) {
  const { width, height, compact, large, gutter } = useFlowEnv(), { bottom } = useSafeAreaInsets();
  const reduce = useReduceMotion(), player = useReviewPlayer(SAMPLE, AT_START), source = useLive(player, false);
  const [words, setWords] = useState(0);
  // The words and the button come first; the body takes the room that is left.
  const tall = Math.max(review.empty.least, Math.min(review.first.most, height - review.empty.tabs - (words || height * (large ? 0.6 : 0.42))));
  const view = useMemo(() => { const place = stagePlace(width, tall, compact, gutter); return { ...stageView(place), x: width * 0.5 }; }, [width, tall, compact, gutter]);
  const [seen, setSeen] = useState(false), ready = useCallback(() => setSeen(true), []);
  useEffect(() => {
    if (reduce || !seen) return undefined;
    const timer = setTimeout(() => player.play(), review.time.arriveMs);
    return () => clearTimeout(timer);
  }, [player, reduce, seen]);
  // With large words on a small phone the button comes before them, so it is there without a scroll.
  const tight = compact && large, film = <Button label="Film a set" testID="review-empty-how" onPress={onFilm} style={s.film} />;
  return (
    <View testID="review-empty" style={s.empty}>
      <Pressable testID="review-empty-figure" accessibilityRole="button" accessibilityLabel="Show the sample squat again" onPress={() => { haptic('selection'); player.toggle(); }} style={{ width, height: tall }}>
        <FootShade x={view.x} y={view.y} perMetre={view.perMetre} />
        <Figure live={source} bar view={view} still="ready" onReady={ready} />
      </Pressable>
      <View onLayout={(event) => setWords(event.nativeEvent.layout.height)} style={[s.words, { paddingHorizontal: gutter, paddingBottom: G.s20 + bottom }]}>
        {note}
        <W kind="title" accessibilityRole="header">See your own lift from the side</W>
        {tight ? film : null}
        <W ink="soft">Film a set, then move through it rep by rep. You’ll see the bar’s path, your depth and your pace.</W>
        {tight ? null : film}
      </View>
    </View>
  );
}

const s = StyleSheet.create({ empty: { flexGrow: 1 }, words: { marginTop: 'auto', gap: G.s10 }, film: { marginTop: G.s12 } });
