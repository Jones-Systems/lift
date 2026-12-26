// The two sheets that change a workout: swap one exercise, or edit the workout itself.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { AREA_LABEL, AREAS, exerciseOf, EXERCISES, itemSummary, loadText, repsText, workoutOf, type Area, type Exercise, type PlanItem } from '../t3t4-core/model';
import { Choice, Hill, Press, RoundButton, SignButton, Txt } from './kit';
import { TrailFigure } from './Figure';
import { Landmark } from './land';
import { useSheet } from './stage';
import { c, size, sp } from './tokens';

/** Real alternatives side by side. The chosen one moves, so people can see what they would be doing. */
export function SwapSheet({ workoutId, row }: { workoutId: string; row: PlanItem }) {
  const { act } = useDemo();
  const { fontScale } = useRoom();
  const { close } = useSheet();
  const now = exerciseOf(row.exerciseId);
  const [pick, setPick] = useState(now.swaps[0]);
  const chosen = exerciseOf(pick);
  const tall = fontScale > 1.4;
  return (
    <View style={s.sheet}>
      <Txt color={c.soft}>{`Instead of ${now.name.toLowerCase()}. Your number of sets stays the same.`}</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" style={s.bleed} contentContainerStyle={s.options}>
        {now.swaps.map((id, i) => {
          const option = exerciseOf(id);
          const on = id === pick;
          return (
            <Press key={id} role="radio" selected={on} label={`${option.name}, ${AREA_LABEL[option.area]}, ${loadText(option, option.kg)}`} onPress={() => setPick(id)}>
              <Hill color={on ? c.dawn : c.mist} seed={31 + i} crest={18} style={[s.option, tall && s.optionTall]}>
                <TrailFigure exercise={option} state={on ? 'demo' : 'still'} size={138} />
                <Txt role="strong" center>{option.name}</Txt>
                <Txt role="note" color={c.soft} center>{loadText(option, option.kg)}</Txt>
                <View style={[s.blaze, on && s.blazeOn]} />
              </Hill>
            </Press>
          );
        })}
      </ScrollView>
      <Txt accessibilityLiveRegion="polite">{chosen.cue}</Txt>
      <SignButton label={`Swap to ${chosen.name.toLowerCase()}`} onPress={() => { act({ type: 'swap', workoutId, uid: row.uid, to: pick }); close(); }} />
    </View>
  );
}

/** Reorder, remove or add exercises. Every change is made at once, so there is nothing to save. */
export function EditSheet({ workoutId }: { workoutId: string }) {
  const { state, act } = useDemo();
  const { fontScale } = useRoom();
  const { close } = useSheet();
  const [asking, setAsking] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [area, setArea] = useState<Area>('legs');
  const workout = workoutOf(state, workoutId);
  if (!workout) return null;
  const big = fontScale > 1.4;
  const add = (exercise: Exercise) => { act({ type: 'add-item', workoutId, exerciseId: exercise.id }); setAdding(false); };
  if (adding) {
    const inPlan = new Set(workout.items.map((row) => row.exerciseId));
    return (
      <View style={s.sheet}>
        <Txt color={c.soft}>Pick one and it joins the end of the workout.</Txt>
        <View accessibilityRole="tablist" style={s.areas}>{AREAS.map((id) => <Choice key={id} label={AREA_LABEL[id]} selected={id === area} onPress={() => setArea(id)} />)}</View>
        {EXERCISES.filter((exercise) => exercise.area === area).map((exercise) => (
          <Press key={exercise.id} label={`Add ${exercise.name}, ${repsText(exercise, exercise.reps)}, ${loadText(exercise, exercise.kg)}${inPlan.has(exercise.id) ? '. Already in this workout' : ''}`} onPress={() => add(exercise)}>
            <View style={s.addRow}><TrailFigure exercise={exercise} state="still" size={76} /><View style={s.fill}><Txt role="strong">{exercise.name}</Txt><Txt role="note" color={c.soft}>{inPlan.has(exercise.id) ? 'Already in this workout' : loadText(exercise, exercise.kg)}</Txt></View><Txt role="noteStrong">Add</Txt></View>
          </Press>
        ))}
        <SignButton label="Back to the workout" tone="quiet" point={false} onPress={() => setAdding(false)} />
      </View>
    );
  }
  return (
    <View style={s.sheet}>
      <Txt color={c.soft}>{`${workout.title}. Changes are kept as you make them.`}</Txt>
      {workout.items.map((row, i) => {
        const exercise = exerciseOf(row.exerciseId);
        const words = itemSummary(row);
        if (asking === row.uid) return (
          <Hill key={row.uid} color={c.clayPale} seed={40 + i} crest={14} style={s.ask}>
            <Txt role="strong" accessibilityLiveRegion="polite">{`Take ${exercise.name.toLowerCase()} out?`}</Txt>
            <View style={s.actions}><SignButton small point={false} label="Take it out" tone="forest" onPress={() => { act({ type: 'remove-item', workoutId, uid: row.uid }); setAsking(null); }} /><SignButton small point={false} label="Keep it" tone="clear" onPress={() => setAsking(null)} /></View>
          </Hill>
        );
        return (
          <View key={row.uid} style={[s.editRow, big && s.editTall]}>
            <View style={[s.name, big && s.nameTall]}><Landmark index={i} size={48} /><View style={s.fill}><Txt role="strong">{exercise.name}</Txt><Txt role="note" color={c.soft}>{words.sets}</Txt></View></View>
            <View style={s.moves}>
              <RoundButton icon="chevron-up" label={`Move ${exercise.name} earlier`} disabled={i === 0} onPress={() => act({ type: 'move-item', workoutId, uid: row.uid, direction: -1 })} />
              <RoundButton icon="chevron-down" label={`Move ${exercise.name} later`} disabled={i === workout.items.length - 1} onPress={() => act({ type: 'move-item', workoutId, uid: row.uid, direction: 1 })} />
              <RoundButton icon="trash-2" label={`Remove ${exercise.name}`} disabled={workout.items.length === 1} color={c.clayPale} onPress={() => setAsking(row.uid)} />
            </View>
          </View>
        );
      })}
      <SignButton label="Add an exercise" icon="plus" tone="quiet" point={false} onPress={() => { setAsking(null); setAdding(true); }} />
      <SignButton label="Done" onPress={close} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, sheet: { gap: sp[14] }, bleed: { marginHorizontal: -size.gutter, flexGrow: 0 }, options: { paddingHorizontal: size.gutter, gap: sp[10] },
  option: { width: sp[72] * 2 + sp[18], alignItems: 'center', paddingTop: sp[14], paddingBottom: sp[14], paddingHorizontal: sp[10] }, optionTall: { width: sp[72] * 3 },
  blaze: { width: sp[40], height: sp[6], borderRadius: size.round, marginTop: sp[6], backgroundColor: c.clear }, blazeOn: { backgroundColor: c.clay },
  areas: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -sp[12] }, addRow: { flexDirection: 'row', alignItems: 'center', gap: sp[12], minHeight: size.button },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: sp[8] }, editTall: { flexDirection: 'column', alignItems: 'stretch' }, name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: sp[12] }, nameTall: { flex: 0 }, moves: { flexDirection: 'row', gap: sp[6] },
  ask: { paddingHorizontal: sp[18], paddingTop: sp[24], paddingBottom: sp[16], gap: sp[10] }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[10] },
});
