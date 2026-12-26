// What the coach says about the rep on the stage. It hangs from that rep's own mark: what the rep was, what went well
// in it, and at most one thing to try. "Keep for set 3" puts the cue on a slip of paper that
// will be there next set; it is a note to yourself, and the plan stays exactly as it was.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T } from '../kit';
import { t } from '../tokens';
import { review } from './review.tokens';
import type { RepReview } from './reviewModel';
import { markWidth } from './ReviewReps';

const R = review.words;
const M = review.reps;

export function CoachWords({ rep, index, count, width, steadiest, comparing, onCompare, kept, keptOther, onKeep, nextSet }: {
  rep: RepReview; index: number; count: number; width: number; steadiest: RepReview | null; comparing: boolean; onCompare: () => void;
  /** This rep's cue is the one being kept, or another rep's is. One at a time: one thing to try is plenty. */
  kept: boolean; keptOther: boolean; onKeep: (keep: boolean) => void;
  /** The number of the set that comes next, or null after the last one: the cue then waits for next time. */
  nextSet: number | null;
}) {
  const steady = rep.verdict === 'steady';
  const fill = steady ? review.color.sunSoft : review.color.leaf;
  const next = nextSet ? `set ${nextSet}` : 'next time';
  const canCompare = steadiest !== null && steadiest.id !== rep.id;
  return (
    <View>
      <Tail index={index} count={count} width={width} fill={fill} />
      <View testID="review-words" style={[s.leaf, { backgroundColor: fill }]} accessibilityLiveRegion="polite">
        <View style={s.headline}>
          <T role="bodyStrong" accessibilityRole="header" style={s.shrink}>{rep.headline}</T>
          {/* The same dot as on the rep's mark, with what it means. Two words and no others: this is not a score. */}
          <View style={s.verdict}>
            <View style={[s.verdictDot, { backgroundColor: steady ? review.color.sun : review.color.clay }]} />
            <T role="caption" tone="secondary" testID="review-verdict">{steady ? 'Steady' : 'Worth a look'}</T>
          </View>
        </View>
        <T role="meta" tone="secondary">{rep.good}</T>
        {rep.cue ? (
          <View style={s.cue} testID="review-cue">
            {kept ? <Slip key={rep.id} /> : null}
            <T role="caption" tone="action" testID={kept ? 'review-kept' : undefined}>
              {kept ? `Here ${nextSet ? `when set ${nextSet} starts` : 'next time'}. Your plan stays the same.` : nextSet ? 'Try next set' : 'Try next time'}
            </T>
            <T role="bodyStrong">{rep.cue}</T>
          </View>
        ) : null}
        <View style={s.actions}>
          {canCompare ? (
            <WordButton testID="review-compare" label={`Beside rep ${steadiest.id}`} spoken={`See it beside rep ${steadiest.id}`} on={comparing} onPress={onCompare} toggle />
          ) : null}
          {rep.cue ? (kept
            ? <WordButton testID="review-keep-undo" label="Undo" spoken={`Don’t keep this for ${next}`} onPress={() => onKeep(false)} />
            : <WordButton testID="review-keep" label={keptOther ? 'Keep this one instead' : `Keep for ${next}`} onPress={() => onKeep(true)} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** The stem of the words. It slides along to sit under the rep that was picked. */
function Tail({ index, count, width, fill }: { index: number; count: number; width: number; fill: string }) {
  const reduce = useReduceMotion();
  const step = markWidth(width, count) + M.gap;
  const target = index * step + (step - M.gap) / 2 - R.tail / 2;
  const x = useSharedValue(target);
  useEffect(() => {
    if (reduce) x.value = target;
    else x.value = withTiming(target, { duration: R.tailMs, easing: Easing.out(Easing.cubic) });
    return () => cancelAnimation(x);
  }, [target, reduce, x]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <Reanimated.View style={[s.tail, motion]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={R.tail} height={R.tailRise + 1} viewBox="0 0 18 10"><Path d="M0 10 C5 9 7.4 5.4 9 0 C10.6 5.4 13 9 18 10 Z" fill={fill} /></Svg>
    </Reanimated.View>
  );
}

function WordButton({ label, spoken, onPress, on, toggle, testID }: { label: string; spoken?: string; onPress: () => void; on?: boolean; toggle?: boolean; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole={toggle ? 'switch' : 'button'} accessibilityState={toggle ? { checked: !!on } : undefined} accessibilityLabel={spoken ?? label}
      onPress={() => { haptic(toggle ? 'selection' : 'light'); onPress(); }}
      style={({ pressed }) => [s.button, on && s.buttonOn, pressed && !on && s.buttonPressed]}>
      <T role="meta" style={[s.buttonLabel, s.buttonText, { color: on ? review.color.onThread : t.color.action }]}>{label}</T>
    </Pressable>
  );
}

/** The slip of paper a kept cue is written on, laid level under the words that were read: the cue itself is what is kept. */
function Slip() {
  const reduce = useReduceMotion();
  const land = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    land.value = reduce ? 1 : withTiming(1, { duration: R.slip.ms, easing: Easing.out(Easing.cubic) });
    return () => cancelAnimation(land);
  }, [reduce, land]);
  const motion = useAnimatedStyle(() => ({ opacity: land.value, transform: [{ scale: R.slip.from + (1 - R.slip.from) * land.value }] }));
  return <Reanimated.View style={[s.slip, motion]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />;
}

const s = StyleSheet.create({
  tail: { height: R.tailRise, width: R.tail },
  leaf: {
    paddingHorizontal: R.padX, paddingVertical: R.padY, gap: R.gap, borderRadius: R.radius, borderCurve: 'continuous',
  },
  headline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: R.padX / 2 },
  shrink: { flexShrink: 1 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: R.verdictGap },
  verdictDot: { width: R.verdictDot, height: R.verdictDot, borderRadius: R.verdictDot },
  cue: { marginTop: R.cueTop },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: R.actionGap, marginTop: R.actionTop },
  button: {
    minHeight: R.action, flexDirection: 'row', alignItems: 'center', gap: R.gap, paddingHorizontal: R.actionPadX, borderRadius: R.action / 2,
    backgroundColor: review.color.paper, maxWidth: '100%', boxShadow: review.shadow.chip,
  },
  buttonOn: { backgroundColor: review.color.thread },
  buttonPressed: { backgroundColor: review.color.leafPressed },
  buttonLabel: { flexShrink: 1 },
  buttonText: { fontFamily: review.font.strong },
  slip: {
    position: 'absolute', top: R.slip.y, bottom: R.slip.y, left: R.slip.x, right: R.slip.x, borderRadius: R.slip.radius, borderCurve: 'continuous',
    backgroundColor: review.color.raised, borderWidth: R.slip.edge, borderColor: review.color.thread,
  },
});
