// What is in each planned workout, which exercises can stand in for which, and what is open on the Plan page.
// Changes to today's workout go into the app itself; every other workout keeps its own list here, so a change made on
// Friday is still there after a look at another page, until the app itself starts afresh. All workouts here are invented sample content.
import { useSyncExternalStore } from 'react';
import { MOVES, type AppState, type Block, type DayId, type MoveId, type SetItem } from '../model';

export type Update = (edit: (app: AppState) => AppState) => void;
/** One workout or walk on the plan. `day` is null for next week. */
export type Entry = Readonly<{ id: string; day: DayId | null; when: string; title: string; minutes: number; kind: 'strength' | 'walk'; today: boolean; done: boolean }>;

const block = (id: string, move: MoveId, ...rows: readonly (readonly [number, number | null])[]): Block =>
  ({ id, move, sets: rows.map(([reps, kg], index) => ({ id: `${id}-${index + 1}`, move, reps, kg, done: false })) });

/** The same workout has the same exercises on every day it comes round, as in the app's own workout for today. */
const fullBody = (id: string): readonly Block[] => [
  block(`${id}-squat`, 'dumbbell-squat', [8, 16], [8, 16], [8, 16], [8, 16]),
  block(`${id}-push`, 'push-up', [8, null], [8, null], [8, null]),
  block(`${id}-hinge`, 'romanian-deadlift', [8, 20], [8, 20], [8, 20]),
  block(`${id}-row`, 'bent-over-row', [10, 20], [10, 20]),
];
const legsAndBack = (id: string): readonly Block[] => [
  block(`${id}-squat`, 'dumbbell-squat', [8, 14], [8, 16], [8, 18]),
  block(`${id}-hinge`, 'romanian-deadlift', [8, 18], [8, 20], [8, 20], [8, 22]),
  block(`${id}-hip`, 'hip-hinge', [12, null], [12, null]),
];

const SAMPLE: Readonly<Record<string, readonly Block[]>> = {
  'w-mon': fullBody('mon').map((item) => ({ ...item, sets: item.sets.map((one) => ({ ...one, done: true })) })),
  'w-fri': legsAndBack('fri'),
  'n-mon': fullBody('n-mon'),
  'n-wed': [
    block('n-wed-push', 'push-up', [8, null], [8, null], [6, null]),
    block('n-wed-row', 'bent-over-row', [10, 20], [10, 20], [8, 22]),
    block('n-wed-calf', 'calf-raise', [12, null], [12, null]),
  ],
  'n-fri': legsAndBack('n-fri'),
};

/** Next week, under this one. */
export const NEXT_WEEK: readonly Entry[] = [
  { id: 'n-mon', day: null, when: 'Monday 12', title: 'Full-body strength', minutes: 42, kind: 'strength', today: false, done: false },
  { id: 'n-wed', day: null, when: 'Wednesday 14', title: 'Push and balance', minutes: 30, kind: 'strength', today: false, done: false },
  { id: 'n-fri', day: null, when: 'Friday 16', title: 'Legs and back', minutes: 35, kind: 'strength', today: false, done: false },
];

/** The exercise that shows best what sets a workout apart from the ones around it. */
const PICTURE: Readonly<Record<string, MoveId>> = { 'w-fri': 'romanian-deadlift', 'n-wed': 'push-up', 'n-fri': 'romanian-deadlift' };
export const pictureOf = (entry: Entry, list: readonly Block[]): MoveId => list.find((item) => item.move === PICTURE[entry.id])?.move ?? list[0].move;

/** What can stand in for each exercise, nearest first. */
const STAND_IN: Readonly<Record<MoveId, readonly MoveId[]>> = {
  'dumbbell-squat': ['bodyweight-squat', 'hip-hinge', 'calf-raise', 'romanian-deadlift'],
  'bodyweight-squat': ['dumbbell-squat', 'calf-raise', 'hip-hinge', 'romanian-deadlift'],
  'romanian-deadlift': ['hip-hinge', 'bent-over-row', 'bodyweight-squat', 'dumbbell-squat'],
  'hip-hinge': ['romanian-deadlift', 'bodyweight-squat', 'calf-raise', 'bent-over-row'],
  'push-up': ['bent-over-row', 'hip-hinge', 'bodyweight-squat', 'calf-raise'],
  'bent-over-row': ['push-up', 'hip-hinge', 'romanian-deadlift', 'calf-raise'],
  'calf-raise': ['bodyweight-squat', 'hip-hinge', 'dumbbell-squat', 'romanian-deadlift'],
};
const USUAL_KG: Readonly<Record<MoveId, number | null>> = {
  'dumbbell-squat': 16, 'romanian-deadlift': 20, 'bent-over-row': 20, 'push-up': null, 'hip-hinge': null, 'calf-raise': null, 'bodyweight-squat': null,
};

/** Two or three exercises that are not in this workout already. */
export const standIns = (move: MoveId, list: readonly Block[]) => STAND_IN[move].filter((other) => !list.some((item) => item.move === other)).slice(0, 3);
export const canAdd = (list: readonly Block[]) => (Object.keys(MOVES) as MoveId[]).filter((move) => !list.some((item) => item.move === move)).slice(0, 3);

/* ---------------- what is open, and what has been changed ---------------- */

