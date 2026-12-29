// "How long have you got?": the plan for each length of time, what a change does to the minutes, and the workout that
// follows. Pure functions and one reducer, so every state can be opened directly and tested without a screen.
import type { MoveId } from '../../../variants/d/moves';

export type Minutes = 5 | 15 | 30 | 45;
export const TIMES: readonly Minutes[] = [5, 15, 30, 45];
export const FULL: Minutes = 45;

export type RowId = 'squat' | 'press' | 'row' | 'lunge' | 'calf';
export type OptionId = RowId | 'pushup' | 'lunge-free';
export type Option = {
  move: MoveId; name: string; reps: number; each?: boolean; /** Null means bodyweight. */ kg: number | null; pair?: boolean;
  /** Minutes to get ready, and minutes for one set with its rest. */ setup: number; per: number; needs: readonly string[]; step: number;
};
export const OPTIONS: Record<OptionId, Option> = {
  squat: { move: 'back-squat', name: 'Back squat', reps: 8, kg: 40, setup: 2, per: 3, needs: ['a rack', 'a barbell'], step: 2.5 },
  press: { move: 'bench-press', name: 'Bench press', reps: 8, kg: 30, setup: 1, per: 3, needs: ['a barbell', 'a bench'], step: 2.5 },
  pushup: { move: 'push-up', name: 'Push-up', reps: 8, kg: null, setup: 0, per: 2, needs: [], step: 0 },
  row: { move: 'bent-over-row', name: 'Bent-over row', reps: 10, kg: 25, setup: 1, per: 2, needs: ['a barbell'], step: 2.5 },
  lunge: { move: 'reverse-lunge', name: 'Reverse lunge', reps: 8, each: true, kg: 6, pair: true, setup: 0, per: 3, needs: ['dumbbells'], step: 1 },
  'lunge-free': { move: 'reverse-lunge', name: 'Reverse lunge', reps: 8, each: true, kg: null, setup: 0, per: 3, needs: [], step: 0 },
  calf: { move: 'calf-raise', name: 'Calf raise', reps: 12, kg: 8, pair: true, setup: 0, per: 2, needs: ['dumbbells'], step: 1 },
};
/** The other way to do a row, offered both ways round. */
export const SWAP: Partial<Record<OptionId, OptionId>> = { press: 'pushup', pushup: 'press', lunge: 'lunge-free', 'lunge-free': 'lunge' };
export const PLANNED: Record<RowId, number> = { squat: 3, press: 3, row: 3, lunge: 2, calf: 3 };

/** One movement of today, always in the same place in the list. No sets means it is left out. */
export type Line = { row: RowId; option: OptionId; sets: number };
export type Plan = readonly Line[];
const plan = (squat: number, press: number, row: number, lunge: number, calf: number, pressAs: OptionId = 'press', lungeAs: OptionId = 'lunge'): Plan =>
  [{ row: 'squat', option: 'squat', sets: squat }, { row: 'press', option: pressAs, sets: press }, { row: 'row', option: 'row', sets: row }, { row: 'lunge', option: lungeAs, sets: lunge }, { row: 'calf', option: 'calf', sets: calf }];
/** The most useful work comes first, so less time takes from the end. The two short ones avoid equipment that takes time to set up. */
export const SUGGESTED: Record<Minutes, Plan> = { 45: plan(3, 3, 3, 2, 3), 30: plan(3, 3, 2, 0, 0), 15: plan(2, 2, 0, 0, 0, 'pushup'), 5: plan(0, 1, 0, 1, 0, 'pushup', 'lunge-free') };

export const kept = (p: Plan): Plan => p.filter((l) => l.sets > 0);
export const optionOf = (l: Line): Option => OPTIONS[l.option];
export const usesBar = (p: Plan): boolean => kept(p).some((l) => optionOf(l).needs.includes('a barbell'));
export function warmUp(p: Plan, time: Minutes): number { return !kept(p).length ? 0 : time === 45 ? 5 : time === 30 ? 4 : time === 15 ? 3 : usesBar(p) ? 3 : 0; }
export const lineMinutes = (l: Line, done = 0): number => { const o = optionOf(l), left = l.sets - done; return left > 0 ? left * o.per + (done ? 0 : o.setup) : 0; };
export const total = (p: Plan, time: Minutes): number => warmUp(p, time) + p.reduce((n, l) => n + lineMinutes(l), 0);

