// Plan: choose a day, see and shape that day's workout, and leaf through what is coming.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { DAYS, dateOf, grouped, isSaved, monthOf, TODAY, TODAY_ID, totalKg, totalSets, workoutOn, type Day, type Workout } from '../t3t4-core/model';
import { Bouquet } from './flowers';
import { Button, Lay, Paper, Txt } from './kit';
import { AddSheet, SwapSheet } from './PlanPick';
import { PlanRow } from './PlanRow';
import { Page, useSheet } from './stage';
import { NextUp } from './TodayNext';
import { TodayTea } from './TodayTea';
import { WeekStrip } from './TodayWeek';
import { c, sp } from './tokens';

export function Plan() {
  const { state, act } = useDemo();
  const day = DAYS.find((one) => one.id === state.dayId) ?? DAYS[2];
  const workout = workoutOn(state, day.id);
  const pick = (id: string) => act({ type: 'day', id });
  return (
    <Page id="plan">
      <View style={s.top}>
        <Txt role="heading" accessibilityRole="header">Your plan</Txt>
        <Txt role="aside">{monthOf(DAYS[0].ms)} {dateOf(DAYS[0].ms)}–{dateOf(DAYS[13].ms)}</Txt>
      </View>
      <WeekStrip selected={day.id} onSelect={pick} />
      {workout ? <DayWorkout key={workout.id} day={day} workout={workout} /> : <RestDay key={day.id} day={day} onNext={pick} />}
      <NextUp after={Math.max(TODAY, day.ms)} title={day.ms > TODAY ? 'After that' : 'Coming up'} onOpen={pick} />
    </Page>
  );
}

const dayLine = (day: Day) => (day.id === TODAY_ID ? `Today, ${monthOf(day.ms)} ${day.date}` : `${day.weekday}, ${monthOf(day.ms).slice(0, 3)} ${day.date}`);

function DayWorkout({ day, workout }: { day: Day; workout: Workout }) {
  const { state, go } = useDemo();
  const { compact, fontScale, width } = useRoom();
  const sheet = useSheet();
  const [open, setOpen] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const today = day.id === TODAY_ID;
  const done = day.kind === 'done' || (today && isSaved(state));
  const live = !!state.session && state.session.phase !== 'finished' && state.session.workoutId === workout.id;
  const big = fontScale > 1.4;
  const past = state.history.find((entry) => entry.ms === day.ms && entry.kind === 'workout');
  const kg = totalKg(workout);
  const bunch = compact ? 138 : 164;
  return (
    <View>
      <View style={s.title}>
        <View style={[s.words, !big && { maxWidth: width * 0.62 }]}>
          <Txt role="aside" color={c.soft}>{done ? `Done, ${day.weekday}` : dayLine(day)}</Txt>
          <Txt role={compact ? 'title' : 'hero'} accessibilityRole="header">{workout.title}</Txt>
          <Txt role="note">{done && past ? past.minutes : workout.minutes} minutes, {totalSets(workout)} sets{kg > 0 ? `\n${grouped(done && past ? past.kg : kg)} kg ${done ? 'lifted' : 'to lift'}` : '\nJust your own weight'}</Txt>
        </View>
        {big ? null : (
          <Lay turn={6} style={s.bunch}>
            <Paper pebble color={c.butterPale} seed={day.date} lift={false} style={s.halo} />
            <Bouquet items={workout.items} session={live ? state.session : null} full={!live} width={bunch} height={bunch} vase={c.terracotta} />
          </Lay>
        )}
      </View>
      <View style={s.ways}>
        {done ? <Button small label="See it in your history" tone="leaf" onPress={() => go('history', past?.id)} />
          : today ? <Button small label={live ? 'Back to workout' : 'Start workout'} icon={compact ? undefined : 'play'} onPress={() => go('workout')} hint={live ? undefined : 'Shows what is in it first. Nothing begins yet.'} /> : null}
        {done ? null : <Button small label={editing ? 'Done editing' : 'Edit workout'} icon={editing ? 'check' : 'pencil'} tone={editing ? 'leaf' : 'paper'} seed={8} onPress={() => { setOpen(null); setEditing(!editing); }} />}
      </View>
      <View style={s.rows}>
        {workout.items.map((item, i) => (
          <Lay key={item.uid} order={i} from={sp[20]} turn={2}>
            <PlanRow workout={workout} item={item} index={i} open={open === i} editing={editing} locked={done} onToggle={() => setOpen(open === i ? null : i)}
              onSwap={() => sheet.open('Swap exercise', <SwapSheet workoutId={workout.id} uid={item.uid} exerciseId={item.exerciseId} />)} />
          </Lay>
        ))}
        {editing ? <Button label="Add an exercise" icon="plus" tone="quiet" onPress={() => sheet.open('Add an exercise', <AddSheet workoutId={workout.id} />)} /> : null}
      </View>
    </View>
  );
}

function RestDay({ day, onNext }: { day: Day; onNext: (id: string) => void }) {
  const { state } = useDemo();
  const { compact, width, fontScale } = useRoom();
  const big = fontScale > 1.4;
  const next = DAYS.find((one) => one.ms > Math.max(day.ms, TODAY - 1) && workoutOn(state, one.id));
  const art = compact ? 200 : 240;
  return (
    <View style={s.rest}>
      <Lay turn={-3} style={s.cloth}><Paper color={c.bluePale} seed={17} r={44} wander={7} style={s.fill} /></Lay>
      <Lay turn={5} style={s.cup}><TodayTea width={art} height={art * 1.25} /></Lay>
      <View style={[s.restWords, big ? { paddingBottom: art * 1.15 } : { minHeight: art * 1.3 }]}>
        <Txt role="aside" color={c.soft}>{dayLine(day)}</Txt>
        <Txt role="hero" accessibilityRole="header">{day.past ? 'You rested' : 'Rest and grow'}</Txt>
        <Txt role="body" style={big ? undefined : { maxWidth: width * 0.42 }}>{day.past ? 'Resting is part of getting stronger.' : 'Put the kettle on. A stretch is lovely, and so is nothing at all.'}</Txt>
      </View>
      {next ? <Button label={`See ${next.id === TODAY_ID ? 'today' : next.weekday}’s workout`} tone="paper" onPress={() => onNext(next.id)} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: sp[12], paddingTop: sp[4] },
  title: { flexDirection: 'row', alignItems: 'flex-start' },
  words: { flex: 1, gap: sp[2], zIndex: 1, paddingTop: sp[6] },
  bunch: { position: 'absolute', right: -sp[14], top: -sp[6] },
  halo: { position: 'absolute', left: sp[6], right: sp[6], top: sp[20], bottom: sp[14] },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[10], marginTop: sp[14], zIndex: 1 },
  rows: { marginTop: sp[18], gap: sp[8] },
  rest: { marginTop: sp[4], paddingBottom: sp[8] },
  cloth: { position: 'absolute', left: -sp[8], right: -sp[8], top: 0, bottom: sp[32] },
  cup: { position: 'absolute', right: -sp[8], bottom: sp[48] },
  restWords: { paddingHorizontal: sp[16], paddingTop: sp[20], gap: sp[6] },
});
