// Quiet, editorial progress: a range filter (4 weeks, 12 weeks, all time), one headline number (total weight
// lifted), a ledger of per-workout / month / year / all-time totals, the heaviest set, and a date-first history.
// Advanced adds weekly volume bars, heaviest-set and bodyweight trends, and totals by month. Charts are one series
// in one hue with rounded data ends on a shared baseline; each bar can be tapped to read its value, and the
// history list is the table view of the same data.
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Arrive, Swap } from '../arrive';
import { Icon } from '../icons';
import { motionDuration } from '../motion';
import { bodyweightHistory, ledgerHistory } from './fixtures';
import {
  bodyweightTrend, dateParts, inRange, formatDay, formatNumber, formatVolume, formatWeight, groupDigits, heaviestSetTrend, ledgerSummary, monthLabel, monthKey,
  RANGE_LABELS, trendChange, volumeByMonth, weeklyVolume, workoutVolume,
  type BodyweightEntry, type LedgerRange, type LoggedWorkout, type TrendPoint, type WeightUnit,
} from './model';
import { Segmented } from './RescheduleSheet';
import { ControlButton, CText, Overline, useControls } from './skin';
import { controlLayout as L, hairline, space } from './tokens';

const RANGES: readonly LedgerRange[] = ['4w', '12w', 'all'];
const TREND_LIFTS = ['Goblet squat', 'Dumbbell floor press', 'Supported row', 'Romanian deadlift'] as const;
const SHORT_LIFT: Record<(typeof TREND_LIFTS)[number], string> = {
  'Goblet squat': 'Squat', 'Dumbbell floor press': 'Press', 'Supported row': 'Row', 'Romanian deadlift': 'Hinge',
};
/** The range inside an overline: the count stays with its unit, so large text wraps "12 weeks" as one piece. */
const rangeInline = (range: LedgerRange) => RANGE_LABELS[range].replace(' ', '\u00A0');

export type ProgressLedgerProps = {
  today: string;
  unit: WeightUnit;
  history?: readonly LoggedWorkout[];
  bodyweight?: readonly BodyweightEntry[];
  initialRange?: LedgerRange;
  /** Rows of history shown before "Show more". */
  historyRows?: number;
  /** False when the host screen already lists recent workouts (the ledger then ends after its totals and trends). */
  showHistory?: boolean;
  onOpenWorkout?: (id: string) => void;
  testID?: string;
};

