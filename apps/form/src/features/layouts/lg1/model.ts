// One short workout shared by all ten versions: today, getting ready, a working set, rest, and finished. Everything here is
// invented sample data, and nothing is saved or sent. The versions only arrange and colour what this file says.
export type MoveId = 'back-squat' | 'overhead-press' | 'bent-over-row';
export type Phase = 'today' | 'ready' | 'work' | 'rest' | 'done';
export type Move = {
  id: MoveId; name: string; sets: number; reps: number; weight: number; /** Seconds. */ rest: number;
  cue: string; setup: string; /** What was lifted last time, set by set. */ last: readonly (readonly [reps: number, weight: number])[];
};
export const MOVES: readonly Move[] = [
  { id: 'back-squat', name: 'Back squat', sets: 3, reps: 6, weight: 155, rest: 120, cue: 'Sit between your feet.', setup: 'Rack at mid-chest', last: [[6, 150], [6, 150], [6, 150]] },
  { id: 'overhead-press', name: 'Overhead press', sets: 2, reps: 8, weight: 65, rest: 90, cue: 'Ribs down, legs still.', setup: 'Rack at collarbone', last: [[8, 65], [7, 65]] },
  { id: 'bent-over-row', name: 'Bent-over row', sets: 2, reps: 10, weight: 95, rest: 90, cue: 'Pull toward your belly.', setup: 'Bar on the floor', last: [[10, 90], [10, 90]] },
];
export const SESSION = { name: 'Strength A', next: 'Strength B', nextDay: 'Thursday' } as const;
export const BAR = 45, STEP = 5;

export type Slot = { move: number; set: number };
export type Log = Slot & { reps: number; weight: number; /** Reps the person felt they had left: 0, 1, 2, or 3 for three or more. */ left: number | null };
export type State = {
  phase: Phase; plan: readonly Slot[]; at: number; reps: number; weight: number; weights: readonly number[]; count: number;
  logged: readonly Log[]; startedAt: number; setAt: number; restAt: number; restFor: number; finishedAt: number;
  /** Seconds taken off every rest to finish sooner. */ cut: number;
  /** Where Undo goes back to, and what it undoes. */ back: State | null; undo: string | null;
};
export type Action =
  | { type: 'start' | 'begin' | 'log' | 'next' | 'rest-over' | 'finish' | 'again'; now: number }
  | { type: 'step'; field: 'reps' | 'weight'; by: 1 | -1 } | { type: 'put'; field: 'reps' | 'weight'; value: number }
  | { type: 'count'; by: 1 | -1 } | { type: 'more-rest'; by: number } | { type: 'left'; value: number } | { type: 'use'; weight: number }
  | { type: 'fix'; index: number; field: 'reps' | 'weight'; by: 1 | -1 } | { type: 'shorten'; how: 'rests' | 'set' } | { type: 'undo' };

const fullPlan = (): Slot[] => MOVES.flatMap((m, move) => Array.from({ length: m.sets }, (_, set) => ({ move, set })));
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const START: State = {
  phase: 'today', plan: fullPlan(), at: 0, reps: MOVES[0].reps, weight: MOVES[0].weight, weights: MOVES.map((m) => m.weight), count: 0,
  logged: [], startedAt: 0, setAt: 0, restAt: 0, restFor: 0, finishedAt: 0, cut: 0, back: null, undo: null,
};

