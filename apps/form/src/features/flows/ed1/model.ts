// Swapping one exercise for another, without any drawing: why, what fits, for how long, and the way back.
import { compareMuscles, list, MOVES, moveOf, type Move, type Sore } from './moves';

export type Reason = { kind: 'taken' } | { kind: 'dislike' } | { kind: 'only'; have: 'dumbbells' | 'nothing' } | { kind: 'sore'; where: Sore };
export type Span = 'today' | 'always';
export type Done = { move: string; reps: number; lb: number | null };
/** What a swap replaced, so it can be put back. */
export type Was = { move: string; plan: string };
/** One place in the workout: `move` is there today, `plan` is there next time. */
export type Slot = { move: string; plan: string; undo: Was[]; skipped: boolean; sets: (Done | null)[]; reps: number; lb: number | null };
export type Mode = 'exercise' | 'why' | 'choose' | 'list';
export type State = { mode: Mode; slots: Slot[]; at: number; /** The set being entered. */ set: number; reason: Reason | null; pick: string | null; finished: boolean };

export const PLAN = ['back-squat', 'bench-press', 'bent-over-row'] as const;
export const TODAY = 'Tuesday', NEXT = 'Friday', DAYS = 'Tuesdays and Fridays';
export const MOST = 3;

const draftOf = (m: Move) => ({ reps: m.reps, lb: m.weight ? m.weight.lb : null });
const freshSlot = (id: string): Slot => ({ move: id, plan: id, undo: [], skipped: false, sets: Array.from({ length: moveOf(id).sets }, () => null), ...draftOf(moveOf(id)) });
export const start = (): State => ({ mode: 'exercise', slots: PLAN.map(freshSlot), at: 0, set: 0, reason: null, pick: null, finished: false });

export const slotOf = (s: State): Slot => s.slots[s.at];
export const nextSet = (slot: Slot): number => { const i = slot.sets.indexOf(null); return i < 0 ? slot.sets.length - 1 : i; };
export const setsLeft = (slot: Slot): number => slot.sets.filter((x) => !x).length;
export const slotDone = (slot: Slot): boolean => slot.skipped || setsLeft(slot) === 0;

export function reasonText(m: Move, r: Reason): string {
  if (r.kind === 'taken') return m.busy ?? 'It’s taken';
  if (r.kind === 'dislike') return 'I don’t like it';
  if (r.kind === 'only') return r.have === 'nothing' ? 'I have no equipment' : 'I only have dumbbells';
  return `My ${r.where} is sore`;
}
/** Which way the answer most likely goes. Both stay on screen; this only decides which one stands out. */
export const usualSpan = (r: Reason | null): Span => (r?.kind === 'dislike' ? 'always' : 'today');

function fits(from: Move, to: Move, r: Reason): boolean {
  if (r.kind === 'taken') return !to.needs.includes(from.needs[0]);
  if (r.kind === 'dislike') return to.pattern !== from.pattern;
  if (r.kind === 'only') return to.needs.every((k) => r.have === 'dumbbells' && k === 'dumbbells');
  return !to.loads.includes(r.where) && !!to.spares?.[r.where];
}
/** Up to three replacements that share main muscles, one of each kind of movement: closest first, or for a sore part, easiest on it first, as listed. */
export function matches(from: Move, r: Reason, alreadyIn: readonly string[]): Move[] {
  const taken = new Set(alreadyIn.map((id) => moveOf(id).pattern)); taken.delete(from.pattern);
  const score = (m: Move) => { const c = compareMuscles(from, m); return c.same.length * 2 - c.leaves.length * 3 - c.adds.length + (m.pattern === from.pattern ? 1 : 0) + (m.weight ? 0.5 : 0); };
  const seen = new Set<string>();
  return MOVES.filter((m) => m.id !== from.id && !taken.has(m.pattern) && compareMuscles(from, m).same.length > 0 && fits(from, m, r))
    .map((m) => [m, r.kind === 'sore' ? 0 : score(m)] as const).sort((a, b) => b[1] - a[1]).map(([m]) => m)
    .filter((m) => !seen.has(m.pattern) && !!seen.add(m.pattern)).slice(0, MOST);
}
export const optionsNow = (s: State): Move[] => (s.reason ? matches(moveOf(slotOf(s).move), s.reason, s.slots.map((x) => x.move)) : []);

