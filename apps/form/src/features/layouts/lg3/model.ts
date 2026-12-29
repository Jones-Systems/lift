// One short workout, shared by all ten versions: what is in it, where you are, what you logged, and what each tap changes.
// Invented sample data. Nothing is sent or kept.
import type { MoveId } from '../../../variants/d/moves';
import type { Phase } from './tokens';

/** A cue and the moment of the movement it is about, 0 to 1 through one rep. */
export type Cue = { say: string; more: string; at: number };
export type Move = { id: MoveId; name: string; sets: number; reps: number; side?: boolean; kg: number; step: number; setUp: string; cues: readonly Cue[]; last: { reps: number; kg: number }; other: MoveId };

const list: readonly Move[] = [
  { id: 'reverse-lunge', name: 'Reverse lunge', sets: 2, reps: 8, side: true, kg: 8, step: 1, last: { reps: 8, kg: 7 }, other: 'calf-raise', setUp: 'Stand tall, a weight in each hand.', cues: [
    { say: 'Front foot stays flat', more: 'Press through the whole foot, heel included.', at: 0.3 }, { say: 'Drop straight down', more: 'Lower between both feet, not forward.', at: 0.5 }, { say: 'Knee follows the toes', more: 'Let it point where your foot points.', at: 0.62 }] },
  { id: 'push-up', name: 'Push-up', sets: 2, reps: 8, kg: 0, step: 0, last: { reps: 7, kg: 0 }, other: 'lateral-raise', setUp: 'Hands on the floor, a little wider than your shoulders.', cues: [
    { say: 'One long line', more: 'Head, hips and heels stay together.', at: 0.1 }, { say: 'Elbows angle back', more: 'About halfway between your ribs and straight out.', at: 0.4 }, { say: 'Push the floor away', more: 'Finish with your arms long.', at: 0.8 }] },
  { id: 'biceps-curl', name: 'Biceps curl', sets: 2, reps: 10, kg: 6, step: 1, last: { reps: 10, kg: 5 }, other: 'lateral-raise', setUp: 'Stand tall, a weight in each hand.', cues: [
    { say: 'Elbows by your ribs', more: 'Only your forearms move.', at: 0.2 }, { say: 'Palms turn up', more: 'Turn them as the weights rise.', at: 0.42 }, { say: 'Lower slowly', more: 'Take longer going down than up.', at: 0.72 }] },
];
const others: readonly Move[] = [
  { id: 'calf-raise', name: 'Calf raise', sets: 2, reps: 12, kg: 6, step: 1, last: { reps: 12, kg: 6 }, other: 'reverse-lunge', setUp: 'Stand tall, feet under your hips.', cues: [
    { say: 'Rise over the big toe', more: 'Weight on the first two toes.', at: 0.3 }, { say: 'Pause at the top', more: 'One slow count.', at: 0.42 }, { say: 'Lower until your heels touch', more: 'All the way down each time.', at: 0.8 }] },
  { id: 'lateral-raise', name: 'Lateral raise', sets: 2, reps: 10, kg: 3, step: 1, last: { reps: 10, kg: 3 }, other: 'biceps-curl', setUp: 'Stand tall, a light weight in each hand.', cues: [
    { say: 'A little in front of you', more: 'Not straight out to the sides.', at: 0.2 }, { say: 'Stop at shoulder height', more: 'No higher.', at: 0.42 }, { say: 'Shoulders stay low', more: 'Keep them away from your ears.', at: 0.7 }] },
];
export const infoOf = (id: MoveId): Move => list.find((m) => m.id === id) ?? others.find((m) => m.id === id) ?? list[0];
export const WORKOUT = 'Legs and arms';

export type Entry = { move: MoveId; set: number; reps: number; kg: number };
export type Feel = 'easy' | 'right' | 'hard';
export type State = {
  phase: Phase; plan: readonly MoveId[]; /** One set of each instead of two. */ short: boolean; /** Which movement, which set, both from 0. */ m: number; set: number;
  reps: number; kg: number; /** Reps counted by tapping. */ count: number; log: readonly Entry[]; restLeft: number; restFull: number; seconds: number; paused: boolean; feel: Feel | null;
  /** What just changed, in words, with the state to go back to. */ note: string | null; before: State | null;
};
export const REST: Record<Feel, number> = { easy: 45, right: 60, hard: 90 };

