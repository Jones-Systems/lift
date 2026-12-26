import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Plan, Schedule } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { SettingsFor } from '../../api/uiCustomization';
import { civilToday, dayLabel, deviceZone, periodStart } from '../progress/model';
import { AccountRow, Gutter, Nav, Notice, PlainAction, Screen, Section, Spinner, Title, Txt } from '../shared/ui';

type Props = { resources: Pick<FormResources, 'schedule'>; rotation?: readonly Plan[] | null; onPlans(): void };
type Mode = SettingsFor<'workout'>;

function windowFor(today: string, { viewMode, listDays }: Mode) {
  const month = viewMode === 'calendar_month';
  const from = month ? periodStart('month', today) : viewMode === 'calendar_week' ? periodStart('week', today) : today;
  const last = new Date(`${from}T12:00:00Z`);
  if (month) last.setUTCMonth(last.getUTCMonth() + 1, 0);
  else last.setUTCDate(last.getUTCDate() + (viewMode === 'calendar_week' ? 7 : listDays) - 1);
  return { from, to: last.toISOString().slice(0, 10), title: month ? 'This month' : viewMode === 'calendar_week' ? 'This week' : `Next ${listDays} days` };
}

// Only open dates in an unsaved week take a turn. The server still owns every date and status.
function projectedDays(schedule: Schedule, rotation: Props['rotation']) {
  if (!schedule.derived || rotation === undefined) return schedule.days;
  if (rotation === null) return null;
  if (rotation.length < 2) return schedule.days;
  let turn = 0;
  return schedule.days.map(day => {
    if (day.date < schedule.today || day.status !== 'planned') return day;
    const plan = rotation[turn++ % rotation.length]!;
    return { ...day, planId: plan.id, planName: plan.name };
  });
}

export function WorkoutSchedule({ resources, settings, rotation, onPlans }: Props & { settings: Mode }) {
  const [attempt, retry] = useState(0);
  const [answer, setAnswer] = useState<Schedule | 'error' | null>(null);
  const zone = deviceZone();
  const range = zone && windowFor(civilToday(zone, new Date()), settings);
  const from = range ? range.from : null, to = range ? range.to : null;
  useEffect(() => {
    if (!zone || !from || !to) return;
    let live = true;
    setAnswer(null);
    void resources.schedule(from, to, zone).then(result => { if (live) setAnswer(result); }, () => { if (live) setAnswer('error'); });
    const listener = AppState.addEventListener('change', state => { if (state === 'active') retry(n => n + 1); });
    return () => { live = false; listener.remove(); };
  }, [resources, from, to, zone, attempt]);
  const days = answer && answer !== 'error' ? projectedDays(answer, rotation) : null;
  return <Section>
    {range ? <Txt role="sectionTitle" accessibilityRole="header">{range.title}</Txt> : null}
    {!range || answer === 'error' ? <Notice kind="info" text="Your schedule is unavailable." action={{ label: 'Retry', onPress: () => retry(n => n + 1) }} />
      : !days ? <Spinner label="Loading schedule" />
      // An installed-app response omits session IDs. Even the same workout can appear twice on one day.
      : days.length ? days.map((day, i) => <AccountRow key={`${day.date}:${day.planId}:${i}`} label={day.planName}
          detail={dayLabel(day.date)} value={day.status} last={i === days.length - 1} />)
      : <Txt tone="secondary">No workouts scheduled for these dates.</Txt>}
    <PlainAction label="View plans" onPress={onPlans} />
  </Section>;
}

export function CalendarPage({ onBack, ...props }: Props & { onBack(): void }) {
  return <Screen testID="screen-training-calendar" nav={<Nav back="Back" onBack={onBack} />}>
    <Gutter><Title text="Calendar" /></Gutter>
    <WorkoutSchedule {...props} settings={{ viewMode: 'calendar_month', listDays: 7 }} />
  </Screen>;
}
