// The pieces of the Progress ranges and movement pages: the range bar, the range's totals, a movement row, the
// per-workout trend, the number that rolls, and the hold that keeps a previous range on screen while the next one loads.
// Presentation only; every value arrives already derived (progressModel.ts) from what the server returned, and nothing
// here fetches, stores or invents a number.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import type { AppMode } from '../../api/domain';
import { InlineStatus } from '../shared/inline';
import { Icon } from '../shared/icons';
import { fadeTiming, haptic, motionDuration, springConfig, staggerDelay } from '../shared/motion';
import { AnimatedNumber, PressFeedback } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { ChoiceRow, Choices, MetaLine, PlainAction, Segmented, Txt } from '../shared/ui';
import { useScreenReaderEnabled } from '../shared/useScreenReader';
import { LoadingSkeleton } from '../../variants/a/components';
import { tabular, useTextScale } from '../../variants/a/theme';
import type { ColorRole } from '../../variants/a/theme';
import { TC } from './copy';
import { formatNumber, loadLabel, plural, weekLabel } from './model';
import {
  heldCaption, RANGE_IDS, rangeHeading, rangePending, totalsAnnouncement, trendHeights, type MovementSummary, type RangeId,
  type RangeTotals, type SeriesPoint,
} from './progressModel';

type Unit = 'kg' | 'lb';

/** Words these parts add beside the shared training copy. */
const PC = {
  updating: 'Updating…',
  latest: 'Latest',
  best: 'Best',
  showValues: 'Show values',
  hideValues: 'Hide values',
  showValuesLabel: (title: string) => `Show values: ${title}`,
  hideValuesLabel: (title: string) => `Hide values: ${title}`,
} as const;

const roundedCount = (n: number) => formatNumber(Math.round(n));

/* ---------------- ProgressNumber ---------------- */

/**
 * A figure that rolls to its new value when the range or the data changes, and shows the final value at once on first
 * paint, under Reduce Motion and with a screen reader running. Key it by the metric (never by range or value) so a range
 * switch rolls from the previous number instead of remounting. Its accessibility label is always the final value.
 */
export function ProgressNumber({ value, format = roundedCount, role = 'bodyStrong', tone, testID, accessibilityLabel }: {
  value: number; format?: (n: number) => string; role?: 'stat' | 'bodyStrong' | 'value'; tone?: ColorRole;
  testID?: string; accessibilityLabel?: string;
}) {
  const reduce = useReduceMotion();
  const reader = useScreenReaderEnabled();
  return (
    <AnimatedNumber value={value} format={format} role={role} tone={tone} testID={testID} style={tabular}
      durationMs={reduce || reader ? 0 : motionDuration.value} accessibilityLabel={accessibilityLabel} />
  );
}

/* ---------------- Holding a previous range while the next one loads ---------------- */

/**
 * What to draw while a newly chosen range loads: the settled view when there is one; otherwise, while `pending`, the last
 * settled view drawn (`held`), so choosing a range never wipes the page blank. An answer that is not a view (an error, too
 * many pages) ends the hold: that is shown on its own, and a later wait starts with nothing held.
 */
export function useHeldWhilePending<T>(settled: T | null, pending: boolean): { shown: T | null; held: boolean } {
  const last = useRef<T | null>(null);
  const shown = settled ?? (pending ? last.current : null);
  useEffect(() => { last.current = shown; });
  return { shown, held: settled === null && shown !== null };
}

/** How far a held range fades: one scrim's worth of veil over it, still legible, plainly not the current answer. */
const HELD_OPACITY = t.opacity.visible - t.opacity.scrim;

/**
 * The region a held view is drawn in. Held, it fades back, takes no touches and is hidden from a screen reader (the pending
 * line above it is what a reader hears); its `testID` gains `-held`. The region stays mounted either way, so it fades
 * rather than flashes, and the trend bars inside it move from the held heights to the new ones instead of redrawing.
 */
