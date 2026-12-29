// The log leads (WK4): what is written down, and every way it can change. Pure, so the whole flow can be tested without a
// screen. Sample data is invented; nothing is sent or kept.
import type { MoveId } from '../../../variants/d/moves';

/** One set as written: weight in kilograms (0 is bodyweight alone) and repetitions. */
export type Entry = Readonly<{ kg: number; reps: number }>;
export type Movement = Readonly<{
  id: MoveId; name: string; /** The one cue that waits beside the name. */ cue: string; cues: readonly string[];
  sets: number; plan: Entry; /** Weight of the empty bar, or null where there is no bar. */ bar: number | null; restSeconds: number;
  last: readonly Entry[]; note: string;
}>;

export const WORKOUT = 'Full-body strength';
export const LAST_DAY = 'a week ago';
export const KG_STEP = 2.5, KG_MAX = 200, REPS_MAX = 30;
/** A second tap this soon after a log is a slip of the finger, not another set. */
export const SLIP_MS = 700;
export const MORE_REST = 30;

const sets = (kg: number, ...reps: number[]): Entry[] => reps.map((r) => ({ kg, reps: r }));
export const MOVEMENTS: readonly Movement[] = [
  { id: 'back-squat', name: 'Back squat', cue: 'Sit down between your feet', sets: 3, plan: { kg: 60, reps: 8 }, bar: 20, restSeconds: 120, last: sets(57.5, 8, 8, 8),
    cues: ['Whole foot stays flat', 'Knees follow your toes', 'Bar stays over the middle of your feet'], note: 'Safety bars at hole 9. Slower on the way down.' },
  { id: 'bench-press', name: 'Bench press', cue: 'Bar down to your lower chest', sets: 3, plan: { kg: 42.5, reps: 8 }, bar: 20, restSeconds: 120, last: sets(42.5, 8, 8, 6),
    cues: ['Shoulder blades back and down', 'Forearms upright under the bar', 'Elbows halfway out from your sides'], note: 'Hooks at hole 4.' },
  { id: 'push-up', name: 'Push-up', cue: 'Stay in one long line', sets: 3, plan: { kg: 0, reps: 10 }, bar: null, restSeconds: 90, last: sets(0, 10, 9, 8),
    cues: ['Head, hips and heels move together', 'Elbows angle back', 'Hands under your shoulders'], note: '' },
];

export type MoveLog = Readonly<{ done: readonly Entry[]; planned: number; draft: Entry; note: string }>;
export type Page = 'start' | 'log' | 'review' | 'saved';
export type Rest = Readonly<{ ends: number; total: number; over: boolean }>;
type Written = Readonly<{ at: number; log: readonly MoveLog[]; started: boolean; rest: Rest | null; page: Page }>;
export type UndoKind = 'logged' | 'changed' | 'added' | 'removed' | 'left-out' | 'thrown';
export type Undo = Readonly<{ kind: UndoKind; move: number; set: number; back: Written }>;
export type State = Written & Readonly<{
  /** A written set being changed. Its numbers stay apart from the set that is next. */ edit: Readonly<{ set: number; draft: Entry }> | null;
  /** A set still to come that was tapped. */ ask: number | null;
  how: boolean; noting: boolean; undo: Undo | null; loggedAt: number; /** Someone has moved a number, so the hint can go. */ handled: boolean;
}>;

const freshLog = (m: Movement): MoveLog => ({ done: [], planned: m.sets, draft: m.plan, note: m.note });
export const fresh = (): State => ({ page: 'start', at: 0, log: MOVEMENTS.map(freshLog), started: false, rest: null, edit: null, ask: null, how: false, noting: false, undo: null, loggedAt: 0, handled: false });

