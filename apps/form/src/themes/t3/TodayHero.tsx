// The big picture on Today: the chosen day as a still life, with the person working beside it.
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { DAYS, exerciseOf, grouped, isSaved, loadText, monthOf, plural, repsText, sessionTotals, sessionWorkout, TODAY_ID, totalSets, workoutOn, type Day, type Exercise } from '../t3t4-core/model';
import { StudioFigure } from './Figure';
import { Bouquet } from './flowers';
import { Button, Lay, Paper, Txt } from './kit';
import { TodayTea } from './TodayTea';
import { c, size, sp } from './tokens';

/** The picture is described once in words, so its name tags stay out of a screen reader's way. */
const HIDDEN = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;
type SceneProps = { kicker: string; title: string; meta: ReactNode; color: string; back: string; art: (width: number, height: number) => ReactNode; exercise?: Exercise; actions: ReactNode; spoken: string };
/** Title, art and the way in share one space: the bunch stands taller than its paper and leans over the edge of it. */
function Scene({ kicker, title, meta, color, back, art, exercise, actions, spoken }: SceneProps) {
  const { width, compact, fontScale } = useRoom();
  const big = fontScale > 1.4;
  const wide = Math.min(width * 0.62, 250);
  const tall = compact ? 262 : 326;
  const person = compact ? 150 : 200;
  const words = (
    <View style={[s.words, !big && { width: width * 0.6 }]}>
      <Txt role="aside" color={c.soft}>{kicker}</Txt>
      <Txt role={compact ? 'title' : 'hero'} accessibilityRole="header">{title}</Txt>
      {meta}
    </View>
  );
  return (
    <View>
      <View accessible accessibilityRole="image" accessibilityLabel={spoken} style={s.spoken} />
      <Lay turn={5} style={[s.back, { width: wide, height: tall * 0.8 }]}><Paper color={back} seed={14} pebble lift={false} style={s.fill} /></Lay>
      <Lay turn={-3} style={s.sheet}><Paper color={color} seed={6} r={38} wander={5} style={s.fill} /></Lay>
      {big ? (
        <>{words}<View {...HIDDEN} style={s.stack}>{art(wide, tall * 0.8)}</View></>
      ) : (
        <View style={{ minHeight: tall + sp[56] }}>
          {words}
          <View {...HIDDEN} style={s.art}>{art(wide, tall)}</View>
          {exercise ? <View style={s.person}><Performer exercise={exercise} size={person} /></View> : null}
        </View>
      )}
      <View style={s.actions}>{actions}</View>
    </View>
  );
}
/** Shows the movement a few times, then holds still so the page can rest. */
function Performer({ exercise, size: dim }: { exercise: Exercise; size: number }) {
  const [moving, setMoving] = useState(true);
  useEffect(() => { setMoving(true); const timer = setTimeout(() => setMoving(false), 9000); return () => clearTimeout(timer); }, [exercise.id]);
  return <StudioFigure exercise={exercise} state={moving ? 'demo' : 'still'} size={dim} />;
}