const slotOf = (s: State): Slot => s.plan[Math.min(s.at, s.plan.length - 1)];
const load = (s: State, at: number): State => { const { move } = s.plan[at]; return { ...s, at, reps: MOVES[move].reps, weight: s.weights[move], count: 0 }; };
const stepped = (field: 'reps' | 'weight', value: number, by: number) => field === 'reps' ? clamp(value + by, 0, 30) : clamp(value + by * STEP, BAR, 495);

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'start': return s.phase === 'today' ? { ...load({ ...s, logged: [] }, 0), phase: 'ready', startedAt: a.now, back: null, undo: null } : s;
    case 'begin': return s.phase === 'ready' ? { ...s, phase: 'work', setAt: a.now, count: 0 } : s;
    case 'log': {
      if (s.phase !== 'work') return s;
      const slot = slotOf(s), logged = [...s.logged, { ...slot, reps: s.reps, weight: s.weight, left: null }], weights = s.weights.map((w, i) => i === slot.move ? s.weight : w);
      const base = { ...s, logged, weights, back: s, undo: `Set logged: ${s.reps} × ${s.weight}` };
      if (s.at + 1 >= s.plan.length) return { ...base, phase: 'done', finishedAt: a.now };
      return { ...load(base, s.at + 1), phase: 'rest', restAt: a.now, restFor: Math.max(30, MOVES[slot.move].rest - s.cut) };
    }
    case 'rest-over': return s.phase === 'rest' ? { ...s, phase: 'ready' } : s;
    // Between sets of one movement the next set starts at once; a new movement is set up first.
    case 'next': return s.phase !== 'rest' ? s : slotOf(s).set === 0 ? { ...s, phase: 'ready', back: s, undo: 'Rest skipped' } : { ...s, phase: 'work', setAt: a.now, count: 0, back: s, undo: 'Rest skipped' };
    case 'step': return { ...s, [a.field]: stepped(a.field, s[a.field], a.by) };
    case 'put': return { ...s, [a.field]: a.field === 'reps' ? clamp(Math.round(a.value), 0, 30) : clamp(Math.round(a.value / STEP) * STEP, BAR, 495) };
    case 'count': { const count = clamp(s.count + a.by, 0, 30); return { ...s, count, reps: count || MOVES[slotOf(s).move].reps }; }
    case 'more-rest': return s.phase === 'rest' ? { ...s, restFor: clamp(s.restFor + a.by, 15, 600) } : s;
    case 'left': return s.logged.length ? { ...s, logged: s.logged.map((l, i) => i === s.logged.length - 1 ? { ...l, left: a.value } : l) } : s;
    case 'use': return { ...s, weight: a.weight, weights: s.weights.map((w, i) => i === slotOf(s).move ? a.weight : w) };
    case 'fix': return { ...s, logged: s.logged.map((l, i) => i === a.index ? { ...l, [a.field]: stepped(a.field, l[a.field], a.by) } : l) };
    case 'shorten': {
      if (a.how === 'rests') return { ...s, cut: 30, restFor: s.phase === 'rest' ? Math.max(30, s.restFor - 30) : s.restFor, back: s, undo: 'Rests 30 s shorter' };
      return s.at < s.plan.length - 1 ? { ...s, plan: s.plan.slice(0, -1), back: s, undo: 'Last set left out' } : s;
    }
    case 'finish': return s.phase === 'today' || s.phase === 'done' ? s : { ...s, phase: 'done', finishedAt: a.now, back: s, undo: 'Finished early' };
    case 'undo': return s.back ?? s;
    case 'again': return { ...START, plan: fullPlan() };
  }
}

/* ---------------- what the screens say ---------------- */