export type Action =
  | { type: 'pick'; move: number } | { type: 'begin' } | { type: 'go'; move: number } | { type: 'home' }
  | { type: 'number'; field: keyof Entry; value: number } | { type: 'log'; now: number } | { type: 'next' }
  | { type: 'edit'; set: number } | { type: 'save-edit' } | { type: 'leave-edit' } | { type: 'remove' }
  | { type: 'ask'; set: number } | { type: 'keep' } | { type: 'stop-before'; set: number } | { type: 'add-set' }
  | { type: 'how' } | { type: 'noting'; on: boolean } | { type: 'note'; text: string }
  | { type: 'more-rest'; now: number } | { type: 'end-rest' } | { type: 'rest-over' }
  | { type: 'finish' } | { type: 'throw-away' } | { type: 'save' } | { type: 'unsave' } | { type: 'again' } | { type: 'undo' };

/* ---------------- reading it ---------------- */

export const nowLog = (s: State): MoveLog => s.log[s.at];
export const isDone = (l: MoveLog): boolean => l.done.length >= l.planned;
/** The numbers on the two lines: those of the set being changed, else those of the set that is next. */
export const numbers = (s: State): Entry => s.edit?.draft ?? nowLog(s).draft;
export const setsWritten = (s: State): number => s.log.reduce((n, l) => n + l.done.length, 0);
/** The next movement with sets left, looking forward first and then round to any that were passed over. */
export function nextMove(s: State): number | null {
  for (let i = 1; i < s.log.length; i += 1) { const at = (s.at + i) % s.log.length; if (!isDone(s.log[at])) return at; }
  return null;
}
/** What was written last time for this set. Past the end of last time there is nothing to compare with. */
export const lastFor = (m: Movement, set: number): Entry | null => m.last[set] ?? null;

const kgText = (kg: number) => String(kg);
export const weightText = (m: Movement, kg: number): string => (m.bar !== null ? `${kgText(kg)} kg` : kg ? `+${kgText(kg)} kg` : 'bodyweight');
export const entryText = (m: Movement, e: Entry): string => `${weightText(m, e.kg)} × ${e.reps}`;
/** Short enough for a set in the row: the unit is on the line below it. A long pair closes up rather than being cut off. */
export function shortText(m: Movement, e: Entry, close = false): string {
  if (m.bar === null && !e.kg) return `${e.reps} reps`;
  const kg = `${m.bar === null ? '+' : ''}${kgText(e.kg)}`;
  return close || kg.length > 4 ? `${kg}×${e.reps}` : `${kg} × ${e.reps}`;
}
export const spokenEntry = (m: Movement, e: Entry): string => `${m.bar === null && !e.kg ? 'bodyweight' : `${kgText(e.kg)} kilograms`}, ${e.reps} ${e.reps === 1 ? 'rep' : 'reps'}`;
export function platesText(m: Movement, kg: number): string {
  if (m.bar === null) return kg ? 'on top of bodyweight' : 'no added weight';
  if (kg < m.bar) return 'lighter than the bar';
  return kg === m.bar ? 'just the bar' : `${kgText((kg - m.bar) / 2)} each side of the bar`;
}
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const setsText = (n: number): string => count(n, 'set', 'sets');

/** One plain line about today beside last time. It never judges. */
export function compared(m: Movement, done: readonly Entry[]): string {
  if (!done.length) return 'Nothing written today';
  const top = (list: readonly Entry[]) => Math.max(...list.map((e) => e.kg)), reps = (list: readonly Entry[]) => list.reduce((n, e) => n + e.reps, 0);
  const kg = top(done) - top(m.last), extra = done.length - m.last.length, r = reps(done) - reps(m.last), parts: string[] = [];
  if (kg) parts.push(`${kgText(Math.abs(kg))} kg ${kg > 0 ? 'heavier' : 'lighter'}`);
  if (extra) parts.push(`${setsText(Math.abs(extra))} ${extra > 0 ? 'more' : 'fewer'}`); else if (r) parts.push(`${count(Math.abs(r), 'rep', 'reps')} ${r > 0 ? 'more' : 'fewer'}`);
  return parts.length ? `${parts.join(', ')} than last time` : 'Same as last time';
}

/* ---------------- changing it ---------------- */

