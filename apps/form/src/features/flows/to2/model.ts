// What the person can do and what it changes. Every change to the week can be undone, one step at a time.
import type { MoveId } from '../../../variants/d/moves';
import { bestDay, capital, dayWord, moveNote, moveTo, SAMPLE_WEEK, TODAY, WORKOUTS, workoutOf, type Item, type Week, type WorkoutId } from './plan';

export type LoggedSet = { line: number; reps: number; kg: number | null };
export type Session = { id: string; line: number; set: number; reps: number; kg: number | null; logged: readonly LoggedSet[]; /** Asking whether to end early. */ ending: boolean };
export type Note = { text: string; /** Workouts that changed place, marked in the week. */ changed: readonly string[] };
type Snapshot = { week: Week; note: Note | null; selected: number; session: Session | null };
export type State = {
  week: Week; selected: number; /** Which workout of a shared day is shown. */ focus: string | null;
  /** The workout being given another day. */ moving: string | null; openMove: MoveId | null;
  note: Note | null; past: readonly Snapshot[]; session: Session | null; /** The workout covers the screen. */ inWorkout: boolean; added: number;
};

export type Action =
  | { type: 'select'; day: number } | { type: 'focus'; id: string } | { type: 'open-move'; move: MoveId }
  | { type: 'start-moving'; id: string } | { type: 'stop-moving' } | { type: 'move'; id: string; to: number } | { type: 'fit-in'; id: string }
  | { type: 'leave-out'; id: string } | { type: 'mark-done'; id: string } | { type: 'mark-not-done'; id: string }
  | { type: 'add'; workout: WorkoutId; day: number } | { type: 'keep-free'; day: number } | { type: 'open-day'; day: number } | { type: 'undo' }
  | { type: 'begin'; id: string } | { type: 'pause' } | { type: 'step'; field: 'reps' | 'kg'; by: 1 | -1 } | { type: 'log-set' } | { type: 'undo-set' }
  | { type: 'go-to-line'; line: number } | { type: 'ask-end' } | { type: 'keep-going' } | { type: 'finish' } | { type: 'discard' };

export const itemOf = (state: Pick<State, 'week'>, id: string): Item => state.week.items.find((i) => i.id === id)!;
export const START: State = { week: SAMPLE_WEEK, selected: TODAY, focus: null, moving: null, openMove: null, note: null, past: [], session: null, inWorkout: false, added: 0 };

/** The smallest change of weight, in kg: finer for light weights. */
const KG_STEP = 2.5, KG_SMALL = 1, KG_LIGHT = 10, MAX_REPS = 50;

