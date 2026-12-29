import React from 'react';
import { View } from 'react-native';
import { dayText } from '../dates';
import { count } from '../progress/records';
import { p } from './progress.tokens';
import { useStage } from './stage';
import type { Act } from './stats';
import { s } from './tokens';
import { Action, T } from './ui';

/** Everything done so far in one line, and the way to all of it. */
export function ProgressPast({ acts }: { acts: Act[] }) {
  const stage = useStage();
  const workouts = acts.filter(act => !act.snack).length, snacks = acts.length - workouts;
  const since = acts[0] && dayText(acts[0].day, { month: 'long', day: 'numeric' });
  return <View style={[p.section, p.past]}>
    <T kind="title" accessibilityRole="header">All you have done</T>
    <T style={s.muted}>{count(workouts, 'workout') + (snacks ? ` and ${count(snacks, 'exercise snack')}` : '')} since {since}.</T>
    <Action kind="secondary" icon="history" label="See your history" onPress={() => stage.history()} style={p.pastGo} />
  </View>;
}
