// settings-training v2 components ST-01 SetLogRow, ST-02 TargetTable, ST-03 ExerciseStatRow, plus real-data forms of the
// Open Mat HistoryRow and WeeklyChart (the Open Mat originals are bound to showcase fixtures). Values come from tokens only.
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { PerformedSet, PlanItem, Preferences, WorkoutSession } from '../../api/domain';
import { useLiveDesign } from '../../coreLab/live/context';
import { tabular, useTextScale } from '../../variants/a/theme';
import { Icon } from '../shared/icons';
import { useHighlight } from '../shared/motionFeedback';
import { L, t } from '../shared/tokens';
import { MetaLine, PlainAction, Txt } from '../shared/ui';
import { TC } from './copy';
import { formatNumber, loadLabel, plural, repsRange, weekLabel, type CommandState } from './model';

type LoadUnit = Preferences['loadUnit'];

export type RowStatus = 'saved' | 'pending' | 'removing' | 'unknown' | 'draft' | 'voided';

export function rowStatus(set: PerformedSet | null, command: CommandState | null, removing: boolean): RowStatus {
  if (command?.status === 'pending' || command?.status === 'idle') return removing ? 'removing' : 'pending';
  if (command?.status === 'unknown' || command?.status === 'conflict') return 'unknown';
  if (set?.status === 'voided') return 'voided';
  if (set?.status === 'draft') return 'draft';
  return 'saved';
}

/**
 * Success wash on a row whose set was just acknowledged. `seq` is the beat's sequence for this row, or null when
 * the row is not the highlighted one. It plays once per new `seq`, also for a row that mounts with it (the saved
 * row replaces the queued one at the moment of acknowledgment), and never when `seq` goes back to null.
 */
export function RowHighlight({ seq, children }: { seq: number | null; children: ReactNode }) {
  const { style, highlight } = useHighlight();
  const played = useRef<number | null>(null);
  useEffect(() => {
    if (seq === null || played.current === seq) return;
    played.current = seq;
    highlight('success');
  }, [seq, highlight]);
  return <Animated.View style={[s.washRow, style]}>{children}</Animated.View>;
}

/* ---------------- ST-01 SetLogRow ---------------- */

export function SetLogRow({ n, reps, weightKg, unit, status, onPress, onRetry, onConfirm, testID }: {
  n: number; reps: number; weightKg: number; unit: LoadUnit; status: RowStatus;
  onPress?: () => void; onRetry?: () => void; onConfirm?: () => void; testID?: string;
}) {
  const struck = status === 'voided';
  const text = `Set ${n} · ${plural(reps, 'rep', 'reps')} · ${loadLabel(weightKg, unit)}`;
  const trailing: ReactNode = (() => {
    switch (status) {
      case 'pending': return <State icon="loader-circle" tone="secondary" text={TC.saving} />;
      case 'removing': return <State icon="loader-circle" tone="secondary" text={TC.removing} />;
      case 'unknown': return (
        <View style={s.stateCol}>
          <State icon="triangle-alert" tone="warning" text={TC.unconfirmed} />
          {onRetry ? <PlainAction label={TC.tryAgain} chevron={null} placement="trailing" onPress={onRetry} /> : null}
        </View>
      );
      case 'draft': return onConfirm
        ? <PlainAction label="Confirm" chevron={null} placement="trailing" onPress={onConfirm} />
        : <State icon="triangle-alert" tone="warning" text={TC.unconfirmed} />;
      case 'voided': return <Txt role="meta" tone="secondary">{TC.removed}</Txt>;
      default: return <State icon="circle-check" tone="success" text={TC.saved} />;
    }
  })();
  const label = `${text}, ${status === 'saved' ? TC.saved : status === 'voided' ? TC.removed
    : status === 'unknown' || status === 'draft' ? TC.unconfirmed : status === 'removing' ? TC.removing : TC.saving}`;
  const body = (
    <>
      <Txt role="body" style={[s.flex, tabular, struck && s.struck]} tone={struck ? 'secondary' : 'ink'}>{text}</Txt>
      {trailing}
    </>
  );
  if (!onPress) return <View testID={testID} accessible accessibilityLabel={label} style={s.setRow}>{body}</View>;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [s.setRow, pressed && s.pressed]}>
      {body}
    </Pressable>
  );
}

function State({ icon, tone, text }: { icon: 'loader-circle' | 'triangle-alert' | 'circle-check'; tone: 'secondary' | 'warning' | 'success'; text: string }) {
  return (
    <View style={s.state}>
      <Icon name={icon} size={L.icon.inline} color={t.color[tone]} />
      <Txt role="meta" tone={tone}>{text}</Txt>
    </View>
  );
}

/* ---------------- ST-02 TargetTable (Advanced) ---------------- */

export type TargetRow = { n: number; set: PerformedSet | null; status: RowStatus; current: boolean; reps?: number; weightKg?: number };

