import { Fragment } from 'react';
import { View } from 'react-native';
import { useApp, useTheme } from '../app';
import { dayMonth, today as day, weekday } from '../data/sample';
import type { SectionId } from '../data/state';
import { Button, Page, T } from '../parts/ui';
import { today as s } from './today.tokens';
import { Calendar, Coaching, Glance, Group, Snack, TodaysWorkout } from './todaySections';

export const sections: Record<SectionId, { name: string; about: string; view: () => React.ReactNode }> = {
  calendar: { name: 'This week', about: 'Seven days, and the pages behind them', view: Calendar },
  workout: { name: 'Today’s workout', about: 'What is planned, and the way to begin', view: TodaysWorkout },
  progress: { name: 'How it is going', about: 'Last week beside the weeks before', view: Glance },
  group: { name: 'Your group', about: 'What you are building together', view: Group },
  snack: { name: 'Five spare minutes', about: 'One short exercise snack', view: Snack },
  coach: { name: 'Ask the coach', about: 'A question, any time', view: Coaching },
};

/** Today: the same sections in the person's own order, whichever version they read it in. */
export function Today() {
  const { state: { settings, live }, go } = useApp();
  const { composed } = useTheme();
  const hour = new Date().getHours();
  return <Page tabs>
    {composed ? <View style={s.headComposed}>
      <T role="hero" accessibilityRole="header">{weekday(day)}</T>
      <T role="lead" tone="accentInk">{dayMonth(day)}</T>
    </View> : <View style={s.headFriendly}>
      <T role="title" accessibilityRole="header">{live ? 'You’re moving' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}</T>
      <T tone="soft">{weekday(day)}, {dayMonth(day)}</T>
    </View>}
    <View style={composed ? s.stack : s.stackFriendly}>
      {settings.arrangement.filter(x => x.shown).map(x => {
        const Section = sections[x.id].view;
        return <Fragment key={x.id}><Section /></Fragment>;
      })}
      <Button kind="quiet" icon="move" label="Arrange this page" style={s.arrange} onPress={() => go('arrange', undefined, 'rise')} />
    </View>
  </Page>;
}