const written = (s: State): Written => ({ at: s.at, log: s.log, started: s.started, rest: s.rest, page: s.page });
const withLog = (s: State, patch: Partial<MoveLog>): State => ({ ...s, log: s.log.map((l, i) => (i === s.at ? { ...l, ...patch } : l)) });
const calm = (s: State): State => ({ ...s, edit: null, ask: null, noting: false });
const undoable = (from: State, kind: UndoKind, set: number, to: State): State => ({ ...calm(to), undo: { kind, move: from.at, set, back: written(from) } });
const clampTo = (field: keyof Entry, value: number) => (field === 'kg' ? Math.min(KG_MAX, Math.max(0, value)) : Math.min(REPS_MAX, Math.max(1, value)));

export function reducer(s: State, a: Action): State {
  const m = MOVEMENTS[s.at], l = nowLog(s);
  switch (a.type) {
    case 'pick': return s.started ? s : { ...s, at: a.move };
    case 'begin': return { ...calm(s), page: 'log', started: true, undo: null };
    case 'go': return { ...calm(s), page: 'log', started: true, at: a.move, how: a.move === s.at && s.how, undo: null };
    case 'home': return { ...calm(s), page: 'start', undo: null };
    case 'number': {
      const value = clampTo(a.field, a.value), was = numbers(s);
      if (was[a.field] === value) return s;
      const draft = { ...was, [a.field]: value };
      return s.edit ? { ...s, handled: true, edit: { ...s.edit, draft } } : { ...withLog(s, { draft }), handled: true };
    }
    case 'log': {
      if (s.page !== 'log' || s.edit || isDone(l) || a.now - s.loggedAt < SLIP_MS) return s;
      // The weight you just used carries on; the reps go back to the aim.
      const next = withLog(s, { done: [...l.done, l.draft], draft: { kg: l.draft.kg, reps: m.plan.reps } }), over = next.log.every(isDone);
      return { ...undoable(s, 'logged', l.done.length, next), loggedAt: a.now, rest: over ? null : { ends: a.now + m.restSeconds * 1000, total: m.restSeconds * 1000, over: false } };
    }
    case 'next': { const to = nextMove(s); return to === null ? { ...calm(s), page: 'review', undo: null, rest: null } : { ...calm(s), at: to, how: false, undo: null }; }
    case 'edit': return l.done[a.set] ? { ...calm(s), page: 'log', undo: null, edit: { set: a.set, draft: l.done[a.set] } } : s;
    case 'save-edit': {
      if (!s.edit) return s; const { set, draft } = s.edit, was = l.done[set];
      if (was.kg === draft.kg && was.reps === draft.reps) return calm(s);
      return undoable(s, 'changed', set, withLog(s, { done: l.done.map((e, i) => (i === set ? draft : e)) }));
    }
    case 'leave-edit': return calm(s);
    case 'remove': return s.edit ? undoable(s, 'removed', s.edit.set, withLog(s, { done: l.done.filter((_, i) => i !== s.edit!.set) })) : s;
    case 'ask': return a.set >= l.done.length && a.set < l.planned ? { ...calm(s), ask: s.ask === a.set ? null : a.set, undo: null } : s;
    case 'keep': return calm(s);
    case 'stop-before': return undoable(s, 'left-out', a.set, withLog(s, { planned: a.set }));
    case 'add-set': return undoable(s, 'added', l.planned, withLog(s, { planned: l.planned + 1 }));
    case 'how': return { ...s, how: !s.how, noting: false };
    case 'noting': return { ...calm(s), noting: a.on, undo: null };
    case 'note': return withLog(s, { note: a.text });
    case 'more-rest': { if (!s.rest) return s; const left = Math.max(0, s.rest.ends - a.now) + MORE_REST * 1000; return { ...s, rest: { ends: a.now + left, total: Math.max(s.rest.total, left), over: false } }; }
    case 'end-rest': return { ...s, rest: null };
    case 'rest-over': return s.rest && !s.rest.over ? { ...s, rest: { ...s.rest, over: true } } : s;
    case 'finish': return { ...calm(s), page: 'review', undo: null, rest: null, how: false };
    case 'throw-away': return { ...fresh(), handled: s.handled, undo: { kind: 'thrown', move: s.at, set: 0, back: written(s) } };
    case 'save': return { ...calm(s), page: 'saved', undo: null, rest: null };
    case 'unsave': return { ...s, page: 'review' };
    case 'again': return { ...fresh(), handled: s.handled };
    case 'undo': return s.undo ? { ...calm(s), ...s.undo.back, undo: null, loggedAt: 0 } : s;
    default: return s;
  }
}

