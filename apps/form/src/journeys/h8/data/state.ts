import type { LetteringName, TextSize } from '../lettering.tokens';
import type { Look } from '../theme.tokens';
import { history as past, today, weightOf, workouts, type Entry, type MoveId, type PlannedSet, type Workout } from './sample';

export type SectionId = 'calendar' | 'workout' | 'progress' | 'group' | 'snack' | 'coach';
export type Section = { id: SectionId; shown: boolean };
/** The four separate choices, and the smaller comforts beside them. */
export type Settings = {
  look: Look;
  detail: 'basic' | 'advanced';
  figure: { shown: boolean; moving: boolean; shade: 'color' | 'ink' };
  arrangement: Section[];
  lettering: 'match' | LetteringName;
  textSize: TextSize;
  calm: boolean;
  confirm: boolean;
};
export type LoggedSet = PlannedSet & { effort?: number };
export type Live = {
  workout: Workout;
  startedAt: number; pausedAt: number | null; pausedFor: number;
  /** Where the person is looking. Logging moves it on; they can also step freely. */
  at: { move: number; set: number };
  logged: Record<string, LoggedSet>;
  rest: { startedAt: number; seconds: number } | null;
  /** The most recent set, for the ornament's unfurling leaf and for undo. */
  last: string | null;
};
export type State = { settings: Settings; plan: Record<string, Workout>; live: Live | null; finished: (Entry & { ornament: Ornamental }) | null; history: readonly Entry[] };
/** What an ornament needs: how many sets each movement has, and how many are done. */
export type Ornamental = { plan: number[]; done: number[] };

export const slot = (move: number, set: number) => move + '-' + set;
export const doneIn = (live: Live, move: number) => live.workout.moves[move].sets.filter((_, i) => live.logged[slot(move, i)]).length;
export const doneSets = (live: Live) => Object.keys(live.logged).length;
export const liftedSoFar = (live: Live) => weightOf(Object.values(live.logged));
export const totalSets = (w: Workout) => w.moves.reduce((n, m) => n + m.sets.length, 0);
export const ornamentOf = (live: Live): Ornamental => ({ plan: live.workout.moves.map(m => m.sets.length), done: live.workout.moves.map((_, i) => doneIn(live, i)) });
export const ornamentFor = (w: Workout, done = false): Ornamental => ({ plan: w.moves.map(m => m.sets.length), done: w.moves.map(m => done ? m.sets.length : 0) });
export const elapsed = (live: Live, now = Date.now()) => Math.max(0, (live.pausedAt ?? now) - live.startedAt - live.pausedFor);

/** The next set not yet logged, starting from a place and wrapping round; null when all are done. */
export function nextOpen(live: Live, from: { move: number; set: number }): { move: number; set: number } | null {
  const all = live.workout.moves.flatMap((m, move) => m.sets.map((_, set) => ({ move, set })));
  const start = all.findIndex(p => p.move === from.move && p.set === from.set);
  return [...all.slice(start), ...all.slice(0, start)].find(p => !live.logged[slot(p.move, p.set)]) ?? null;
}

export const initialSettings: Settings = {
  look: 'composed', detail: 'basic', figure: { shown: true, moving: true, shade: 'color' },
  arrangement: [
    { id: 'calendar', shown: true }, { id: 'workout', shown: true }, { id: 'progress', shown: true },
    { id: 'group', shown: true }, { id: 'snack', shown: true }, { id: 'coach', shown: true },
  ],
  lettering: 'match', textSize: 'standard', calm: false, confirm: true,
};

export type Action =
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'arrange'; sections: Section[] }
  | { type: 'begin'; workout: string }
  | { type: 'log'; set: LoggedSet; rest?: boolean }
  | { type: 'undo' }
  | { type: 'look-at'; move: number; set: number }
  /** Swapping, lightening or shortening the workout under way. The plan itself is left alone. */
  | { type: 'live-edit'; patch: Partial<Omit<Live, 'startedAt' | 'pausedAt' | 'pausedFor'>> }
  | { type: 'rest-over' } | { type: 'rest-add'; seconds: number }
  | { type: 'pause' } | { type: 'resume' }
  | { type: 'finish' } | { type: 'leave' } | { type: 'put-away' }
  | { type: 'snack'; name: string; minutes: number; reps: number } | { type: 'snack-undo' }
  | { type: 'plan-sets'; workout: string; move: number; sets: PlannedSet[] }
  | { type: 'plan-swap'; workout: string; move: number; to: MoveId }
  | { type: 'plan-order'; workout: string; from: number; to: number }
  | { type: 'plan-remove'; workout: string; move: number };

