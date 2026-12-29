// What is in each planned workout, which exercises can stand in for which, and what is open on the Plan page.
// Changes to today's workout go into the app itself; every other workout keeps its own list here, so a change made on
// Friday is still there after a look at another page, until the app itself starts afresh. All workouts here are invented sample content.
import { useSyncExternalStore } from 'react';
import { MOVES, setTotals, type AppState, type Block, type DayId, type MoveId, type PlanDay, type SetItem } from '../model';
import { workedMinutes } from './workoutRest';

export type Update = (edit: (app: AppState) => AppState) => void;
/**
 * One workout or walk on the plan. `day` is null for next week. `own` is the workout the app itself runs, on whatever day
 * it stands. `done` means it is over; `part` says how far it got when some sets were left.
 */
export type Entry = Readonly<{ own: boolean; part: Readonly<{ done: number; total: number }> | null; id: string; day: DayId | null; when: string; title: string; minutes: number; kind: 'strength' | 'walk'; today: boolean; done: boolean }>;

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

const PLAIN = { own: false, part: null } as const;
/** Next week, under this one. */
export const NEXT_WEEK: readonly Entry[] = [
  { ...PLAIN, id: 'n-mon', day: null, when: 'Monday 12', title: 'Full-body strength', minutes: 42, kind: 'strength', today: false, done: false },
  { ...PLAIN, id: 'n-wed', day: null, when: 'Wednesday 14', title: 'Push and balance', minutes: 30, kind: 'strength', today: false, done: false },
  { ...PLAIN, id: 'n-fri', day: null, when: 'Friday 16', title: 'Legs and back', minutes: 35, kind: 'strength', today: false, done: false },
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

/** The last change made by hand, said where it happened, with the list and the workout's minutes as they were. `away` says it where the exercise is not in view. */
export type Note = Readonly<{ entry: string; own: boolean; exercise: string | null; words: string; away: string; before: readonly Block[]; after: readonly Block[]; minutes: number; run?: string }>;
/** What to say about a change. Several taps on the same thing are one `run`: putting it back undoes all of them. `place` is where it was, for when that is out of sight. */
type Said = Readonly<{ words: string | ((list: readonly Block[], before: readonly Block[]) => string); exercise?: string; place?: string; run?: string }>;
/** What today's own workout was before the first change by hand, so its minutes can always be worked out from there. */
type Base = Readonly<{ minutes: number; sets: number }>;
type PlanView = Readonly<{ owner: Update | null; wanted: DayId | null; open: string | null; at: string | null; editing: boolean; note: Note | null; carry: boolean; lists: Readonly<Record<string, readonly Block[]>>; picked: DayId | null; base: Base | null }>;
let view: PlanView = { owner: null, wanted: null, open: null, at: null, editing: false, note: null, carry: false, lists: {}, picked: null, base: null };
const listeners = new Set<() => void>();
const set = (next: Partial<PlanView>) => { view = { ...view, ...next }; listeners.forEach((run) => run()); };
const subscribe = (run: () => void) => { listeners.add(run); return () => { listeners.delete(run); }; };
const read = () => view;

/** Changes made by hand belong to the running app they were made in. A new one starts from the plan as it was. */
export function useOwnPlan(update: Update) {
  if (view.owner !== update) view = { ...view, owner: update, note: null, lists: {}, picked: null, base: null };
}
export const usePlanView = () => useSyncExternalStore(subscribe, read, read);
export const openEntry = (open: string | null) => set({ open, at: null, editing: false });
/** Opens a day on Plan and brings it into view, now or as soon as Plan is showing. */
export function openPlanDay(id: DayId): void { set({ wanted: id }); }
export const dayOpened = () => set({ wanted: null });
export const openExercise = (at: string | null) => set({ at });
export const setEditing = (editing: boolean) => set({ editing, at: null });
/** Closes everything. What has been changed stays changed; its note goes along to the workout and nowhere else. */
export const closePlan = () => set({ open: null, at: null, editing: false, note: view.carry ? view.note : null });
export const carryNote = (carry: boolean) => { if (view.carry !== carry) set({ carry }); };
export const keepNote = () => set({ note: null });

/** The day being looked at on Today. Null is today itself. */
export const pickDay = (picked: DayId | null) => { if (view.picked !== picked) set({ picked }); };

/** The workout the app itself runs. It keeps its exercises when it moves to another day. */
const OWN = 'w-wed';
export const listFor = (app: AppState, entry: Pick<Entry, 'id' | 'own'>, now: PlanView): readonly Block[] => (entry.own ? app.workout.blocks : now.lists[entry.id] ?? SAMPLE[entry.id] ?? []);

const setsIn = (list: readonly Block[]) => list.reduce((sum, item) => sum + item.sets.length, 0);
/** The one rule for time, the coach's too: a workout is as long as the share of its sets that is left. */
const share = (base: Base, sets: number) => (base.sets ? Math.max(1, Math.round((base.minutes * sets) / base.sets)) : base.minutes);
/** How long a workout other than the app's own is, with everything that has been changed in it. */
export const minutesOf = (id: string, planned: number, now: PlanView) => (SAMPLE[id] && now.lists[id] ? share({ minutes: planned, sets: setsIn(SAMPLE[id]) }, setsIn(now.lists[id])) : planned);

/** What stands on a day, as Today and Plan both show it. */
export function entryOf(app: AppState, day: PlanDay, now: PlanView): Entry | null {
  const { item } = day;
  if (!item) return null;
  const own = item.id === OWN;
  const { done, total } = setTotals(app);
  const over = own && app.workout.status === 'finished' && done > 0;
  return {
    ...item, own, day: day.id, when: `${day.long} ${day.date}`, today: day.today, done: day.done || over, part: over && done < total ? { done, total } : null,
    minutes: !own ? minutesOf(item.id, item.minutes, now) : over ? workedMinutes() : app.workout.minutes,
  };
}
/** "Open Friday" for a main button. A narrow button or large words take the short name of a long day. */
export const openLabel = (day: PlanDay, compact: boolean, large: boolean) => `Open ${day.today ? 'today' : large || (compact && day.long.length > 8) ? day.label : day.long}`;
/** The next workout after today. */
export const nextWorkout = (app: AppState) => app.week.slice(app.week.findIndex((day) => day.today) + 1).find((day) => day.item?.kind === 'strength') ?? null;

/** Changes one workout's list, and its minutes with it. `said` tells what happened when it is something worth putting back. */
export function changeList(app: AppState, entry: Entry, update: Update, edit: (list: readonly Block[]) => readonly Block[], said?: Said) {
  const before = listFor(app, entry, view);
  const next = edit(before);
  if (entry.own) {
    const here = setsIn(before);
    // The coach may have changed the workout since: then what it is now is the new start.
    const base = view.base && share(view.base, here) === app.workout.minutes ? view.base : { minutes: app.workout.minutes, sets: here };
    set({ base });
    update((now) => ({ ...now, workout: { ...now.workout, minutes: share(base, setsIn(next)), blocks: edit(now.workout.blocks) } }));
  } else set({ lists: { ...view.lists, [entry.id]: next } });
  if (!said) { set({ note: null }); return; }
  const more = said.run && view.note?.run === said.run && view.note.entry === entry.id ? view.note : null;
  const was = more ? more.before : before;
  // Back where it started by hand: nothing left to put back.
  if (alike(was, next)) { set({ note: null }); return; }
  const words = typeof said.words === 'string' ? said.words : said.words(next, was);
  set({ note: {
    entry: entry.id, own: entry.own, exercise: said.exercise ?? null, words, away: said.place ? `${said.place}: ${words.charAt(0).toLowerCase()}${words.slice(1)}` : words,
    before: was, after: next, minutes: more ? more.minutes : app.workout.minutes, run: said.run,
  } });
}

/** The same exercises and sets, whatever has been done of them since. */
const plain = (list: readonly Block[]) => JSON.stringify(list.map((item) => ({ ...item, sets: item.sets.map((one) => ({ ...one, done: false })) })));
const alike = (a: readonly Block[], b: readonly Block[]) => plain(a) === plain(b);
/** Something else has changed the workout since, or it is over: that change is the last one now. */
const passed = ({ workout }: AppState, note: Note) => note.own && (workout.status === 'finished' || !alike(workout.blocks, note.after));
export function forgetPassed(app: AppState) { if (view.note && passed(app, view.note)) set({ note: null }); }

/**
 * Takes back the last change made by hand on Plan, as its own Put back does, and says whether there was one to take back.
 * A set done since then stays done. Given the app as it is now, it also checks that nothing else has changed since.
 */
export function putBackByHand(app?: AppState): boolean {
  const { note, owner, lists } = view;
  if (!note) return false;
  const can = !note.own || (!!owner && !(app && passed(app, note)));
  set({ note: null, ...(can && !note.own ? { lists: { ...lists, [note.entry]: note.before } } : null) });
  if (can && note.own) owner?.((now) => {
    if (passed(now, note)) return now;
    const done = new Set(now.workout.blocks.flatMap((item) => item.sets).filter((item) => item.done).map((item) => item.id));
    return { ...now, workout: { ...now.workout, minutes: note.minutes, blocks: note.before.map((item) => ({ ...item, sets: item.sets.map((one) => (done.has(one.id) ? { ...one, done: true } : one)) })) } };
  });
  return can;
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