export function ProgressLedger({ today, unit, history, bodyweight, initialRange = '12w', historyRows = 5, showHistory = true, onOpenWorkout, testID = 'progress-ledger' }: ProgressLedgerProps) {
  const { advanced } = useControls();
  const all = useMemo(() => history ?? ledgerHistory(today, unit), [history, today, unit]);
  const weights = useMemo(() => bodyweight ?? bodyweightHistory(today, unit), [bodyweight, today, unit]);
  const [range, setRange] = useState<LedgerRange>(initialRange);
  const [shown, setShown] = useState(historyRows);
  const summary = ledgerSummary(all, range, today);
  const visible = useMemo(() => inRange(all, 'all', today).sort((a, b) => (a.date < b.date ? 1 : -1)), [all, today]);
  const inRangeList = inRange(visible, range, today);
  return (
    <View testID={testID} style={s.root}>
      <Segmented
        options={RANGES.map((id) => ({ id, label: RANGE_LABELS[id] }))}
        value={range}
        onChange={(id) => { setRange(id as LedgerRange); setShown(historyRows); }}
        testID={`${testID}-range`}
      />

      <View style={s.headline} accessible accessibilityLabel={`Total lifted, ${RANGE_LABELS[range]}: ${formatVolume(summary.totalVolume, unit)} across ${summary.workouts} workouts.`}>
        <Overline>{`Total lifted · ${rangeInline(range)}`}</Overline>
        {/* The number leads and the unit stays quiet, the same pairing as the weight wheel's readout. */}
        <Swap value={summary.totalVolume} order={summary.totalVolume}>
          {(total) => <CText role="stat" testID={total === summary.totalVolume ? `${testID}-total` : undefined}>{groupDigits(total)}<CText role="title" tone="secondary">{` ${unit}`}</CText></CText>}
        </Swap>
        <CText role="meta" tone="secondary">
          {summary.workouts
            ? `${summary.workouts} workouts · about ${formatVolume(summary.averageVolume, unit)} each`
            : 'No workouts in this range yet.'}
        </CText>
      </View>

      {advanced ? <VolumeBars all={all} range={range} today={today} unit={unit} historyBelow={showHistory} testID={`${testID}-bars`} /> : null}

      <View style={s.section}>
        <Overline>Ledger</Overline>
        <LedgerRow label="Per workout" sub={summary.latest ? `Latest · ${formatDay(summary.latest.date)}` : 'Latest'}
          value={summary.latest ? formatVolume(summary.latest.volume, unit) : '—'} testID={`${testID}-row-workout`} />
        <LedgerRow label="This month" sub={monthLabel(monthKey(today))} value={formatVolume(summary.thisMonth, unit)} testID={`${testID}-row-month`} />
        <LedgerRow label="This year" sub={today.slice(0, 4)} value={formatVolume(summary.thisYear, unit)} testID={`${testID}-row-year`} />
        <LedgerRow label="All time" sub={visible.length ? `Since ${monthLabel(monthKey(visible[visible.length - 1].date))}` : 'Since you started'}
          value={formatVolume(summary.allTime, unit)} last testID={`${testID}-row-all`} />
      </View>

      {summary.heaviest ? (
        <View style={s.section}>
          <Overline>{`Heaviest set · ${rangeInline(range)}`}</Overline>
          <View style={s.heaviest}>
            <Swap value={`${summary.heaviest.reps} × ${formatWeight(summary.heaviest.weight, unit)}`} order={summary.heaviest.weight}>{(text) => <CText role="title">{text}</CText>}</Swap>
            <CText role="meta" tone="secondary">{`${summary.heaviest.exercise} · ${formatDay(summary.heaviest.date)}`}</CText>
          </View>
        </View>
      ) : null}

      {advanced ? <LiftTrend all={all} range={range} today={today} unit={unit} testID={`${testID}-lift`} /> : null}
      {advanced ? <BodyweightCard entries={weights} range={range} today={today} unit={unit} testID={`${testID}-body`} /> : null}
      {advanced ? <MonthTotals all={visible} unit={unit} testID={`${testID}-months`} /> : null}

      {showHistory ? <View style={s.section}>
        <Overline>History</Overline>
        {inRangeList.slice(0, shown).map((workout, index) => (
          <Arrive key={workout.id} index={index % 10}>
            <HistoryRow workout={workout} unit={unit} last={index === Math.min(shown, inRangeList.length) - 1}
              onPress={onOpenWorkout ? () => onOpenWorkout(workout.id) : undefined} testID={`${testID}-history-${index}`} />
          </Arrive>
        ))}
        {inRangeList.length > shown ? (
          <ControlButton kind="quiet" compact label={`Show ${Math.min(10, inRangeList.length - shown)} more`} icon="chevron-down" trailingIcon
            onPress={() => setShown((n) => n + 10)} testID={`${testID}-more`} />
        ) : null}
        {!inRangeList.length ? <CText role="meta" tone="secondary">Your first recorded workout will appear here.</CText> : null}
      </View> : null}
    </View>
  );
}

function LedgerRow({ label, sub, value, last, testID }: { label: string; sub: string; value: string; last?: boolean; testID: string }) {
  const { skin, large } = useControls();
  return (
    <View testID={testID} accessible accessibilityLabel={`${label}, ${sub}: ${value}`}
      style={[s.ledgerRow, large && s.ledgerRowLarge, { borderBottomColor: skin.color.line, borderBottomWidth: last ? 0 : hairline }]}>
      <View style={s.ledgerLabel}>
        <CText role="bodyStrong">{label}</CText>
        <CText role="meta" tone="secondary">{sub}</CText>
      </View>
      <Swap value={value} style={s.ledgerValue}>{(text) => <CText role="number" align={large ? 'left' : 'right'}>{text}</CText>}</Swap>
    </View>
  );
}

