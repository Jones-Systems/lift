// The near hill on Today: the chosen day's workout as a trail of landmarks, and the sign that leads on.
import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import type { P } from '../t3t4-core/draw';
import { doneSetsOf, exerciseOf, grouped, isSaved, loadText, monthOf, plural, repsText, sessionTotals, sessionWorkout, TODAY, totalSets, weekdayOf, workoutOn, type Day, type Workout } from '../t3t4-core/model';
import { contourPaths, Hill, Rise, SignButton, Txt } from './kit';
import { DrawnPath, Footprint, Landmark } from './land';
import { Hiker } from './TodayHiker';
import { c, size, sp } from './tokens';

/** Landmarks along a winding path. The path is walked as far as `here`; a hiker stands at `here` while a workout runs. */
function Trail({ workout, done, here }: { workout: Workout; done: readonly boolean[]; here?: number }) {
  const { width, fontScale, compact } = useRoom();
  const w = width - size.gutter * 2;
  const n = workout.items.length;
  const cell = w / n;
  const spot = Math.min(compact ? 46 : 52, cell - 4);
  const points = useMemo(() => workout.items.map((_, i): P => [cell * (i + 0.5), 32 + (i % 2 ? 9 : -3)]), [workout.items, cell]);
  const line = useMemo<P[]>(() => [[-size.gutter - 8, 48], ...points, [w + size.gutter + 8, 24]], [points, w]);
  const amount = here === undefined ? 1 : (here + 1) / (n + 1);
  return (
    <View accessible accessibilityLabel={`On the way: ${workout.items.map((row, i) => `${exerciseOf(row.exerciseId).name}${done[i] ? ', done' : ''}`).join('; ')}`} style={s.trail}>
      <View pointerEvents="none" style={s.line}><Svg width={w} height={70} style={s.open}><DrawnPath points={line} color={c.fern} width={12} /><DrawnPath points={line} amount={amount} color={c.sun} width={4} delay={260} /></Svg></View>
      {workout.items.map((row, i) => (
        <View key={row.uid} style={[s.stop, { width: cell, paddingTop: points[i][1] - spot / 2 + 6 }]}>
          <Rise order={i + 2} from={18}><Landmark index={i} size={spot} done={done[i]} quiet={here !== undefined && i > here} /></Rise>
          {here === i ? <View style={s.hiker}><Hiker height={46} /></View> : null}
          {fontScale > 1.4 || n > 6 ? null : <Txt role="note" color={here === i ? c.sun : c.onForestSoft} center>{exerciseOf(row.exerciseId).short}</Txt>}
        </View>
      ))}
    </View>
  );
}

/** A sign standing on two posts in the ground. */
function Posted({ children }: { children: ReactNode }) {
  return <View style={s.posted}><View style={[s.post, s.postLeft]} /><View style={[s.post, s.postRight]} />{children}</View>;
}