export const setsOf = (s: State, m = s.m): number => (s.short ? 1 : infoOf(s.plan[m]).sets);
export const moveOf = (s: State, m = s.m): Move => infoOf(s.plan[m]);
export const totalSets = (s: State): number => s.plan.reduce((n, _, m) => n + setsOf(s, m), 0);
export const minutes = (s: State): number => (s.short ? 9 : 18);
export const logged = (s: State, m: number, set: number): Entry | undefined => s.log.find((e) => e.move === s.plan[m] && e.set === set);
/** Every set of the workout in order. */
export const steps = (s: State): { m: number; set: number }[] => s.plan.flatMap((_, m) => Array.from({ length: setsOf(s, m) }, (__, set) => ({ m, set })));
/** The set after this one, or null when the workout is over. Sets done in another order are passed over. */
export function nextOf(s: State): { m: number; set: number } | null {
  const all = steps(s), i = all.findIndex((x) => x.m === s.m && x.set === s.set), open = (x: { m: number; set: number }) => !logged(s, x.m, x.set) && !(x.m === s.m && x.set === s.set);
  return all.slice(i + 1).find(open) ?? all.find(open) ?? null;
}
export const load = (kg: number): string => (kg ? `${kg} kg each hand` : 'Bodyweight');
export const did = (e: { reps: number; kg: number }): string => (e.kg ? `${e.reps} × ${e.kg} kg` : `${e.reps} reps`);
export const clock = (n: number): string => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;
export const phaseWord = (s: State): string => (s.paused ? 'Paused' : { today: 'Today', ready: 'Get ready', work: 'Working', rest: 'Resting', done: 'Done' }[s.phase]);
/** What the rep and weight controls are changing now. */
export const shown = (s: State): { reps: number; kg: number } => { const e = s.phase === 'rest' ? s.log[s.log.length - 1] : undefined; return e ?? { reps: s.reps, kg: s.kg }; };

export type Action =
  | { type: 'begin' } | { type: 'go' } | { type: 'log' } | { type: 'skip' } | { type: 'undo' } | { type: 'keep' } | { type: 'finish' } | { type: 'again' } | { type: 'swap' } | { type: 'short' } | { type: 'count'; by: number }
  | { type: 'step'; what: 'reps' | 'kg'; by: 1 | -1 } | { type: 'time'; by: number } | { type: 'pause'; on: boolean } | { type: 'feel'; how: Feel } | { type: 'pick'; m: number } | { type: 'set'; reps: number; kg?: number } | { type: 'fix'; m: number; set: number; by: 1 | -1 } | { type: 'tick' };

const fresh: State = { phase: 'today', plan: list.map((m) => m.id), short: false, m: 0, set: 0, reps: 8, kg: 8, count: 0, log: [], restLeft: 0, restFull: 60, seconds: 0, paused: false, feel: null, note: null, before: null };
const at = (s: State, m: number, set: number): State => { const move = moveOf(s, m), same = [...s.log].reverse().find((e) => e.move === move.id); return { ...s, m, set, reps: move.reps, kg: same?.kg ?? move.kg, count: 0 }; };
const change = (s: State, next: State, note: string): State => ({ ...next, note, before: { ...s, before: null, note: null } });

