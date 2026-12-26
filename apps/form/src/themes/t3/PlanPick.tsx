// Choosing another exercise, for a swap or an extra one: real alternatives, each with the person showing it.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { AREA_LABEL, AREAS, EXERCISES, exerciseOf, loadText, repsText, workoutOf, type Area, type Exercise } from '../t3t4-core/model';
import { StudioFigure } from './Figure';
import { Choice, Lay, Paper, Press, Txt } from './kit';
import { useSheet } from './stage';
import { c, sp } from './tokens';

const GROUND: Record<Area, string> = { legs: c.mint, push: c.bluePale, pull: c.butterPale, core: c.plumPale };
function Card({ exercise, order, label, onPress }: { exercise: Exercise; order: number; label: string; onPress: () => void }) {
  const { fontScale } = useRoom();
  return (
    <Lay order={order}>
      <Press onPress={onPress} label={`${label} ${exercise.name}. ${AREA_LABEL[exercise.area]}. ${loadText(exercise, exercise.kg)}. ${exercise.cue}`}>
        <Paper color={GROUND[exercise.area]} seed={order + 71} r={30} wander={4} style={[s.card, fontScale > 1.4 && s.stacked]}>
          <StudioFigure exercise={exercise} state="still" size={FIGURE} />
          <View style={s.words}>
            <Txt role="heading">{exercise.name}</Txt>
            <Txt role="note">{exercise.cue}</Txt>
            <Txt role="noteStrong">{AREA_LABEL[exercise.area]}, {repsText(exercise, exercise.reps)}, {loadText(exercise, exercise.kg).toLowerCase()}</Txt>
          </View>
        </Paper>
      </Press>
    </Lay>
  );
}
const FIGURE = 118;

export function SwapSheet({ workoutId, uid, exerciseId }: { workoutId: string; uid: string; exerciseId: string }) {
  const { act } = useDemo();
  const { close } = useSheet();
  const from = exerciseOf(exerciseId);
  return (
    <View style={s.list}>
      <Txt role="body">These train something close to {from.name.toLowerCase()}. Pick whichever feels kinder today.</Txt>
      {from.swaps.map((id, i) => <Card key={id} exercise={exerciseOf(id)} order={i} label="Swap to" onPress={() => { act({ type: 'swap', workoutId, uid, to: id }); close(); }} />)}
    </View>
  );
}
export function AddSheet({ workoutId }: { workoutId: string }) {
  const { state, act } = useDemo();
  const { close } = useSheet();
  const [area, setArea] = useState<Area>('legs');
  const taken = new Set(workoutOf(state, workoutId)?.items.map((row) => row.exerciseId));
  const choices = EXERCISES.filter((exercise) => exercise.area === area && !taken.has(exercise.id));
  return (
    <View style={s.list}>
      <View accessibilityRole="tablist" style={s.areas}>{AREAS.map((one, i) => <Choice key={one} label={AREA_LABEL[one]} seed={i + 2} selected={one === area} onPress={() => setArea(one)} />)}</View>
      {choices.length ? choices.map((exercise, i) => <Card key={exercise.id} exercise={exercise} order={i} label="Add" onPress={() => { act({ type: 'add-item', workoutId, exerciseId: exercise.id }); close(); }} />)
        : <Txt role="aside">All of these are in your workout already.</Txt>}
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: sp[14] },
  areas: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8] },
  card: { flexDirection: 'row', alignItems: 'center', gap: sp[6], paddingRight: sp[16], paddingLeft: sp[6], paddingVertical: sp[12] },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', paddingLeft: sp[16] },
  words: { flexShrink: 1, flexGrow: 1, gap: sp[2] },
});