export function weightText(m: Move, lb: number | null): string { return lb === null || !m.weight ? 'bodyweight' : `${lb} lb${m.weight.each ? ' each' : ''}`; }
/** What is different, in the order it matters: the muscles, then why it fits or what it takes, then the sets that are left. */
export function changes(from: Move, to: Move, r: Reason | null, left: number): { muscles: string; fit: string; sets: string } {
  const c = compareMuscles(from, to);
  const muscles = !c.adds.length && !c.leaves.length ? `Same muscles: ${list(c.same)}.`
    : [`Still works ${list(c.same)}.`, c.adds.length ? `Adds ${list(c.adds)}.` : '', c.leaves.length ? `Leaves out ${list(c.leaves)}.` : ''].filter(Boolean).join(' ');
  const without = from.needs.find((k) => (k === 'rack' || k === 'bench') && !to.needs.includes(k));
  const fit = r?.kind === 'sore' && to.spares?.[r.where] ? to.spares[r.where]! : `${to.kit}${without && to.needs.length ? `, no ${without}` : ''}.`;
  const part = left < from.sets ? `For the ${left === 1 ? 'last set' : `${left} sets left`}: ` : '', reps = `${to.reps} reps${to.eachLeg ? ' each leg' : ''}${to.reps === from.reps ? '' : ` instead of ${from.reps}`}`;
  const sets = `${part}${reps}, ${weightText(to, to.weight?.lb ?? null)}${to.last ? `, as on ${to.last}` : ''}.`;
  return { muscles, fit, sets };
}

export type Action =
  | { type: 'why' } | { type: 'reason'; reason: Reason } | { type: 'pick'; id: string } | { type: 'back' } | { type: 'keep' }
  | { type: 'swap'; span: Span } | { type: 'undo'; at?: number } | { type: 'span'; span: Span; at?: number } | { type: 'skip' } | { type: 'unskip'; at?: number }
  | { type: 'reps' | 'weight'; by: 1 | -1 } | { type: 'log' } | { type: 'set'; set: number } | { type: 'go'; at: number } | { type: 'list' } | { type: 'close' } | { type: 'again' };

const put = (s: State, at: number, slot: Slot): State => ({ ...s, slots: s.slots.map((x, i) => (i === at ? slot : x)) });
const enter = (s: State, at: number): State => ({ ...s, at, set: nextSet(s.slots[at]), mode: 'exercise', reason: null, pick: null });
/** Puts another movement in the sets that are left. Logged sets stay what they were. */
function place(slot: Slot, to: string): Slot {
  const m = moveOf(to), kept = slot.sets.filter((x) => x !== null), total = Math.max(kept.length + (setsLeft(slot) ? 1 : 0), slot.sets.length);
  return { ...slot, move: to, sets: Array.from({ length: total }, (_, i) => kept[i] ?? null), ...draftOf(m) };
}

export function reduce(s: State, a: Action): State {
  const slot = slotOf(s);
  switch (a.type) {
    case 'why': return setsLeft(slot) ? { ...s, mode: 'why', pick: null } : s;
    case 'reason': { const next = { ...s, reason: a.reason, mode: 'choose' as const }; return { ...next, pick: optionsNow(next)[0]?.id ?? null }; }
    case 'pick': return s.mode === 'choose' && optionsNow(s).some((m) => m.id === a.id) ? { ...s, pick: a.id } : s;
    case 'back': return s.mode === 'choose' ? { ...s, mode: 'why', pick: null } : enter(s, s.at);
    case 'keep': return enter(s, s.at);
    case 'swap': {
      if (s.mode !== 'choose' || !s.pick) return s;
      const swapped = place({ ...slot, skipped: false, plan: a.span === 'always' ? s.pick : slot.plan, undo: [...slot.undo, { move: slot.move, plan: slot.plan }] }, s.pick);
      return enter(put(s, s.at, swapped), s.at);
    }
    case 'undo': {
      const at = a.at ?? s.at, was = s.slots[at], last = was.undo[was.undo.length - 1]; if (!last) return s;
      const next = put(s, at, { ...place(was, last.move), plan: last.plan, undo: was.undo.slice(0, -1) });
      return s.mode === 'list' ? { ...next, set: nextSet(next.slots[s.at]) } : enter(next, at);
    }
    case 'span': { const at = a.at ?? s.at, x = s.slots[at], last = x.undo[x.undo.length - 1]; return last ? put(s, at, { ...x, plan: a.span === 'always' ? x.move : last.plan === x.move ? last.move : last.plan }) : s; }
    case 'skip': return enter(put(s, s.at, { ...slot, skipped: true }), s.at);
    case 'unskip': { const at = a.at ?? s.at, next = put(s, at, { ...s.slots[at], skipped: false }); return s.mode === 'list' ? next : enter(next, at); }
    case 'reps': return put(s, s.at, { ...slot, reps: Math.min(50, Math.max(1, slot.reps + a.by)) });
    case 'weight': { const w = moveOf(slot.move).weight; return w && slot.lb !== null ? put(s, s.at, { ...slot, lb: Math.min(600, Math.max(w.step, slot.lb + a.by * w.step)) }) : s; }
    case 'log': {
      if (slot.skipped) return s;
      const was = slot.sets[s.set], sets = slot.sets.map((x, i) => (i === s.set ? { move: was?.move ?? slot.move, reps: slot.reps, lb: was && was.move !== slot.move ? was.lb : slot.lb } : x)), next = put(s, s.at, { ...slot, sets });
      return { ...next, set: nextSet(slotOf(next)) };
    }
    case 'set': { const d = slot.sets[a.set]; if (!d) return a.set === nextSet(slot) ? { ...s, set: a.set } : s; return { ...put(s, s.at, d.move === slot.move ? { ...slot, reps: d.reps, lb: d.lb } : slot), set: a.set }; }
    case 'go': return a.at >= 0 && a.at < s.slots.length ? enter({ ...s, finished: false }, a.at) : s;
    case 'list': return { ...s, mode: 'list', finished: s.slots.every(slotDone) };
    case 'close': return enter(s, s.at);
    case 'again': return start();
  }
}