/** The last change made by hand, said where it happened, with the list as it was. */
export type Note = Readonly<{ entry: string; exercise: string | null; words: string; before: readonly Block[]; run?: string }>;
/** What to say about a change. Several taps on the same thing are one `run`: putting it back undoes all of them. */
type Said = Readonly<{ words: string | ((list: readonly Block[]) => string); exercise?: string; run?: string }>;
type PlanView = Readonly<{ owner: Update | null; open: string | null; at: string | null; editing: boolean; note: Note | null; lists: Readonly<Record<string, readonly Block[]>> }>;
let view: PlanView = { owner: null, open: null, at: null, editing: false, note: null, lists: {} };
const listeners = new Set<() => void>();
const set = (next: Partial<PlanView>) => { view = { ...view, ...next }; listeners.forEach((run) => run()); };
const subscribe = (run: () => void) => { listeners.add(run); return () => { listeners.delete(run); }; };
const read = () => view;

/** Changes made by hand belong to the running app they were made in. A new one starts from the plan as it was. */
export function useOwnPlan(update: Update) {
  if (view.owner !== update) view = { ...view, owner: update, note: null, lists: {} };
}
export const usePlanView = () => useSyncExternalStore(subscribe, read, read);
export const openEntry = (open: string | null) => set({ open, at: null, editing: false, note: null });
export const openExercise = (at: string | null) => set({ at, note: view.note?.exercise && view.note.exercise !== at ? null : view.note });
export const setEditing = (editing: boolean) => set({ editing, at: null, note: null });
/** Closes everything. What has been changed stays changed. */
export const closePlan = () => set({ open: null, at: null, editing: false, note: null });
export const keepNote = () => set({ note: null });

export const listFor = (app: AppState, entry: Entry, now: PlanView): readonly Block[] => (entry.today ? app.workout.blocks : now.lists[entry.id] ?? SAMPLE[entry.id] ?? []);

/** Changes one workout's list. `note` says what happened when it is something worth putting back. */
export function changeList(app: AppState, entry: Entry, update: Update, edit: (list: readonly Block[]) => readonly Block[], said?: Said) {
  const before = listFor(app, entry, view);
  const next = edit(before);
  if (entry.today) update((now) => ({ ...now, workout: { ...now.workout, blocks: edit(now.workout.blocks) } }));
  else set({ lists: { ...view.lists, [entry.id]: next } });
  if (!said) { set({ note: null }); return; }
  const was = said.run && view.note?.run === said.run && view.note.entry === entry.id ? view.note.before : before;
  // Back where it started by hand: nothing left to put back.
  if (JSON.stringify(was) === JSON.stringify(next)) { set({ note: null }); return; }
  set({ note: { entry: entry.id, exercise: said.exercise ?? null, words: typeof said.words === 'string' ? said.words : said.words(next), before: was, run: said.run } });
}

/** Puts the list back as it was. A set done since then stays done. */
export function putBack(app: AppState, entry: Entry, update: Update) {
  const { note } = view;
  if (!note) return;
  changeList(app, entry, update, (now) => {
    const done = new Map(now.flatMap((item) => item.sets).filter((item) => item.done).map((item) => [item.id, item]));
    return note.before.map((item) => ({ ...item, sets: item.sets.map((one) => done.get(one.id) ?? one) }));
  });
}

const on = (id: string, edit: (item: Block) => Block) => (list: readonly Block[]) => list.map((item) => (item.id === id ? edit(item) : item));
/** Sets already done stay as they were. */
export const swapTo = (id: string, move: MoveId) => on(id, (item) => ({ ...item, move, sets: item.sets.map((one) => (one.done ? one : { ...one, move, kg: USUAL_KG[move] })) }));
export const changeSet = (id: string, setId: string, by: Readonly<{ reps?: number; kg?: number }>) => on(id, (item) => ({
  ...item,
  sets: item.sets.map((one) => (one.id !== setId || one.done ? one : { ...one, reps: Math.min(30, Math.max(1, one.reps + (by.reps ?? 0))), kg: one.kg === null ? null : Math.max(2, one.kg + (by.kg ?? 0)) })),
}));
export const addSet = (id: string) => on(id, (item) => {
  const last: SetItem = item.sets[item.sets.length - 1];
  const next = item.sets.reduce((most, one) => Math.max(most, Number(one.id.split('-').pop()) || 0), 0) + 1;
  return { ...item, sets: [...item.sets, { ...last, id: `${item.id}-${next}`, done: false }] };
});
/** Takes the last set off, unless it has been done. */
export const removeSet = (id: string) => on(id, (item) => (item.sets.length < 2 || item.sets[item.sets.length - 1].done ? item : { ...item, sets: item.sets.slice(0, -1) }));
export const removeExercise = (id: string) => (list: readonly Block[]) => list.filter((item) => item.id !== id);
export const moveUp = (id: string) => (list: readonly Block[]) => {
  const at = list.findIndex((item) => item.id === id);
  if (at < 1) return list;
  const next = [...list];
  [next[at - 1], next[at]] = [next[at], next[at - 1]];
  return next;
};
export const addExercise = (move: MoveId) => (list: readonly Block[]): readonly Block[] => {
  const kg = USUAL_KG[move];
  const base = `add-${move}`;
  const id = list.some((item) => item.id === base) ? `${base}-${list.length}` : base;
  return [...list, block(id, move, [8, kg], [8, kg], [8, kg])];
};