export function TodayWalk({ day }: { day: Day }) {
  const { state, act, go } = useDemo();
  const { compact, width } = useRoom();
  const { session } = state;
  const live = day.kind === 'today' && !!session && session.phase !== 'finished';
  const past = state.history.find((entry) => entry.ms === day.ms && entry.kind === 'workout');
  const snack = state.history.find((entry) => entry.ms === day.ms && entry.kind === 'snack');
  const workout = live ? sessionWorkout(state) : workoutOn(state, day.id);
  const date = `${weekdayOf(day.ms)}, ${monthOf(day.ms)} ${day.date}`;
  const toPlan = () => { act({ type: 'day', id: day.id }); go('plan'); };

  let eyebrow = day.kind === 'today' ? 'Today’s workout' : date;
  let title = workout?.title ?? 'A rest day';
  let facts = workout ? `${workout.minutes} minutes, ${plural(workout.items.length, 'exercise')}, ${plural(totalSets(workout), 'set')}` : 'Nothing planned. Rest is part of getting stronger.';
  let trail: ReactNode = workout ? <Trail workout={workout} done={workout.items.map(() => !!past)} /> : null;
  let sign = <SignButton label="See the plan" onPress={toPlan} />;
  if (live && workout) {
    const row = workout.items[session.item];
    const exercise = exerciseOf(row.exerciseId);
    const logged = doneSetsOf(session, row);
    const all = sessionTotals(state);
    eyebrow = session.pausedAt !== null ? 'You are here, taking a break' : 'You are here';
    title = exercise.name;
    facts = `${repsText(exercise, row.sets[session.set].reps)}, ${loadText(exercise, row.sets[session.set].kg).toLowerCase()}`;
    trail = (
      <>
        <View accessible accessibilityLabel={`Set ${session.set + 1} of ${row.sets.length}. ${all.sets} of ${all.ofSets} sets done in this workout`} style={s.steps}>
          <Txt role="heading" color={c.sun}>{`Set ${session.set + 1} of ${row.sets.length}`}</Txt>
          <View style={s.prints}>{logged.map((on, i) => <Footprint key={i} size={26} angle={i % 2 ? 16 : -10} color={on ? c.sun : i === session.set ? c.onForest : c.fern} />)}</View>
          <Txt role="note" color={c.onForestSoft} style={s.all}>{`${all.sets} of ${all.ofSets} sets done`}</Txt>
        </View>
        <Trail workout={workout} done={workout.items.map((item) => doneSetsOf(session, item).every(Boolean))} here={session.item} />
      </>
    );
    sign = <SignButton label="Back to your workout" icon="footprints" onPress={() => go('workout')} />;
  } else if (past) {
    eyebrow = day.kind === 'today' ? 'Done for today' : date;
    title = past.title;
    facts = `${past.minutes} minutes, ${plural(past.sets, 'set')}, ${grouped(past.kg)} kg lifted`;
    sign = <SignButton label="Open it in your history" onPress={() => go('history', past.id)} />;
  } else if (day.kind === 'today') sign = <SignButton label="See today’s workout" hint="Shows what is in it. Nothing starts yet." onPress={() => go('workout')} />;
  else if (snack) { title = snack.title; facts = `An exercise snack, ${snack.minutes} minutes`; }

  return (
    <Hill color={c.forest} seed={9} crest={26} flush style={s.ground}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width={width} height={280}>{contourPaths(13, width * 0.84, 160, 5, 19, 1.9).map((d, i) => <Path key={i} d={d} stroke={c.pine} strokeWidth={1.6} fill="none" />)}</Svg></View>
      <View key={`${day.id}${live}`} style={[s.inner, compact && s.innerCompact]}>
        <Rise from={14}>
          <Txt role="noteStrong" color={c.sun}>{eyebrow}</Txt>
          <Txt role="title" color={c.onForest} accessibilityRole="header">{title}</Txt>
          <Txt role="note" color={c.onForestSoft}>{facts}</Txt>
        </Rise>
        {trail}
        <Posted>{sign}</Posted>
      </View>
    </Hill>
  );
}

const s = StyleSheet.create({
  ground: { marginTop: -sp[20] }, inner: { paddingHorizontal: size.gutter, paddingTop: sp[28], paddingBottom: sp[56], gap: sp[8] }, innerCompact: { paddingTop: sp[24], gap: sp[4] },
  trail: { flexDirection: 'row' }, line: { position: 'absolute', left: 0, top: sp[6] }, open: { overflow: 'visible' }, stop: { alignItems: 'center' },
  hiker: { position: 'absolute', top: -sp[8] },
  steps: { paddingBottom: sp[8], flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: sp[10] }, prints: { flexDirection: 'row' }, all: { marginLeft: 'auto' },
  posted: { paddingBottom: sp[18] }, post: { position: 'absolute', top: sp[10], bottom: 0, width: sp[10], backgroundColor: c.bark }, postLeft: { left: sp[32] }, postRight: { right: sp[56] },
});
