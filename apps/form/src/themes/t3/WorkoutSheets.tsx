// Sheets that open from a workout: how to do it, something else instead, and stopping early.
import { StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { doneCount, doneSetsOf, exerciseOf, loadText, plural, repsText, sessionWorkout, totalSets, type Exercise, type Workout } from '../t3t4-core/model';
import { Bloom } from './flowers';
import { Button, Lay, Paper, Press, Txt } from './kit';
import { useSheet } from './stage';
import { c, gouache, size, sp } from './tokens';
import { FittedFigure } from './WorkoutFigure';

const workoutIn = (workouts: readonly Workout[], id: string) => workouts.find((workout) => workout.id === id) ?? workouts[0];

/** The movement, its cue, three steps, and every set as planned. */
export function HowTo({ workoutId, index }: { workoutId: string; index: number }) {
  const { state } = useDemo();
  const { open, close } = useSheet();
  const { width } = useRoom();
  const row = workoutIn(state.workouts, workoutId).items[index];
  if (!row) return null;
  const exercise = exerciseOf(row.exerciseId);
  const paint = gouache[index % gouache.length];
  const wide = width - size.gutter * 2;
  return (
    <View style={s.stack}>
      <Paper color={paint.pale} seed={index + 21} r={40} wander={5} style={s.easel}><FittedFigure exercise={exercise} width={wide - sp[40]} height={sp[72] * 2.5} /></Paper>
      <Txt role="aside" center>{exercise.cue}</Txt>
      {exercise.steps.map((step, i) => (
        <Lay key={step} order={i + 1} style={[s.step, { marginLeft: i * sp[10] }]}>
          <Txt role="number" color={paint.ink} style={s.numeral}>{i + 1}</Txt><Txt style={s.fill}>{step}</Txt>
        </Lay>
      ))}
      <View style={s.sets}>
        {row.sets.map((set, i) => (
          <Paper key={i} color={i % 2 ? c.cream : c.paper} seed={i + 40} r={20} wander={2} lift={false} style={s.set}><Txt role="note" color={c.soft}>Set {i + 1}</Txt><Txt role="noteStrong">{repsText(exercise, set.reps)}</Txt><Txt role="noteStrong" color={paint.ink}>{loadText(exercise, set.kg)}</Txt></Paper>
        ))}
      </View>
      <View style={s.pair}>
        <Button label="Got it" onPress={close} style={s.fill} />
        <Button label="Swap it" icon="repeat" tone="quiet" onPress={() => open('Something else?', <SwapFor workoutId={workoutId} index={index} />)} style={s.fill} />
      </View>
    </View>
  );
}

/** Three kinder or different versions of one exercise. Choosing one puts it in straight away. */
export function SwapFor({ workoutId, index, onSwapped }: { workoutId: string; index: number; onSwapped?: (to: Exercise) => void }) {
  const { state, act } = useDemo();
  const { close } = useSheet();
  const row = workoutIn(state.workouts, workoutId).items[index];
  if (!row) return null;
  const exercise = exerciseOf(row.exerciseId);
  const paint = gouache[index % gouache.length];
  const logged = state.session?.workoutId === workoutId ? doneSetsOf(state.session, row).filter(Boolean).length : 0;
  return (
    <View style={s.stack}>
      <Txt>Pick a new flower for {exercise.name.toLowerCase()}. You keep {plural(row.sets.length, 'set')}.</Txt>
      {logged ? <Paper color={c.butterPale} seed={8} r={20} lift={false} style={s.heads}><Txt role="noteStrong">The {plural(logged, 'set')} you logged for {exercise.name.toLowerCase()} would be taken out.</Txt></Paper> : null}
      {exercise.swaps.map((id, i) => {
        const to = exerciseOf(id);
        return (
          <Lay key={id} order={i} turn={2}>
            <Press label={`Swap to ${to.name}. ${loadText(to, to.kg)}`} onPress={() => { act({ type: 'swap', workoutId, uid: row.uid, to: id }); close(); onSwapped?.(to); }}>
              <Paper color={i % 2 ? c.paper : paint.pale} seed={i + 61} r={32} wander={4} style={[s.swap, { marginLeft: i % 2 ? sp[16] : 0, marginRight: i % 2 ? 0 : sp[16] }]}>
                <FittedFigure exercise={to} state="still" width={sp[72] + sp[24]} height={sp[72] + sp[14]} />
                <View style={s.fill}><Txt role="heading">{to.name}</Txt><Txt role="note" color={c.soft}>{to.cue}</Txt><Txt role="noteStrong" color={paint.ink}>{loadText(to, to.kg)}</Txt></View>
              </Paper>
            </Press>
          </Lay>
        );
      })}
    </View>
  );
}

/** Stopping before every set is done, or before any is. Says plainly what is kept. */
export function StopHere() {
  const { state, act, go } = useDemo();
  const { close } = useSheet();
  const { session } = state;
  if (!session) return null;
  const workout = sessionWorkout(state);
  const done = doneCount(session);
  return (
    <View style={s.stack}>
      <View style={s.row}>{workout.items.map((row, i) => <View key={row.uid} style={s.bloom}><Bloom index={i} sets={doneSetsOf(session, row)} size={sp[56]} /></View>)}</View>
      <Txt>{done ? `You’ve done ${done} of ${totalSets(workout)} sets, and every one is kept. A smaller bunch still counts.` : 'You haven’t logged a set yet, so there’s nothing to save. You can come back whenever you like.'}</Txt>
      <Button label="Keep going" onPress={() => { act({ type: 'resume', now: Date.now() }); close(); }} />
      {done
        ? <Button label="Finish and save" tone="quiet" onPress={() => { close(); act({ type: 'finish', now: Date.now() }); }} />
        : <Button label="Leave it for now" tone="quiet" onPress={() => { close(); act({ type: 'leave' }); go('today'); }} />}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  stack: { gap: sp[14] },
  easel: { alignItems: 'center', paddingVertical: sp[14] },
  step: { flexDirection: 'row', alignItems: 'center', gap: sp[12] },
  numeral: { minWidth: sp[24] },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8] },
  set: { paddingHorizontal: sp[16], paddingVertical: sp[10], flexGrow: 1 },
  pair: { flexDirection: 'row', gap: sp[12] },
  heads: { paddingHorizontal: sp[18], paddingVertical: sp[12] },
  swap: { flexDirection: 'row', alignItems: 'center', gap: sp[12], paddingHorizontal: sp[16], paddingVertical: sp[12] },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  bloom: { marginHorizontal: -sp[4] },
});
