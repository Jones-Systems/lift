// What comes up over the ridge during a workout: one stop in full, something to swap to, and the kind way to end early.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { doneCount, doneSetsOf, exerciseOf, loadText, plural, repsText, sessionTotals, sessionWorkout, workoutOf, type Exercise } from '../t3t4-core/model';
import { TrailFigure } from './Figure';
import { Press, SignButton, Txt } from './kit';
import { Footprint, Scene } from './land';
import { useSheet } from './stage';
import { c, size, sp } from './tokens';

const FIGURE = 196;
/** One stop on the trail: the walker showing it, how to do it, every set, and what else could stand here. */
export function StopSheet({ workoutId, uid, swapFirst }: { workoutId: string; uid: string; swapFirst?: boolean }) {
  const { state } = useDemo();
  const { width } = useRoom();
  const [wide, setWide] = useState(width - size.gutter * 2);
  const workout = workoutOf(state, workoutId);
  const index = workout?.items.findIndex((row) => row.uid === uid) ?? -1;
  if (!workout || index < 0) return null;
  const row = workout.items[index];
  const exercise = exerciseOf(row.exerciseId);
  const done = state.session?.workoutId === workoutId ? doneSetsOf(state.session, row) : [];
  const swaps = <SwapList key="swaps" workoutId={workoutId} uid={uid} exercise={exercise} logged={done.filter(Boolean).length} />;
  const how = (
    <View key="how" style={s.how}>
      <View onLayout={(event) => setWide(event.nativeEvent.layout.width)} style={s.view}>
        <Scene width={wide} height={FIGURE + sp[24]} seed={index + 4} sun={0.24} mood="day" pines={false}><View style={s.figure}><TrailFigure exercise={exercise} size={FIGURE} /></View></Scene>
      </View>
      <Txt role="heading">{exercise.cue}</Txt>
      {exercise.steps.map((step, i) => <View key={step} style={s.step}><Txt role="number" color={c.clay} style={s.stepNumber}>{i + 1}</Txt><Txt style={s.fill}>{step}</Txt></View>)}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets} style={s.bleed}>
        {row.sets.map((set, i) => (
          <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${repsText(exercise, set.reps)}, ${loadText(exercise, set.kg)}${done[i] ? ', done' : ''}`} style={s.set}>
            <Footprint size={30} color={done[i] ? c.bark : c.moss} angle={i % 2 ? 14 : -10} />
            <View><Txt role="strong">{repsText(exercise, set.reps)}</Txt><Txt role="note" color={c.soft}>{loadText(exercise, set.kg)}</Txt></View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
  return <View style={s.sheet}>{swapFirst ? [swaps, how] : [how, swaps]}</View>;
}

function SwapList({ workoutId, uid, exercise, logged }: { workoutId: string; uid: string; exercise: Exercise; logged: number }) {
  const { act } = useDemo();
  const { close } = useSheet();
  return (
    <View style={s.swap}>
      <Txt role="heading" accessibilityRole="header">Swap {exercise.name.toLowerCase()} for</Txt>
      {logged ? <Txt role="note" color={c.soft}>The {plural(logged, 'set')} you’ve logged {logged === 1 ? 'stays' : 'stay'} with you.</Txt> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.sets} style={s.bleed}>
        {exercise.swaps.map((id) => {
          const to = exerciseOf(id);
          return (
            <Press key={id} onPress={() => { act({ type: 'swap', workoutId, uid, to: id }); close(); }} label={`Swap to ${to.name}, ${repsText(to, to.reps)}, ${loadText(to, to.kg)}`}>
              <View style={s.option}>
                <View style={s.portrait}><TrailFigure exercise={to} state="still" size={PORTRAIT} /></View>
                <Txt role="strong" center>{to.name}</Txt><Txt role="note" color={c.soft} center>{loadText(to, to.kg)}</Txt>
              </View>
            </Press>
          );
        })}
      </ScrollView>
    </View>
  );
}
const PORTRAIT = 112;

/** Ending before every set is done: what has been walked is kept, and nothing walked means nothing is saved. */
export function EndSheet() {
  const { state, act, go } = useDemo();
  const { close } = useSheet();
  const { session } = state;
  if (!session || session.phase === 'finished') return null;
  const { sets, ofSets } = sessionTotals(state);
  const keepGoing = () => { act({ type: 'resume', now: Date.now() }); close(); };
  if (!doneCount(session)) {
    return (
      <View style={s.end}>
        <Txt>Nothing is logged yet, so there’s nothing to save. {sessionWorkout(state).title} will be here whenever you’re ready.</Txt>
        <SignButton label="Stay on the trail" onPress={keepGoing} />
        <SignButton label="Leave for now" tone="quiet" onPress={() => { close(); act({ type: 'leave' }); go('today'); }} />
      </View>
    );
  }
  return (
    <View style={s.end}>
      <Txt>You’ve walked {sets} of {ofSets} sets, and that’s a real workout. Everything you’ve done is kept.</Txt>
      <SignButton label="Finish and save" onPress={() => { close(); act({ type: 'finish', now: Date.now() }); }} />
      <SignButton label="Keep going" tone="quiet" onPress={keepGoing} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, sheet: { gap: sp[28] }, how: { gap: sp[14] }, view: { borderRadius: size.crest, overflow: 'hidden' }, figure: { position: 'absolute', bottom: sp[4], left: 0, right: 0, alignItems: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: sp[12] }, stepNumber: { minWidth: sp[24] },
  bleed: { marginHorizontal: -size.gutter }, sets: { paddingHorizontal: size.gutter, gap: sp[20] }, set: { flexDirection: 'row', alignItems: 'center', gap: sp[8], minHeight: size.touch },
  swap: { gap: sp[10] }, option: { width: sp[64] + sp[72], alignItems: 'center', gap: sp[2] }, portrait: { borderRadius: size.round, backgroundColor: c.sage, overflow: 'hidden' },
  end: { gap: sp[16] },
});
