import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { Schedule } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { SettingsFor } from '../../api/uiCustomization';
import { useScreenHidden } from '../shared/screenFocus';
import { civilToday, dayLabel, deviceZone, periodStart } from '../progress/model';
import { AccountRow, Gutter, Nav, Notice, PlainAction, Screen, Section, Spinner, Title, Txt } from '../shared/ui';

type Props = { resources: Pick<FormResources, 'schedule'>; onPlans(): void; onWeek?(): void };
type Mode = SettingsFor<'workout'>;

function windowFor(today: string, { viewMode, listDays }: Mode) {
  const month = viewMode === 'calendar_month';
  const from = month ? periodStart('month', today) : viewMode === 'calendar_week' ? periodStart('week', today) : today;
  const last = new Date(`${from}T12:00:00Z`);
  if (month) last.setUTCMonth(last.getUTCMonth() + 1, 0);
  else last.setUTCDate(last.getUTCDate() + (viewMode === 'calendar_week' ? 7 : listDays) - 1);
  return { from, to: last.toISOString().slice(0, 10), title: month ? 'This month' : viewMode === 'calendar_week' ? 'This week' : `Next ${listDays} days` };
}

export function WorkoutSchedule({ resources, settings, onPlans, onWeek }: Props & { settings: Mode }) {
  const [attempt, retry] = useState(0);
  const [answer, setAnswer] = useState<Schedule | 'error' | null>(null);
  const hidden = useScreenHidden();
  const zone = deviceZone();
  const range = zone && windowFor(civilToday(zone, new Date()), settings);
  const from = range ? range.from : null, to = range ? range.to : null;
  useEffect(() => {
    setAnswer(null);
    if (hidden || !zone || !from || !to) return;
    let live = true;
    void resources.schedule(from, to, zone).then(result => { if (live) setAnswer(result); }, () => { if (live) setAnswer('error'); });
    const listener = AppState.addEventListener('change', state => { if (state === 'active') retry(n => n + 1); });
    return () => { live = false; listener.remove(); };
  }, [resources, hidden, from, to, zone, attempt]);
  return <Section>
    {range ? <Txt role="sectionTitle" accessibilityRole="header">{range.title}</Txt> : null}
    {!range || answer === 'error' ? <Notice kind="info" text="Your schedule is unavailable." action={{ label: 'Retry', onPress: () => retry(n => n + 1) }} />
      : !answer ? <Spinner label="Loading schedule" />
      // An installed-app response omits session IDs. Even the same workout can appear twice on one day.
      : answer.days.length ? answer.days.map((day, i) => <AccountRow key={`${day.date}:${day.planId}:${i}`} label={day.planName}
          detail={dayLabel(day.date)} value={day.status} last={i === answer.days.length - 1} />)
      : <Txt tone="secondary">No workouts scheduled for these dates.</Txt>}
    {onWeek ? <PlainAction label="Your week" onPress={onWeek} /> : null}
    <PlainAction label="View plans" onPress={onPlans} />
  </Section>;
}

export function CalendarPage({ onBack, ...props }: Props & { onBack(): void }) {
  return <Screen testID="screen-training-calendar" nav={<Nav back="Back" onBack={onBack} />}>
    <Gutter><Title text="Calendar" /></Gutter>
    <WorkoutSchedule {...props} settings={{ viewMode: 'calendar_month', listDays: 7 }} />
  </Screen>;
}
