// The flow between two sets, without any screen: what is planned, what is on the bar, how long the rest is, and what each
// tap changes. Every action that depends on the clock carries `now`, so leaving the app and coming back stays right.
import type { MoveId } from './moves';
import { MOVES } from './moves';

export type SetEntry = { move: MoveId; /** Number within its movement, from 1. */ n: number; of: number; kg: number; reps: number; plan: { kg: number; reps: number }; done: boolean };
export type Values = { kg: number; reps: number };
export type Rest = { total: number; /** When it ends, or null while paused. */ endAt: number | null; /** What was left when it was paused or stopped. */ left: number };
export type State = {
  phase: 'start' | 'ready' | 'set' | 'finish' | 'saved';
  sets: SetEntry[]; /** The set being prepared or done. */ at: number;
  rest: Rest | null; /** When the current set was opened. A tap meant for the button's last job is not a log. */ openedAt: number;
  /** Plates on one side of the bar in front of you, the inside one first. */ plates: number[]; /** Dumbbell in each hand. */ bells: number; /** The movement they are set up for. */ station: MoveId | null;
  /** What was there before "Done" was tapped. Null until then. */ before: { plates: number[]; bells: number; station: MoveId | null } | null;
  /** The bar as it stood before the set was opened, for going back to rest. */ prior: Pick<State, 'plates' | 'bells' | 'station' | 'before'> | null;
  cues: Record<MoveId, number>;
  edit: (Values & { index: number }) | null; /** The last correction, for Undo. */ fixed: { index: number; from: Values; plates: number[]; bells: number } | null;
  ending: boolean; /** Where the workout was ended before every set was done. */ early: 'ready' | 'set' | null;
};
export type Action =
  | { type: 'begin' | 'cue' | 'done' | 'not-done' | 'save-edit' | 'cancel-edit' | 'undo-edit' | 'end' | 'keep-going' | 'save' | 'unsave' | 'restart' | 'undo-log' }
  | { type: 'open' | 'log' | 'pause' | 'resume' | 'rest-again'; now: number }
  | { type: 'time'; by: number; now: number }
  | { type: 'step'; field: 'kg' | 'reps'; dir: 1 | -1 } | { type: 'reset'; field: 'kg' | 'reps' }
  | { type: 'select'; index: number };

export const BAR = 20, STEP_SECONDS = 15, MORE_SECONDS = 30;
/** Long enough that a finger already on its way to "Start now" cannot log a set. */
export const LOCK_MS = 700;
const PLATES = [20, 15, 10, 5, 2.5, 1.25];

/** The fewest plates that make this weight on one side. */
function platesFor(side: number): number[] {
  const out: number[] = []; let left = side;
  for (const p of PLATES) while (left >= p - 1e-6) { out.push(p); left -= p; }
  return out;
}
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
export type Change = { /** Taken off, outside one first. */ off: number[]; add: number[]; result: number[] };
/** What to do to one side of the bar. Plates already on stay on wherever that works. */
export function changePlates(on: readonly number[], kg: number): Change {
  const side = Math.max(0, (kg - BAR) / 2), keep = [...on], off: number[] = [];
  while (keep.length && sum(keep) > side + 1e-6) off.push(keep.pop() as number);
  const add = platesFor(side - sum(keep));
  return { off, add, result: [...keep, ...add] };
}

const planned: [MoveId, number, number][] = [
  ['back-squat', 40, 8], ['back-squat', 45, 8], ['back-squat', 50, 6],
  ['bench-press', 30, 10], ['bench-press', 30, 10], ['bench-press', 32.5, 8],
  ['reverse-lunge', 8, 8], ['reverse-lunge', 8, 8],
  ['push-up', 0, 10], ['push-up', 0, 10],
];
export const WORKOUT = 'Thursday strength';

export function initial(): State {
  const sets = planned.map(([move, kg, reps], i) => ({ move, kg, reps, plan: { kg, reps }, done: false, n: planned.slice(0, i + 1).filter((p) => p[0] === move).length, of: planned.filter((p) => p[0] === move).length }));
  return { phase: 'start', sets, at: 0, rest: null, openedAt: 0, plates: [], bells: 0, station: null, before: null, prior: null, cues: { 'back-squat': 0, 'bench-press': 0, 'reverse-lunge': 0, 'push-up': 0 }, edit: null, fixed: null, ending: false, early: null };
}

