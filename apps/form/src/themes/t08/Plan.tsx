// The plan: a week across the top, then the chosen day as a page of its own. Its movements are stops on a trail, and the
// pages after it wait at the bottom.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EXERCISE_IDS, EXERCISES } from '../core/library';
import { doneOn, plannedOn, upcoming, workoutMinutes, type PlannedWorkout } from '../core/model';
import { BrushButton, c, PageTurn, Sheet, sp, Txt, type ScreenProps } from './kit';
import { Choices } from './PlanChoices';
import { PlanNext } from './PlanNext';
import { PlanPage, usePageView } from './PlanPage';
import type { PieceActions } from './PlanPiece';
import { dayName, DoneDay, RestDay, SnackNotes } from './PlanQuiet';
import { PlanTrail, type EditActions } from './PlanTrail';
import { PlanWeek } from './PlanWeek';
import { countWord } from './words';

export { Choices };

export default function Plan({ app }: ScreenProps) {
  const { state, act } = app;
  const day = state.selectedDay;
  const [open, setOpen] = useState<string | null>(() => (state.launch === 'open' ? plannedOn(state, day)?.items[0]?.key ?? null : null));
  const [editing, setEditing] = useState(state.launch === 'edit');
  const [choosing, setChoosing] = useState<{ key: string } | 'add' | null>(null);
  const [way, setWay] = useState<1 | -1>(1);
  const view = usePageView();
  const frame = useRef<View | null>(null);
  const { show, toTop } = view;
  useEffect(() => {
    if (open === null) return undefined;
    const id = requestAnimationFrame(() => show(frame));
    return () => cancelAnimationFrame(id);
  }, [open, show]);

  const workout = day >= 0 ? plannedOn(state, day) : null;
  const entries = doneOn(state, day);
  const done = entries.find((entry) => entry.kind === 'workout');
  const snacks = entries.filter((entry) => entry.kind === 'snack');
  const go = (to: number) => {
    if (to === day) return;
    setWay(to > day ? 1 : -1);
    setOpen(null);
    setEditing(false);
    act({ type: 'select-day', day: to });
  };
  const turnTo = (to: number) => { go(to); toTop(); };
  const swapping = choosing && choosing !== 'add' ? workout?.items.find((item) => item.key === choosing.key) ?? null : null;
  return (
    <>
      <PlanPage view={view}>
        <PlanWeek state={state} direction={way} onDay={go} />
        <PageTurn id={String(day)} direction={way}>
          {done ? (
            <View style={styles.day}>
              <DoneDay entry={done} fresh={done.id === state.freshEntryId} onHistory={() => { act({ type: 'tab', to: 'progress' }); act({ type: 'view', launch: 'history' }); }} />
              <SnackNotes entries={snacks} />
            </View>
          ) : workout ? (
            <View style={styles.day}>
              <PlannedDay app={app} workout={workout} open={open} onOpen={setOpen} editing={editing} onEditing={(on) => { setEditing(on); setOpen(null); }} onSwap={(key) => setChoosing({ key })} onAdd={() => setChoosing('add')} frame={frame} />
              <SnackNotes entries={snacks} />
            </View>
          ) : <RestDay state={state} day={day} onSnack={(snack) => act({ type: 'snack', snack })} />}
        </PageTurn>
        <PlanNext workouts={upcoming(state).filter((next) => next.day !== day)} onDay={turnTo} />
      </PlanPage>
      <Sheet open={swapping !== null} title={swapping ? `Instead of the ${EXERCISES[swapping.exerciseId].name.toLowerCase()}` : 'Swap for something else'} onClose={() => setChoosing(null)}>
        {swapping && workout ? <Choices ids={EXERCISES[swapping.exerciseId].swaps} onPick={(exerciseId) => { act({ type: 'plan-swap', workoutId: workout.id, key: swapping.key, exerciseId }); setChoosing(null); }} /> : null}
      </Sheet>
      <Sheet open={choosing === 'add'} title="Add a movement" onClose={() => setChoosing(null)}>
        {workout ? <Choices ids={EXERCISE_IDS.filter((id) => !workout.items.some((item) => item.exerciseId === id))} onPick={(exerciseId) => { act({ type: 'plan-add', workoutId: workout.id, exerciseId }); setChoosing(null); }} /> : null}
      </Sheet>
    </>
  );
}

function PlannedDay({ app, workout, open, onOpen, editing, onEditing, onSwap, onAdd, frame }: ScreenProps & {
  workout: PlannedWorkout; open: string | null; onOpen: (key: string | null) => void; editing: boolean; onEditing: (on: boolean) => void;
  onSwap: (key: string) => void; onAdd: () => void; frame: React.RefObject<View | null>;
}) {
  const { state, act } = app;
  const { id, items } = workout;
  const live = state.session !== null && state.session.phase !== 'finished';
  const piece: PieceActions = {
    onSet: (key, index, field, direction) => act({ type: 'plan-set', workoutId: id, key, index, field, direction }),
    onAddSet: (key) => act({ type: 'plan-add-set', workoutId: id, key }),
    onRemoveSet: (key) => act({ type: 'plan-remove-set', workoutId: id, key }),
    onSwap,
  };
  const edit: EditActions = {
    onMove: (key, direction) => act({ type: 'plan-move', workoutId: id, key, direction }),
    onRemove: (key) => act({ type: 'plan-remove', workoutId: id, key }),
    onAdd,
  };
  return (
    <View>
      <View style={styles.title}>
        <Txt role="hand" color={c.pencil}>{dayName(workout.day)}</Txt>
        <Txt role="title" heading>{workout.title}</Txt>
      </View>
      <Txt accessibilityLiveRegion="polite">{editing ? 'Move things about, take one out or add another. Tap a movement to change its sets.' : `${workout.note} ${countWord(items.length, true)} ${items.length === 1 ? 'movement' : 'movements'}, about ${workoutMinutes(items)} minutes.`}</Txt>
      <View style={styles.actions}>
        {editing ? <BrushButton label="Done" icon="check" onPress={() => onEditing(false)} style={styles.grow} /> : (
          <>
            {live ? <BrushButton label="Back to my workout" onPress={() => act({ type: 'tab', to: 'workout' })} style={styles.grow} />
              : <BrushButton label={workout.day === 0 ? 'Open today’s page' : `Open ${dayName(workout.day)}’s page`} accessibilityHint={`Shows ${workout.title.toLowerCase()} before you start`} onPress={() => act({ type: 'ready', id })} style={styles.grow} />}
            <BrushButton variant="quiet" label="Edit workout" onPress={() => onEditing(true)} />
          </>
        )}
      </View>
      <PlanTrail items={items} open={open} onOpen={onOpen} piece={piece} edit={editing ? edit : undefined} frame={frame} />
    </View>
  );
}

const styles = StyleSheet.create({
  day: { gap: sp[14] },
  title: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[8] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp[6], marginTop: sp[8], marginBottom: sp[22] },
  grow: { flexGrow: 1 },
});
