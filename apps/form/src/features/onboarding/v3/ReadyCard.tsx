// The verified plan, as the Ready card. Every field comes from `readySummary` (a decoded receipt or a readback);
// nothing is invented. The card unfolds about its top crease on the paper hinge spring, then its rows rise in
// with a 40 ms stagger. Reduce Motion: a 120 ms fade, no rotation, rows together. With the unfold flag off the
// card rises 8 pt on `smooth` like any other block.
import { tokens as v3 } from '../../shared/editions.tokens';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useLiveDesign } from '../../../coreLab/live/context';
import { Txt } from '../../../variants/a/primitives';
import { useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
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

export function ReadyCard({ summary, unfold }: { summary: ReadySummary; unfold: boolean }) {
  const theme = useLiveDesign()?.theme;
  const { large } = useTextScale();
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
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: hinge ? [{ perspective: PERSPECTIVE }, { rotateX: `${(1 - open.value) * FOLDED_DEG}deg` }] : [],
    transformOrigin: 'top',
  }));
  const rowDelay = (index: number) => (reduce ? 0 : ROW_DELAY_MS + staggerDelay(index, reduce));
  const heading = theme && { fontFamily: theme.display, color: theme.ink };
  const caption = theme && { fontFamily: theme.body, color: theme.muted };
  const head = theme && large ? s.stacked : s.head;
  const title = <Txt role="sectionTitle" style={heading ? [!large && s.flex, heading] : s.flex}>{summary.planName}</Txt>;
  const movementCount = summary.movements.length + summary.more;
  const card = theme ? {
    borderColor: theme.id === 'pace' ? theme.ink : theme.line, borderWidth: theme.id === 'pace' ? 2 : 1,
    borderRadius: theme.radius, padding: v3.space.s18, gap: v3.space.s12, backgroundColor: theme.card,
  } : s.card;
  const body = (
    <View testID="a-ready-plan" style={[card, outline]}>
      {/* The head row is the source of the continuity id `today-workout:{planId}` (Z0 contract, critic-d2-d3-handoff
          §5.2): the first workout's plan-name line grows from it. Only the head, so the height ratio keeps the morph. */}
      <ContinuitySource id={`today-workout:${summary.planId}`} testID="a-ready-continuity" style={head}
        ghost={<View style={head}>{title}<Txt role="meta" tone="secondary" style={caption}>{summary.duration}</Txt></View>}>
        {title}
        <Txt role="meta" tone="secondary" style={caption} testID="a-ready-duration">{summary.duration}</Txt>
      </ContinuitySource>
      <View style={theme && movementCount ? [s.list, s.ruled, { borderColor: theme.line }] : s.list}>
        {theme && movementCount > 0 && (
          <Txt role="meta" style={{ color: theme.muted, fontFamily: theme.bold }} testID="a-ready-count">
            {`${movementCount} ${movementCount === 1 ? 'movement' : 'movements'} per workout`}
          </Txt>
        )}
        {summary.movements.map((name, index) => (
          <Entrance key={`${name}-${index}`} from="up" delay={rowDelay(index)} style={theme && s.movement}>
            {theme && <View style={[s.dot, theme.id === 'pace' && s.lane, theme.id === 'grove' && s.leaf, { backgroundColor: theme.action }]} />}
            <Txt role="body" style={theme && { flex: 1, color: theme.ink, fontFamily: theme.body }}>{name}</Txt>
          </Entrance>
        ))}
        {summary.more > 0 && (!theme || summary.movements.length > 0) && (
          <Entrance from="up" delay={rowDelay(summary.movements.length)}>
            <Txt role="meta" tone="secondary" style={caption}>{COPY.ready.more(summary.more)}</Txt>
          </Entrance>
        )}
      </View>
      {summary.days && theme ? (
        <View style={[s.week, { backgroundColor: theme.soft, borderRadius: theme.radius / 2 }]}>
          <Icon name="calendar-check" color={theme.action} size={26} />
          <View style={s.flex}>
            <Txt role="meta" style={caption}>Repeats every week</Txt>
            <Txt role="bodyStrong" testID="a-ready-days" style={{ color: theme.action, fontFamily: theme.bold }}>{summary.days}</Txt>
          </View>
        </View>
      ) : summary.days ? <Txt role="bodyStrong" testID="a-ready-days">{summary.days}</Txt> : null}
      {summary.injury ? <Txt role="meta" tone="secondary" style={caption} testID="a-ready-injury">{summary.injury}</Txt> : null}
    </View>
  );
  if (!unfold) return <Entrance from="up">{body}</Entrance>;
  return <Reanimated.View style={style}>{body}</Reanimated.View>;
}

const s = StyleSheet.create({
  card: { gap: t.space.s12, padding: t.space.s20, borderRadius: t.radius.selectedPlan, backgroundColor: t.color.surface, borderWidth: t.stroke.control, borderColor: t.color.line, ...surfaceStyle('card') },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: t.space.s12, flexWrap: 'wrap' },
  flex: { flex: 1 },
  stacked: { gap: v3.space.s4 },
  list: { gap: t.space.s8 },
  ruled: { borderTopWidth: v3.stroke.line, paddingTop: v3.space.s12 },
  week: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, paddingVertical: v3.space.s10, paddingHorizontal: v3.space.s14 },
  movement: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s10 },
  dot: { width: v3.size.pt10, height: v3.size.pt10, borderRadius: v3.radius.r5 },
  lane: { borderRadius: 0, transform: [{ skewX: '-14deg' }] },
  leaf: { borderRadius: 0, borderTopLeftRadius: v3.radius.r9, borderBottomRightRadius: v3.radius.r9 },
});