export const restLeft = (s: State, now: number): number => !s.rest ? 0 : s.rest.endAt === null ? s.rest.left : Math.max(0, s.rest.endAt - now);
export const paused = (s: State): boolean => !!s.rest && s.rest.endAt === null;
/** The values the weight and reps controls show: the set being corrected, or else the next one. */
export const shown = (s: State): Values => s.edit ?? s.sets[s.at];
/** What each control goes back to with Undo. */
export const base = (s: State): Values => { if (!s.edit) return s.sets[s.at].plan; const e = s.sets[s.edit.index]; return e.done ? e : e.plan; };

export type Setup = { kind: 'plates'; fresh: boolean; change: Change } | { kind: 'bells'; fresh: boolean; from: number } | { kind: 'body'; fresh: boolean } | { kind: 'same' };
/** What has to be changed before the next set, seen from what is there now. */
export function setup(s: State): Setup {
  const next = s.sets[s.at], load = MOVES[next.move].load, fresh = s.station !== next.move;
  if (load === 'body') return fresh ? { kind: 'body', fresh } : { kind: 'same' };
  if (load === 'bells') return fresh || s.bells !== next.kg ? { kind: 'bells', fresh, from: fresh ? 0 : s.bells } : { kind: 'same' };
  const change = changePlates(fresh ? [] : s.plates, next.kg);
  return fresh || change.add.length || change.off.length ? { kind: 'plates', fresh, change } : { kind: 'same' };
}
/** The bar or dumbbells as the next set needs them. */
function arranged(s: State): Pick<State, 'plates' | 'bells' | 'station'> {
  const next = s.sets[s.at], load = MOVES[next.move].load, fresh = s.station !== next.move;
  return { station: next.move, bells: load === 'bells' ? next.kg : 0, plates: load === 'bar' ? changePlates(fresh ? [] : s.plates, next.kg).result : [] };
}

export const stepOf = (move: MoveId, field: 'kg' | 'reps') => field === 'reps' ? 1 : MOVES[move].load === 'bar' ? 2.5 : 1;
export const least = (move: MoveId, field: 'kg' | 'reps') => field === 'reps' ? 1 : MOVES[move].load === 'bar' ? BAR : 1;