export const spanOf = (slot: Slot): Span => (slot.move === slot.plan ? 'always' : 'today');
/** Logged sets stay, so there is only something to undo while a set is left. */
export const canUndo = (slot: Slot): boolean => slot.undo.length > 0 && setsLeft(slot) > 0;
/** The note under the exercise's name, and in the list. */
export function swapNote(slot: Slot): string | null {
  if (slot.skipped) return 'Skipped today.';
  const last = slot.undo[slot.undo.length - 1]; if (!last) return null;
  if (spanOf(slot) === 'today') return `In for ${moveOf(slot.plan).name.toLowerCase()}, just today.`;
  return last.plan === slot.move ? null : `In for ${moveOf(last.plan).name.toLowerCase()} from now on.`;
}
/** What the same workout holds next time. */
export const nextTime = (s: State): string[] => s.slots.map((x) => x.plan);

/** Every main state by name, for opening one directly. */
export const STATES = ['exercise', 'why', 'choose', 'sore', 'dumbbells', 'dislike', 'one-match', 'none', 'swapped', 'always', 'midway', 'skipped', 'list', 'finished'] as const;
export type StateName = (typeof STATES)[number];
export function stateNamed(name: string | null | undefined): State {
  const run = (...a: Action[]) => a.reduce(reduce, start()), taken: Action = { type: 'reason', reason: { kind: 'taken' } }, why: Action = { type: 'why' }, sore = (where: Sore): Action => ({ type: 'reason', reason: { kind: 'sore', where } });
  switch (name) {
    case 'why': return run(why);
    case 'choose': return run(why, taken);
    case 'sore': return run(why, sore('knee'));
    case 'dumbbells': return run(why, { type: 'reason', reason: { kind: 'only', have: 'dumbbells' } });
    case 'dislike': return run(why, { type: 'reason', reason: { kind: 'dislike' } });
    case 'one-match': return run({ type: 'go', at: 1 }, why, { type: 'reason', reason: { kind: 'only', have: 'nothing' } });
    case 'none': return run({ type: 'go', at: 1 }, why, sore('shoulder'));
    case 'swapped': return run(why, taken, { type: 'swap', span: 'today' });
    case 'always': return run(why, { type: 'reason', reason: { kind: 'dislike' } }, { type: 'swap', span: 'always' });
    case 'midway': return run({ type: 'log' }, why, taken, { type: 'swap', span: 'today' });
    case 'skipped': return run(why, sore('knee'), { type: 'skip' });
    case 'list': return run(why, taken, { type: 'swap', span: 'today' }, { type: 'list' });
    case 'finished': return run(why, taken, { type: 'swap', span: 'today' }, { type: 'log' }, { type: 'log' }, { type: 'log' }, { type: 'go', at: 1 }, { type: 'log' }, { type: 'log' }, { type: 'log' }, { type: 'go', at: 2 }, { type: 'log' }, { type: 'log' }, { type: 'log' }, { type: 'list' });
    default: return start();
  }
}
export const nameOf = (s: State): string => {
  if (s.mode === 'why') return 'Why swap'; if (s.mode === 'choose') return s.pick ? 'Choose a replacement' : 'Nothing close enough';
  if (s.mode === 'list') return s.finished ? 'Workout done' : 'Today’s workout';
  const slot = slotOf(s); return slot.skipped ? 'Exercise skipped' : swapNote(slot) ? 'Exercise swapped' : 'Exercise';
};