export function HeldRegion({ held, children, style, testID }: { held: boolean; children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const reduce = useReduceMotion();
  const opacity = useSharedValue<number>(held ? HELD_OPACITY : t.opacity.visible);
  useEffect(() => {
    opacity.value = withTiming(held ? HELD_OPACITY : t.opacity.visible, fadeTiming(reduce));
  }, [held, reduce, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Reanimated.View testID={testID && held ? `${testID}-held` : testID} style={[style, fade, held ? s.inert : null]}
      accessibilityElementsHidden={held} importantForAccessibility={held ? 'no-hide-descendants' : 'auto'}>
      {children}
    </Reanimated.View>
  );
}

/**
 * The subtle line above a held view: what is loading ("Loading older workouts…" while older pages arrive), and whose
 * figures are still on screen ("Showing all time while this range loads.").
 */
export function PendingLine({ state, shown }: { state: 'loading' | 'partial-loading'; shown: RangeId }) {
  const older = state === 'partial-loading';
  return (
    <View style={s.pending}>
      <InlineStatus tone="busy" message={older ? TC.rangeLoading : PC.updating} testID={older ? 'a-progress-range-loading' : 'a-progress-range-updating'} />
      <Txt role="meta" tone="secondary" testID="a-progress-held-caption">{heldCaption(shown)}</Txt>
    </View>
  );
}

/* ---------------- RangeBar ---------------- */

/** 4 weeks, 12 weeks, All time. A segmented control at standard text; three radio rows at large text. Never truncates. */
export function RangeBar({ value, onChange, testID = 'a-progress-range' }: { value: RangeId; onChange: (range: RangeId) => void; testID?: string }) {
  const { large } = useTextScale();
  const items = RANGE_IDS.map((id) => ({ value: id, label: TC.rangeOption[id] }));
  if (!large) {
    return <Segmented testID={testID} items={items} selected={value} onSelect={(next) => { if (next !== value) onChange(next); }} />;
  }
  return (
    <Choices>
      {items.map((item) => (
        <ChoiceRow key={item.value} testID={`${testID}-${item.value}`} title={item.label} selected={item.value === value}
          silent={item.value === value} onPress={() => { if (item.value !== value) onChange(item.value); }} />
      ))}
    </Choices>
  );
}

/* ---------------- RangeSummary ---------------- */

export type RangeSummaryState = 'ready' | 'loading' | 'error' | 'partial-loading' | 'partial-failed' | 'too-many';

/**
 * The totals for the chosen range. The finished-workouts count is the one focal figure and its own accessible element
 * (`a-progress-stat`); the rows below it are elements of their own too. After a range change the whole summary is
 * announced once, when its numbers are ready, and between two ready ranges the figures roll. While the range loads it
 * shows the `held` range's totals, faded, under a line that names them (their test IDs end in `-held`); the new figures
 * then land with the fade back in. With nothing to hold it shows a skeleton. Never a partial number.
 */
export function RangeSummary({ range, totals, mode, unit, state, activeIncluded, held, onRetry, onShowAllTime, testID = 'a-progress-summary' }: {
  range: RangeId; totals: RangeTotals | null; mode: AppMode; unit: Unit; state: RangeSummaryState;
  /** Say that a workout in progress is part of these totals (only when the caller has that workout to show). */
  activeIncluded?: boolean;
  /** The last settled range and its totals, kept on screen while `state` is still loading. */
  held?: { range: RangeId; totals: RangeTotals } | null;
  onRetry: () => void; onShowAllTime: () => void; testID?: string;
}) {
  const heading = rangeHeading(range);
  const shown = state === 'ready' ? totals : null;
  // The first ready render is the screen's own arrival; only a later range change is announced.
  const announced = useRef<RangeId | null>(null);
  useEffect(() => {
    if (!shown) return;
    if (announced.current === null) { announced.current = range; return; }
    if (announced.current === range) return;
    announced.current = range;
    AccessibilityInfo.announceForAccessibility(totalsAnnouncement(range, shown, mode, unit));
  }, [shown, range, mode, unit]);

  const holding = state !== 'ready' && rangePending(state) && held ? held : null;
  if (state !== 'ready' && !holding) {
    return <RangeStatus range={range} state={state} onRetry={onRetry} onShowAllTime={onShowAllTime} testID={testID} />;
  }
  const figures = holding ? holding.totals : totals;
  if (!figures) return <View testID={testID} />;
  const id = (base: string) => (holding ? `${base}-held` : base);
  const empty = figures.completedSessions === 0 && figures.confirmedSets === 0 && figures.repetitions === 0;
  return (
    <View testID={testID} style={s.stack}>
      {holding && rangePending(state) ? <PendingLine state={state} shown={holding.range} /> : null}
      <HeldRegion held={!!holding}>
        {/* Keyed by the hold: figures leaving it land on the new range's values with the fade instead of rolling there. */}
        <View key={holding ? 'held' : 'live'} style={s.stack}>
          <View accessible accessibilityLabel={`${figures.completedSessions} ${TC.workoutsFinished(figures.completedSessions)}`} style={s.stat} testID={id('a-progress-stat')}>
            <ProgressNumber role="stat" value={figures.completedSessions} />
            <Txt role="body" tone="secondary">{TC.workoutsFinished(figures.completedSessions)}</Txt>
          </View>
          <View style={s.lines}>
            <SummaryLine metric="sets" value={figures.confirmedSets} text={figures.confirmedSets === 1 ? 'confirmed set' : 'confirmed sets'} held={!!holding} />
            <SummaryLine metric="reps" value={figures.repetitions} text={figures.repetitions === 1 ? 'rep' : 'total reps'} held={!!holding} />
            {mode === 'advanced' && figures.volumeKg > 0 ? (
              <View accessible accessibilityLabel={`${loadLabel(figures.volumeKg, unit)} total volume`} style={s.line} testID={id('a-progress-volume')}>
                <VolumeFigure kg={figures.volumeKg} unit={unit} />
                <Txt role="body" style={s.shrink}>total volume</Txt>
              </View>
            ) : null}
          </View>
        </View>
      </HeldRegion>
      {!holding && activeIncluded && figures.includesActive ? <Txt role="meta" tone="secondary">{TC.statsActiveIncluded}</Txt> : null}
      {!holding && empty && range !== 'all' ? (
        <>
          <Txt role="meta" tone="secondary" testID="a-progress-range-empty">{TC.rangeEmpty(heading)}</Txt>
          <PlainAction label={TC.showAllTime} captureId="a-progress-show-all" chevron={null} onPress={onShowAllTime} />
        </>
      ) : null}
    </View>
  );
}

/**
 * Why a ranged figure is not shown yet: a skeleton while it loads (with "Loading older workouts…" while older pages are
 * fetched), or the reason it cannot be shown and the way out, All time. Never a partial number.
 */
export function RangeStatus({ range, state, onRetry, onShowAllTime, testID }: {
  range: RangeId; state: Exclude<RangeSummaryState, 'ready'>; onRetry: () => void; onShowAllTime: () => void; testID?: string;
}) {
  if (state === 'loading' || state === 'partial-loading') {
    return (
      <View testID={testID} style={s.stack}>
        <LoadingSkeleton />
        {state === 'partial-loading' ? <InlineStatus tone="busy" message={TC.rangeLoading} testID="a-progress-range-loading" /> : null}
      </View>
    );
  }
  return (
    <View testID={testID} style={s.stack}>
      {state === 'too-many'
        ? <Txt role="body" tone="secondary" testID="a-progress-range-too-many">{TC.rangeTooMany}</Txt>
        : <InlineStatus tone="error" testID="a-progress-range-error" onRetry={onRetry}
          message={state === 'error' ? TC.historyLoadFailed : TC.rangeLoadFailed(rangeHeading(range))} />}
      {range !== 'all' ? <PlainAction label={TC.showAllTime} captureId="a-progress-show-all" chevron={null} onPress={onShowAllTime} /> : null}
    </View>
  );
}

/** The value column every summary figure shares, so sets, reps and volume line up at any text size. */
function useValueColumn() {
  const { scaleFor } = useTextScale();
  return t.type.bodyStrong.fontSize * scaleFor('bodyStrong') * t.page.progress.summaryValueColumn;
}

function SummaryLine({ metric, value, text, held }: { metric: string; value: number; text: string; held?: boolean }) {
  const minWidth = useValueColumn();
  return (
    <View accessible accessibilityLabel={`${formatNumber(value)} ${text}`} style={s.line} testID={`a-progress-${metric}${held ? '-held' : ''}`}>
      <View style={{ minWidth }}><ProgressNumber role="bodyStrong" value={value} /></View>
      <Txt role="body" style={s.shrink}>{text}</Txt>
    </View>
  );
}

function VolumeFigure({ kg, unit }: { kg: number; unit: Unit }) {
  const minWidth = useValueColumn();
  return (
    <View style={{ minWidth }}>
      <ProgressNumber role="bodyStrong" value={kg} format={(n) => loadLabel(n, unit)} accessibilityLabel={loadLabel(kg, unit)} />
    </View>
  );
}

/* ---------------- MovementStatRow ---------------- */

/** One movement in the By movement list. It opens that movement's page. Sets and reps in both modes; the best load only in Advanced. */
export function MovementStatRow({ name, summary, mode, unit, onPress, last }: {
  name: string; summary: MovementSummary; mode: AppMode; unit: Unit; onPress: () => void; last?: boolean;
}) {
  const { large } = useTextScale();
  const meta = [plural(summary.confirmedSets, 'set', 'sets'), plural(summary.repetitions, 'rep', 'reps')];
  if (mode === 'advanced' && summary.bestKg > 0) meta.push(`best ${loadLabel(summary.bestKg, unit)}`);
  return (
    <PressFeedback kind="row" testID={`a-progress-movement-${summary.exerciseId}`} onPress={onPress}
      accessibilityLabel={`${name}, ${meta.join(', ')}`} accessibilityHint={TC.byMovementHint}
      style={[s.row, last && s.last]}>
      <View style={s.rowText}>
        <Txt role="bodyStrong">{name}</Txt>
        {large ? meta.map((item) => <Txt key={item} role="meta" tone="secondary" style={tabular}>{item}</Txt>) : <MetaLine items={meta} />}
      </View>
      <View style={s.chevron}><Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} /></View>
    </PressFeedback>
  );
}

/* ---------------- SessionTrend ---------------- */

const STUB = t.space.s4;

/**
 * One bar of a trend. The bar keeps its own height between renders, so a new metric, range or value springs from
 * wherever the bar is now (mid-flight included: a new target replaces the running spring) rather than collapsing to the
 * baseline and growing again. Only its first appearance grows from the baseline, staggered by position. Under Reduce
 * Motion every change, the first included, lands at once.
 */
function TrendBar({ height, highlighted, index }: { height: number; highlighted: boolean; index: number }) {
  const reduce = useReduceMotion();
  const shown = useSharedValue<number>(reduce ? height : 0);
  const entered = useRef(false);
  const enterIndex = useRef(index);
  useEffect(() => {
    if (reduce) {
      cancelAnimation(shown);
      shown.value = height;
    } else {
      const spring = withSpring(height, springConfig('gentle', false));
      shown.value = entered.current ? spring : withDelay(staggerDelay(enterIndex.current, false, motionDuration.staggerRow), spring);
    }
    entered.current = true;
  }, [height, reduce, shown]);
  const style = useAnimatedStyle(() => ({ height: shown.value }));
  return <Reanimated.View style={[s.bar, highlighted && s.barHighlighted, style]} />;
}

const dateOf = (iso: string) => weekLabel(new Date(iso));

/**
 * The movement's best (or total reps) per workout, oldest to newest, at most a dozen bars. One image element with one
 * sentence for a screen reader, and a Show values table beside it that lists every point as its own row. Touching a bar
 * reads it out above the chart (the latest until another is chosen). Hidden at large text and under two workouts: the list below
 * carries every value. Bars are keyed by workout, so a new range or metric moves the bars that stay instead of redrawing.
 */
export function SessionTrend({ points, metric, unit, title, testID = 'a-movement-trend' }: {
  points: readonly SeriesPoint[]; metric: 'bestKg' | 'reps'; unit: Unit; title: string; testID?: string;
}) {
  const { large } = useTextScale();
  const [focus, setFocus] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  if (points.length < 2 || large) return null;
  const valueOf = (point: SeriesPoint) => (metric === 'bestKg' ? point.bestKg : point.reps);
  const text = (point: SeriesPoint) => (metric === 'bestKg' ? loadLabel(point.bestKg, unit) : plural(point.reps, 'rep', 'reps'));
  const values = points.map(valueOf);
  const heights = trendHeights(values, L.chart.maxBarHeight, STUB);
  const max = Math.max(...values);
  const bestIndex = values.lastIndexOf(max);
  const last = points.length - 1;
  const focused = focus === null ? -1 : points.findIndex((point) => point.sessionId === focus);
  const focusIndex = focused < 0 ? last : focused;
  const best = points[bestIndex];
  const bestLine = `Best ${text(best)}, ${dateOf(best.startedAt)}`;
  const latestLine = bestIndex === last ? null : `Latest ${text(points[last])}, ${dateOf(points[last].startedAt)}`;
  const label = TC.trendLabel(title, points.map((point) => `${dateOf(point.startedAt)} ${text(point)}`).join('; '), `Best ${text(best)} on ${dateOf(best.startedAt)}.`);
  const tags = [dateOf(points[focusIndex].startedAt), ...(focusIndex === last ? [PC.latest] : []), ...(focusIndex === bestIndex ? [PC.best] : [])];
  const choose = (sessionId: string) => {
    if (sessionId === (focus ?? points[last].sessionId)) return;
    haptic('selection');
    setFocus(sessionId);
  };
  return (
    <View style={s.trendBlock}>
      <View accessible accessibilityRole="image" accessibilityLabel={label} testID={testID} style={s.trend}>
        <View style={s.readout} testID={`${testID}-readout`}>
          <Txt role="bodyStrong" style={tabular}>{text(points[focusIndex])}</Txt>
          <Txt role="meta" tone="secondary" style={[tabular, s.shrink]}>{tags.join(' · ')}</Txt>
        </View>
        <View style={s.bars}>
          {points.map((point, i) => (
            <Pressable key={point.sessionId} accessible={false} testID={`${testID}-bar-${point.sessionId}`}
              onPress={() => choose(point.sessionId)} style={({ pressed }) => [s.barColumn, pressed && s.barPressed]}>
              <TrendBar height={heights[i]} highlighted={i === focusIndex} index={i} />
            </Pressable>
          ))}
        </View>
        <View style={s.axis}>
          <Txt role="caption" tone="secondary" style={tabular}>{dateOf(points[0].startedAt)}</Txt>
          <Txt role="caption" tone="secondary" style={tabular}>{dateOf(points[last].startedAt)}</Txt>
        </View>
        <MetaLine items={latestLine ? [bestLine, latestLine] : [bestLine]} />
      </View>
      <PlainAction label={table ? PC.hideValues : PC.showValues} accessibilityLabel={table ? PC.hideValuesLabel(title) : PC.showValuesLabel(title)}
        captureId={`${testID}-values`} chevron={table ? 'chevron-up' : 'chevron-down'} expanded={table} onPress={() => setTable((open) => !open)} />
      {table ? <TrendTable points={points} text={text} bestIndex={bestIndex} testID={`${testID}-table`} /> : null}
    </View>
  );
}

/** The trend as rows, oldest to newest like the bars: each a date and its value, one accessible element per row. */
function TrendTable({ points, text, bestIndex, testID }: {
  points: readonly SeriesPoint[]; text: (point: SeriesPoint) => string; bestIndex: number; testID: string;
}) {
  const last = points.length - 1;
  return (
    <View testID={testID} style={s.table}>
      {points.map((point, i) => {
        const tag = i === bestIndex ? PC.best : i === last ? PC.latest : null;
        return (
          <View key={point.sessionId} accessible testID={`${testID}-${point.sessionId}`} style={[s.tableRow, i === last && s.last]}
            accessibilityLabel={`${dateOf(point.startedAt)}, ${text(point)}${tag ? `, ${tag.toLowerCase()}` : ''}`}>
            <Txt role="body" tone="secondary" style={[tabular, s.shrink]}>{tag ? `${dateOf(point.startedAt)} · ${tag}` : dateOf(point.startedAt)}</Txt>
            <Txt role="bodyStrong" style={tabular}>{text(point)}</Txt>
          </View>
        );
      })}
    </View>
  );
}

/* ---------------- CoverageLine ---------------- */

export function CoverageLine({ text, testID }: { text: string; testID?: string }) {
  return <Txt role="meta" tone="secondary" testID={testID}>{text}</Txt>;
}

const s = StyleSheet.create({
  stack: { gap: t.space.s12 },
  lines: { gap: t.space.s4 },
  pending: { gap: t.space.s4 },
  inert: { pointerEvents: 'none' },
  stat: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8, flexWrap: 'wrap' },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8, minHeight: t.page.progress.summaryRowMinHeight },
  shrink: { flexShrink: 1 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.historyRow.minHeight,
    paddingVertical: L.historyRow.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  last: { borderBottomWidth: 0 },
  rowText: { flex: 1, gap: L.historyRow.titleDetailGap },
  chevron: { width: L.historyRow.chevronTarget, height: L.historyRow.chevronTarget, alignItems: 'center', justifyContent: 'center' },
  trendBlock: { gap: t.space.s4 },
  trend: { gap: L.chart.labelGap },
  readout: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8, minHeight: L.chart.valueHeight },
  bars: { height: L.chart.maxBarHeight, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: L.chart.baselineWidth, borderBottomColor: t.color.controlBorder },
  barColumn: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: t.space.s4 },
  bar: { width: '100%', maxWidth: L.chart.barWidth, backgroundColor: t.color.chart, borderTopLeftRadius: t.radius.chartUnit, borderTopRightRadius: t.radius.chartUnit, borderCurve: 'continuous' },
  barHighlighted: { backgroundColor: t.color.chartSelected },
  barPressed: { backgroundColor: t.color.selection, borderTopLeftRadius: t.radius.chartUnit, borderTopRightRadius: t.radius.chartUnit },
  axis: { flexDirection: 'row', justifyContent: 'space-between', minHeight: L.chart.labelHeight },
  table: { borderTopWidth: t.stroke.divider, borderTopColor: t.color.line },
  tableRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s12, minHeight: L.targetTable.rowMinHeight,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
});
