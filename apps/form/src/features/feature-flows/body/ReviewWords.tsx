// What the coach says about the rep on the stage. It hangs from that rep's own mark like a leaf from a stem: what the
// rep was, what went well in it, and at most one thing to try. "Keep for set 3" tucks the cue into a slip that will be
// there next set; it is a note to yourself, and the plan stays exactly as it was.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import { t } from '../tokens';
import { Land } from './motion';
import { review } from './review.tokens';
import type { RepReview } from './reviewModel';

const R = review.words;
const M = review.reps;

export function CoachWords({ rep, index, count, width, steadiest, comparing, onCompare, kept, onKeep, nextSet }: {
  rep: RepReview; index: number; count: number; width: number; steadiest: RepReview | null; comparing: boolean; onCompare: () => void;
  kept: boolean; onKeep: (keep: boolean) => void;
  /** The number of the set that comes next, or null after the last one. */
  nextSet: number | null;
}) {
  const steady = rep.verdict === 'steady';
  const fill = steady ? review.color.sunSoft : review.color.leaf;
  const canCompare = steadiest !== null && steadiest.id !== rep.id;
  return (
    <View>
      <Tail index={index} count={count} width={width} fill={fill} />
      <View testID="review-words" style={[s.leaf, { backgroundColor: fill }]} accessibilityLiveRegion="polite">
        <T role="bodyStrong" accessibilityRole="header">{rep.headline}</T>
        <T role="meta" tone="secondary">{rep.good}</T>
        {rep.cue ? (
          <View style={s.cue} testID="review-cue">
            <T role="caption" tone="action">Try next set</T>
            <T role="bodyStrong">{rep.cue}</T>
          </View>
        ) : null}
        <View style={s.actions}>
          {canCompare ? (
            <WordButton testID="review-compare" label={`Beside rep ${steadiest.id}`} spoken={`See it beside rep ${steadiest.id}`} on={comparing} onPress={onCompare} toggle />
          ) : null}
          {rep.cue && nextSet !== null && !kept ? (
            <WordButton testID="review-keep" label={`Keep for set ${nextSet}`} onPress={() => onKeep(true)} />
          ) : null}
        </View>
        {rep.mark && nextSet !== null && kept ? <KeptSlip words={rep.mark.words} nextSet={nextSet} onUndo={() => onKeep(false)} /> : null}
      </View>
    </View>
  );
}

/** The stem of the leaf. It slides along to sit under the rep that was picked. */
function Tail({ index, count, width, fill }: { index: number; count: number; width: number; fill: string }) {
  const reduce = useReduceMotion();
  const step = (width - M.gap * (count - 1)) / count + M.gap;
  const target = index * step + (step - M.gap) / 2 - R.tail / 2;
  const x = useSharedValue(target);
  useEffect(() => {
    if (reduce) x.value = target;
    else x.value = withSpring(target, R.tailSpring);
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

/** The cue on its own slip of paper, tucked in at a slight angle. It drops in from where the cue was read. */
function KeptSlip({ words, nextSet, onUndo }: { words: string; nextSet: number; onUndo: () => void }) {
  const reduce = useReduceMotion();
  const { large } = useFlowEnv();
  const drop = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    drop.value = reduce ? 1 : withSpring(1, review.reps.settle);
    return () => cancelAnimation(drop);
  }, [reduce, drop]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: R.slipFrom * (1 - drop.value) }, { rotate: `${R.slipTilt * (3 - 2 * drop.value)}deg` }],
  }));
  return (
    <View style={[s.kept, large && s.keptStacked]} testID="review-kept" accessibilityLiveRegion="polite">
      <Reanimated.View style={[s.slip, motion]}>
        <Land style={s.slipCheck}><Icon name="check" size="inline" color={review.color.thread} /></Land>
        <T role="bodyStrong" style={s.buttonLabel}>{words}</T>
      </Reanimated.View>
      <View style={s.keptText}>
        <T role="caption" tone="secondary">{`Here when set ${nextSet} starts. Your plan stays the same.`}</T>
      </View>
      <Pressable testID="review-keep-undo" accessibilityRole="button" accessibilityLabel={`Undo. Don’t keep “${words}” for set ${nextSet}`} onPress={() => { haptic('selection'); onUndo(); }}
        style={({ pressed }) => [s.undo, pressed && s.buttonPressed]}>
        <T role="bodyStrong" tone="action">Undo</T>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  tail: { height: R.tailRise, width: R.tail },
  leaf: {
    paddingHorizontal: R.padX, paddingVertical: R.padY, gap: R.gap, borderRadius: R.radius, borderTopLeftRadius: R.radius, borderBottomRightRadius: R.stem,
    borderCurve: 'continuous',
  },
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
  kept: { flexDirection: 'row', alignItems: 'center', gap: R.actionGap },
  keptStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  keptText: { flex: 1, minWidth: 0 },
  slip: {
    flexDirection: 'row', alignItems: 'center', gap: R.gap, paddingHorizontal: R.slipPadX, paddingVertical: R.slipPadY, borderRadius: R.slipRadius,
    backgroundColor: review.color.sunGlow, boxShadow: review.shadow.chip,
  },
  slipCheck: { flexShrink: 0 },
  undo: { minHeight: R.action, justifyContent: 'center', paddingHorizontal: R.slipPadX, borderRadius: R.action / 2 },
});
