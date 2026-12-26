// What is in each planned workout, which exercise can stand in for which, and what is open on the Plan page.
// The page and its seat action are drawn in different places, so the open day lives in a small store both read.
// All workouts here are invented sample content; today's own list comes from the app state.
import { useSyncExternalStore } from 'react';
import type { AppState, DayId, MoveId, PlanDay } from '../model';

export type PlanSet = Readonly<{ reps: number; kg: number | null; done: boolean }>;
export type PlanExercise = Readonly<{ id: string; move: MoveId; sets: readonly PlanSet[] }>;

const sets = (...rows: readonly (readonly [number, number | null])[]): PlanSet[] => rows.map(([reps, kg]) => ({ reps, kg, done: false }));

const SAMPLE: Readonly<Record<string, readonly PlanExercise[]>> = {
  'w-mon': [
    { id: 'mon-hinge', move: 'romanian-deadlift', sets: sets([10, 16], [8, 18], [8, 18]) },
    { id: 'mon-push', move: 'push-up', sets: sets([8, null], [7, null], [6, null]) },
    { id: 'mon-squat', move: 'goblet-squat', sets: sets([10, 14], [8, 14], [8, 16]) },
  ],
  'w-fri': [
    { id: 'fri-squat', move: 'goblet-squat', sets: sets([10, 14], [8, 16], [8, 16], [6, 18]) },
    { id: 'fri-hinge', move: 'romanian-deadlift', sets: sets([10, 18], [8, 20], [8, 22]) },
    { id: 'fri-hip', move: 'hip-hinge', sets: sets([12, null], [12, null]) },
  ],
};

/** Next week, for the peek at the bottom. */
export const NEXT_WEEK = [
  { id: 'n-mon', day: 'Mon 12', title: 'Full-body strength', minutes: 42 },
  { id: 'n-wed', day: 'Wed 14', title: 'Push and balance', minutes: 30 },
  { id: 'n-fri', day: 'Fri 16', title: 'Legs and back', minutes: 35 },
] as const;

/** A gentler stand-in for each exercise, and back again. */
const STAND_IN: Readonly<Record<MoveId, MoveId>> = {
  'goblet-squat': 'chair-squat', 'chair-squat': 'goblet-squat', 'romanian-deadlift': 'hip-hinge', 'hip-hinge': 'romanian-deadlift', 'push-up': 'hip-hinge',
};
const USUAL_KG: Readonly<Record<MoveId, number | null>> = { 'goblet-squat': 16, 'romanian-deadlift': 20, 'push-up': null, 'chair-squat': null, 'hip-hinge': null };

type PlanView = Readonly<{ open: DayId | null; at: number; swapped: Readonly<Record<string, PlanExercise>> }>;
let view: PlanView = { open: null, at: 0, swapped: {} };
const listeners = new Set<() => void>();
const set = (next: PlanView) => { view = next; listeners.forEach((run) => run()); };
const subscribe = (run: () => void) => { listeners.add(run); return () => { listeners.delete(run); }; };
const read = () => view;

export const usePlanView = () => useSyncExternalStore(subscribe, read, read);
export const openDay = (open: DayId | null) => set({ ...view, open, at: 0 });
export const showExercise = (at: number) => set({ ...view, at });
export const resetPlanView = () => set({ open: null, at: 0, swapped: {} });

export function exercisesFor(app: AppState, day: PlanDay, now: PlanView): readonly PlanExercise[] {
  if (day.today) return app.workout.blocks;
  return (SAMPLE[day.item?.id ?? ''] ?? []).map((exercise) => now.swapped[exercise.id] ?? exercise);
}

const original = (id: string): PlanExercise | undefined => Object.values(SAMPLE).flat().find((exercise) => exercise.id === id);

/** What the swap button offers: the exercise that was there first if it has been changed, otherwise its gentler stand-in. */
export function standIn(exercise: PlanExercise, first: MoveId | undefined): MoveId {
  return first && first !== exercise.move ? first : STAND_IN[exercise.move];
}
export const firstMove = (id: string): MoveId | undefined => original(id)?.move ?? FIRST_TODAY[id];
/** Today's own exercises as the sample app sets them out, so a swap can always be put back. */
const FIRST_TODAY: Readonly<Record<string, MoveId>> = { squat: 'goblet-squat', push: 'push-up', hinge: 'romanian-deadlift', chair: 'chair-squat' };

/** Swaps one exercise in place. Sets already done stay as they were. */
export function swapExercise(day: PlanDay, exercise: PlanExercise, to: MoveId, update: (edit: (app: AppState) => AppState) => void) {
  const change = <S extends PlanSet>(item: S): S => (item.done ? item : { ...item, kg: USUAL_KG[to] });
  if (day.today) {
    update((app) => ({
      ...app,
      workout: {
        ...app.workout,
        blocks: app.workout.blocks.map((block) => (block.id === exercise.id
          ? { ...block, move: to, sets: block.sets.map((item) => (item.done ? item : { ...change(item), move: to })) } : block)),
      },
    }));
    return;
  }
  const was = original(exercise.id);
  const next = was && was.move === to ? was : { ...exercise, move: to, sets: exercise.sets.map(change) };
  set({ ...view, swapped: { ...view.swapped, [exercise.id]: next } });
}

/** Changes one set's reps or weight. A set that is already done stays as it was. */
export function changeSet(day: PlanDay, exercise: PlanExercise, index: number, by: Readonly<{ reps?: number; kg?: number }>, update: (edit: (app: AppState) => AppState) => void) {
  const change = <S extends PlanSet>(item: S, at: number): S => (at !== index || item.done ? item : {
    ...item, reps: Math.min(30, Math.max(1, item.reps + (by.reps ?? 0))), kg: item.kg === null ? null : Math.max(2, item.kg + (by.kg ?? 0)),
  });
  if (day.today) {
    update((app) => ({ ...app, workout: { ...app.workout, blocks: app.workout.blocks.map((block) => (block.id === exercise.id ? { ...block, sets: block.sets.map(change) } : block)) } }));
    return;
  }
  set({ ...view, swapped: { ...view.swapped, [exercise.id]: { ...exercise, sets: exercise.sets.map(change) } } });
}
