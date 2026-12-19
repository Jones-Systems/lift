// The verified plan, as the Ready card. Every field comes from `readySummary` (a decoded receipt or a readback);
// nothing is invented. The card unfolds about its top crease on the paper hinge spring, then its rows rise in
// with a 40 ms stagger. While it is still folded the paper is shaded (ink at a few percent, fading as it opens),
// so the hinge reads as paper turning toward the light. Reduce Motion: a 120 ms fade, no rotation, no shade, rows
// together. With the unfold flag off the card rises 8 pt on `smooth` like any other block.
//
// The head row is the continuity source for the first workout's plan-name line. When the person taps Start
// (`settled`), any unfinished unfold lands at once, so the handoff measures a flat, opaque card and the title
// flies from where it really is.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { Txt } from '../../../variants/a/primitives';
import { useEssentialOutline } from '../../../variants/a/theme';
import { PAPER_HINGE_SPRING } from '../../shared/illustration';
import { fadeTiming, staggerDelay } from '../../shared/motion';
import { ContinuitySource } from '../../shared/motionContinuity';
import { useReduceMotion } from '../../shared/motionProvider';
import { Entrance } from '../../shared/motionPrimitives';
import { t } from '../../shared/tokens';
import { surfaceStyle } from '../../shared/light';
import { COPY } from './copy';
import type { ReadySummary } from './readyModel';

/** The card begins to unfold this long after the screen appears (the figure and sun start at once). */
const UNFOLD_DELAY_MS = 120;
const ROW_DELAY_MS = 200;
const PERSPECTIVE = 800;
const FOLDED_DEG = -90;
/** The ink shade on the folded paper, at fully folded; it reaches zero as the card lies flat. */
const FOLD_SHADE = 0.08;

export function ReadyCard({ summary, unfold, settled = false }: {
  summary: ReadySummary; unfold: boolean;
  /** The first workout is starting: finish any unfold now so the continuity capture sees the flat card. */
  settled?: boolean;
}) {
  const reduce = useReduceMotion();
  const outline = useEssentialOutline();
  const hinge = unfold && !reduce;
  const open = useSharedValue(hinge ? 0 : 1);
  const opacity = useSharedValue(unfold ? 0 : 1);
  useEffect(() => {
    if (!unfold) return;
    if (reduce) { open.value = 1; opacity.value = withTiming(1, fadeTiming(reduce)); return; }
    open.value = withDelay(UNFOLD_DELAY_MS, withSpring(1, { ...PAPER_HINGE_SPRING }));
    opacity.value = withDelay(UNFOLD_DELAY_MS, withTiming(1, fadeTiming(reduce)));
  }, [unfold, reduce]);
  // Reduce Motion turning on mid-unfold, or the start handoff: the card lies flat at once.
  useEffect(() => {
    if (!settled && !reduce) return;
    cancelAnimation(open);
    open.value = 1;
    if (settled) { cancelAnimation(opacity); opacity.value = 1; }
  }, [settled, reduce]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: hinge ? [{ perspective: PERSPECTIVE }, { rotateX: `${(1 - open.value) * FOLDED_DEG}deg` }] : [],
    transformOrigin: 'top',
  }));
  const shade = useAnimatedStyle(() => ({ opacity: hinge ? (1 - open.value) * FOLD_SHADE : 0 }));
  const rowDelay = (index: number) => (reduce ? 0 : ROW_DELAY_MS + staggerDelay(index, reduce));
  const body = (
    <View testID="a-ready-plan" style={[s.card, outline]}>
      {/* The head row is the source of the continuity id `today-workout:{planId}` (Z0 contract, critic-d2-d3-handoff
          §5.2): the first workout's plan-name line grows from it. Only the head, so the height ratio keeps the morph. */}
      <ContinuitySource id={`today-workout:${summary.planId}`} testID="a-ready-continuity" style={s.head}
        ghost={<View style={s.head}><Txt role="sectionTitle" style={s.flex}>{summary.planName}</Txt>
          <Txt role="meta" tone="secondary">{summary.duration}</Txt></View>}>
        <Txt role="sectionTitle" style={s.flex}>{summary.planName}</Txt>
        <Txt role="meta" tone="secondary" testID="a-ready-duration">{summary.duration}</Txt>
      </ContinuitySource>
      <View style={s.list}>
        {summary.movements.map((name, index) => (
          <Entrance key={`${name}-${index}`} from="up" delay={rowDelay(index)}><Txt role="body">{name}</Txt></Entrance>
        ))}
        {summary.more > 0 ? <Entrance from="up" delay={rowDelay(summary.movements.length)}><Txt role="meta" tone="secondary">{COPY.ready.more(summary.more)}</Txt></Entrance> : null}
      </View>
      {summary.days ? <Txt role="bodyStrong" testID="a-ready-days">{summary.days}</Txt> : null}
      {summary.injury ? <Txt role="meta" tone="secondary" testID="a-ready-injury">{summary.injury}</Txt> : null}
      {hinge ? (
        <Reanimated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, s.shade, shade]} />
      ) : null}
    </View>
  );
  if (!unfold) return <Entrance from="up">{body}</Entrance>;
  return <Reanimated.View testID="a-ready-hinge" style={style}>{body}</Reanimated.View>;
}

const s = StyleSheet.create({
  card: { gap: t.space.s12, padding: t.space.s20, borderRadius: t.radius.selectedPlan, backgroundColor: t.color.surface, borderWidth: t.stroke.control, borderColor: t.color.line, ...surfaceStyle('card') },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: t.space.s12, flexWrap: 'wrap' },
  flex: { flex: 1 },
  list: { gap: t.space.s8 },
  shade: { borderRadius: t.radius.selectedPlan, backgroundColor: t.color.ink },
});
