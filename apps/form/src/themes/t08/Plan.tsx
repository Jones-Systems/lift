// The plan: the week, then one day as a page with a sketch pinned for each movement. Tapping one opens it in place.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dateOf, longDate } from '../core/history';
import { EXERCISES, loadText, repsText, setText, type ExerciseId } from '../core/library';
import { doneOn, itemSummary, plannedOn, upcoming, workoutMinutes, type PlanItem, type PlannedWorkout } from '../core/model';
import { BrushButton, c, Doodle, Page, PageTurn, PaperCard, PencilCircle, Reveal, Sheet, Sketch, sp, Stepper, Tap, Txt, type ScreenProps } from './kit';
import { countWord, doneText } from './words';

export default function Plan({ app }: ScreenProps) {
  const { state, act } = app;
  const { selectedDay } = state;
  const [open, setOpen] = useState<string | null>(state.launch === 'open' ? plannedOn(state, selectedDay)?.items[0]?.key ?? null : null);
  const [editing, setEditing] = useState(state.launch === 'edit');
  const [swap, setSwap] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [way, setWay] = useState<1 | -1>(1);
  const workout = plannedOn(state, selectedDay);
  const done = doneOn(state, selectedDay);
  const go = (day: number) => { setWay(day >= selectedDay ? 1 : -1); setOpen(null); setEditing(false); act({ type: 'select-day', day }); };
  const swapping = workout?.items.find((item) => item.key === swap) ?? null;
  return (
    <>
      <Page name="plan" style={styles.page}>
        <View style={styles.week}>
          {[-2, -1, 0, 1, 2, 3, 4, 5, 6, 7].filter((day) => day < 5 || plannedOn(state, day)).map((day) => (
            <Tap key={day} accessibilityLabel={`${longDate(day)}${plannedOn(state, day) ? `, ${plannedOn(state, day)?.title}` : ''}`} accessibilityState={{ selected: day === selectedDay }} onPress={() => go(day)} style={styles.day}>
              <Txt role="tab" color={c.pencil}>{dateOf(day).weekdayShort}</Txt>
              <PencilCircle on={day === selectedDay} seed={day + 5}><Txt role="label" align="center" style={styles.number}>{dateOf(day).date}</Txt></PencilCircle>
              <Doodle name={doneOn(state, day).length ? 'check' : plannedOn(state, day) && day >= 0 ? 'dumbbell' : 'more'} size={20} color={c.pencil} />
            </Tap>
          ))}
        </View>
        <PageTurn id={String(selectedDay)} direction={way}>
          <View style={styles.stack}>
            <Txt role="hand" color={c.pencil}>{selectedDay === 0 ? 'Today' : longDate(selectedDay)}</Txt>
            {done.length ? done.map((entry) => <View key={entry.id}><Txt role="title" heading>{entry.title}</Txt><Txt>{entry.kind === 'snack' ? `${entry.minutes} minutes. Every bit counts.` : doneText(entry)}</Txt></View>) : null}
            {workout && selectedDay >= 0 && !done.some((entry) => entry.kind === 'workout') ? (
              <>
                <Txt role="title" heading>{workout.title}</Txt>
                <Txt>{workout.note} {countWord(workout.items.length, true)} movements, about {workoutMinutes(workout.items)} minutes.</Txt>
                <View style={styles.row}>
                  <BrushButton label="Open this page" onPress={() => act({ type: 'ready', id: workout.id })} style={styles.grow} />
                  <BrushButton variant="quiet" label={editing ? 'Done' : 'Edit workout'} onPress={() => setEditing(!editing)} />
                </View>
                {workout.items.map((item, i) => (
                  <Reveal key={item.key} index={i}>
                    <ItemCard app={app} workout={workout} item={item} index={i} open={open === item.key} editing={editing} onToggle={() => setOpen(open === item.key ? null : item.key)} onSwap={() => setSwap(item.key)} />
                  </Reveal>
                ))}
                {editing ? <BrushButton variant="soft" icon="plus" label="Add an exercise" onPress={() => setAdding(true)} /> : null}
              </>
            ) : done.length ? null : (
              <View style={styles.row}><Doodle name="tea" size={sp[80]} tint="honey" /><View style={styles.grow}><Txt role="title" heading>A rest day.</Txt><Txt>Nothing to do but recover.</Txt></View></View>
            )}
          </View>
        </PageTurn>
        <Txt role="heading" heading>Coming up</Txt>
        {upcoming(state).map((next) => (
          <PaperCard key={next.id} seed={next.day}><Tap onPress={() => go(next.day)} style={styles.card}><Txt role="bodyStrong">{next.title}</Txt><Txt color={c.inkSoft}>{longDate(next.day)}, about {workoutMinutes(next.items)} minutes</Txt></Tap></PaperCard>
        ))}
      </Page>
      <Sheet open={swapping !== null} title="Swap for something else" onClose={() => setSwap(null)}>
        {swapping && workout ? <Choices ids={EXERCISES[swapping.exerciseId].swaps} onPick={(exerciseId) => { act({ type: 'plan-swap', workoutId: workout.id, key: swapping.key, exerciseId }); setSwap(null); }} /> : null}
      </Sheet>
      <Sheet open={adding} title="Add an exercise" onClose={() => setAdding(false)}>
        {workout ? <Choices ids={(Object.keys(EXERCISES) as ExerciseId[]).filter((id) => !workout.items.some((item) => item.exerciseId === id))} onPick={(exerciseId) => { act({ type: 'plan-add', workoutId: workout.id, exerciseId }); setAdding(false); }} /> : null}
      </Sheet>
    </>
  );
}