export function reducer(s: State, a: Action): State {
  const move = moveOf(s);
  switch (a.type) {
    case 'begin': return s.phase === 'today' ? { ...at(s, 0, 0), phase: 'ready', note: null, before: null } : s;
    case 'go': return s.phase === 'ready' ? { ...s, phase: 'work', count: 0, note: null, before: null } : s;
    case 'log': {
      if (s.phase !== 'work') return s;
      const entry: Entry = { move: move.id, set: s.set, reps: s.reps, kg: s.kg }, log = [...s.log.filter((e) => !(e.move === entry.move && e.set === entry.set)), entry], over = !nextOf(s);
      return change(s, { ...s, log, phase: over ? 'done' : 'rest', restLeft: 60, restFull: 60, feel: null }, `Saved ${did(entry)}`);
    }
    case 'skip': {
      const next = s.phase === 'rest' ? nextOf(s) : null; if (!next) return s;
      // A new movement needs a moment to set up. Another set of the same one can start right away.
      return { ...at(s, next.m, next.set), phase: next.m === s.m ? 'work' : 'ready', note: null, before: null };
    }
    case 'undo': return s.before ?? s;
    case 'keep': return { ...s, note: null, before: null };
    case 'finish': return s.phase === 'done' || s.phase === 'today' ? s : change(s, { ...s, phase: 'done', paused: false }, 'Finished early');
    case 'again': return fresh;
    case 'swap': {
      if (s.log.some((e) => e.move === move.id)) return s;
      const to = infoOf(move.other), next = { ...s, plan: s.plan.map((id, i) => (i === s.m ? to.id : id)) };
      return s.plan.includes(to.id) ? s : change(s, at(next, s.m, 0), `Changed to ${to.name.toLowerCase()}`);
    }
    case 'short': return s.phase === 'today' ? { ...s, short: !s.short } : s;
    case 'count': return s.phase === 'work' ? { ...s, count: Math.max(0, s.count + a.by), reps: Math.max(1, s.count + a.by) } : s;
    case 'step': {
      const now = shown(s), next = a.what === 'reps' ? { reps: Math.min(30, Math.max(1, now.reps + a.by)), kg: now.kg } : { reps: now.reps, kg: move.step ? Math.min(40, Math.max(1, now.kg + a.by * move.step)) : 0 };
      return s.phase === 'rest' ? { ...s, log: s.log.map((e, i) => (i === s.log.length - 1 ? { ...e, ...next } : e)), note: `Now ${did(next)}` } : { ...s, ...next, count: a.what === 'reps' && s.count ? next.reps : s.count };
    }
    case 'set': { const next = { reps: Math.min(30, Math.max(1, a.reps)), kg: move.step ? a.kg ?? shown(s).kg : 0 }; return s.phase === 'rest' ? { ...s, log: s.log.map((e, i) => (i === s.log.length - 1 ? { ...e, ...next } : e)), note: `Now ${did(next)}` } : { ...s, ...next }; }
    case 'fix': return { ...s, log: s.log.map((e) => (e.move === s.plan[a.m] && e.set === a.set ? { ...e, reps: Math.min(30, Math.max(1, e.reps + a.by)) } : e)) };
    case 'time': return s.phase === 'rest' ? { ...s, restLeft: Math.max(5, s.restLeft + a.by), restFull: Math.max(s.restFull, s.restLeft + a.by) } : s;
    case 'feel': return s.phase === 'rest' ? { ...s, feel: a.how, restLeft: Math.max(5, s.restLeft + REST[a.how] - s.restFull), restFull: REST[a.how] } : s;
    case 'pick': { const open = Array.from({ length: setsOf(s, a.m) }, (_, i) => i).find((i) => !logged(s, a.m, i)); return open === undefined || s.phase === 'today' || s.phase === 'done' ? s : { ...at(s, a.m, open), phase: 'ready', note: null, before: null }; }
    case 'pause': return s.phase === 'today' || s.phase === 'done' ? s : { ...s, paused: a.on };
    case 'tick': {
      if (s.paused || s.phase === 'today' || s.phase === 'done') return s;
      const on = { ...s, seconds: s.seconds + 1 }; if (s.phase !== 'rest') return on;
      if (s.restLeft > 1) return { ...on, restLeft: s.restLeft - 1 };
      const next = nextOf(s); return next ? { ...at(on, next.m, next.set), phase: 'ready', restLeft: 0, note: null, before: null } : on;
    }
  }
}

export const LAUNCHES = ['today', 'ready', 'work', 'rest', 'rest-new', 'done', 'paused'] as const;
/** Opens a version part of the way in, for `&state=`. */
export function launch(name: string | null | undefined): State {
  const run = (...actions: Action[]) => actions.reduce(reducer, fresh), first: Action[] = [{ type: 'begin' }, { type: 'go' }], set: Action[] = [{ type: 'log' }, { type: 'skip' }, { type: 'go' }];
  const later = (s: State, seconds: number): State => ({ ...s, seconds });
  switch (name) {
    case 'ready': return later(run({ type: 'begin' }), 12);
    case 'work': return later(run(...first), 48);
    case 'paused': return later(run(...first, { type: 'pause', on: true }), 48);
    case 'rest': return { ...later(run(...first, { type: 'log' }), 96), restLeft: 47 };
    case 'rest-new': return { ...later(run(...first, ...set, { type: 'log' }), 210), restLeft: 41 };
    case 'done': return later(run(...first, ...set, ...set, ...set, ...set, ...set, { type: 'log' }), 1060);
    default: return fresh;
  }
}
