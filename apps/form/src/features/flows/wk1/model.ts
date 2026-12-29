// The rules of this flow, with no screen in them. The movement opens large for the first set of a movement and hands over to
// the cues after two full reps; every later set opens on the cues.
import { INTRO_REPS, KG_STEP, MAX_KG, MAX_REPS, PLAN } from './plan';

export type Place = Readonly<{ move: number; set: number }>;
export type Draft = Readonly<{ reps: number; kg: number | null }>;
export type Logged = Place & Draft;
export type State = Readonly<{
  phase: 'set' | 'rest' | 'done';
  /** The set being done, or the one a rest leads to. */ at: Place;
  /** What fills the middle: the movement itself, or the words. */ view: 'movement' | 'words';
  /** The movement is playing its two reps and will step aside by itself. */ intro: boolean;
  /** Full reps shown so far in the introduction. */ seen: number;
  /** The person chose to play or hold the movement. Null follows the usual rule. */ playing: boolean | null;
  /** The cue that is open, with its moment held in the small view. */ cue: number | null;
  logged: readonly Logged[]; draft: Draft;
  /** A logged set that is being corrected, and the numbers to come back to. */ fixing: (Place & { back: Draft }) | null;
  restEndsAt: number | null; /** When the workout was interrupted, or null. */ leftAt: number | null;
  /** What just changed, with the way back. */ undo: Readonly<{ kind: 'log' | 'fix'; was: State; place: Place }> | null;
}>;
export type Action =
  | { type: 'rep-shown'; reps: number } | { type: 'show-cues' } | { type: 'show-movement' } | { type: 'took-over' } | { type: 'play'; on: boolean } | { type: 'cue'; index: number }
  | { type: 'step'; field: 'reps' | 'kg'; by: 1 | -1 } | { type: 'log'; now: number } | { type: 'start-set' } | { type: 'more-rest'; seconds: number; now: number }
  | { type: 'fix'; place: Place } | { type: 'save-fix' } | { type: 'cancel-fix' } | { type: 'undo' } | { type: 'undo-gone' }
  | { type: 'leave'; now: number } | { type: 'stay'; now: number } | { type: 'finish' } | { type: 'reopen' } | { type: 'restart' };

const planned = (move: number): Draft => ({ reps: PLAN[move].reps, kg: PLAN[move].kg });
const same = (a: Place, b: Place) => a.move === b.move && a.set === b.set;
export const loggedAt = (s: State, place: Place): Logged | undefined => s.logged.find((l) => same(l, place));