/** Minutes past the time you have. One minute is within "about", and not worth losing a set for. */
export const minutesOver = (p: Plan, time: Minutes): number => { const n = total(p, time) - time; return n > 1 ? n : 0; };

export type Done = Partial<Record<RowId, number>>;
export const workLeft = (p: Plan, done: Done = {}): number => p.reduce((n, l) => n + lineMinutes(l, done[l.row]), 0);
/** Takes sets away until the work fits: first from whatever has most, the later movement before the earlier one. `keep` is touched last. */
export function trim(p: Plan, limit: number, keep: RowId | null, done: Done = {}): Plan {
  let lines = p.map((l) => ({ ...l }));
  const left = (l: Line) => l.sets - (done[l.row] ?? 0);
  while (workLeft(lines, done) > limit) {
    let pool = lines.filter((l) => l.row !== keep && left(l) > 0);
    if (!pool.length) pool = lines.filter((l) => left(l) > 1);
    if (!pool.length) break;
    const most = Math.max(...pool.map(left)), pick = pool.filter((l) => left(l) === most).pop()!;
    lines = lines.map((l) => (l === pick ? { ...l, sets: l.sets - 1 } : l));
  }
  return lines;
}
export const same = (a: Plan, b: Plan): boolean => a.every((l, i) => l.sets === b[i].sets && l.option === b[i].option);