/* ---------------- what shows ---------------- */

/** The open space above the sets shows one thing at a time. The log controls below never move for it. */
export type Zone = 'edit' | 'ask' | 'noting' | 'how' | 'undo' | 'rest' | 'note';
export function zoneOf(s: State): Zone {
  if (s.edit) return 'edit'; if (s.ask !== null) return 'ask'; if (s.noting) return 'noting'; if (s.how) return 'how';
  if (s.undo && (s.undo.kind === 'removed' || s.undo.kind === 'left-out')) return 'undo';
  return s.rest ? 'rest' : 'note';
}
/** The name of the screen for a page that frames this one. */
export function screenOf(s: State): string {
  if (s.page === 'start') return s.started ? 'Workout in progress' : 'Before you start';
  if (s.page === 'review') return 'Look it over'; if (s.page === 'saved') return 'Saved';
  const zone = zoneOf(s);
  if (zone === 'edit') return 'Changing a set'; if (zone === 'ask') return 'Leave a set out'; if (zone === 'how') return 'How it goes'; if (zone === 'noting') return 'Your note';
  if (isDone(nowLog(s))) return 'Movement done';
  return s.rest && !s.rest.over ? 'Rest' : `Set ${nowLog(s).done.length + 1}`;
}

export const STATES = ['start', 'set', 'rest', 'edit', 'how', 'leave-out', 'next', 'bodyweight', 'in-progress', 'review', 'saved'] as const;
export type StateName = (typeof STATES)[number];
/** Opens the flow part way, by way of the same actions a person would take. */
export function openAt(name: string | null | undefined, now: number): State {
  const run = (...list: Action[]) => list.reduce(reducer, fresh()), tap = (n: number): Action => ({ type: 'log', now: now - (20 - n) * 60_000 });
  const squats: Action[] = [{ type: 'begin' }, tap(1), tap(2), { type: 'number', field: 'reps', value: 7 }, tap(3)], bench: Action[] = [{ type: 'next' }, tap(4), tap(5), { type: 'number', field: 'reps', value: 7 }, tap(6)];
  const all: Action[] = [...squats, ...bench, { type: 'next' }, tap(7), tap(8), { type: 'number', field: 'reps', value: 9 }, tap(9), { type: 'next' }];
  const resting = (s: State, share: number): State => (s.rest ? { ...s, rest: { ...s.rest, ends: now + s.rest.total * share } } : s);
  switch (name) {
    case 'set': return run({ type: 'begin' });
    case 'rest': return resting(run({ type: 'begin' }, tap(1)), 0.7);
    case 'edit': return resting(run({ type: 'begin' }, tap(1), { type: 'edit', set: 0 }), 0.5);
    case 'how': return run({ type: 'begin' }, { type: 'how' });
    case 'leave-out': return { ...run({ type: 'begin' }, tap(1), { type: 'end-rest' }, { type: 'ask', set: 2 }) };
    case 'next': return resting(run(...squats), 0.8);
    case 'bodyweight': return { ...run(...squats, ...bench, { type: 'next' }), rest: null };
    case 'in-progress': return resting(run({ type: 'begin' }, tap(1), tap(2), { type: 'home' }), 0.4);
    case 'review': return run(...all);
    case 'saved': return run(...all, { type: 'save' });
    default: return fresh();
  }
}
