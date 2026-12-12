// The pieces of the Progress ranges and movement pages: the range bar, the range's totals, a movement row, the
// per-workout trend, and the number that rolls. The optional highlight uses the same covered history as the range.
import { tokens as v3 } from '../shared/editions.tokens';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import type { AppMode } from '../../api/domain';
import { useLiveDesign } from '../../coreLab/live/context';
import type { HighlightProps } from '../../coreLab/live/progress';
import { InlineStatus } from '../shared/inline';
import { Icon } from '../shared/icons';
import { motionDuration, springConfig, staggerDelay } from '../shared/motion';
import { AnimatedNumber, PressFeedback } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { ChoiceRow, Choices, MetaLine, PlainAction, Segmented, selectionHaptic, Txt } from '../shared/ui';
import { useScreenReaderEnabled } from '../shared/useScreenReader';
import { webChoice } from '../shared/webChoice';
import { LoadingSkeleton } from '../../variants/a/components';
import { tabular, useTextScale } from '../../variants/a/theme';
import type { ColorRole } from '../../variants/a/theme';
import { TC } from './copy';
import { formatNumber, loadLabel, plural, weekLabel } from './model';
import {
  RANGE_IDS, rangeHeading, totalsAnnouncement, type MovementSummary, type RangeId, type RangeTotals, type SeriesPoint,
} from './progressModel';

type Unit = 'kg' | 'lb';

const roundedCount = (n: number) => formatNumber(Math.round(n));

export function ProgressHighlight(props: HighlightProps) {
  const design = useLiveDesign();
  if (!design) return null;
  const { LiveProgress } = require('../../coreLab/live/progress') as typeof import('../../coreLab/live/progress');
  return <LiveProgress {...props} theme={design.theme} />;
}

/* ---------------- ProgressNumber ---------------- */

/**
 * A figure that rolls to its new value when the range or the data changes, and shows the final value at once on first
 * paint, under Reduce Motion and with a screen reader running. Key it by the metric (never by range or value) so a range
 * switch rolls from the previous number instead of remounting. Live editions show the final value immediately.
 * Its accessibility label is always the final value.
 */
export function ProgressNumber({ value, format = roundedCount, role = 'bodyStrong', tone, testID, accessibilityLabel }: {
  value: number; format?: (n: number) => string; role?: 'stat' | 'bodyStrong' | 'value'; tone?: ColorRole;
  testID?: string; accessibilityLabel?: string;
}) {
  const reduce = useReduceMotion();
  const reader = useScreenReaderEnabled();
  const design = useLiveDesign();
  if (design) {
    const { theme } = design;
    const fontFamily = theme.id === 'pace' ? 'BarlowSemiCondensed700' : role === 'stat' ? theme.display : theme.bold;
    return (
      <Txt role={role} tone={tone} testID={testID} accessibilityLabel={accessibilityLabel ?? format(value)}
        style={[tabular, { fontFamily, color: theme.ink }]}>{format(value)}</Txt>
    );
  }
  return (
    <AnimatedNumber value={value} format={format} role={role} tone={tone} testID={testID} style={tabular}
      durationMs={reduce || reader ? 0 : motionDuration.value} accessibilityLabel={accessibilityLabel} />
  );
}

/* ---------------- RangeBar ---------------- */

export function useRangeLayout() {
  const { large, fontScale } = useTextScale();
  const theme = useLiveDesign()?.theme;
  return { theme, stacked: theme ? fontScale > 1.3 : large };
}

