// Plan: a trail map. Mile posts for the days across the top, the chosen day's route below, and further trails at the end.
import { useRef, useState } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { DAYS, isSaved, monthOf, plural, totalSets, weekdayOf, workoutOn, type Day } from '../t3t4-core/model';
import { SignButton, Txt } from './kit';
import { PlanAhead } from './PlanAhead';
import { PlanPosts } from './PlanPosts';
import { PlanRest } from './PlanRest';
import { PlanRoute } from './PlanRoute';
import { EditSheet } from './PlanSheets';
import { Page, useSheet } from './stage';
import { c, size, sp } from './tokens';

export function Plan() {
  const { state, act, go } = useDemo();
  const { compact, width } = useRoom();
  const scroller = useRef<ScrollView | null>(null);
  const { open } = useSheet();
  // Choosing a trail at the foot of the map starts a fresh page at its top.
  const [visit, setVisit] = useState(0);
  const day = DAYS.find((one) => one.id === state.dayId) ?? DAYS[2];
  const workout = workoutOn(state, day.id);
  const today = day.kind === 'today';
  const live = today && !!state.session && state.session.phase !== 'finished';
  const past = state.history.find((entry) => entry.ms === day.ms && entry.kind === 'workout');
  const saved = day.kind === 'done' || (today && isSaved(state));
  const next = DAYS.find((one) => one.ms > day.ms && workoutOn(state, one.id));
  const show = (one: Day) => { act({ type: 'day', id: one.id }); setVisit((n) => n + 1); };
  const date = `${today ? 'Today, ' : ''}${weekdayOf(day.ms)}, ${monthOf(day.ms)} ${day.date}`;
  return (
    <Page key={visit} id="plan" color={c.mist} flush scroller={scroller}>
      <PlanPosts />
      {workout ? (
        <>
          <View style={[s.head, compact && s.headCompact]}>
            <Txt role="noteStrong" color={c.soft}>{date}</Txt>
            <Txt role="hero" accessibilityRole="header">{workout.title}</Txt>
            <Txt role="note">{saved && past ? `Done: ${past.minutes} minutes, ${plural(past.sets, 'set')}` : `${workout.minutes} minutes, ${plural(workout.items.length, 'exercise')}, ${plural(totalSets(workout), 'set')}`}</Txt>
            <View style={s.actions}>
              {past && saved ? <SignButton small label="See it in history" onPress={() => go('history', past.id)} /> : null}
              {today && !saved ? <SignButton small icon={live ? 'footprints' : undefined} label={live ? 'Back to it' : 'Go to workout'} hint={live ? undefined : 'Shows what is in it. Nothing starts yet.'} onPress={() => go('workout')} /> : null}
              {saved ? null : <SignButton small point={false} tone="clear" icon={width < 380 ? undefined : 'pencil'} label="Edit workout" onPress={() => open('Edit workout', <EditSheet workoutId={workout.id} />)} />}
            </View>
          </View>
          <PlanRoute key={day.id} day={day} workout={workout} scroller={scroller} />
        </>
      ) : (
        <PlanRest height={compact ? 420 : 500}>
          <View style={[s.head, compact && s.headCompact]}>
            <Txt role="noteStrong" color={c.soft}>{date}</Txt>
            <Txt role="hero" accessibilityRole="header">A rest day</Txt>
            <Txt style={s.quiet}>Let the work settle in. A gentle stroll counts, and so does doing nothing.</Txt>
            {next ? <SignButton small tone="clear" label={`Next: ${next.weekday}`} hint={workoutOn(state, next.id)?.title} onPress={() => show(next)} style={s.next} /> : null}
          </View>
        </PlanRest>
      )}
      <PlanAhead onOpen={show} />
    </Page>
  );
}

const s = StyleSheet.create({
  head: { paddingHorizontal: size.gutter, paddingTop: sp[18], gap: sp[2] }, headCompact: { paddingTop: sp[12] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[10], paddingTop: sp[10] }, quiet: { maxWidth: size.scene, paddingTop: sp[4] }, next: { alignSelf: 'flex-start', paddingTop: sp[10] },
});