const copy = (w: Workout): Workout => ({ ...w, moves: w.moves.map(m => ({ ...m, sets: m.sets.map(s => ({ ...s })) })) });
export const beginLive = (workout: Workout): Live => ({
  workout: copy(workout), startedAt: Date.now(), pausedAt: null, pausedFor: 0, at: { move: 0, set: 0 }, logged: {}, rest: null, last: null,
});

export function initialState(): State {
  return { settings: initialSettings, plan: workouts, live: null, finished: null, history: past };
}

function editPlan(state: State, id: string, edit: (moves: Workout['moves']) => Workout['moves']): State {
  const w = state.plan[id];
  return { ...state, plan: { ...state.plan, [id]: { ...w, moves: edit(w.moves) } } };
}

export function reduce(state: State, action: Action): State {
  const { live } = state;
  switch (action.type) {
    case 'settings': return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'arrange': return { ...state, settings: { ...state.settings, arrangement: action.sections } };
    case 'begin': return live ? state : { ...state, live: beginLive(state.plan[action.workout]), finished: null };
    case 'log': {
      if (!live) return state;
      const key = slot(live.at.move, live.at.set);
      const again = !!live.logged[key];
      const logged = { ...live.logged, [key]: action.set };
      const next = nextOpen({ ...live, logged }, live.at);
      return { ...state, live: { ...live, logged, last: key, at: again || !next ? live.at : next,
        rest: again || !next || action.rest === false ? null : { startedAt: Date.now(), seconds: live.workout.moves[live.at.move].rest } } };
    }
    case 'undo': {
      if (!live?.last) return state;
      const { [live.last]: _gone, ...logged } = live.logged;
      const [move, set] = live.last.split('-').map(Number);
      return { ...state, live: { ...live, logged, last: null, rest: null, at: { move, set } } };
    }
    case 'look-at': return live ? { ...state, live: { ...live, at: { move: action.move, set: action.set } } } : state;
    case 'live-edit': return live ? { ...state, live: { ...live, ...action.patch } } : state;
    case 'rest-over': return live ? { ...state, live: { ...live, rest: null } } : state;
    case 'rest-add': return live?.rest ? { ...state, live: { ...live, rest: { ...live.rest, seconds: Math.max(0, live.rest.seconds + action.seconds) } } } : state;
    case 'pause': return live && !live.pausedAt ? { ...state, live: { ...live, pausedAt: Date.now() } } : state;
    case 'resume': return live?.pausedAt ? { ...state, live: { ...live, pausedAt: null, pausedFor: live.pausedFor + Date.now() - live.pausedAt } } : state;
    case 'finish': {
      if (!live || !doneSets(live)) return state;
      const all = Object.values(live.logged);
      const entry = { id: 'today', date: today, kind: 'workout' as const, name: live.workout.name, workout: live.workout.id,
        minutes: Math.max(1, Math.round(elapsed(live) / 60000)), weight: weightOf(all), reps: all.reduce((n, s) => n + s.reps, 0),
        sets: Object.fromEntries(live.workout.moves.map((m, i) => [m.move, m.sets.flatMap((_, k) => live.logged[slot(i, k)] ?? [])]).filter(([, s]) => s.length)),
        ornament: ornamentOf(live) };
      return { ...state, live: null, finished: entry, history: [entry, ...state.history.filter(e => e.id !== 'today')] };
    }
    case 'leave': return { ...state, live: null };
    case 'put-away': return { ...state, finished: null };
    case 'snack': return { ...state, history: [{ id: 'snack-today', date: today, kind: 'snack', name: action.name, minutes: action.minutes, weight: 0, reps: action.reps }, ...state.history.filter(e => e.id !== 'snack-today')] };
    case 'snack-undo': return { ...state, history: state.history.filter(e => e.id !== 'snack-today') };
    case 'plan-sets': return editPlan(state, action.workout, list => list.map((m, i) => i === action.move ? { ...m, sets: action.sets } : m));
    case 'plan-swap': return editPlan(state, action.workout, list => list.map((m, i) => i === action.move
      ? { ...m, move: action.to, sets: m.sets.map(s => ({ ...s, load: 0 })) } : m));
    case 'plan-order': return editPlan(state, action.workout, list => { const next = [...list]; next.splice(action.to, 0, ...next.splice(action.from, 1)); return next; });
    case 'plan-remove': return editPlan(state, action.workout, list => list.length > 1 ? list.filter((_, i) => i !== action.move) : list);
  }
}