function HistoryRow({ workout, unit, last, onPress, testID }: { workout: LoggedWorkout; unit: WeightUnit; last: boolean; onPress?: () => void; testID: string }) {
  const { skin, large } = useControls();
  const parts = dateParts(workout.date);
  const volume = formatVolume(workoutVolume(workout), unit);
  return (
    <Pressable testID={testID} disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${formatDay(workout.date)}, ${workout.title}, ${workout.minutes} minutes, ${workout.sets.length} sets, ${volume} lifted`}
      style={({ pressed }) => [s.history, large && s.historyLarge, {
        borderBottomColor: skin.color.line,
        borderBottomWidth: last ? 0 : hairline,
        backgroundColor: pressed ? skin.color.sunken : skin.color.transparent,
      }]}>
      <View style={[s.date, large && s.dateLarge]}>
        <CText role="caption" tone="secondary">{parts.month.toUpperCase()}</CText>
        <CText role="title">{parts.day}</CText>
        <CText role="caption" tone="secondary">{parts.weekday}</CText>
      </View>
      <View style={s.historyBody}>
        <CText role="bodyStrong">{workout.title}</CText>
        <CText role="meta" tone="secondary">{`${workout.minutes} min · ${workout.sets.length} sets`}</CText>
      </View>
      <CText role="number" align={large ? 'left' : 'right'} style={s.historyValue}>{volume}</CText>
    </Pressable>
  );
}

/* ---------------- charts ---------------- */

type Bar = { key: string; label: string; value: number; detail: string };

/** One-series bar strip: rounded data ends on a shared baseline, 2 pt gaps, the latest bar emphasised. */
function BarStrip({ bars, height, testID, summary }: { bars: readonly Bar[]; height: number; testID: string; summary: string }) {
  const { skin } = useControls();
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  const focus = selected ?? bars.length - 1;
  const picked = bars[focus];
  return (
    <View style={s.chart}>
      <View style={s.chartHead} accessibilityLiveRegion="polite">
        <Swap value={picked ? picked.detail : '—'} order={picked?.value}>{(text) => <CText role="number">{text}</CText>}</Swap>
        <Swap value={picked ? picked.label : ''} order={focus}>{(text) => <CText role="caption" tone="secondary" align="right">{text}</CText>}</Swap>
      </View>
      <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={summary}
        style={[s.strip, { height, borderBottomColor: skin.color.controlBorder }]}>
        {bars.map((bar, index) => {
          const h = Math.max(L.ledger.barThickness / 2, Math.round((bar.value / max) * (height - space.s4)));
          return (
            <Pressable key={bar.key} onPress={() => setSelected(index)} style={s.barHit} accessibilityElementsHidden importantForAccessibility="no">
              {/* Oldest to newest, each bar grows from the baseline; a new range or exercise grows its own bars. */}
              <Arrive from="grow" delay={(index / bars.length) * motionDuration.base} style={[s.bar, {
                height: h,
                backgroundColor: index === focus ? skin.color.ink : skin.color.chart,
                borderTopLeftRadius: space.s4,
                borderTopRightRadius: space.s4,
              }]} />
            </Pressable>
          );
        })}
      </View>
      <View style={s.axis}>
        <CText role="caption" tone="secondary">{bars[0]?.label ?? ''}</CText>
        <CText role="caption" tone="secondary">{bars[bars.length - 1]?.label ?? ''}</CText>
      </View>
    </View>
  );
}

function VolumeBars({ all, range, today, unit, historyBelow, testID }: {
  all: readonly LoggedWorkout[]; range: LedgerRange; today: string; unit: WeightUnit; historyBelow: boolean; testID: string;
}) {
  const bars: Bar[] = range === 'all'
    ? volumeByMonth(all.filter((w) => w.date <= today)).reverse().map((m) => ({ key: m.key, label: m.label, value: m.volume, detail: formatVolume(m.volume, unit) }))
    : weeklyVolume(all, range === '4w' ? 4 : 12, today).map((w) => ({
      key: w.start, label: `Week of ${formatDay(w.start).slice(5)}`, value: w.volume, detail: formatVolume(w.volume, unit),
    }));
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);
  return (
    <View style={s.section}>
      <Overline>{range === 'all' ? 'Lifted by month' : 'Lifted by week'}</Overline>
      <BarStrip bars={bars} height={L.ledger.trendHeight} testID={testID}
        summary={`${bars.length} ${range === 'all' ? 'months' : 'weeks'}, ${formatVolume(total, unit)} in total.${historyBelow ? ' The history list below has every workout.' : ''}`} />
    </View>
  );
}

function LiftTrend({ all, range, today, unit, testID }: { all: readonly LoggedWorkout[]; range: LedgerRange; today: string; unit: WeightUnit; testID: string }) {
  const { skin } = useControls();
  const [lift, setLift] = useState<(typeof TREND_LIFTS)[number]>('Goblet squat');
  const points = heaviestSetTrend(all, lift, range, today, unit);
  const change = trendChange(points);
  return (
    <View style={s.section}>
      <Overline>Heaviest set trend</Overline>
      <View style={s.liftChips} accessibilityRole="radiogroup" accessibilityLabel="Exercise">
        {TREND_LIFTS.map((name) => {
          const on = name === lift;
          return (
            <Pressable key={name} onPress={() => setLift(name)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={name}
              testID={`${testID}-${SHORT_LIFT[name].toLowerCase()}`}
              style={[s.liftChip, { borderRadius: skin.radius.chip, backgroundColor: on ? skin.color.selection : skin.color.surface, borderColor: on ? skin.color.action : skin.color.line }]}>
              <CText role="caption" tone={on ? 'action' : 'ink'}>{SHORT_LIFT[name]}</CText>
            </Pressable>
          );
        })}
      </View>
      <TrendSummary change={change} unit={unit} span={RANGE_LABELS[range]} noun="top set" />
      <BarStrip bars={toBars(sample(points))} height={L.ledger.trendHeight} testID={testID}
        summary={`${lift} heaviest set, ${points.length} workouts, ${describeChange(change, unit)} over ${RANGE_LABELS[range]}.`} />
    </View>
  );
}

function BodyweightCard({ entries, range, today, unit, testID }: { entries: readonly BodyweightEntry[]; range: LedgerRange; today: string; unit: WeightUnit; testID: string }) {
  const points = bodyweightTrend(entries, range, today, unit);
  const change = trendChange(points);
  const latest = points[points.length - 1];
  return (
    <View style={s.section}>
      <Overline>Bodyweight</Overline>
      <CText role="title">{latest ? `${formatNumber(latest.value)} ${unit}` : '—'}</CText>
      <TrendSummary change={change} unit={unit} span={RANGE_LABELS[range]} noun="weekly weigh-in" neutral />
      <BarStrip bars={toBars(sample(points), true)} height={L.ledger.trendHeight} testID={testID}
        summary={`Bodyweight, ${points.length} weigh-ins, ${describeChange(change, unit)} over ${RANGE_LABELS[range]}.`} />
    </View>
  );
}

function MonthTotals({ all, unit, testID }: { all: readonly LoggedWorkout[]; unit: WeightUnit; testID: string }) {
  const { skin } = useControls();
  const months = volumeByMonth(all).slice(0, 6);
  const max = Math.max(1, ...months.map((m) => m.volume));
  return (
    <View style={s.section} testID={testID}>
      <Overline>By month</Overline>
      {months.map((month, index) => (
        <View key={month.key} style={s.monthRow} accessible accessibilityLabel={`${month.label}: ${formatVolume(month.volume, unit)}, ${month.workouts} workouts`}>
          <View style={s.monthHead}>
            <CText role="bodyStrong">{month.label}</CText>
            <CText role="number">{formatVolume(month.volume, unit)}</CText>
          </View>
          <View style={[s.track, { backgroundColor: skin.color.chartMuted, borderRadius: space.s4 }]}>
            <Arrive from="draw" index={index} style={[s.fillBar, { width: `${Math.round((month.volume / max) * 100)}%`, backgroundColor: skin.color.chart, borderRadius: space.s4 }]} />
          </View>
          <CText role="caption" tone="secondary">{`${month.workouts} workouts`}</CText>
        </View>
      ))}
    </View>
  );
}

function TrendSummary({ change, unit, span, noun, neutral }: { change: number; unit: WeightUnit; span: string; noun: string; neutral?: boolean }) {
  const { skin } = useControls();
  const icon = change > 0 ? 'trending-up' : change < 0 ? 'trending-down' : 'minus';
  return (
    <View style={s.trendLine}>
      <Icon name={icon} size="inline" color={neutral || change === 0 ? skin.color.secondary : skin.color.success} />
      <CText role="meta" tone="secondary" style={s.trendText}>{`${describeChange(change, unit)} over ${span.toLowerCase()} (${noun})`}</CText>
    </View>
  );
}

function describeChange(change: number, unit: WeightUnit): string {
  if (change === 0) return 'No change';
  return `${change > 0 ? '+' : '−'}${formatNumber(Math.abs(change))} ${unit}`;
}

/** At most 16 evenly spaced points, always keeping the latest. */
function sample(points: readonly TrendPoint[]): TrendPoint[] {
  if (points.length <= 16) return [...points];
  const step = points.length / 16;
  const picked = Array.from({ length: 15 }, (_, i) => points[Math.floor(i * step)]);
  return [...picked, points[points.length - 1]];
}

/** Trend bars; a relative baseline (min − one step) keeps small bodyweight changes readable without implying zero. */
function toBars(points: readonly TrendPoint[], relative = false): Bar[] {
  const min = relative && points.length ? Math.min(...points.map((p) => p.value)) : 0;
  const floor = relative ? min - Math.max(0.5, (Math.max(...points.map((p) => p.value)) - min) * 0.25) : 0;
  return points.map((point) => ({ key: point.date, label: formatDay(point.date), value: point.value - floor, detail: point.detail }));
}

const s = StyleSheet.create({
  root: { gap: space.s24 },
  headline: { gap: space.s4 },
  section: { gap: space.s8 },
  ledgerRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: L.ledger.rowMinHeight, paddingVertical: space.s8 },
  ledgerRowLarge: { flexDirection: 'column', alignItems: 'flex-start', gap: space.s4 },
  ledgerLabel: { flex: 1, gap: space.s2 },
  ledgerValue: { flexShrink: 0 },
  heaviest: { gap: space.s2 },
  history: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: L.ledger.rowMinHeight, paddingVertical: space.s12 },
  historyLarge: { flexWrap: 'wrap', alignItems: 'flex-start' },
  date: { width: L.ledger.dateColumn, alignItems: 'flex-start' },
  dateLarge: { width: 'auto', minWidth: L.ledger.dateColumn },
  historyBody: { flex: 1, minWidth: L.ledger.dateColumn * 2, gap: space.s2 },
  historyValue: { flexShrink: 0 },
  chart: { gap: space.s8 },
  chartHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.s8, flexWrap: 'wrap' },
  strip: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s2, borderBottomWidth: hairline },
  barHit: { flex: 1, alignSelf: 'stretch', justifyContent: 'flex-end', minWidth: space.s4 },
  bar: { width: '100%' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s8 },
  liftChips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  liftChip: { minHeight: L.target, minWidth: L.target + space.s16, paddingHorizontal: space.s12, alignItems: 'center', justifyContent: 'center', borderWidth: hairline },
  trendLine: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  trendText: { flex: 1 },
  monthRow: { gap: space.s4, paddingVertical: space.s4 },
  monthHead: { flexDirection: 'row', justifyContent: 'space-between', gap: space.s8, flexWrap: 'wrap' },
  track: { height: L.ledger.barThickness, overflow: 'hidden' },
  fillBar: { height: L.ledger.barThickness },
});