const put = (s: State, index: number, values: Partial<SetEntry>): SetEntry[] => s.sets.map((e, i) => i === index ? { ...e, ...values } : e);
const running = (s: State, ms: number, total: number, now: number): Rest => ({ total: Math.max(total, ms), endAt: paused(s) ? null : now + ms, left: ms });
const openSet = (s: State, now: number, left: number): State => ({ ...s, phase: 'set', openedAt: now, rest: s.rest && { ...s.rest, endAt: null, left }, prior: { plates: s.plates, bells: s.bells, station: s.station, before: s.before }, ...arranged(s), before: null });

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'begin': return { ...s, phase: 'ready' };
    case 'open': return s.phase === 'ready' ? openSet(s, a.now, restLeft(s, a.now)) : s;
    case 'log': {
      if (s.phase !== 'set' || s.edit || a.now - s.openedAt < LOCK_MS) return s;
      const sets = put(s, s.at, { done: true }), last = s.at + 1 >= sets.length, ms = MOVES[s.sets[s.at].move].rest * 1000;
      if (last) return { ...s, sets, phase: 'finish', rest: null, fixed: null };
      return { ...s, sets, at: s.at + 1, phase: 'ready', rest: { total: ms, endAt: a.now + ms, left: ms }, before: null, fixed: null };
    }
    case 'undo-log': {
      const at = s.phase === 'finish' ? s.at : s.at - 1; if (at < 0) return s;
      const back = { ...s, sets: put(s, at, { done: false }), at };
      // What is on the bar is worked out again from the set that was just taken back.
      return { ...back, phase: 'set', openedAt: 0, rest: null, before: null, prior: null, fixed: null, edit: null, ending: false, ...(s.before ?? {}), ...arranged({ ...back, ...(s.before ?? {}) }) };
    }
    case 'time': {
      if (!s.rest || s.phase !== 'ready') return s;
      const left = restLeft(s, a.now) + a.by * 1000; if (left <= 0) return openSet(s, a.now, 0);
      return { ...s, rest: running(s, left, s.rest.total, a.now) };
    }
    case 'pause': return s.rest && !paused(s) && s.phase === 'ready' ? { ...s, rest: { ...s.rest, endAt: null, left: restLeft(s, a.now) } } : s;
    case 'resume': return s.rest && paused(s) && s.phase === 'ready' ? { ...s, rest: { ...s.rest, endAt: a.now + s.rest.left } } : s;
    case 'rest-again': {
      if (s.phase !== 'set' || !s.rest) return s;
      const left = s.rest.left > 0 ? s.rest.left : MORE_SECONDS * 1000;
      return { ...s, ...s.prior, prior: null, phase: 'ready', rest: { total: s.rest.left > 0 ? s.rest.total : left, endAt: a.now + left, left } };
    }
    case 'done': return { ...s, before: { plates: s.plates, bells: s.bells, station: s.station }, ...arranged(s) };
    case 'not-done': return s.before ? { ...s, ...s.before, before: null } : s;
    case 'cue': { const move = s.sets[s.at].move; return { ...s, cues: { ...s.cues, [move]: (s.cues[move] + 1) % MOVES[move].cues.length } }; }
    case 'step': {
      const v = shown(s), move = s.sets[s.edit ? s.edit.index : s.at].move, next = Math.max(least(move, a.field), v[a.field] + a.dir * stepOf(move, a.field));
      if (s.edit) return { ...s, edit: { ...s.edit, [a.field]: next } };
      const changed: State = { ...s, sets: put(s, s.at, { [a.field]: next }), before: a.field === 'kg' ? null : s.before };
      // Once the set has begun, a new weight means the bar is changed there and then.
      return s.phase === 'set' && a.field === 'kg' ? { ...changed, ...arranged(changed) } : changed;
    }
    case 'reset': {
      const back = base(s)[a.field]; if (s.edit) return { ...s, edit: { ...s.edit, [a.field]: back } };
      const changed: State = { ...s, sets: put(s, s.at, { [a.field]: back }), before: a.field === 'kg' ? null : s.before };
      return s.phase === 'set' && a.field === 'kg' ? { ...changed, ...arranged(changed) } : changed;
    }
    case 'select': {
      if (a.index === s.at || a.index === s.edit?.index) return { ...s, edit: null, ending: false };
      const e = s.sets[a.index]; return { ...s, ending: false, edit: { index: a.index, kg: e.kg, reps: e.reps } };
    }
    case 'cancel-edit': return { ...s, edit: null };
    case 'save-edit': {
      if (!s.edit) return s; const { index, kg, reps } = s.edit, e = s.sets[index]; if (e.kg === kg && e.reps === reps) return { ...s, edit: null };
      const next: State = { ...s, sets: put(s, index, { kg, reps }), edit: null, fixed: { index, from: { kg: e.kg, reps: e.reps }, plates: s.plates, bells: s.bells } };
      // Correcting the weight you just lifted also corrects what is on the bar now, so the next change is still true.
      const onBar = e.done && index === s.at - 1 && s.phase === 'ready' && !s.before && s.station === e.move && kg !== e.kg;
      if (!onBar) return next;
      return MOVES[e.move].load === 'bar' ? { ...next, plates: changePlates(s.plates, kg).result } : { ...next, bells: kg };
    }
    case 'undo-edit': return s.fixed ? { ...s, sets: put(s, s.fixed.index, s.fixed.from), ...(s.phase === 'ready' && !s.before ? { plates: s.fixed.plates, bells: s.fixed.bells } : {}), fixed: null } : s;
    case 'end': return { ...s, ending: true, edit: null };
    case 'keep-going': return { ...s, ending: false };
    case 'save': return { ...s, phase: 'saved', early: s.phase === 'ready' || s.phase === 'set' ? s.phase : null, ending: false, edit: null };
    case 'unsave': return s.early ? { ...s, phase: s.early, early: null } : { ...s, phase: 'finish' };
    case 'restart': return initial();
  }
}

/** The screens a preview address can open directly. */
export const VIEWS = ['set', 'rest', 'same', 'bench', 'dumbbells', 'floor', 'time-up', 'correct', 'end', 'finish', 'saved', 'start', 'paused'] as const;
export type ViewName = (typeof VIEWS)[number];
export function openAt(name: string | null | undefined, now: number): State {
  const run = (...actions: Action[]) => actions.reduce(reducer, initial());
  const upTo = (sets: number): Action[] => [{ type: 'begin' }, ...Array.from({ length: sets }, (): Action[] => [{ type: 'open', now: 0 }, { type: 'log', now }]).flat()];
  switch (name) {
    case 'start': return run();
    case 'rest': return run(...upTo(2));
    case 'same': return run(...upTo(4));
    case 'bench': return run(...upTo(3));
    case 'dumbbells': return run(...upTo(6));
    case 'floor': return run(...upTo(8));
    case 'time-up': return run(...upTo(2), { type: 'time', by: -600, now });
    case 'correct': return run(...upTo(2), { type: 'select', index: 1 });
    case 'paused': return run(...upTo(2), { type: 'time', by: -30, now }, { type: 'pause', now });
    case 'end': return run(...upTo(3), { type: 'end' });
    case 'finish': return run(...upTo(10));
    case 'saved': return run(...upTo(10), { type: 'save' });
    default: return run({ type: 'begin' }, { type: 'open', now: 0 });
  }
}
