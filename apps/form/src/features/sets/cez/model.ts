// What the ten versions share: how a screen can look, the sample workout, and the rules of a set. No drawing here.

/** How things look. `size` is a step, never shown to anyone as a number. */
export type Look = Readonly<{ size: 0 | 1 | 2 | 3 | 4; /** Darker words and clearer edges. */ dark: boolean; /** Bigger buttons with more room between them. */ big: boolean; /** Pictures hold still and nothing slides. */ still: boolean; /** How much shares a screen. */ things: 'all' | 'few' | 'one' }>;
export const USUAL: Look = { size: 0, dark: false, big: false, still: false, things: 'all' };
export const SCALE = [1, 1.2, 1.45, 1.75, 2.1] as const;
export const SIZE_NAMES = ['As usual', 'A little larger', 'Larger', 'Much larger', 'Largest'] as const;
type Size = Look['size'];
export const sizeStep = (size: number): Size => Math.min(4, Math.max(0, Math.round(size))) as Size;
export const larger = (look: Look, by: number): Look => ({ ...look, size: sizeStep(look.size + by) });
/** One step that carries everything with it: darker words from the third size, bigger buttons too. */
export const together = (size: number): Look => { const step = sizeStep(size); return { size: step, dark: step >= 2, big: step >= 2, still: step >= 3, things: step >= 4 ? 'few' : 'all' }; };
/** The phone's own text setting is the floor: a choice in Form can go above it and never makes words smaller than the phone asks. */
export const scaleOf = (look: Look, phone: number): number => Math.min(SCALE[4], Math.max(SCALE[look.size], phone));
/** The first size that is at least as large as the phone already asks for. */
export const stepForPhone = (phone: number): Size => { const at = SCALE.findIndex((s) => s >= phone - 0.03); return sizeStep(at === -1 ? 4 : at); };
export const same = (a: Look, b: Look): boolean => a.size === b.size && a.dark === b.dark && a.big === b.big && a.still === b.still && a.things === b.things;

/* ---------------- the sample workout ---------------- */
export type MoveId = 'back-squat' | 'bench-press' | 'push-up';
export type Move = Readonly<{ id: MoveId; name: string; sets: number; reps: number; weight: number; cues: readonly string[]; last: string }>;
export const WORKOUT = { name: 'Full body strength', day: 'Tuesday 29 December', minutes: 42 } as const;
export const MOVES: readonly Move[] = [
  { id: 'back-squat', name: 'Back squat', sets: 4, reps: 6, weight: 60, cues: ['Push the floor away', 'Knees follow your toes', 'Breathe in on the way down'], last: '6 reps at 57.5 kg' },
  { id: 'bench-press', name: 'Bench press', sets: 3, reps: 8, weight: 40, cues: ['Squeeze your shoulder blades', 'Lower to mid chest', 'Feet stay flat'], last: '8 reps at 40 kg' },
  { id: 'push-up', name: 'Push-up', sets: 3, reps: 10, weight: 0, cues: ['Head to heels in one line', 'Elbows point a little back', 'Breathe out as you rise'], last: '9 reps' },
];
export const REST = 90;
export const weightWords = (kg: number): string => (kg ? `${kg} kg` : 'Body weight');
export const planWords = (m: Move): string => `${m.sets} sets of ${m.reps}${m.weight ? ` at ${m.weight} kg` : ''}`;
export const totalSets = MOVES.reduce((n, m) => n + m.sets, 0);

