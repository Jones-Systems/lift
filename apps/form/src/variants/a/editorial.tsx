// Editorial Progress for themes that opt in (variant-themes.json native.progress): a 4-week, 12-week or all-time range,
// total weight lifted (last workout, this month, this year, all time), a chart that follows the range, range totals and a
// date-first history, all in ruled rows with tabular figures. Every value comes from tokens; every figure comes from
// ./progressModel. The default Open Mat Progress is untouched when a theme does not opt in.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { PlainAction, PromptChoice, Txt, mt } from './primitives';
import { entriesFrom, barsFor, grouped, inRange, kgText, RANGE_OPTIONS, rangeLabel, totalsOf, weightLifted, type Bar, type Entry } from './progressModel';
import type { Action, State } from './model';
import { L, t, tabular, useTextScale } from './theme';

type Props = { state: State; act: (action: Action, triggerId?: string) => void };

/** The history shows this many workouts until "Show all". */
const HISTORY_PREVIEW = 4;

export function EditorialProgressBody({ state, act }: Props) {
  const entries = entriesFrom(state.history);
  const ranged = inRange(entries, state.range);
  const totals = totalsOf(ranged);
  const lifted = weightLifted(entries);
  const label = rangeLabel(state.range);
  const list = state.progressExpanded ? ranged : ranged.slice(0, HISTORY_PREVIEW);
  const known = new Set(state.history.map((record) => record.id));
  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel="Range" style={[s.ranges, mt('s20')]}>
        {RANGE_OPTIONS.map((option) => (
          <PromptChoice key={option.id} label={option.label} captureId={`a-range-${option.id}`} selected={state.range === option.id}
            onPress={() => act({ type: 'select-range', range: option.id })} />
        ))}
      </View>

      <View testID="a-progress-stat" accessible accessibilityLabel={`${totals.workouts} workouts in ${label.toLowerCase()}`} style={[s.stat, mt('s20')]}>
        <Txt role="stat">{String(totals.workouts)}</Txt>
        <Txt role="body">{`workouts · ${label.toLowerCase()}`}</Txt>
      </View>

      <View style={mt('s24')}><RangeBars bars={barsFor(entries, state.range)} unit={state.range === 'all' ? 'month' : 'week'} /></View>

      <Section title="Weight lifted">
        <FigureRow label="Last workout" value={kgText(lifted.workout)} testID="a-lifted-workout" />
        <FigureRow label="This month" value={kgText(lifted.month)} testID="a-lifted-month" />
        <FigureRow label="This year" value={kgText(lifted.year)} testID="a-lifted-year" />
        <FigureRow label="All time" value={kgText(lifted.all)} testID="a-lifted-all" last />
      </Section>

      <Section title={`Totals · ${label}`}>
        <FigureRow label="Workouts recorded" value={grouped(totals.workouts)} />
        <FigureRow label="Confirmed sets" value={grouped(totals.sets)} />
        <FigureRow label="Minutes recorded" value={grouped(totals.minutes)} />
        <FigureRow label="Weight lifted" value={kgText(totals.kg)} last />
      </Section>

      <Section title="History">
        {list.map((entry, index) => (
          <DateRow key={entry.id} entry={entry} last={index === list.length - 1}
            onPress={known.has(entry.id) ? () => act({ type: 'open-history', id: entry.id }, `a-history-${entry.id}`) : undefined} />
        ))}
      </Section>
      {ranged.length > HISTORY_PREVIEW ? (
        <PlainAction style={mt('s16')} captureId="a-history-toggle" label={state.progressExpanded ? 'Show less' : `Show all ${ranged.length} workouts`}
          chevron={state.progressExpanded ? 'chevron-up' : 'chevron-down'} expanded={state.progressExpanded}
          onPress={() => act({ type: 'toggle-history' })} />
      ) : null}
    </>
  );
}

/** A ruled section: a hairline above its title, then its rows. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={[s.section, mt('s32')]}>
      <View style={s.rule} />
      <Txt role="sectionTitle" accessibilityRole="header" style={mt('s12')}>{title}</Txt>
      <View style={mt('s8')}>{children}</View>
    </View>
  );
}

function FigureRow({ label, value, last, testID }: { label: string; value: string; last?: boolean; testID?: string }) {
  return (
    <View testID={testID} accessible accessibilityLabel={`${label}, ${value}`} style={[s.figure, last && s.figureLast]}>
      <Txt role="body" tone="secondary" style={s.shrink}>{label}</Txt>
      <Txt role="bodyStrong" style={[tabular, s.figureValue]}>{value}</Txt>
    </View>
  );
}

/** The date leads; the plan and its numbers follow. Only a workout the demo can open is pressable. */
function DateRow({ entry, last, onPress }: { entry: Entry; last: boolean; onPress?: () => void }) {
  const meta = ['Full-body strength', `${entry.minutes} min`, `${entry.sets} sets${entry.partial ? ', partial' : ''}`, kgText(entry.kg)];
  const body = (
    <>
      <View style={s.dateText}>
        <Txt role="bodyStrong" style={tabular}>{entry.day}</Txt>
        <View style={s.meta}>{meta.map((item) => <Txt key={item} role="meta" tone="secondary" style={tabular}>{item}</Txt>)}</View>
      </View>
      {onPress ? <View style={s.chev}><Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} /></View> : null}
    </>
  );
  const label = `${entry.day}, Full-body strength, ${entry.minutes} minutes, ${entry.sets} sets, ${kgText(entry.kg)}`;
  if (!onPress) return <View accessible accessibilityLabel={label} style={[s.dateRow, last && s.figureLast]}>{body}</View>;
  return (
    <Pressable testID={`a-history-${entry.id}`} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [s.dateRow, last && s.figureLast, pressed && s.pressed]}>
      {body}
    </Pressable>
  );
}

