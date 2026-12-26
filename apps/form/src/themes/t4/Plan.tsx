// Plan: a trail map. Mile posts for the days across the top, the chosen day's route below, and further trails at the end.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { DAYS, monthOf, plural, totalSets, weekdayOf, workoutOn, type Day } from '../t3t4-core/model';
import { logOf } from './HistoryDay';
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
  const { workout, entry, snack } = logOf(state, day);
  const today = day.kind === 'today';
  const live = !!workout && !!state.session && state.session.phase !== 'finished' && state.session.workoutId === workout.id;
  const next = DAYS.find((one) => one.ms > day.ms && !one.past && workoutOn(state, one.id));
  const show = (one: Day) => { act({ type: 'day', id: one.id }); setVisit((n) => n + 1); };
  // Asked for from another screen: the editor is already open when the plan arrives.
  const editing = state.editing && !!workout && !entry;
  const editId = workout?.id;
  useEffect(() => { if (editing && editId) open('Edit workout', <EditSheet workoutId={editId} />); }, [editing, editId, open]);
  const date = `${today ? 'Today, ' : ''}${weekdayOf(day.ms)}, ${monthOf(day.ms)} ${day.date}`;
  return (
    <Page key={visit} id="plan" color={c.mist} flush scroller={scroller}>
      <PlanPosts />
      {workout ? (
        <>
          <View style={[s.head, compact && s.headCompact]}>
            <Txt role="strong" color={c.soft}>{date}</Txt>
            <Txt role="hero" accessibilityRole="header">{workout.title}</Txt>
            <Txt>{entry ? `Done${entry.ms < day.ms ? ` early, on ${weekdayOf(entry.ms)}` : ''}: ${plural(entry.minutes, 'minute')}, ${plural(entry.sets, 'set')}` : `${workout.minutes} minutes, ${plural(workout.items.length, 'exercise')}, ${plural(totalSets(workout), 'set')}`}</Txt>
            <View style={s.actions}>
              {entry ? <SignButton small label="See it in history" onPress={() => go('history', entry.id)} /> : null}
              {(today || live) && !entry ? <SignButton small icon={live ? 'footprints' : undefined} label={live ? 'Back to it' : 'Go to workout'} hint={live ? undefined : 'Shows what is in it. Nothing starts yet.'} onPress={() => go('workout')} /> : null}
              {entry || day.past ? null : <SignButton small point={false} tone="clear" icon={width < 380 ? undefined : 'pencil'} label="Edit workout" onPress={() => open('Edit workout', <EditSheet workoutId={workout.id} />)} />}
            </View>
          </View>
          <PlanRoute key={day.id} day={day} workout={workout} scroller={scroller} />
        </>
      ) : (
        <PlanRest height={compact ? 420 : 500}>
          <View style={[s.head, compact && s.headCompact]}>
            <Txt role="strong" color={c.soft}>{date}</Txt>
            <Txt role="hero" accessibilityRole="header">{snack ? snack.title : 'A rest day'}</Txt>
            <Txt style={s.quiet}>{snack ? `An exercise snack, ${plural(snack.minutes, 'minute')}. Small ones add up.` : 'Let the work settle in. A gentle stroll counts, and so does doing nothing.'}</Txt>
            {snack ? <SignButton small label="See it in history" onPress={() => go('history', snack.id)} style={s.next} /> : next ? <SignButton small tone="clear" label={`Next: ${next.weekday}`} hint={workoutOn(state, next.id)?.title} onPress={() => show(next)} style={s.next} /> : null}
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