/** Puts a new week in place and remembers the one before it. */
function change(s: State, week: Week, note: Note, more: Partial<State> = {}): State {
  return { ...s, week, note, moving: null, openMove: null, focus: null, past: [...s.past, { week: s.week, note: s.note, selected: s.selected, session: s.session }], ...more };
}
const patch = (week: Week, id: string, fields: Partial<Item>): Week => ({ ...week, items: week.items.map((i) => (i.id === id ? { ...i, ...fields } : i)) });
const setWord = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`;
export const setsIn = (session: Session, line: number): LoggedSet[] => session.logged.filter((l) => l.line === line);

function atLine(session: Session, item: Item, line: number): Session {
  const plan = workoutOf(item).moves[line], logged = setsIn(session, line), last = logged[logged.length - 1];
  return { ...session, line, set: logged.length + 1, reps: last?.reps ?? plan.reps, kg: last ? last.kg : plan.kg };
}

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'select':
      if (s.moving && a.day !== itemOf(s, s.moving).day && a.day >= TODAY) return reducer(s, { type: 'move', id: s.moving, to: a.day });
      return { ...s, selected: a.day, focus: null, moving: null, openMove: s.selected === a.day ? s.openMove : null };
    case 'focus': return { ...s, focus: a.id, openMove: null };
    case 'open-move': return { ...s, openMove: s.openMove === a.move ? null : a.move };
    case 'start-moving': return { ...s, moving: a.id, openMove: null };
    case 'stop-moving': return { ...s, moving: null };
    case 'move': {
      const item = itemOf(s, a.id);
      if (item.done || item.day === a.to || a.to < TODAY || s.session?.id === a.id) return s;
      const outcome = moveTo(s.week, a.id, a.to);
      return change(s, outcome.week, { text: moveNote(s.week, a.id, a.to, outcome), changed: [a.id, ...outcome.shifts.map((x) => x.id)] }, { selected: a.to, focus: a.id });
    }
    case 'fit-in': { const day = bestDay(s.week, a.id); return day === null ? s : reducer(s, { type: 'move', id: a.id, to: day }); }
    case 'leave-out': return change(s, patch(s.week, a.id, { day: null }), { text: `${capital(workoutOf(itemOf(s, a.id)).inline)} is out of this week. The rest stays as it is.`, changed: [] });
    case 'mark-done': return change(s, patch(s.week, a.id, { done: true }), { text: `${capital(workoutOf(itemOf(s, a.id)).inline)} is marked as done.`, changed: [a.id] });
    case 'mark-not-done': return change(s, patch(s.week, a.id, { done: false, sets: undefined }), { text: `${capital(workoutOf(itemOf(s, a.id)).inline)} is no longer marked as done.`, changed: [a.id] });
    case 'add': {
      const id = `added-${s.added + 1}`, item: Item = { id, workout: a.workout, day: a.day, home: a.day, done: a.day < TODAY };
      return change(s, { items: [...s.week.items, item], free: s.week.free.filter((d) => d !== a.day) },
        { text: `${WORKOUTS[a.workout].name} added ${a.day === TODAY ? 'today' : `on ${dayWord(a.day)}`}${item.done ? ', as done' : ''}.`, changed: [id] }, { added: s.added + 1, focus: id });
    }
    case 'keep-free': return change(s, { ...s.week, free: [...s.week.free, a.day] }, { text: `${capital(dayWord(a.day))} stays free. Nothing will move there by itself.`, changed: [] });
    case 'open-day': return change(s, { ...s.week, free: s.week.free.filter((d) => d !== a.day) }, { text: `${capital(dayWord(a.day))} is open again.`, changed: [] });
    case 'undo': {
      const before = s.past[s.past.length - 1]; if (!before) return s;
      return { ...s, ...before, past: s.past.slice(0, -1), moving: null, openMove: null, focus: null, inWorkout: false };
    }
    case 'begin': {
      if (s.session?.id === a.id) return { ...s, inWorkout: true };
      const item = itemOf(s, a.id), first: Session = { id: a.id, line: 0, set: 1, reps: 0, kg: null, logged: [], ending: false };
      return workoutOf(item).moves.length ? { ...s, session: atLine(first, item, 0), inWorkout: true, openMove: null, moving: null } : s;
    }
    case 'pause': return { ...s, inWorkout: false, selected: TODAY, session: s.session && { ...s.session, ending: false } };
    default: return s.session ? inSession(s, s.session, a) : s;
  }
}

function inSession(s: State, session: Session, a: Action): State {
  const item = itemOf(s, session.id), { moves } = workoutOf(item), to = (next: Session): State => ({ ...s, session: next });
  switch (a.type) {
    case 'step': {
      if (a.field === 'reps') return to({ ...session, reps: Math.min(MAX_REPS, Math.max(1, session.reps + a.by)) });
      if (session.kg === null) return s;
      const fine = session.kg < KG_LIGHT || (session.kg === KG_LIGHT && a.by < 0);
      return to({ ...session, kg: Math.max(0, session.kg + a.by * (fine ? KG_SMALL : KG_STEP)) });
    }
    case 'log-set': {
      if (session.set > moves[session.line].sets) return s;
      const logged = [...session.logged, { line: session.line, reps: session.reps, kg: session.kg }], next = { ...session, logged };
      if (session.set < moves[session.line].sets) return to({ ...next, set: session.set + 1 });
      const open = moves.map((m, i) => i).filter((i) => setsIn(next, i).length < moves[i].sets), ahead = open.find((i) => i > session.line) ?? open[0];
      return ahead === undefined ? to({ ...next, set: session.set + 1 }) : to(atLine(next, item, ahead));
    }
    case 'undo-set': {
      const last = session.logged[session.logged.length - 1]; if (!last) return s;
      return to({ ...atLine({ ...session, logged: session.logged.slice(0, -1) }, item, last.line), reps: last.reps, kg: last.kg });
    }
    case 'go-to-line': return to(atLine(session, item, a.line));
    case 'ask-end': return to({ ...session, ending: true });
    case 'keep-going': return to({ ...session, ending: false });
    case 'finish': {
      const n = session.logged.length; if (!n) return reducer(s, { type: 'discard' });
      return change(s, patch(s.week, session.id, { done: true, sets: n }), { text: `${workoutOf(item).name} is done, with ${setWord(n)} logged.`, changed: [session.id] }, { session: null, inWorkout: false, selected: item.day ?? TODAY });
    }
    case 'discard': return { ...s, session: null, inWorkout: false };
    default: return s;
  }
}

/** Every set of the plan is logged. */
export const allLogged = (s: State): boolean => !!s.session && workoutOf(itemOf(s, s.session.id)).moves.every((m, i) => setsIn(s.session!, i).length >= m.sets);

/* ---------------- opening a state directly ---------------- */

const run = (...actions: Action[]): State => actions.reduce(reducer, START);
const logSets = (n: number): Action[] => Array.from({ length: n }, () => ({ type: 'log-set' }));
export const LAUNCH: Record<string, () => State> = {
  week: () => START,
  detail: () => run({ type: 'open-move', move: 'back-squat' }),
  missed: () => run({ type: 'select', day: 0 }),
  free: () => run({ type: 'select', day: 3 }),
  moving: () => run({ type: 'start-moving', id: 'legs' }),
  moved: () => run({ type: 'move', id: 'legs', to: 3 }),
  shared: () => run({ type: 'add', workout: 'stretch', day: TODAY }),
  done: () => run({ type: 'select', day: 1 }),
  workout: () => run({ type: 'begin', id: 'legs' }),
  paused: () => run({ type: 'begin', id: 'legs' }, ...logSets(2), { type: 'pause' }),
  finished: () => run({ type: 'begin', id: 'legs' }, ...logSets(10), { type: 'finish' }),
};
export const launch = (name: string | null | undefined): State => (LAUNCH[(name ?? '').toLowerCase()] ?? LAUNCH.week)();

/** The name of what is on screen, for a page that frames the preview. */
export function screenName(s: State): string {
  if (s.inWorkout) return 'Workout';
  if (s.moving) return `Move ${workoutOf(itemOf(s, s.moving)).name}`;
  return s.selected === TODAY ? 'Today' : `Week, ${dayWord(s.selected)}`;
}
