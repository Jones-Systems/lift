// The first session while it is being done: pure rules for logging a set, asking how many more were left, and moving the
// next one. Nothing here starts by itself, and every step can be undone.
import { firstSession, stepKg, weightText, type Answers, type Move, type SetPlan } from './model';

/** How many more could have been done: none, one or two, three or more. */
export type Left = 0 | 1 | 2;
export type SetLog = Readonly<{ reps: number; kg: number | null; left: Left | null }>;
export type Workout = Readonly<{
  /** The session it belongs to, and its movements in order. */ of: string; ids: readonly string[];
  move: number; logs: readonly (readonly SetLog[])[]; next: SetPlan; since: number | null; /** When the last set was logged. */ rest: number | null; said: string | null; before: Workout | null;
  /** Finished by hand, once every set is logged. */ closed: boolean; /** What was done, kept as it was even when the plan changes later. */ did: readonly Move[];
}>;

const nameOf = (moves: readonly Move[]): string => moves.map((m) => `${m.id}:${m.sets.map((x) => `${x.reps}/${x.kg}`).join()}`).join(' ');
export function begin(a: Answers): Workout {
  const { moves } = firstSession(a);
  return { of: nameOf(moves), ids: moves.map((m) => m.id), move: 0, logs: moves.map(() => []), next: moves[0].sets[0], since: null, rest: null, said: null, before: null, closed: false, did: [] };
}
/** The session as it stands. When the plan has changed, every movement that is still in it keeps what was logged. */
export function current(a: Answers, w: Workout | null): Workout {
  const { moves } = firstSession(a); if (!w) return begin(a); if (w.closed || w.of === nameOf(moves)) return w;
  const logs = moves.map((m) => { const i = w.ids.indexOf(m.id); return i < 0 ? [] : w.logs[i].slice(0, m.sets.length); }), fresh: Workout = { ...begin(a), logs };
  return allDone(moves, fresh) ? { ...fresh, move: moves.length - 1 } : onward(moves, fresh);
}
export const close = (moves: readonly Move[], w: Workout): Workout => ({ ...w, closed: true, did: moves });
export const reopen = (w: Workout): Workout => ({ ...w, closed: false });
/** Whether the plan still holds the session that was done. */
export const unchanged = (a: Answers, w: Workout): boolean => w.of === nameOf(firstSession(a).moves);
export const setsLogged = (w: Workout): number => w.logs.reduce((n, l) => n + l.length, 0);
export const anyLogged = (w: Workout): boolean => w.logs.some((l) => l.length > 0);
export const moveDone = (m: Move, logs: readonly SetLog[]): boolean => logs.length >= m.sets.length;
export const allDone = (moves: readonly Move[], w: Workout): boolean => moves.every((m, i) => moveDone(m, w.logs[i]));

export const start = (w: Workout, now: number): Workout => ({ ...w, since: now, rest: null, said: null });
export const adjust = (w: Workout, next: Partial<SetPlan>): Workout => ({ ...w, next: { ...w.next, ...next } });

/** The next set before anyone has said how the last one felt: as planned, or at the weight they chose themselves. */
const following = (m: Move, i: number, done: SetPlan): SetPlan => { const planned = m.sets[Math.min(i + 1, m.sets.length - 1)]; return { reps: planned.reps, kg: done.kg === m.sets[i].kg ? planned.kg : done.kg }; };

export function log(moves: readonly Move[], w: Workout, now: number): Workout {
  const m = moves[w.move], i = w.logs[w.move].length, entry: SetLog = { ...w.next, left: null };
  return { ...w, logs: w.logs.map((l, k) => (k === w.move ? [...l, entry] : l)), next: following(m, i, w.next), since: null, rest: now, said: null, before: w };
}

export function answer(a: Answers, moves: readonly Move[], w: Workout, left: Left): Workout {
  const m = moves[w.move], logs = w.logs[w.move], i = logs.length - 1, done = logs[i], base = following(m, i, done), over = moveDone(m, logs);
  let next = base, said: string;
  if (left === 1) said = over ? 'Right where it should be. Next time starts from here.' : `Right where it should be. ${base.kg !== null && base.kg !== done.kg ? `The next set is ${weightText(a, base.kg, m.loaded)}, as planned.` : 'The next set stays as planned.'}`;
  else {
    const by = left === 2 ? 1 : -1, from = left === 2 ? base.kg : done.kg, kg = from === null ? null : stepKg(a, from, m.loaded, by), moved = kg !== null && from !== null && weightText(a, kg, m.loaded) !== weightText(a, from, m.loaded);
    next = moved ? { ...base, kg } : { ...base, reps: Math.max(4, base.reps + by * 2) };
    const how = moved ? (by > 0 ? `goes up to ${weightText(a, kg, m.loaded)}` : `comes down to ${weightText(a, kg, m.loaded)}`) : by > 0 ? 'has two more repetitions' : 'has two fewer repetitions';
    said = over ? (by > 0 ? 'Room to spare, so next time goes up a little.' : 'That was everything, so next time comes down a little.') : `${by > 0 ? 'Room to spare.' : 'That was everything.'} The next set ${how}.`;
  }
  return { ...w, next, said, logs: w.logs.map((l, k) => (k === w.move ? l.map((x, n) => (n === i ? { ...x, left } : x)) : l)) };
}

/** Takes the last set back, as it was before it was logged, with the clock at rest. */
export const undo = (w: Workout): Workout => (w.before ? { ...w.before, since: null } : w);
export function onward(moves: readonly Move[], w: Workout): Workout {
  const move = moves.findIndex((m, i) => !moveDone(m, w.logs[i]));
  return move < 0 ? w : { ...w, move, next: moves[move].sets[w.logs[move].length], since: null, rest: null, said: null };
}