export const moveAt = (s: State): Move => MOVES[slotOf(s).move];
export const setAt = (s: State) => ({ n: slotOf(s).set + 1, of: s.plan.filter((p) => p.move === slotOf(s).move).length });
export const restLeft = (s: State, now: number): number => s.phase === 'rest' ? clamp(s.restFor - (now - s.restAt) / 1000, 0, 600) : 0;
export const clock = (seconds: number): string => { const n = Math.max(0, Math.round(seconds)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
export const elapsed = (s: State, now: number): number => s.startedAt ? ((s.phase === 'done' ? s.finishedAt : now) - s.startedAt) / 1000 : 0;
/** Plates on each side of a 45 lb bar, heaviest first. */
export function plates(weight: number): number[] {
  let side = (weight - BAR) / 2; const out: number[] = [];
  for (const p of [45, 35, 25, 10, 5, 2.5]) while (side >= p) { out.push(p); side -= p; }
  return out;
}
export const platesText = (weight: number): string => plates(weight).join(' + ') || 'empty bar';
/** Epley's estimate of the most one could lift once, from one set. */
export const estimate = (reps: number, weight: number): number => Math.round(reps <= 1 ? weight : weight * (1 + reps / 30));
export const volume = (logs: readonly Log[]): number => logs.reduce((n, l) => n + l.reps * l.weight, 0);
export const volumeLast = (): number => MOVES.reduce((n, m) => n + m.last.reduce((x, [r, w]) => x + r * w, 0), 0);
/** The next set's weight, from how many reps the last one left. */
export function suggest(s: State): number | null {
  const l = s.logged[s.logged.length - 1]; if (!l || l.left === null || slotOf(s).move !== l.move) return null;
  return l.left >= 3 ? l.weight + STEP : l.left === 0 ? Math.max(BAR, l.weight - STEP) : l.weight;
}
const workSeconds = (m: Move) => m.reps * 4 + 20;
export type Span = { kind: 'work' | 'rest'; slot: number; seconds: number };
/** The whole workout as stretches of work and rest, in order. */
export const spans = (s: State): Span[] => s.plan.flatMap((p, i): Span[] => [
  { kind: 'work', slot: i, seconds: workSeconds(MOVES[p.move]) },
  ...(i < s.plan.length - 1 ? [{ kind: 'rest' as const, slot: i + 1, seconds: Math.max(30, MOVES[p.move].rest - s.cut) }] : []),
]);
/** Setting up a movement takes about this long. */
const SETUP = 90;
/** Seconds of the plan still ahead. */
export function ahead(s: State, now: number): number {
  if (s.phase === 'done') return 0;
  const list = spans(s), from = s.phase === 'rest' ? list.findIndex((x) => x.kind === 'work' && x.slot === s.at) : list.findIndex((x) => x.kind === 'work' && x.slot === s.at);
  const setups = s.plan.filter((p, i) => p.set === 0 && i >= s.at && (i > s.at || s.phase !== 'work')).length;
  return restLeft(s, now) + list.slice(from).reduce((n, x) => n + x.seconds, 0) + setups * SETUP;
}
export const minutes = (s: State): number => Math.round(ahead({ ...s, phase: 'today', at: 0 }, 0) / 60);
export const timeOfDay = (ms: number): string => { const d = new Date(ms), h = d.getHours() % 12 || 12; return `${h}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const thousands = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** Reads a typed set, such as “6 at 155”, “6x155” or “5”. */
export function readSet(text: string): { reps?: number; weight?: number } | null {
  const both = /(\d{1,2})\s*(?:x|×|at|@|reps?(?:\s*(?:at|@))?)\s*(\d{2,3})/i.exec(text); if (both) return { reps: Number(both[1]), weight: Number(both[2]) };
  const one = /\d{1,3}/.exec(text); if (!one) return null; const n = Number(one[0]); return n >= BAR ? { weight: n } : n <= 30 ? { reps: n } : null;
}

/* ---------------- opening on a named state ---------------- */

export const OPENINGS = ['today', 'ready', 'work', 'rest', 'rest-end', 'next-move', 'done'] as const;
export function openAt(name: string | null, now: number): State {
  let s = START; const go = (...types: ('start' | 'begin' | 'log' | 'next')[]) => { for (const type of types) s = reduce(s, { type, now }); };
  if (name === 'ready') go('start');
  else if (name === 'work') { go('start', 'begin', 'log', 'next'); s = { ...s, startedAt: now - 372e3, setAt: now - 9e3 }; }
  else if (name === 'rest') { go('start', 'begin', 'log', 'next', 'log'); s = { ...s, startedAt: now - 531e3, restAt: now - 28e3 }; }
  else if (name === 'rest-end') { go('start', 'begin', 'log', 'next', 'log'); s = { ...s, startedAt: now - 640e3, restAt: now - 112e3 }; }
  else if (name === 'next-move') { go('start', 'begin', 'log', 'next', 'log', 'next', 'log'); s = { ...s, startedAt: now - 760e3, restAt: now - 41e3 }; }
  else if (name === 'done') { go('start', 'begin'); for (let i = 0; i < 20 && s.phase !== 'done'; i += 1) go('log', 'next', 'begin'); s = { ...s, startedAt: now - 1624e3, finishedAt: now }; }
  // Earlier sets come with their answers, so that a design that asks for them can show what they look like.
  const felt = [2, 1, 1, 2, 0, 3, 2];
  return { ...s, logged: s.logged.map((l, i) => i < s.logged.length - 1 || s.phase === 'done' || s.phase === 'work' ? { ...l, left: felt[i] ?? null } : l) };
}
