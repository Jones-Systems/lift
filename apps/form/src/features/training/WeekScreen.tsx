// The Plan tab: this week and next from the schedule, then the weekly schedule and Plans entries. Planned rows from
// today on open the Reschedule sheet; done, skipped, rest and past rows are read only.
import { useRef, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Schedule, ScheduleDay } from '../../api/domain';
import { LoadingSkeleton } from '../../variants/a/components';
import { useTextScale } from '../../variants/a/theme';
import { formatDay, formatTime } from '../schedule/dates';
import { SC } from '../schedule/copy';
import { LandingNote } from '../schedule/LandingNote';
import { weekSections, type WeekRow } from '../schedule/today';
import { ReturnAnchor } from '../shared/shellChrome';
import { L, t } from '../shared/tokens';
import { AccountRow, Gutter, InlineStatus, Nav, PressFeedback, Screen, Section, Title, Txt } from '../shared/ui';
import { Icon } from '../shared/icons';
import { HC } from './hubCopy';
import type { Remote } from './model';

function rowDetail(day: ScheduleDay | null): string | null {
  if (!day) return null;
  const parts: string[] = [];
  const time = formatTime(day.time);
  if (time && day.status === 'planned') parts.push(time);
  if (day.movedFrom) parts.push(HC.movedFrom(formatDay(day.movedFrom, 'short')));
  if (day.status === 'skipped') parts.push(HC.skipped);
  return parts.length ? parts.join(' · ') : null;
}

function DayRow({ row, large, first, onReschedule, testID }: {
  row: WeekRow; large: boolean; first: boolean; onReschedule(day: ScheduleDay, opener?: RefObject<View | null>): void; testID: string;
}) {
  const anchor = useRef<View>(null);
  const { day } = row;
  const status = day?.status === 'done' ? `✓ ${HC.done}` : row.isToday ? HC.today : null;
  const detail = rowDetail(day);
  const label = [formatDay(row.date, 'long'), day ? day.planName : HC.rest, detail, status].filter(Boolean).join(', ');
  const body = (
    <View style={[s.row, large && s.rowLarge, row.isToday && s.rowToday]}>
      <View style={s.date}>
        <Txt role="meta" tone="secondary">{formatDay(row.date, 'weekday')}</Txt>
        <Txt role="bodyStrong">{String(Number(row.date.slice(8)))}</Txt>
      </View>
      <View style={s.text}>
        <Txt role="bodyStrong" tone={day ? 'ink' : 'secondary'}>{day ? day.planName : HC.rest}</Txt>
        {detail ? <Txt role="meta" tone="secondary">{detail}</Txt> : null}
        {/* A move being sent: the day it lands on (and the day it leaves) say so until the server answers. */}
        {first ? <LandingNote date={row.date} testID={`${testID}-landing`} /> : null}
      </View>
      {/* At Large text the status wraps under the title instead of being truncated. */}
      {status ? <Txt role="meta" tone={row.isToday ? 'action' : 'secondary'} style={large ? s.statusLarge : s.status}>{status}</Txt> : null}
      {row.reschedulable ? <Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} /> : null}
    </View>
  );
  if (!row.reschedulable || !day) return <View testID={testID} accessible accessibilityLabel={label}>{body}</View>;
  return (
    <View ref={anchor} collapsable={false}>
      <PressFeedback kind="row" testID={testID} accessibilityLabel={`${label}, reschedule`} onPress={() => onReschedule(day, anchor)}>{body}</PressFeedback>
    </View>
  );
}

export function WeekScreen({ schedule, weeklySummary, planCount, onReschedule, onOpenWeekly, onOpenPlans, onRetry }: {
  schedule: Remote<Schedule>; weeklySummary: string; planCount: number;
  onReschedule(day: ScheduleDay, opener?: RefObject<View | null>): void; onOpenWeekly?: () => void; onOpenPlans(): void; onRetry(): void;
}) {
  const { large } = useTextScale();
  const sections = schedule.status === 'ready' ? weekSections(schedule.value) : null;
  const seen = new Set<string>();
  return (
    <Screen testID="screen-week" nav={<Nav leading={<Txt role="bodyStrong">{HC.planNav}</Txt>} />}>
      <Gutter><Title text={HC.weekTitle} testID="a-week-title" /></Gutter>
      {schedule.status === 'error' ? (
        <Section tight><InlineStatus tone="error" message={SC.loadFailed} onRetry={onRetry} retryLabel={HC.retry} testID="a-week-error" /></Section>
      ) : null}
      {schedule.status === 'ready' && schedule.refreshError ? (
        <Section tight><InlineStatus tone="info" message={SC.staleWeek} onRetry={onRetry} retryLabel={HC.retry} testID="a-week-stale" /></Section>
      ) : null}
      {schedule.status === 'loading' ? <><Section><LoadingSkeleton /></Section><Section><LoadingSkeleton /></Section></> : null}
      {sections?.map(section => (
        <Section key={section.title} tight>
          <Txt role="sectionTitle" accessibilityRole="header">{`${section.title} · ${section.range}`}</Txt>
          <View>
            {section.rows.map(row => {
              const first = !seen.has(row.date);
              seen.add(row.date);
              const id = `a-week-row-${row.date}${first || !row.day ? '' : `-${row.day.planId}`}`;
              return <DayRow key={id} row={row} large={large} first={first} onReschedule={onReschedule} testID={id} />;
            })}
          </View>
        </Section>
      ))}
      <Section tight>
        <View>
          {onOpenWeekly ? <ReturnAnchor>{mark => (
            <AccountRow label={HC.weeklySchedule} value={weeklySummary} testID="a-week-weekly" onPress={() => { mark(); onOpenWeekly(); }} />
          )}</ReturnAnchor> : null}
          <AccountRow label={HC.plans} value={HC.planCount(planCount)} testID="a-week-plans" onPress={onOpenPlans} last />
        </View>
      </Section>
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.choice.minHeight, paddingVertical: t.space.s8,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line },
  rowLarge: { flexWrap: 'wrap' },
  rowToday: { backgroundColor: t.color.selection },
  date: { width: t.space.s48, alignItems: 'center' },
  text: { flex: 1, gap: t.space.s4 },
  status: { marginLeft: 'auto' },
  statusLarge: { flexBasis: '100%', paddingLeft: t.space.s48 + t.space.s12 },
});