export function TargetTable({ target, rows, unit, onPress, onRetry, highlight }: {
  target: PlanItem; rows: readonly TargetRow[]; unit: LoadUnit;
  onPress?: (row: TargetRow) => void; onRetry?: (row: TargetRow) => void;
  /** The row for set `n` gets a success wash when `seq` is new (the set was just acknowledged). */
  highlight?: { n: number; seq: number } | null;
}) {
  const { large } = useTextScale();
  const targetText = `${repsRange(target.repMin, target.repMax).replace(' reps', '')} × ${loadLabel(target.targetKg, unit)}`;
  return (
    <View accessibilityRole="list" testID="a-target-table">
      {large ? null : (
        <View style={[s.tRow, s.tHead]}>
          <Txt role="meta" tone="secondary" style={s.tSet}>Set</Txt>
          <Txt role="meta" tone="secondary" style={s.flex}>Target</Txt>
          <Txt role="meta" tone="secondary" style={s.flex}>Done</Txt>
        </View>
      )}
      {rows.map((row) => {
        const reps = row.set?.reps ?? row.reps;
        const kg = row.set?.weightKg ?? row.weightKg;
        const done = reps === undefined || kg === undefined ? '—' : `${formatNumber(reps)} × ${loadLabel(kg, unit)}`;
        const struck = row.status === 'voided';
        const note = row.status === 'voided' ? TC.removed : row.status === 'draft' || row.status === 'unknown' ? TC.unconfirmed
          : row.status === 'pending' ? TC.saving : row.status === 'removing' ? TC.removing : null;
        const label = `Set ${row.n}. Target ${targetText}. Done ${done}${note ? `, ${note}` : ''}`;
        const content = large ? (
          <View style={s.tCard}>
            <Txt role="bodyStrong">{`Set ${row.n}`}</Txt>
            <Txt role="body">{`Target ${targetText}`}</Txt>
            <Txt role="body" style={struck && s.struck}>{`Done ${done}`}</Txt>
            {note ? <Txt role="meta" tone={row.status === 'unknown' || row.status === 'draft' ? 'warning' : 'secondary'}>{note}</Txt> : null}
          </View>
        ) : (
          <>
            <Txt role="bodyStrong" style={[s.tSet, tabular]}>{String(row.n)}</Txt>
            <Txt role="body" style={[s.flex, tabular]}>{targetText}</Txt>
            <View style={s.flex}>
              <Txt role="body" tone={struck ? 'secondary' : 'ink'} style={[tabular, struck && s.struck]}>{done}</Txt>
              {note ? <Txt role="meta" tone={row.status === 'unknown' || row.status === 'draft' ? 'warning' : 'secondary'}>{note}</Txt> : null}
            </View>
          </>
        );
        const style = [s.tRow, row.current && s.tCurrent, large && s.tRowLarge];
        const seq = highlight && highlight.n === row.n ? highlight.seq : null;
        if (row.status === 'unknown' && onRetry) {
          return (
            <RowHighlight key={row.n} seq={seq}>
              <View style={style} accessible accessibilityLabel={label}>
                {content}
                <PlainAction label={TC.tryAgain} chevron={null} placement="trailing" onPress={() => onRetry(row)} />
              </View>
            </RowHighlight>
          );
        }
        if (!onPress || !row.set || row.status === 'voided') {
          return <RowHighlight key={row.n} seq={seq}><View style={style} accessible accessibilityLabel={label}>{content}</View></RowHighlight>;
        }
        return (
          <RowHighlight key={row.n} seq={seq}>
            <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onPress(row)}
              style={({ pressed }) => [...style, pressed && s.pressed]}>
              {content}
            </Pressable>
          </RowHighlight>
        );
      })}
    </View>
  );
}

/* ---------------- ST-03 ExerciseStatRow (Advanced Stats) ---------------- */

export function ExerciseStatRow({ name, sets, reps, volumeKg, bestKg, unit, last }: {
  name: string; sets: number; reps: number; volumeKg: number; bestKg: number; unit: LoadUnit; last?: boolean;
}) {
  const { large } = useTextScale();
  const values = [plural(sets, 'set', 'sets'), plural(reps, 'rep', 'reps')];
  if (volumeKg > 0) values.push(`${loadLabel(volumeKg, unit)} volume`);
  if (bestKg > 0) values.push(`best ${loadLabel(bestKg, unit)}`);
  return (
    <View accessible accessibilityLabel={`${name}, ${values.join(', ')}`} style={[s.statRow, last && s.last]}>
      <Txt role="bodyStrong">{name}</Txt>
      {large ? values.map((v) => <Txt key={v} role="meta" tone="secondary">{v}</Txt>) : <MetaLine items={values} />}
    </View>
  );
}

/* ---------------- HistoryRow (real data) ---------------- */