const dayName = (day: Day) => `${day.weekday}, ${monthOf(day.ms).slice(0, 3)} ${day.date}`;
export function TodayHero({ dayId, onToday }: { dayId: string; onToday: () => void }) {
  const { state, act, go } = useDemo();
  const { session } = state;
  const day = DAYS.find((one) => one.id === dayId) ?? DAYS[2];
  const today = dayId === TODAY_ID;
  const workout = workoutOn(state, dayId);
  const toPlan = () => { act({ type: 'day', id: dayId }); go('plan'); };

  if (today && session && session.phase !== 'finished') {
    const live = sessionWorkout(state);
    const row = live.items[session.item];
    const exercise = exerciseOf(row.exerciseId);
    const so = sessionTotals(state);
    const set = row.sets[session.set];
    const kicker = session.pausedAt !== null ? 'Paused, whenever you’re ready' : session.phase === 'resting' ? 'Resting, then' : 'You’re working on';
    return (
      <Scene key="live" kicker={kicker} title={exercise.name} color={c.mint} back={c.butterPale} exercise={exercise}
        spoken={`Your bouquet so far: ${so.sets} of ${so.ofSets} sets done.`}
        meta={<><Txt role="heading" color={c.leafDeep}>Set {session.set + 1} of {row.sets.length}</Txt><Txt role="note">{repsText(exercise, set.reps)}{'\n'}{loadText(exercise, set.kg)}</Txt></>}
        art={(w, h) => <Bouquet items={live.items} session={session} width={w} height={h} currentItem={session.item} />}
        actions={<><Progress done={so.sets} of={so.ofSets} /><Button label="Back to workout" icon="circle-play" onPress={() => go('workout')} testID="t3-today-back" /></>} />
    );
  }
  if (!workout) {
    return (
      <Scene key={dayId} kicker={dayName(day)} title="A day to rest" color={c.bluePale} back={c.blush} spoken="A cup of tea and a sleeping flower."
        meta={<Txt role="body" style={s.short}>Flowers grow while they rest. So do you.</Txt>} art={(w, h) => <TodayTea width={w} height={h} />}
        actions={<Button label="Back to today" tone="paper" onPress={onToday} />} />
    );
  }
  const facts = <Txt role="body">{workout.minutes} minutes{'\n'}{plural(workout.items.length, 'exercise')}{'\n'}{totalSets(workout)} sets</Txt>;
  const spoken = `A bouquet with one flower for each exercise: ${workout.items.map((row) => exerciseOf(row.exerciseId).name).join(', ')}.`;
  const past = state.history.find((entry) => entry.ms === day.ms && entry.kind === 'workout');
  if (day.kind === 'done' || (today && isSaved(state))) {
    return (
      <Scene key={`${dayId}-done`} kicker={today ? 'You made this today' : `You made this on ${day.weekday}`} title={past?.title ?? workout.title} color={c.butterPale} back={c.blush} spoken={spoken}
        meta={past ? <Txt role="body">{past.minutes} minutes{'\n'}{past.sets} sets{'\n'}{grouped(past.kg)} kg lifted</Txt> : null}
        art={(w, h) => <Bouquet items={workout.items} session={null} width={w} height={h} full tags />}
        actions={<View style={s.pair}><Button label="See it in your history" tone="leaf" style={s.grow} onPress={() => go('history', past?.id)} />{today ? null : <Button label="Today" tone="paper" onPress={onToday} />}</View>} />
    );
  }
  return (
    <Scene key={dayId} kicker={today ? 'On your table today' : dayName(day)} title={workout.title} color={today ? c.blush : c.butterPale} back={today ? c.butterPale : c.mint} meta={facts} spoken={spoken} exercise={exerciseOf(workout.items[0].exerciseId)}
      art={(w, h) => <Bouquet items={workout.items} session={null} width={w} height={h} full tags />}
      actions={today
        ? <Button label="Start workout" icon="play" onPress={() => go('workout')} hint="Shows what is in it first. Nothing begins yet." testID="t3-today-start" />
        : <View style={s.pair}><Button label="Open in Plan" tone="leaf" style={s.grow} onPress={toPlan} /><Button label="Today" tone="paper" onPress={onToday} /></View>} />
  );
}

/** Sets so far as a row of dabs, painted from the left. */
function Progress({ done, of }: { done: number; of: number }) {
  return (
    <View style={s.progress}>
      <View style={s.dabs}>{Array.from({ length: of }, (_, i) => <View key={i} style={[s.dab, { backgroundColor: i < done ? c.leaf : c.paper }]} />)}</View>
      <Txt role="noteStrong">{done} of {of} sets</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  spoken: { position: 'absolute', width: size.touch, height: size.touch, right: 0, top: sp[72] },
  back: { position: 'absolute', right: -sp[56], top: sp[64] },
  sheet: { position: 'absolute', left: -sp[6], right: sp[32], top: 0, bottom: sp[28] },
  words: { paddingLeft: sp[16], paddingTop: sp[18], paddingRight: sp[12], gap: sp[4], zIndex: 1 },
  short: { maxWidth: sp[72] * 2 },
  stack: { alignItems: 'center' },
  art: { position: 'absolute', right: -sp[18], bottom: 0 },
  person: { position: 'absolute', left: -sp[4], bottom: -sp[6] },
  actions: { gap: sp[10] },
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[10] },
  grow: { flexGrow: 1 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingHorizontal: sp[16] },
  dabs: { flex: 1, flexDirection: 'row', gap: sp[4] },
  dab: { flex: 1, height: sp[10], borderRadius: size.round },
});