/* ---------------- words ---------------- */

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five'];
export const count = (n: number, one: string, many = `${one}s`): string => `${NUMBER[n] ?? n} ${n === 1 ? one : many}`;
export const upper = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const listOf = (words: readonly string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
export const loadWords = (o: Option, kg = o.kg): string => (kg === null ? 'bodyweight' : o.pair ? `${kg} kg dumbbells` : `${kg} kg`);
export const setWords = (l: Line): string => { const full = PLANNED[l.row]; return l.sets < full ? `${l.sets} of ${full} sets` : `${l.sets} ${l.sets === 1 ? 'set' : 'sets'}`; };
export const repWords = (o: Option): string => `${o.reps} ${o.each ? 'a side' : 'reps'}${o.kg === null || o.pair ? ',' : ' at'} ${loadWords(o)}`;
export const needs = (p: Plan): string[] => [...new Set(kept(p).flatMap((l) => optionOf(l).needs))];
export function clock(at: number): string { const t = new Date(at), h = t.getHours() % 12 || 12; return `${h}:${String(t.getMinutes()).padStart(2, '0')}`; }

/* ---------------- the flow ---------------- */

export type Logged = { row: RowId; option: OptionId; reps: number; kg: number | null };
export type Session = {
  plan: Plan; time: Minutes; startedAt: number; warm: number; warmed: boolean; logged: readonly Logged[]; draft: { reps: number; kg: number | null }; restEnds: number | null;
  /** "Less time now" is open, with the length being tried. */ asking: boolean; trying: number | null; /** The plan before the last shortening, for Undo. */ before: Plan | null;
};
export type Screen = 'today' | 'check' | 'workout' | 'done';
/** What the last change touched, and how to take it back. */
export type Note = { rows: readonly RowId[]; kind: 'out' | 'in' | 'swap' | 'fit' | 'reset'; before: Plan };
export type State = { screen: Screen; time: Minutes; plans: Record<Minutes, Plan>; open: RowId | null; last: RowId | null; note: Note | null; session: Session | null; finishedAt: number | null };

export const START: State = { screen: 'today', time: FULL, plans: SUGGESTED, open: null, last: null, note: null, session: null, finishedAt: null };

export type Action =
  | { type: 'time'; time: Minutes } | { type: 'open'; row: RowId } | { type: 'sets'; row: RowId; by: 1 | -1 } | { type: 'out' | 'in' | 'swap'; row: RowId } | { type: 'fit' | 'undo' | 'reset' }
  | { type: 'check' | 'back' | 'pause' | 'resume' | 'warmed' | 'ask' | 'keep' | 'use' | 'undo-shorter' | 'restart' } | { type: 'start' | 'log' | 'finish'; now: number }
  | { type: 'draft'; field: 'reps' | 'kg'; by: 1 | -1 } | { type: 'undo-set' } | { type: 'try'; minutes: number };

export const planOf = (s: State): Plan => s.plans[s.time];
export const totalOf = (s: State): number => total(planOf(s), s.time);
export function doneCount(s: Session): Done { const n: Done = {}; for (const l of s.logged) n[l.row] = (n[l.row] ?? 0) + 1; return n; }
/** The movement whose sets are not all done yet, in order. Null once everything is. */
export const current = (s: Session): Line | null => { const n = doneCount(s); return s.plan.find((l) => l.sets > (n[l.row] ?? 0)) ?? null; };
export const nextAfter = (s: Session): Line | null => { const n = doneCount(s), now = current(s); return s.plan.find((l) => l !== now && l.sets > (n[l.row] ?? 0)) ?? null; };
export const minutesLeft = (s: Session): number => (s.warmed ? 0 : s.warm) + workLeft(s.plan, doneCount(s));
export const shorter = (s: Session, minutes: number): Plan => trim(s.plan, Math.max(0, minutes - (s.warmed ? 0 : s.warm)), current(s)?.row ?? null, doneCount(s));
const draftFor = (l: Line | null, last?: Logged) => { const o = l ? optionOf(l) : null; return { reps: o?.reps ?? 0, kg: last && l && last.row === l.row ? last.kg : o?.kg ?? null }; };

export const REST_MS = 90_000;
const edit = (s: State, next: Plan, note: Note | null, last: RowId | null): State => ({ ...s, plans: { ...s.plans, [s.time]: next }, note, last });
const change = (p: Plan, row: RowId, to: Partial<Line>): Plan => p.map((l) => (l.row === row ? { ...l, ...to } : l));
const inSession = (s: State, to: Partial<Session>): State => (s.session ? { ...s, session: { ...s.session, ...to } } : s);

export function reducer(s: State, a: Action): State {
  const p = planOf(s), w = s.session;
  switch (a.type) {
    // Each length keeps its own changes, so trying another one loses nothing.
    case 'time': return a.time === s.time ? s : { ...s, time: a.time, note: null, last: null, open: s.open && s.plans[a.time].some((l) => l.row === s.open && l.sets) ? s.open : null };
    case 'open': return { ...s, open: s.open === a.row ? null : a.row };
    case 'sets': { const l = p.find((x) => x.row === a.row)!, sets = Math.min(5, Math.max(1, l.sets + a.by)); return sets === l.sets ? s : edit(s, change(p, a.row, { sets }), null, a.row); }
    case 'out': return { ...edit(s, change(p, a.row, { sets: 0 }), { rows: [a.row], kind: 'out', before: p }, null), open: null };
    case 'in': return edit(s, change(p, a.row, { sets: s.time <= 5 ? 1 : 2 }), { rows: [a.row], kind: 'in', before: p }, a.row);
    case 'swap': { const l = p.find((x) => x.row === a.row)!, to = SWAP[l.option]; return to ? edit(s, change(p, a.row, { option: to }), { rows: [a.row], kind: 'swap', before: p }, a.row) : s; }
    case 'fit': { const next = trim(p, s.time - warmUp(p, s.time), s.last), rows = next.filter((l, i) => l.sets !== p[i].sets).map((l) => l.row); return { ...edit(s, next, { rows, kind: 'fit', before: p }, s.last), open: s.open && rows.includes(s.open) ? null : s.open }; }
    case 'undo': return s.note ? edit(s, s.note.before, null, null) : s;
    case 'reset': return { ...edit(s, SUGGESTED[s.time], { rows: [], kind: 'reset', before: p }, null), open: null };
    case 'check': return kept(p).length ? { ...s, screen: 'check', open: null } : s;
    case 'back': return { ...s, screen: 'today' };
    case 'start': return { ...s, screen: 'workout', note: null, finishedAt: null, session: { plan: p, time: s.time, startedAt: a.now, warm: warmUp(p, s.time), warmed: warmUp(p, s.time) === 0, logged: [], draft: draftFor(kept(p)[0]), restEnds: null, asking: false, trying: null, before: null } };
    case 'warmed': return inSession(s, { warmed: true });
    case 'pause': return { ...inSession(s, { asking: false, trying: null }), screen: 'today' };
    case 'resume': return { ...s, screen: 'workout' };
    case 'draft': { if (!w) return s; const l = current(w); if (!l) return s; const o = optionOf(l); return inSession(s, { draft: a.field === 'reps' ? { ...w.draft, reps: Math.max(1, w.draft.reps + a.by) } : { ...w.draft, kg: w.draft.kg === null ? null : Math.max(o.step, w.draft.kg + a.by * o.step) } }); }
    case 'log': {
      if (!w || !w.warmed) return s; const l = current(w); if (!l) return s;
      const entry: Logged = { row: l.row, option: l.option, ...w.draft }, next: Session = { ...w, logged: [...w.logged, entry], before: null }, then = current(next);
      return then ? { ...s, session: { ...next, draft: draftFor(then, entry), restEnds: a.now + REST_MS } } : { ...s, session: { ...next, restEnds: null }, screen: 'done', finishedAt: a.now };
    }
    case 'undo-set': { if (!w?.logged.length) return s; const last = w.logged[w.logged.length - 1]; return { ...inSession(s, { logged: w.logged.slice(0, -1), draft: { reps: last.reps, kg: last.kg }, restEnds: null }), screen: 'workout', finishedAt: null }; }
    case 'ask': return { ...inSession(s, { asking: true, trying: null }), screen: 'workout' };
    case 'try': return inSession(s, { trying: a.minutes });
    case 'keep': return inSession(s, { asking: false, trying: null });
    case 'use': return w && w.trying !== null ? inSession(s, { plan: shorter(w, w.trying), before: w.plan, asking: false, trying: null }) : s;
    case 'undo-shorter': return w?.before ? inSession(s, { plan: w.before, before: null }) : s;
    case 'finish': return w ? { ...s, screen: 'done', finishedAt: a.now } : s;
    case 'restart': return { ...START };
    default: return s;
  }
}

/** The states the preview can open directly. */
export const STATES = ['today', 'thirty', 'fifteen', 'five', 'detail', 'added', 'fitted', 'check', 'workout', 'resting', 'less-time', 'paused', 'done'] as const;
export type StateName = (typeof STATES)[number];
export function stateFor(name: string | null | undefined, now: number): State {
  const run = (...actions: Action[]) => actions.reduce(reducer, START), going: Action[] = [{ type: 'time', time: 30 }, { type: 'check' }, { type: 'start', now: now - 9 * 60_000 }, { type: 'warmed' }];
  switch (name) {
    case 'thirty': return run({ type: 'time', time: 30 });
    case 'fifteen': return run({ type: 'time', time: 15 });
    case 'five': return run({ type: 'time', time: 5 });
    case 'detail': return run({ type: 'time', time: 30 }, { type: 'open', row: 'squat' });
    case 'added': return run({ type: 'time', time: 30 }, { type: 'in', row: 'lunge' });
    case 'fitted': return run({ type: 'time', time: 30 }, { type: 'in', row: 'lunge' }, { type: 'fit' });
    case 'check': return run({ type: 'time', time: 30 }, { type: 'check' });
    case 'warm-up': return run(...going.slice(0, 2), { type: 'start', now });
    case 'workout': return run(...going);
    case 'resting': return run(...going, { type: 'log', now });
    case 'less-time': return run(...going, { type: 'log', now }, { type: 'ask' }, { type: 'try', minutes: 10 });
    case 'paused': return run(...going, { type: 'log', now }, { type: 'pause' });
    case 'done': { let s = run(...going); while (s.screen === 'workout') s = reducer(s, { type: 'log', now: now + 20 * 60_000 }); return s; }
    default: return START;
  }
}
/** The name of what is on screen, for a page that frames the preview. */
export function screenName(s: State): string {
  if (s.screen === 'check') return 'Check before starting';
  if (s.screen === 'done') return 'Done';
  if (s.screen === 'workout') return s.session?.asking ? 'Less time now' : s.session?.warmed ? 'Workout' : 'Warm-up';
  if (s.session) return 'Today, workout paused';
  return s.open ? 'Today, one movement open' : `Today, ${s.time === FULL ? 'full session' : `${s.time} minutes`}`;
}