export function SessionRow({ session, meta, onPress, last }: {
  session: WorkoutSession; meta: readonly string[]; onPress: () => void; last?: boolean;
}) {
  const theme = useLiveDesign()?.theme;
  return (
    <Pressable testID={`a-history-${session.id}`} accessibilityRole="button" onPress={onPress}
      accessibilityLabel={`${session.planSnapshot.name}, ${meta.join(', ')}`}
      style={({ pressed }) => [s.hrow, last && s.last, theme
        ? { borderBottomColor: theme.line, backgroundColor: pressed ? theme.soft : theme.paper }
        : pressed && s.pressed]}>
      <View style={s.hText}>
        <Txt role="bodyStrong" style={theme && { color: theme.ink }}>{session.planSnapshot.name}</Txt>
        <MetaLine items={meta} color={theme?.muted} />
      </View>
      <View style={s.chev}><Icon name="chevron-right" size={L.icon.inline} color={theme?.muted ?? t.color.secondary} /></View>
    </Pressable>
  );
}

/* ---------------- WeeklyChart (real data, Advanced) ---------------- */

/**
 * Workouts finished per week. `compact` is for twelve columns: a value only above a bar that has one, a date under the
 * first, fifth, ninth and last column only, and columns that share the width instead of each holding a touch target.
 */
export function WeekBars({ weeks, density = 'regular' }: { weeks: readonly { start: Date; count: number }[]; density?: 'regular' | 'compact' }) {
  const { large } = useTextScale();
  const theme = useLiveDesign()?.theme;
  const unit = theme ? [s.unit, { backgroundColor: theme.action }] : s.unit;
  const baseline = theme ? [s.barWrap, { borderBottomColor: theme.line }] : s.barWrap;
  const compact = density === 'compact';
  const summary = `Workouts finished per week. ${weeks.map((w) => `Week of ${weekLabel(w.start)}: ${w.count}`).join(', ')}.`;
  const labelled = (i: number) => !compact || i === 0 || i === 4 || i === 8 || i === weeks.length - 1;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary} style={[s.chart, compact && s.chartCompact, large && s.chartAuto]}>
      {weeks.map((w, i) => (
        <View key={w.start.toISOString()} style={[s.col, compact && s.colCompact]}>
          <Txt role={compact ? 'caption' : 'bodyStrong'}
            style={[tabular, s.chartValue, theme && { color: theme.ink }, compact && w.count === 0 && s.hiddenValue]}>
            {String(w.count)}
          </Txt>
          <View style={baseline}>
            <View style={[s.barStack, compact && s.barStackCompact]}>
              {Array.from({ length: w.count }, (_, k) => <View key={k} style={unit} />)}
            </View>
          </View>
          {labelled(i)
            ? <Txt role="caption" tone="secondary" style={[s.chartLabel, theme && { color: theme.muted }]}>{weekLabel(w.start)}</Txt>
            : <Txt role="caption" style={[s.chartLabel, s.hiddenValue]}>{weekLabel(w.start)}</Txt>}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  washRow: { borderRadius: t.radius.small },
  pressed: { backgroundColor: t.color.selection },
  struck: { textDecorationLine: 'line-through' },
  last: { borderBottomWidth: 0 },
  setRow: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.setLog.minHeight,
    paddingVertical: L.setLog.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  state: { flexDirection: 'row', alignItems: 'center', gap: t.space.s4, minHeight: L.setLog.statusTarget },
  stateCol: { alignItems: 'flex-end' },
  tRow: {
    flexDirection: 'row', alignItems: 'center', gap: L.targetTable.columnGap, minHeight: L.targetTable.rowMinHeight,
    paddingHorizontal: t.space.s8, borderRadius: t.radius.small,
  },
  tRowLarge: { paddingVertical: t.space.s8 },
  tHead: { minHeight: L.frame.minimumTarget },
  tSet: { width: L.targetTable.setColumn },
  tCurrent: { backgroundColor: t.color.selection },
  tCard: { flex: 1, gap: t.space.s4 },
  statRow: {
    gap: t.space.s4, paddingVertical: t.space.s12, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  hrow: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.historyRow.minHeight,
    paddingVertical: L.historyRow.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  hText: { flex: 1, gap: L.historyRow.titleDetailGap },
  chev: { width: L.historyRow.chevronTarget, height: L.historyRow.chevronTarget, alignItems: 'center', justifyContent: 'center' },
  chart: { height: L.chart.height, flexDirection: 'row', alignItems: 'flex-end', gap: L.chart.columnGap },
  chartAuto: { height: 'auto' },
  chartCompact: { gap: t.space.s4 },
  colCompact: { minWidth: t.space.s0 },
  hiddenValue: { opacity: 0 },
  barStackCompact: { width: '100%', maxWidth: L.chart.barWidth },
  col: { flex: 1, alignItems: 'center', minWidth: L.chart.minTargetWidth },
  chartValue: { marginBottom: L.chart.valueGap },
  barWrap: {
    alignSelf: 'stretch', alignItems: 'center', borderBottomWidth: L.chart.baselineWidth, borderBottomColor: t.color.controlBorder,
  },
  barStack: { width: L.chart.barWidth, gap: L.chart.unitGap },
  unit: { height: L.chart.unitHeight, backgroundColor: t.color.chart, borderRadius: t.radius.chartUnit, borderCurve: 'continuous' },
  chartLabel: { marginTop: L.chart.labelGap },
});