export function Choices({ ids, onPick }: { ids: readonly ExerciseId[]; onPick: (id: ExerciseId) => void }) {
  return (
    <View style={styles.choices}>
      {ids.map((id, i) => (
        <PaperCard key={id} seed={i + 2} tilt={i % 2 ? 0.6 : -0.6} style={styles.choice}>
          <Tap accessibilityLabel={EXERCISES[id].name} onPress={() => onPick(id)} style={styles.card}><Sketch exerciseId={id} size={120} square playing /><Txt role="label" align="center">{EXERCISES[id].name}</Txt></Tap>
        </PaperCard>
      ))}
    </View>
  );
}

function ItemCard({ app, workout, item, index, open, editing, onToggle, onSwap }: ScreenProps & { workout: PlannedWorkout; item: PlanItem; index: number; open: boolean; editing: boolean; onToggle: () => void; onSwap: () => void }) {
  const { act } = app;
  const [chosen, setChosen] = useState(0);
  const exercise = EXERCISES[item.exerciseId];
  const set = item.sets[Math.min(chosen, item.sets.length - 1)];
  const at = { workoutId: workout.id, key: item.key };
  const slot = Math.min(chosen, item.sets.length - 1);
  return (
    <PaperCard seed={index + 2} tilt={open ? 0 : index % 2 ? 0.5 : -0.5} style={styles.card}>
      <Tap accessibilityLabel={`${exercise.name}, ${itemSummary(item)}`} accessibilityState={{ expanded: open }} onPress={onToggle} style={styles.row}>
        <Sketch exerciseId={item.exerciseId} size={open ? 132 : 76} square playing={open} />
        <View style={styles.grow}><Txt role="bodyStrong">{exercise.name}</Txt><Txt color={c.inkSoft}>{itemSummary(item)}</Txt></View>
      </Tap>
      {editing ? (
        <View style={styles.row}>
          <BrushButton variant="icon" icon="up" label={`Move ${exercise.name} up`} disabled={index === 0} onPress={() => act({ type: 'plan-move', ...at, direction: -1 })} />
          <BrushButton variant="icon" icon="down" label={`Move ${exercise.name} down`} disabled={index === workout.items.length - 1} onPress={() => act({ type: 'plan-move', ...at, direction: 1 })} />
          <BrushButton variant="quiet" label="Remove" disabled={workout.items.length === 1} onPress={() => act({ type: 'plan-remove', ...at })} />
        </View>
      ) : null}
      {open && set ? (
        <View style={styles.stack}>
          {exercise.steps.map((step) => <Txt key={step}>{step}</Txt>)}
          <View style={styles.row}>
            {item.sets.map((one, n) => <Tap key={n} accessibilityLabel={`Set ${n + 1}: ${setText(item.exerciseId, one)}`} accessibilityState={{ selected: n === slot }} onPress={() => setChosen(n)}><PaperCard seed={n + 4} outline={n === slot ? c.ink : undefined} style={styles.slip}><Txt role="label">{one.reps}{one.kg ? ` × ${one.kg}` : ''}</Txt></PaperCard></Tap>)}
            <BrushButton variant="icon" icon="plus" label="Add a set" disabled={item.sets.length >= 6} onPress={() => act({ type: 'plan-add-set', ...at })} />
            <BrushButton variant="icon" icon="minus" label="Remove the last set" disabled={item.sets.length <= 1} onPress={() => act({ type: 'plan-remove-set', ...at })} />
          </View>
          <Stepper compact label="Reps" value={String(set.reps)} unit={exercise.unit} spoken={repsText(item.exerciseId, set.reps)} canLower={set.reps > 1} onChange={(direction) => act({ type: 'plan-set', ...at, index: slot, field: 'reps', direction })} />
          <Stepper compact label="Weight" value={set.kg ? String(set.kg) : 'Bodyweight'} unit={set.kg ? (exercise.each ? 'kg each' : 'kg') : undefined} spoken={loadText(item.exerciseId, set.kg)} canLower={set.kg > 0} onChange={(direction) => act({ type: 'plan-set', ...at, index: slot, field: 'kg', direction })} />
          <BrushButton variant="quiet" icon="swap" label="Swap for something else" onPress={onSwap} />
        </View>
      ) : null}
    </PaperCard>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[16] },
  week: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -sp[8] },
  day: { flex: 1, alignItems: 'center', minWidth: sp[44], gap: sp[8] },
  number: { minWidth: sp[20] },
  stack: { gap: sp[14] },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp[10] },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: sp[140] },
  card: { padding: sp[14], gap: sp[10] },
  slip: { paddingHorizontal: sp[12], paddingVertical: sp[12] },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[14] },
  choice: { flexGrow: 1, flexBasis: sp[140], alignItems: 'center' },
});
