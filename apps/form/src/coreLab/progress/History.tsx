import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { WEEKDAY_LONG, WEEKDAY_SHORT } from '../../features/onboarding/v3/weekPlacement';
import { Icon } from '../../features/shared/icons';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Profile, Theme } from '../contract';
import { Action, Type } from '../kit';
import { useAdvanced } from '../options';
import { useSeen } from '../pieces/useSeen';
import { liftedLabel } from '../RecapParts';
import { useStudioFontScale } from '../typeScale';
import { dayLabel, record } from './Diary';
import { count, duration, lifted, partial, shortDate, time, weekOf, type Saved } from './model';

type HistoryProps = {
  theme: Theme;
  workouts: Saved[];
  weight(kg: number, weighted?: boolean): string;
  openRecap(id: string): void;
};

/** A saved day in Grove. Its date is covered by a check as the week fills in from Monday. */
function Sown({ theme, date, seen, order, today }: { theme: Theme; date: number; seen: boolean; order: number; today: boolean }) {
  const calm = useReduceMotion();
  const full = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (calm) full.value = 1;
    else if (seen) full.value = withDelay(160 * order, withSpring(1, { stiffness: 240, damping: 15, mass: 1 }));
    return () => cancelAnimation(full);
  }, [calm, full, order, seen]);
  const filling = useAnimatedStyle(() => ({ transform: [{ scale: full.value }, { rotate: `${-40 * (1 - full.value)}deg` }] }));
  return (
    <>
      <Type theme={theme} role="caption" style={{ fontFamily: theme.bold }}>{date}</Type>
      <Animated.View style={[s.sown, today && s.ringed, { backgroundColor: theme.action }, filling]}>
        <Icon name="check" color={theme.onAction} size={21} />
      </Animated.View>
    </>
  );
}

export function Week({ theme, workouts, now }: Pick<HistoryProps, 'theme' | 'workouts'> & { now: Date }) {
  const days = weekOf(workouts, now);
  const grove = theme.id === 'grove';
  const week = days.flatMap(day => day.saved);
  const sets = week.reduce((total, w) => total + w.entries.length, 0);
  const large = useStudioFontScale() > 1.24;
  const { ref, seen } = useSeen(1);
  return (
    <View style={s.week}>
      <View style={s.between}>
        <Type theme={theme} role="title">This week</Type>
        <Type theme={theme} color={theme.muted}>{shortDate(days[0].date)} – {shortDate(days[6].date)}</Type>
      </View>
      <View ref={ref} style={large ? s.stack : s.ribbon}>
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
                  borderRadius: theme.id === 'pace' ? 9 : 20, backgroundColor: saved.length && !grove ? theme.action : theme.soft,
                  borderColor: today ? theme.ink : 'transparent',
                }]}>
                  {saved.length && grove ? (
                    <Sown theme={theme} date={date.getDate()} seen={seen} today={today} order={days.slice(0, day).filter(item => item.saved.length).length} />
                  ) : saved.length ? <Icon name="check" color={theme.onAction} size={21} /> :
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

// Date first: the day titles the row. The workout, its weight moved and its length follow.
function HistoryRow(props: WorkoutProps & { unit: Profile['unit']; initiallyOpen?: boolean }) {
  const { theme, workout, unit, initiallyOpen = false } = props;
  const [open, setOpen] = useState(initiallyOpen);
  const { name, summary, heaviest, spoken } = record(workout, unit, useAdvanced());
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
        accessibilityLabel={spoken}
        accessibilityHint={open ? 'Hide workout details' : 'Show saved sets and recap'}
        style={({ pressed }) => [s.row, { borderColor: theme.line }, pressed && s.pressed]}
        onPress={() => setOpen(!open)} testID={`history-${workout.id}`}>
        <View style={s.info}>
          <View style={s.dateLine}>
            <Type theme={theme} role="strong" style={s.shrink}>{dayLabel(workout.savedAt)}</Type>
            <Type theme={theme} role="caption" color={theme.muted}>{time(workout.savedAt)}</Type>
          </View>
          <Type theme={theme} color={partial(workout) ? theme.accent : theme.ink}>{name}</Type>
          <Type theme={theme} role="caption" color={theme.muted}>{summary}</Type>
          {!!heaviest && <Type theme={theme} role="caption" color={theme.muted}>{heaviest}</Type>}
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={theme.action} />
      </Pressable>
      {open && <WorkoutDetails {...props} inHistory />}
    </>
  );
}

export function History({ theme, workouts, weight, unit, openRecap, focus }: HistoryProps & { unit: Profile['unit']; focus?: string }) {
  // A workout opened from its recap starts expanded, so it must be inside the first page.
  const [limit, setLimit] = useState(() => Math.max(8, workouts.findIndex(workout => workout.id === focus) + 1));
  const totalSets = workouts.reduce((sum, workout) => sum + workout.entries.length, 0);
  const seconds = workouts.reduce((sum, workout) => sum + workout.seconds, 0);
  const moved = lifted(workouts);
  return (
    <View>
      <Type theme={theme} role="strong">{count(workouts.length, 'workout')} saved</Type>
      <Type theme={theme} color={theme.muted}>
        {[count(totalSets, 'set'), moved ? `${liftedLabel(moved, unit)} lifted` : '', `${duration(seconds)} active`].filter(Boolean).join(' · ')}
      </Type>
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
            <HistoryRow theme={theme} workout={workout} weight={weight} unit={unit} openRecap={openRecap}
              initiallyOpen={workout.id === focus} />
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
  // Covers the whole stamp, or leaves the ring that marks today.
  sown: { position: 'absolute', top: -v3.stroke.focus, right: -v3.stroke.focus, bottom: -v3.stroke.focus, left: -v3.stroke.focus,
    borderRadius: v3.radius.r20, alignItems: 'center', justifyContent: 'center' },
  ringed: { top: 0, right: 0, bottom: 0, left: 0 },
  details: { borderTopWidth: v3.stroke.line, paddingVertical: v3.space.s16, gap: v3.space.s4 },
  exercise: { marginTop: v3.space.s14, gap: v3.space.s6 },
  result: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s16, rowGap: v3.space.s4 },
  set: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: v3.space.s8,
    paddingVertical: v3.space.s8, borderBottomWidth: StyleSheet.hairlineWidth },
  recap: { marginTop: v3.space.s16 },
  month: { marginTop: v3.space.s28, marginBottom: v3.space.s10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, borderTopWidth: v3.stroke.line, paddingVertical: v3.space.s16 },
  info: { flex: 1, gap: v3.space.s3 },
  dateLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: v3.space.s8 },
  shrink: { flexShrink: 1 },
  pressed: { opacity: v3.alpha.a65 },
});