const fresh = (): State => ({ phase: 'set', at: { move: 0, set: 1 }, view: 'movement', intro: true, seen: 0, playing: null, cue: null, logged: [], draft: planned(0), fixing: null, restEndsAt: null, leftAt: null, undo: null });
const words = { view: 'words', intro: false, playing: null } as const;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const restLeft = (s: State, now: number): number => (s.restEndsAt === null ? 0 : Math.max(0, Math.ceil((s.restEndsAt - (s.leftAt ?? now)) / 1000)));

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'rep-shown': {
      if (!s.intro || s.view !== 'movement' || s.phase !== 'set') return s;
      return a.reps >= INTRO_REPS ? { ...s, ...words, seen: a.reps } : a.reps === s.seen ? s : { ...s, seen: a.reps };
    }
    case 'show-cues': return s.view === 'words' ? s : { ...s, ...words };
    case 'show-movement': return s.view === 'movement' ? s : { ...s, view: 'movement', intro: false, playing: null, cue: null };
    // Someone who holds or turns the movement is looking at it, so it no longer steps aside by itself.
    case 'took-over': return s.intro ? { ...s, intro: false } : s;
    case 'play': return { ...s, playing: a.on, intro: a.on && s.intro };
    case 'cue': return s.view === 'words' && s.phase === 'set' ? { ...s, cue: s.cue === a.index ? null : a.index } : s;
    case 'step': {
      if (a.field === 'reps') return { ...s, draft: { ...s.draft, reps: clamp(s.draft.reps + a.by, 0, MAX_REPS) } };
      return s.draft.kg === null ? s : { ...s, draft: { ...s.draft, kg: clamp(s.draft.kg + a.by * KG_STEP, 0, MAX_KG) } };
    }
    case 'log': {
      if (s.phase !== 'set' || s.fixing) return s;
      const { at } = s, move = PLAN[at.move], undo = { kind: 'log', was: { ...s, ...words, undo: null }, place: at } as const;
      const base: State = { ...s, ...words, cue: null, logged: [...s.logged, { ...at, ...s.draft }], undo }, last = at.set === move.sets;
      if (last && at.move === PLAN.length - 1) return { ...base, phase: 'done' };
      const next = last ? { move: at.move + 1, set: 1 } : { move: at.move, set: at.set + 1 };
      return { ...base, phase: 'rest', at: next, draft: last ? planned(next.move) : { reps: move.reps, kg: s.draft.kg }, restEndsAt: a.now + move.rest * 1000 };
    }
    case 'start-set': {
      if (s.phase !== 'rest' || s.fixing) return s;
      const next: State = { ...s, ...words, phase: 'set', cue: null, restEndsAt: null, undo: null };
      return s.at.set === 1 ? { ...next, view: 'movement', intro: true, seen: 0 } : next;
    }
    case 'more-rest': return s.phase === 'rest' ? { ...s, restEndsAt: Math.max(s.restEndsAt ?? 0, a.now) + a.seconds * 1000 } : s;
    case 'fix': {
      const was = loggedAt(s, a.place); if (!was) return s;
      return { ...s, fixing: { ...a.place, back: s.fixing?.back ?? s.draft }, draft: { reps: was.reps, kg: was.kg }, undo: s.undo?.kind === 'fix' ? null : s.undo };
    }
    case 'cancel-fix': return s.fixing ? { ...s, draft: s.fixing.back, fixing: null } : s;
    case 'save-fix': {
      if (!s.fixing) return s;
      const { back, move, set } = s.fixing, place = { move, set }, was: State = { ...s, draft: back, fixing: null, undo: null };
      return { ...was, logged: s.logged.map((l) => (same(l, place) ? { ...place, ...s.draft } : l)), undo: { kind: 'fix', was, place } };
    }
    case 'undo': {
      if (!s.undo) return s;
      // Undoing a corrected number puts the number back and leaves the rest of the screen alone.
      if (s.undo.kind === 'fix') return { ...s, logged: s.undo.was.logged, undo: null };
      return { ...s.undo.was, fixing: null };
    }
    case 'undo-gone': return s.undo?.kind === 'fix' ? { ...s, undo: null } : s;
    case 'leave': return s.phase === 'done' || s.leftAt !== null ? s : { ...s, leftAt: a.now };
    case 'stay': return s.leftAt === null ? s : { ...s, leftAt: null, restEndsAt: s.restEndsAt === null ? null : s.restEndsAt + (a.now - s.leftAt) };
    // Finishing early keeps the interruption, so going back lands on the same set.
    case 'finish': return { ...s, phase: 'done', undo: { kind: 'log', was: { ...s, ...words }, place: s.at } };
    case 'reopen': return s.phase === 'done' && s.undo ? s.undo.was : s;
    case 'restart': return fresh();
  }
}

/** Every main state, opened by name from the address. */
export const STATES = ['watch', 'cues', 'cue-open', 'large', 'rest', 'later-set', 'next-movement', 'fix', 'paused', 'finished'] as const;
export function openState(name: string | null | undefined, now: number): State {
  const go = (s: State, ...actions: Action[]) => actions.reduce(reduce, s), start = fresh(), cues = go(start, { type: 'show-cues' });
  const set = (s: State): State => go(s, { type: 'show-cues' }, { type: 'log', now }, { type: 'start-set' });
  switch (name) {
    case 'cues': return cues;
    case 'cue-open': return go(cues, { type: 'cue', index: 1 });
    case 'large': return go(cues, { type: 'show-movement' });
    case 'rest': return go(cues, { type: 'log', now });
    case 'later-set': return set(cues);
    case 'next-movement': return set(set(set(cues)));
    case 'fix': return go(set(cues), { type: 'fix', place: { move: 0, set: 1 } });
    case 'paused': return go(set(cues), { type: 'leave', now });
    case 'finished': { let s: State = cues; while (s.phase !== 'done') s = s.phase === 'rest' ? go(s, { type: 'start-set' }) : go(s, { type: 'show-cues' }, { type: 'log', now }); return s; }
    default: return start;
  }
}
/** What the screen that shows now is called. */
export function screenName(s: State): string {
  if (s.phase === 'done') return 'Finished';
  if (s.leftAt !== null) return 'Paused';
  if (s.fixing) return 'Change a logged set';
  if (s.view === 'movement') return s.intro ? 'Watch the movement' : 'Movement, large';
  return s.phase === 'rest' ? 'Rest' : s.cue === null ? 'Cues' : 'Cue, opened';
}
