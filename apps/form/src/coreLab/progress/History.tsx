import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { WEEKDAY_LONG, WEEKDAY_SHORT } from '../../features/onboarding/v3/weekPlacement';
import { Icon } from '../../features/shared/icons';
import type { Theme } from '../contract';
import { Action, Type } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { count, duration, partial, shortDate, time, weekOf, type Saved } from './model';

type HistoryProps = {
  theme: Theme;
  workouts: Saved[];
  weight(kg: number, weighted?: boolean): string;
  openRecap(id: string): void;
};

export function Week({ theme, workouts, now }: Pick<HistoryProps, 'theme' | 'workouts'> & { now: Date }) {
  const days = weekOf(workouts, now);
  const week = days.flatMap(day => day.saved);
  const sets = week.reduce((total, w) => total + w.entries.length, 0);
  const large = useStudioFontScale() > 1.24;
  return (
    <View style={s.week}>
      <View style={s.between}>
        <Type theme={theme} role="title">This week</Type>
        <Type theme={theme} color={theme.muted}>{shortDate(days[0].date)} – {shortDate(days[6].date)}</Type>
      </View>
      <View style={large ? s.stack : s.ribbon}>
        {days.map(({ date, saved }, day) => {
          const today = date.toDateString() === now.toDateString();
          const label = `${WEEKDAY_LONG[day]}, ${shortDate(date)}${today ? ', today' : ''}`;
          const status = saved.length ? `${count(saved.length, 'workout')} saved` : 'No workouts saved';
          return (
            <View key={day} accessible accessibilityLabel={`${label}. ${status}.`}
              style={large ? [s.dayRow, { borderColor: theme.line }] : s.day}>
              <Type theme={theme} role="caption" color={today ? theme.ink : theme.muted} style={today && { fontFamily: theme.bold }}>
                {large ? label : WEEKDAY_SHORT[day]}
              </Type>
              {large ? <Type theme={theme}>{status}</Type> : (
                <View style={[s.stamp, {
                  borderRadius: theme.id === 'pace' ? 9 : 20, backgroundColor: saved.length ? theme.action : theme.soft,
                  borderColor: today ? theme.ink : 'transparent',
                }]}>
                  {saved.length ? <Icon name="check" color={theme.onAction} size={21} /> :
                    <Type theme={theme} role="caption" style={{ fontFamily: theme.bold }}>{date.getDate()}</Type>}
                </View>
              )}
            </View>
          );
        })}
      </View>
      <Type theme={theme} color={theme.muted}>
        {week.length ? `${count(week.length, 'workout')} saved · ${count(sets, 'set')}` : 'No workouts saved this week.'}
      </Type>
    </View>
  );
}

type WorkoutProps = Omit<HistoryProps, 'workouts'> & { workout: Saved };

export function WorkoutDetails({ theme, workout, weight, openRecap, inHistory }: WorkoutProps & { inHistory?: boolean }) {
  const moves = [...new Set(workout.entries.map(entry => entry.moveId))];
  return (
    <View style={[s.details, { borderColor: theme.line }]}>
      {!inHistory && <>
        <Type theme={theme} role="title">{workout.plan.name}</Type>
        <Type theme={theme} color={theme.muted}>
          {shortDate(workout.savedAt, true)} at {time(workout.savedAt)}
        </Type>
        <Type theme={theme}>{duration(workout.seconds)} active</Type>
      </>}
      <Type theme={theme} color={partial(workout) ? theme.accent : theme.ink}>
        {workout.entries.length} of {count(workout.plan.total, 'set')} recorded
      </Type>
      {moves.map(id => {
        const sets = workout.entries.filter(entry => entry.moveId === id);
        const move = workout.plan.moves.find(item => item.id === id);
        return (
          <View key={id} style={s.exercise}>
            <Type theme={theme} role="strong">{move?.name ?? 'Movement'}</Type>
            {sets.map(({ kg, reps }, i) => (
              <View key={i} style={[s.set, { borderColor: theme.line }]} accessible
                accessibilityLabel={`Set ${i + 1}, ${count(reps, 'rep')}, ${weight(kg, move?.weighted)}`}>
                <Type theme={theme} color={theme.muted}>Set {i + 1}</Type>
                <View style={s.result}>
                  <Type theme={theme} style={{ fontFamily: theme.bold }}>{count(reps, 'rep')}</Type>
                  <Type theme={theme}>{weight(kg, move?.weighted)}</Type>
                </View>
              </View>
            ))}
          </View>
        );
      })}
      <View style={s.recap}>
        <Action theme={theme} label="View recap" onPress={() => openRecap(workout.id)} />
      </View>
    </View>
  );
}