/** 4 weeks, 12 weeks, All time. A segmented control at standard text; three radio rows at large text. Never truncates. */
export function RangeBar({ value, onChange, testID = 'a-progress-range' }: { value: RangeId; onChange: (range: RangeId) => void; testID?: string }) {
  const { theme, stacked } = useRangeLayout();
  const items = RANGE_IDS.map((id) => ({ value: id, label: TC.rangeOption[id] }));
  if (theme) {
    const radius = theme.id === 'pace' ? theme.radius : 28;
    return (
      <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel="Time range" aria-orientation={stacked ? 'vertical' : 'horizontal'}
        style={[s.periods, !stacked && s.horizontal, { backgroundColor: theme.soft, borderRadius: radius }]}>
        {items.map(item => {
          const checked = item.value === value;
          return (
            <Pressable key={item.value} testID={`${testID}-${item.value}`} accessibilityRole="radio"
              accessibilityLabel={item.label} accessibilityState={{ checked }} {...webChoice('radio', { checked })}
              tabIndex={Platform.OS === 'web' ? (checked ? 0 : -1) : undefined}
              onPress={() => {
                if (checked) return;
                selectionHaptic();
                onChange(item.value);
              }}
              style={({ pressed }) => [s.period, !stacked && s.segment, { borderRadius: radius - 4 },
                checked && { backgroundColor: theme.ink }, pressed && s.pressed]}>
              <Txt role="bodyStrong" style={[s.periodText, { color: checked ? theme.paper : theme.ink, fontFamily: theme.bold }]}>
                {item.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    );
  }
  if (!stacked) {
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
 * announced once, when its numbers are ready. While older pages load it shows a skeleton, never a partial number.
 */
export function RangeSummary({ range, totals, mode, unit, state, activeIncluded, onRetry, onShowAllTime, testID = 'a-progress-summary' }: {
  range: RangeId; totals: RangeTotals | null; mode: AppMode; unit: Unit; state: RangeSummaryState;
  /** Say that a workout in progress is part of these totals (only when the caller has that workout to show). */
  activeIncluded?: boolean;
  onRetry: () => void; onShowAllTime: () => void; testID?: string;
}) {
  const heading = rangeHeading(range);
  const theme = useLiveDesign()?.theme;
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

  if (state !== 'ready') {
    return <RangeStatus range={range} state={state} onRetry={onRetry} onShowAllTime={onShowAllTime} testID={testID} />;
  }
  if (!totals) return <View testID={testID} />;
  const empty = totals.completedSessions === 0 && totals.confirmedSets === 0 && totals.repetitions === 0;
  return (
    <View testID={testID} style={s.stack}>
      <View accessible accessibilityLabel={`${totals.completedSessions} ${TC.workoutsFinished(totals.completedSessions)}`}
        style={[s.stat, theme && s.statRule, theme && { borderBottomColor: theme.line }]} testID="a-progress-stat">
        <ProgressNumber role="stat" value={totals.completedSessions} />
        <Txt role="body" style={theme && { fontFamily: theme.bold }}>{TC.workoutsFinished(totals.completedSessions)}</Txt>
      </View>
      <SummaryLine metric="sets" value={totals.confirmedSets} text={totals.confirmedSets === 1 ? 'confirmed set' : 'confirmed sets'} />
      <SummaryLine metric="reps" value={totals.repetitions} text={totals.repetitions === 1 ? 'rep' : 'total reps'} />
      {mode === 'advanced' && totals.volumeKg > 0 ? (
        <View accessible accessibilityLabel={`${loadLabel(totals.volumeKg, unit)} total volume`}
          style={[s.line, theme && s.liveLine]} testID="a-progress-volume">
          <ProgressNumber role="bodyStrong" value={totals.volumeKg}
            format={(n) => loadLabel(n, unit)} accessibilityLabel={loadLabel(totals.volumeKg, unit)} />
          <Txt role="body" tone={theme ? 'secondary' : 'ink'} style={s.shrink}>total volume</Txt>
        </View>
      ) : null}
      {activeIncluded && totals.includesActive ? <Txt role="meta" tone="secondary">{TC.statsActiveIncluded}</Txt> : null}
      {empty && range !== 'all' ? (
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

function SummaryLine({ metric, value, text }: { metric: string; value: number; text: string }) {
  const { scaleFor } = useTextScale();
  const theme = useLiveDesign()?.theme;
  const minWidth = t.type.bodyStrong.fontSize * scaleFor('bodyStrong') * t.page.progress.summaryValueColumn;
  return (
    <View accessible accessibilityLabel={`${formatNumber(value)} ${text}`} style={[s.line, theme && s.liveLine]} testID={`a-progress-${metric}`}>
      <View style={{ minWidth }}><ProgressNumber role="bodyStrong" value={value} /></View>
      <Txt role="body" tone={theme ? 'secondary' : 'ink'} style={s.shrink}>{text}</Txt>
    </View>
  );
}

/* ---------------- MovementStatRow ---------------- */

/** One movement in the By movement list. It opens that movement's page. Sets and reps in both modes; the best load only in Advanced. */
export function MovementStatRow({ name, summary, mode, unit, onPress, last }: {
  name: string; summary: MovementSummary; mode: AppMode; unit: Unit; onPress: () => void; last?: boolean;
}) {
  const { theme, stacked } = useRangeLayout();
  const meta = [plural(summary.confirmedSets, 'set', 'sets'), plural(summary.repetitions, 'rep', 'reps')];
  if (mode === 'advanced' && summary.bestKg > 0) meta.push(`best ${loadLabel(summary.bestKg, unit)}`);
  return (
    <PressFeedback kind="row" testID={`a-progress-movement-${summary.exerciseId}`} onPress={onPress}
      accessibilityLabel={`${name}, ${meta.join(', ')}`} accessibilityHint={TC.byMovementHint}
      style={[s.row, theme && { borderBottomColor: theme.line }, last && s.last]}>
      <View style={s.rowText}>
        <Txt role="bodyStrong" style={theme && { fontFamily: theme.bold }}>{name}</Txt>
        {stacked ? meta.map((item) => <Txt key={item} role="meta" tone="secondary">{item}</Txt>) : <MetaLine items={meta} />}
      </View>
      <View style={s.chevron}><Icon name="chevron-right" size={L.icon.inline} color={theme?.muted ?? t.color.secondary} /></View>
    </PressFeedback>
  );
}

/* ---------------- SessionTrend ---------------- */

const STUB = t.space.s4;

function TrendBar({ height, selected, index }: { height: number; selected: boolean; index: number }) {
  const reduce = useReduceMotion();
  const grows = !reduce;
  const grown = useSharedValue(grows ? 0 : 1);
  useEffect(() => {
    if (!grows) { grown.value = 1; return; }
    grown.value = 0;
    grown.value = withDelay(staggerDelay(index, false, motionDuration.staggerRow), withSpring(1, springConfig('gentle', false)));
  }, [grows, height, index, grown]);
  const style = useAnimatedStyle(() => ({ height: height * grown.value }));
  return <Reanimated.View style={[s.bar, selected && s.barSelected, style]} />;
}

const dateOf = (iso: string) => weekLabel(new Date(iso));

/**
 * The movement's best (or total reps) per workout, oldest to newest, at most a dozen bars. One image element with one
 * sentence for a screen reader. Hidden at large text and under two workouts: the list below carries every value.
 */
export function SessionTrend({ points, metric, unit, title, testID = 'a-movement-trend' }: {
  points: readonly SeriesPoint[]; metric: 'bestKg' | 'reps'; unit: Unit; title: string; testID?: string;
}) {
  const { large } = useTextScale();
  const design = useLiveDesign();
  if (points.length < 2 || large) return null;
  const TrendArt = design
    ? (require('../../coreLab/live/progress/TrendArt') as typeof import('../../coreLab/live/progress/TrendArt')).TrendArt : null;
  const valueOf = (point: SeriesPoint) => (metric === 'bestKg' ? point.bestKg : point.reps);
  const text = (point: SeriesPoint) => (metric === 'bestKg'
    ? design && !point.bestKg ? 'Body weight' : loadLabel(point.bestKg, unit)
    : plural(point.reps, 'rep', 'reps'));
  const values = points.map(valueOf);
  const max = Math.max(...values);
  const bestIndex = values.lastIndexOf(max);
  const last = points.length - 1;
  const best = points[bestIndex];
  const bestLine = `Best ${text(best)}, ${dateOf(best.startedAt)}`;
  const latestLine = bestIndex === last ? null : `Latest ${text(points[last])}, ${dateOf(points[last].startedAt)}`;
  const label = TC.trendLabel(title, points.map((point) => `${dateOf(point.startedAt)} ${text(point)}`).join('; '), `Best ${text(best)} on ${dateOf(best.startedAt)}.`);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} testID={testID} style={s.trend}>
      {design && TrendArt ? <TrendArt theme={design.theme} values={values} /> : (
        <View style={s.bars}>
          {points.map((point, i) => {
            const value = values[i];
            const height = value <= 0 || max <= 0 ? 0 : Math.max(STUB, (value / max) * L.chart.maxBarHeight);
            return (
              <View key={point.sessionId} style={s.barColumn}>
                <TrendBar height={height} selected={i === last} index={i} />
              </View>
            );
          })}
        </View>
      )}
      <View style={s.axis}>
        <Txt role="caption" tone="secondary">{dateOf(points[0].startedAt)}</Txt>
        <Txt role="caption" tone="secondary">{dateOf(points[last].startedAt)}</Txt>
      </View>
      <MetaLine items={latestLine ? [bestLine, latestLine] : [bestLine]} />
    </View>
  );
}

/* ---------------- CoverageLine ---------------- */

export function CoverageLine({ text, testID }: { text: string; testID?: string }) {
  return <Txt role="meta" tone="secondary" testID={testID}>{text}</Txt>;
}

const s = StyleSheet.create({
  periods: { padding: t.space.s4 },
  horizontal: { flexDirection: 'row' },
  period: { minHeight: L.frame.minimumTarget, justifyContent: 'center', alignItems: 'center', paddingVertical: t.space.s4 },
  segment: { flex: 1, minWidth: 0 },
  periodText: { textAlign: 'center', maxWidth: '100%' },
  pressed: { opacity: v3.alpha.a75 },
  stack: { gap: t.space.s12 },
  stat: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8, flexWrap: 'wrap' },
  statRule: { borderBottomWidth: t.stroke.divider, paddingBottom: t.space.s12, rowGap: t.space.s0 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s8 },
  liveLine: { flexWrap: 'wrap', justifyContent: 'space-between', rowGap: t.space.s0 },
  shrink: { flexShrink: 1 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.historyRow.minHeight,
    paddingVertical: L.historyRow.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  last: { borderBottomWidth: 0 },
  rowText: { flex: 1, gap: L.historyRow.titleDetailGap },
  chevron: { width: L.historyRow.chevronTarget, height: L.historyRow.chevronTarget, alignItems: 'center', justifyContent: 'center' },
  trend: { gap: t.space.s8 },
  bars: { height: L.chart.maxBarHeight, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: L.chart.baselineWidth, borderBottomColor: t.color.controlBorder },
  barColumn: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: t.space.s4 },
  bar: { width: '100%', maxWidth: L.chart.barWidth, backgroundColor: t.color.chart, borderTopLeftRadius: t.radius.chartUnit, borderTopRightRadius: t.radius.chartUnit, borderCurve: 'continuous' },
  barSelected: { backgroundColor: t.color.chartSelected },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