/* ---------------- doing the sets ---------------- */
export type Logged = Readonly<{ move: number; set: number; reps: number; weight: number }>;
export type Work = Readonly<{ move: number; set: number; reps: number; weight: number; log: readonly Logged[]; phase: 'work' | 'rest' | 'next' | 'stop' | 'over'; rest: number; /** What `stop` goes back to. */ before: 'work' | 'rest' | 'next' }>;
export type WorkAct = { type: 'reps' | 'weight'; by: 1 | -1 } | { type: 'log' | 'undo' | 'set' | 'more' | 'ask' | 'stay' | 'stop' | 'tick' | 'next' | 'again' };
const startOf = (move: number): Pick<Work, 'move' | 'set' | 'reps' | 'weight'> => ({ move, set: 1, reps: MOVES[move].reps, weight: MOVES[move].weight });
export const freshWork = (): Work => ({ ...startOf(0), log: [], phase: 'work', rest: 0, before: 'work' });
/** Set two of the squats, with the first one logged. */
export const midWork = (): Work => ({ ...startOf(0), set: 2, log: [{ move: 0, set: 1, reps: 6, weight: 60 }], phase: 'work', rest: 0, before: 'work' });
export function work(s: Work, a: WorkAct): Work {
  const m = MOVES[s.move];
  switch (a.type) {
    case 'reps': return { ...s, reps: Math.min(30, Math.max(0, s.reps + a.by)) };
    case 'weight': return { ...s, weight: Math.max(0, s.weight + a.by * 2.5) };
    case 'log': {
      if (s.phase !== 'work') return s;
      const log = [...s.log, { move: s.move, set: s.set, reps: s.reps, weight: s.weight }];
      return s.set >= m.sets ? { ...s, log, phase: 'next', rest: 0 } : { ...s, log, set: s.set + 1, reps: m.reps, phase: 'rest', rest: REST };
    }
    case 'undo': {
      const last = s.log[s.log.length - 1]; if (!last || (s.phase !== 'rest' && s.phase !== 'next')) return s;
      return { ...s, log: s.log.slice(0, -1), move: last.move, set: last.set, reps: last.reps, weight: last.weight, phase: 'work', rest: 0 };
    }
    case 'set': return s.phase === 'rest' ? { ...s, phase: 'work', rest: 0 } : s;
    case 'more': return { ...s, rest: s.rest + 30 };
    case 'tick': return s.phase === 'rest' && s.rest > 0 ? { ...s, rest: s.rest - 1 } : s;
    case 'ask': return s.phase === 'stop' || s.phase === 'over' ? s : { ...s, before: s.phase, phase: 'stop' };
    case 'stay': return s.phase === 'stop' ? { ...s, phase: s.before } : s;
    case 'stop': return { ...s, phase: 'over' };
    case 'next': return s.move + 1 < MOVES.length ? { ...s, ...startOf(s.move + 1), phase: 'work' } : { ...s, phase: 'over' };
    case 'again': return freshWork();
  }
}
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const sinceStart = (s: Work): string => { const n = s.log.length; return n === 0 ? 'No sets logged' : n === 1 ? '1 set logged' : `${n} sets logged`; };

/* ---------------- settling a look by comparing two ---------------- */
export type Part = 'words' | 'ink' | 'buttons' | 'pictures';
export const PARTS: readonly Part[] = ['words', 'ink', 'buttons', 'pictures'];
export type Test = Readonly<{ part: Part; /** What has been settled so far. */ look: Look; low: number; high: number }>;
/** Halves the distance each time, so the size is settled in at most three touches. */
export const firstPair = (look: Look, least: number): Test => ({ part: 'words', look: { ...look, size: sizeStep(least) }, low: least, high: Math.min(4, least + 2) });
export const pairOf = (t: Test): readonly [Look, Look] => t.part === 'words' ? [{ ...t.look, size: sizeStep(t.low) }, { ...t.look, size: sizeStep(t.high) }] : t.part === 'ink' ? [{ ...t.look, dark: false }, { ...t.look, dark: true }] : t.part === 'buttons' ? [{ ...t.look, big: false }, { ...t.look, big: true }] : [{ ...t.look, still: false }, { ...t.look, still: true }];
/** `pick` is 0 for the first, 1 for the second and null when they look the same. Returns the next pair, or the settled look. */
export function answer(t: Test, pick: 0 | 1 | null): Test | Look {
  const look = pairOf(t)[pick ?? 0], next = (l: Look): Test | Look => { const i = PARTS.indexOf(t.part) + 1; return i < PARTS.length ? { part: PARTS[i], look: l, low: 0, high: 0 } : l; };
  if (t.part !== 'words' || pick === null) return next(look);
  if (pick === 1) return t.high >= 4 ? next(look) : t.high - t.low > 1 ? { ...t, look, low: t.high, high: Math.min(4, t.high + 2) } : next(look);
  return t.high - t.low > 1 ? { ...t, look, high: t.low + 1 } : next(look);
}
export const isTest = (x: Test | Look): x is Test => 'part' in x;

/** What the ten versions are called, in order. */
export const VERSIONS = [
  { skin: 'standard', title: '1. Standard: tap the line you can read' },
  { skin: 'standard', title: '2. Standard: spread any screen and keep it' },
  { skin: 'standard', title: '3. Standard: Form offers once and says why' },
  { skin: 'standard', title: '4. Standard: a view for the phone on the floor' },
  { skin: 'refined', title: '5. Refined: this one or that one' },
  { skin: 'refined', title: '6. Refined: larger until morning' },
  { skin: 'refined', title: '7. Refined: touch a line and hear it' },
  { skin: 'clinical', title: '8. Clinical: give one number the room' },
  { skin: 'clinical', title: '9. Clinical: how many things at once' },
  { skin: 'clinical', title: '10. Clinical: one view for home, one for workouts' },
] as const;