function HistoryRow(props: WorkoutProps) {
  const { theme, workout } = props;
  const [open, setOpen] = useState(false);
  const status = partial(workout) ? 'Partial · ' : '';
  const summary = `${status}${count(workout.entries.length, 'set')} · ${duration(workout.seconds)}`;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
        accessibilityLabel={`${shortDate(workout.savedAt, true)}, ${time(workout.savedAt)}, ${workout.plan.name}, ${summary}`}
        accessibilityHint={open ? 'Hide workout details' : 'Show saved sets and recap'}
        style={({ pressed }) => [s.row, { borderColor: theme.line }, pressed && s.pressed]}
        onPress={() => setOpen(!open)}>
        <View style={s.info}>
          <Type theme={theme} color={theme.muted} role="caption">
            {shortDate(workout.savedAt)} at {time(workout.savedAt)}
          </Type>
          <Type theme={theme} role="strong">{workout.plan.name}</Type>
          <Type theme={theme} color={theme.muted}>{summary}</Type>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={theme.action} />
      </Pressable>
      {open && <WorkoutDetails {...props} inHistory />}
    </>
  );
}

export function History({ theme, workouts, weight, openRecap }: HistoryProps) {
  const [limit, setLimit] = useState(8);
  const totalSets = workouts.reduce((sum, workout) => sum + workout.entries.length, 0);
  const seconds = workouts.reduce((sum, workout) => sum + workout.seconds, 0);
  return (
    <View>
      <Type theme={theme} role="strong">{count(workouts.length, 'workout')} saved</Type>
      <Type theme={theme} color={theme.muted}>{count(totalSets, 'set')} · {duration(seconds)} active</Type>
      {workouts.slice(0, limit).map((workout, i) => {
        const date = new Date(workout.savedAt);
        const previous = i > 0 ? new Date(workouts[i - 1].savedAt) : undefined;
        const newMonth = !previous || previous.getMonth() !== date.getMonth() || previous.getFullYear() !== date.getFullYear();
        return (
          <View key={workout.id}>
            {newMonth && (
              <Type theme={theme} role="title" style={s.month}>
                {date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </Type>
            )}
            <HistoryRow theme={theme} workout={workout} weight={weight} openRecap={openRecap} />
          </View>
        );
      })}
      {limit < workouts.length && (
        <Action theme={theme} kind="outline" label="Show older workouts" onPress={() => setLimit(limit + 8)} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  week: { gap: v3.space.s12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: v3.space.s4, alignItems: 'baseline' },
  stack: { gap: v3.space.s8 },
  ribbon: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, gap: v3.space.s6, alignItems: 'center' },
  dayRow: { borderBottomWidth: v3.stroke.line, paddingVertical: v3.space.s8 },
  stamp: { alignItems: 'center', justifyContent: 'center', width: v3.size.pt36, height: v3.size.pt36, borderWidth: v3.stroke.focus },
  details: { borderTopWidth: v3.stroke.line, paddingVertical: v3.space.s16, gap: v3.space.s4 },
  exercise: { marginTop: v3.space.s14, gap: v3.space.s6 },
  result: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s16, rowGap: v3.space.s4 },
  set: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: v3.space.s8,
    paddingVertical: v3.space.s8, borderBottomWidth: StyleSheet.hairlineWidth },
  recap: { marginTop: v3.space.s16 },
  month: { marginTop: v3.space.s28, marginBottom: v3.space.s10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, borderTopWidth: v3.stroke.line, paddingVertical: v3.space.s16 },
  info: { flex: 1, gap: v3.space.s3 },
  pressed: { opacity: v3.alpha.a65 },
});