/**
 * Workouts per week or month as plain bars on a hairline baseline, with a count above each non-empty bar. The period in
 * progress is set in the theme's selected chart colour with an ink label, like a highlighted line in a printed table;
 * the summary names it too, so colour is never the only cue.
 */
function RangeBars({ bars, unit }: { bars: readonly Bar[]; unit: 'week' | 'month' }) {
  const { fontScale, large } = useTextScale();
  const peak = Math.max(1, ...bars.map((bar) => bar.count));
  // Twelve columns are narrower than a date, so a label gets its own width instead of its column's (a one-line limit
  // would cut it to the column, "Se…"). With more than four bars the first and last labels align to the chart's edges,
  // so nothing hangs into the margins. At any enlarged text size only those two are shown, each up to half the chart.
  const edges = bars.length > 4;
  const sparse = large || fontScale > t.accessibility.referenceTextScale;
  const labelled = (index: number) => bars.length <= 4 || index === bars.length - 1 || (sparse ? index === 0 : index % 3 === 0);
  const labelBox = (index: number) => [
    s.barLabel, edges ? (sparse ? s.barLabelHalf : s.barLabelWide) : null,
    edges && index === 0 ? s.barLabelStart : edges && index === bars.length - 1 ? s.barLabelEnd : null,
    !labelled(index) && s.hidden,
  ];
  const summary = `Workouts per ${unit}. ${bars.map((bar) => `${bar.label}${bar.current ? ` (this ${unit})` : ''}: ${bar.count}`).join(', ')}.`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary} testID="a-progress-chart" style={s.bars}>
      {bars.map((bar, index) => (
        <View key={`${bar.label}:${index}`} style={s.barColumn}>
          <Txt role="caption" style={[tabular, bar.count === 0 && s.hidden]}>{String(bar.count)}</Txt>
          <View style={s.barSlot}>
            <View style={[s.bar, { height: bar.count === 0 ? t.stroke.divider : Math.max(t.space.s8, Math.round((bar.count / peak) * L.chart.maxBarHeight)) },
              bar.current && s.barCurrent, bar.count === 0 && s.barEmpty]} />
          </View>
          <Txt role="caption" tone={bar.current ? 'ink' : 'secondary'} style={labelBox(index)}>{bar.label}</Txt>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  ranges: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8 },
  stat: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s12, alignItems: 'baseline' },
  section: { alignSelf: 'stretch' },
  rule: { height: t.stroke.divider, backgroundColor: t.color.controlBorder },
  figure: {
    flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: t.space.s12,
    paddingVertical: t.space.s12, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  figureLast: { borderBottomWidth: t.space.s0 },
  figureValue: { textAlign: 'right' },
  shrink: { flexShrink: 1 },
  dateRow: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.historyRow.minHeight,
    paddingVertical: L.historyRow.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  dateText: { flex: 1, gap: L.historyRow.titleDetailGap },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.s12 },
  chev: { width: L.historyRow.chevronTarget, height: L.historyRow.chevronTarget, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: t.color.selection },
  // Columns align at the top: every count is one line and every bar slot is the same height, so a label that wraps
  // under one column can never lift or drop that column's bar off the shared baseline.
  bars: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s4 },
  barColumn: { flex: 1, minWidth: t.space.s0, alignItems: 'center' },
  barSlot: {
    alignSelf: 'stretch', height: L.chart.maxBarHeight, justifyContent: 'flex-end', alignItems: 'center',
    borderBottomWidth: L.chart.baselineWidth, borderBottomColor: t.color.controlBorder,
  },
  bar: { alignSelf: 'stretch', backgroundColor: t.color.chart, borderTopLeftRadius: t.radius.chartCap, borderTopRightRadius: t.radius.chartCap },
  barCurrent: { backgroundColor: t.color.chartSelected },
  barEmpty: { backgroundColor: t.color.line },
  barLabel: { marginTop: L.chart.labelGap, textAlign: 'center' },
  barLabelWide: { width: t.space.s64 },
  barLabelHalf: { width: L.chart.width / 2 },
  barLabelStart: { alignSelf: 'flex-start', textAlign: 'left' },
  barLabelEnd: { alignSelf: 'flex-end', textAlign: 'right' },
  hidden: { opacity: t.space.s0 },
});
