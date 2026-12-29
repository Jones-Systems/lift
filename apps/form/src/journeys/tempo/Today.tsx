import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dayText, shift, timeText } from '../dates';
import type { Journey } from '../model';
import { routineFor } from '../sample/routine';
import { Credit } from './Credit';
import { CrewLanes } from './CrewLanes';
import { Icon } from './Icon';
import { Squeeze } from './motion';
import { SnackOffer } from './SnackOffer';
import { deep, kit, s } from './tokens';
import { heroShape, todayKit as t } from './today.tokens';
import { Hero, isRest } from './todayHero';
import { Action, Page, pending, T } from './ui';
import { WeekStrip } from './WeekStrip';

/** No plan yet: one clear next step under an open week. */
function Empty({ j }: { j: Journey }) {
  const { data } = j;
  return <View style={t.empty}>
    <T kind="display" accessibilityRole="header">Your week starts here</T>
    <T style={s.soft}>Choose which days suit you and how long you have. Your first workout will be waiting on this page.</T>
    <Action label={data.plans.length ? 'Choose a plan' : 'Set up my week'} testID="primary" reason={pending(data)} style={t.emptyAction}
      onPress={() => {
        if (data.sample) j.go('setup');
        else if (!data.plans.length && data.account?.createFirst) data.account.createFirst();
        else j.select('plan');
      }} />
  </View>;
}

/** The workout after today's: its day, its length and how it begins. It opens that day in the week. */
function Next({ j }: { j: Journey }) {
  const { data } = j, schedule = data.schedule?.value;
  const row = schedule?.days.find(day => day.status === 'planned' && day.date > schedule.today);
  if (!schedule || !row) return null;
  const plan = data.sample ? routineFor(data.sample.setup, data.prefs.restSeconds, data.history, row.date) : data.plans.find(item => item.id === row.planId);
  const near = row.date <= shift(schedule.today, 6);
  const when = row.date === shift(schedule.today, 1) ? 'Tomorrow' : dayText(row.date, near ? { weekday: 'long' } : { weekday: 'long', month: 'short', day: 'numeric' });
  const [first, ...others] = plan?.moves ?? [];
  const facts = [row.time && row.time.kind !== 'any' && timeText(row.time), plan && plan.minutes + '\u00a0min',
    first && first.name + (others.length ? ` and ${others.length}\u00a0more` : '')].filter(Boolean);
  return <Squeeze accessibilityRole="button" accessibilityLabel={`Next workout. ${when}, ${[row.planName, ...facts].join(', ')}`}
    accessibilityHint="Opens that day in your week." onPress={() => j.go('week', { date: row.date })} style={[s.deepCard, t.next]}>
    <View style={t.nextWords}>
      <T kind="action">{when}: {row.planName}</T>
      {!!facts.length && <T kind="detail" style={s.soft}>{facts.join(' · ')}</T>}
    </View>
    <Icon name="next" size={18} tint={deep.ink} />
  </Squeeze>;
}

/** The week first, then today's workout and what comes after it: a short snack before a workout, the next workout after one or on a day off. */
export function Today({ j }: { j: Journey }) {
  const { data } = j;
  const insets = useSafeAreaInsets(), { height } = useWindowDimensions();
  const plan = (data.paused ?? data.active)?.routine ?? data.plan;
  const name = data.name.trim();
  const rest = isRest(j), over = rest || !data.paused && !data.active && !!j.week.days.find(day => day.today)?.done;
  const snack = !!data.sample && <SnackOffer j={j} />;
  return <Page id="tempo-today" tab flush>
    <View style={t.header}>
      <T testID="heading" accessibilityRole="header" kind="page">Today</T>
      <Squeeze accessibilityRole="button" accessibilityLabel={name ? `Settings for ${name}` : 'Settings'} onPress={() => j.go('settings')} style={[s.circle, kit.darkSecond]}>
        {name ? <T kind="action">{Array.from(name)[0].toUpperCase()}</T> : <Icon name="person" tint={deep.ink} />}
      </Squeeze>
    </View>
    {/* The credit is always on the page, and always below the first screen. */}
    <View style={{ minHeight: height - insets.top - Math.max(insets.bottom, heroShape.fold.edge) - heroShape.fold.tabs }}>
      <WeekStrip j={j} />
      {plan ? <Hero j={j} plan={plan} /> : <Empty j={j} />}
      {plan && over ? <Next j={j} /> : snack}
      <CrewLanes j={j} />
      {!!plan && !rest && <View style={t.after}>{over ? snack : <Next j={j} />}</View>}
    </View>
    {!!plan && <Credit style={t.credit} />}
  </Page>;
}
