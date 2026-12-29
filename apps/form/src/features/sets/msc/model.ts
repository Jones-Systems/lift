// Cues read aloud: everything the ten versions share, as plain data. No imports, so the test loads it as it is.
// Every name, number and cue is invented sample data.

export type MoveId = 'back-squat' | 'bench-press' | 'bent-over-row';
/** How cues are read: how fast (1 is ordinary speech), the quiet after each one in seconds, and how often each comes round in a set. */
export type Pace = Readonly<{ speed: number; wait: number; times: number }>;
export type Cue = Readonly<{ id: string; text: string; /** Written by the person. */ mine?: boolean; /** Read aloud. A cue that is off stays on the list. */ on: boolean }>;
export type Music = 'lower' | 'pause' | 'leave';
/** `out`: the headphones came out and nothing has been decided yet. `screen`: cues are shown and not spoken. */
export type Sound = 'headphones' | 'phone' | 'out' | 'screen';
export type Entry = Readonly<{ move: number; set: number; reps: number; kg: number }>;
export type Move = Readonly<{ id: MoveId; name: string; sets: number; reps: number; kg: number; aim: string }>;

export const WORKOUT = 'Full-body strength';
export const MOVES: readonly Move[] = [
  { id: 'back-squat', name: 'Back squat', sets: 3, reps: 10, kg: 40, aim: '8–10' },
  { id: 'bench-press', name: 'Bench press', sets: 3, reps: 10, kg: 30, aim: '8–10' },
  { id: 'bent-over-row', name: 'Bent-over row', sets: 2, reps: 12, kg: 30, aim: '10–12' },
];
const cue = (id: string, text: string, mine = false): Cue => ({ id, text, on: true, ...(mine ? { mine } : null) });
export const CUES: Readonly<Record<MoveId, readonly Cue[]>> = {
  'back-squat': [cue('s1', 'Sit between your feet'), cue('s2', 'Eyes on the clock by the door', true), cue('s3', 'Push the floor away'), cue('s4', 'Breathe out on the way up')],
  'bench-press': [cue('b1', 'Shoulders back and down'), cue('b2', 'Slowly, to your chest'), cue('b3', 'Left wrist straight', true)],
  'bent-over-row': [cue('r1', 'Pull toward your belly'), cue('r2', 'Keep your back still'), cue('r3', 'Lower it slowly')],
};
export const USUAL: Pace = { speed: 1, wait: 5, times: 2 };
export const LIMIT = { speed: [0.6, 1.4], wait: [1, 15], times: [1, 5] } as const;
/** Long enough for a sentence, short enough to say during one rep. */
export const CUE_MOST = 48;

export type Note = Readonly<{ /** Which part of the screen the change belongs to. */ at: string; text: string }>;
export type State = Readonly<{
  on: boolean; all: Pace; own: Readonly<Partial<Record<MoveId, Pace>>>; cues: Readonly<Record<MoveId, readonly Cue[]>>; music: Music; sound: Sound;
  move: number; /** From 1. */ set: number; reps: number; kg: number; log: readonly Entry[];
  /** `ready` waits for a tap before the first set, `going` is a set, `rest` is after one, `over` is after the last. */ stage: 'ready' | 'going' | 'rest' | 'over';
  note: Note | null; /** The state one change ago. */ before: State | null; /** The set as it was before it was logged, kept until the next one starts. */ logged: State | null;
}>;
export type Action =
  | { type: 'on'; on: boolean } | { type: 'pace'; patch: Partial<Pace>; /** One exercise, or null for all. */ move: MoveId | null; note?: Note }
  | { type: 'same'; move: MoveId; note?: Note } | { type: 'spread'; move: MoveId; note?: Note }
  | { type: 'cue'; move: MoveId; id: string; patch: Partial<Cue>; note?: Note } | { type: 'shift'; move: MoveId; id: string; by: -1 | 1; note?: Note }
  | { type: 'order'; move: MoveId; ids: readonly string[]; note?: Note } | { type: 'add'; move: MoveId; text: string; note?: Note } | { type: 'drop'; move: MoveId; id: string; note?: Note }
  | { type: 'cues'; move: MoveId; cues: readonly Cue[]; /** The app's own doing. The version that does it says so and offers its own Undo. */ quietly?: boolean; note?: Note } | { type: 'music'; music: Music } | { type: 'sound'; sound: Sound } | { type: 'step'; field: 'reps' | 'kg'; by: -1 | 1 }
  | { type: 'go' } | { type: 'log' } | { type: 'unlog' } | { type: 'undo' } | { type: 'hush' } | { type: 'visit'; move: MoveId };

export const START: State = { on: false, all: USUAL, own: {}, cues: CUES, music: 'lower', sound: 'headphones', move: 0, set: 1, reps: MOVES[0].reps, kg: MOVES[0].kg, log: [], stage: 'ready', note: null, before: null, logged: null };

const hold = (n: number, [least, most]: readonly [number, number]) => Math.min(most, Math.max(least, Math.round(n * 100) / 100));
export const clean = (p: Pace): Pace => ({ speed: hold(p.speed, LIMIT.speed), wait: hold(p.wait, LIMIT.wait), times: hold(Math.round(p.times), LIMIT.times) });
export const moveOf = (s: State): Move => MOVES[s.move];
export const paceOf = (s: State, move: MoveId): Pace => s.own[move] ?? s.all;
export const samePace = (a: Pace, b: Pace): boolean => a.speed === b.speed && a.wait === b.wait && a.times === b.times;
export const readable = (s: State, move: MoveId): readonly Cue[] => s.cues[move].filter((c) => c.on);
export const spoken = (s: State): boolean => s.sound === 'headphones' || s.sound === 'phone';

export function reduce(s: State, a: Action): State {
  /** Every change to the cues can be taken back, one step. Reps, weight and the log are not touched by that. */
  const to = (patch: Partial<State>, note?: Note): State => ({ ...s, ...patch, note: note ?? null, before: { ...s, before: null, note: null } });
  const list = (move: MoveId, next: readonly Cue[], note?: Note): State => to({ cues: { ...s.cues, [move]: next } }, note);
  switch (a.type) {
    case 'on': return { ...s, on: a.on, note: null };
    case 'pace': return a.move ? to({ own: { ...s.own, [a.move]: clean({ ...paceOf(s, a.move), ...a.patch }) } }, a.note) : to({ all: clean({ ...s.all, ...a.patch }) }, a.note);
    case 'same': { const own = { ...s.own }; delete own[a.move]; return to({ own }, a.note); }
    // One exercise's way of reading becomes the way for all, so nothing needs its own any more.
    case 'spread': return to({ all: paceOf(s, a.move), own: {} }, a.note);
    case 'cue': return list(a.move, s.cues[a.move].map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)), a.note);
    case 'shift': {
      const all = [...s.cues[a.move]], i = all.findIndex((c) => c.id === a.id), j = i + a.by;
      if (i < 0 || j < 0 || j >= all.length) return s;
      [all[i], all[j]] = [all[j], all[i]]; return list(a.move, all, a.note);
    }
    case 'order': { const all = s.cues[a.move], first = a.ids.flatMap((id) => all.find((c) => c.id === id) ?? []); return list(a.move, [...first, ...all.filter((c) => !a.ids.includes(c.id))], a.note); }
    case 'add': { const text = a.text.trim().slice(0, CUE_MOST); return text ? list(a.move, [...s.cues[a.move], { id: `m${s.cues[a.move].length}-${text.length}`, text, mine: true, on: true }], a.note) : s; }
    case 'drop': return list(a.move, s.cues[a.move].filter((c) => c.id !== a.id), a.note);
    case 'cues': return a.quietly ? { ...s, cues: { ...s.cues, [a.move]: a.cues }, note: null, before: null } : list(a.move, a.cues, a.note);
    case 'music': return { ...s, music: a.music };
    // Plugging in or choosing the speaker is the person's own act, so it needs no undo.
    case 'sound': return { ...s, sound: a.sound };
    case 'step': return a.field === 'reps' ? { ...s, reps: Math.min(50, Math.max(0, s.reps + a.by)) } : { ...s, kg: Math.min(300, Math.max(0, s.kg + 2.5 * a.by)) };
    case 'visit': { const move = MOVES.findIndex((m) => m.id === a.move); return { ...s, move, set: 1, reps: MOVES[move].reps, kg: MOVES[move].kg, stage: 'ready', note: null, logged: null }; }
    case 'go': return s.stage === 'over' ? { ...s, ...fresh(0), log: [], stage: 'ready', note: null, logged: null } : { ...s, stage: 'going', note: null, logged: null };
    case 'log': {
      const at = MOVES[s.move], log = [...s.log, { move: s.move, set: s.set, reps: s.reps, kg: s.kg }], logged: State = { ...s, log, note: null, before: null, logged: { ...s, note: null, before: null, logged: null } };
      if (s.set < at.sets) return { ...logged, set: s.set + 1, stage: 'rest' };
      return s.move + 1 < MOVES.length ? { ...logged, ...fresh(s.move + 1), stage: 'rest' } : { ...logged, stage: 'over' };
    }
    // The set comes back as it was. What was changed about the cues since then stays.
    case 'unlog': return s.logged ? { ...s, move: s.logged.move, set: s.logged.set, reps: s.logged.reps, kg: s.logged.kg, log: s.logged.log, stage: s.logged.stage, note: null, logged: null } : s;
    case 'undo': return s.before ? { ...s, all: s.before.all, own: s.before.own, cues: s.before.cues, note: null, before: null } : s;
    case 'hush': return s.note ? { ...s, note: null } : s;
  }
}
const fresh = (move: number) => ({ move, set: 1, reps: MOVES[move].reps, kg: MOVES[move].kg });

/* ---------------- time ---------------- */

/** About how long a sentence takes to say, in milliseconds. */
export const sayMs = (text: string, speed: number): number => Math.round((280 + text.length * 62) / speed);
export type Item = Readonly<{ key: string; id: string; text: string; speed: number; /** Quiet afterwards, in milliseconds. */ wait: number }>;
/** The cues of one set in the order they are read: once through the list, then round again. */
export function rounds(cues: readonly Cue[], pace: Pace): Item[] {
  return Array.from({ length: pace.times }, (_, n) => cues.map((c) => ({ key: `${c.id}:${n}`, id: c.id, text: c.text, speed: pace.speed, wait: pace.wait * 1000 }))).flat();
}
export type Placed = Item & Readonly<{ from: number; to: number }>;
export function place(items: readonly Item[]): Placed[] {
  let at = 0;
  return items.map((it) => { const from = at, to = from + sayMs(it.text, it.speed); at = to + it.wait; return { ...it, from, to }; });
}
/** When the last word has been said. */
export const lasts = (items: readonly Item[]): number => place(items).at(-1)?.to ?? 0;
/** Seconds one rep is taken to last until the person shows their own pace. */
export const REP = 4;
/** Fewer repeats first, then less quiet, until the cues end with the set. The speed is left alone: rushing helps nobody. */
export function fit(cues: readonly Cue[], pace: Pace, seconds: number): Pace {
  let p = clean(pace);
  while (p.times > 1 && lasts(rounds(cues, p)) > seconds * 1000) p = { ...p, times: p.times - 1 };
  while (p.wait > LIMIT.wait[0] && lasts(rounds(cues, p)) > seconds * 1000) p = clean({ ...p, wait: p.wait - 1 });
  return p;
}

/* ---------------- words ---------------- */

export const speedWord = (n: number): string => (n < 0.8 ? 'very slowly' : n < 0.97 ? 'slowly' : n <= 1.03 ? 'at normal speed' : n < 1.2 ? 'a little faster' : 'fast');
export const gapWord = (n: number): string => (n <= 2 ? 'hardly a pause' : n <= 4 ? 'a short pause' : n <= 6 ? 'a pause' : 'a long pause');
export const timesWord = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${['', '', '', 'three', 'four', 'five'][n]} times`);
export const secondsWord = (n: number): string => `${n} ${n === 1 ? 'second' : 'seconds'}`;
export const paceLine = (p: Pace): string => { const w = speedWord(p.speed); return `${w[0].toUpperCase()}${w.slice(1)}, ${secondsWord(p.wait)} apart, each cue ${timesWord(p.times)}`; };
export const MUSIC: Readonly<Record<Music, string>> = { lower: 'Turn it down', pause: 'Pause it', leave: 'Leave it' };
export const MUSIC_LINE: Readonly<Record<Music, string>> = { lower: 'Your music gets quieter while a cue is read.', pause: 'Your music pauses while a cue is read.', leave: 'Your music stays as loud as it is.' };

/* ---------------- a tapped pace ---------------- */

/** Seconds a rep from taps at the bottom of each one, or why it cannot be told. Uses the last few taps, so it follows a change. */
export function tapped(taps: readonly number[]): { seconds: number; steady: boolean } | null {
  const last = taps.slice(-4), gaps = last.slice(1).map((x, i) => (x - last[i]) / 1000);
  if (gaps.length < 2) return null;
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length, off = Math.max(...gaps.map((g) => Math.abs(g - mean)));
  return { seconds: Math.round(Math.min(8, Math.max(1, mean)) * 10) / 10, steady: off <= mean * 0.35 && mean >= 1 };
}

/* ---------------- which reps ---------------- */

export type Plan = Readonly<Record<string, readonly number[]>>;
/** Reps are kept from the front or the back of the set, so a plan still fits when the number of reps changes. */
export type Pattern = 'every' | 'ends' | 'third';
export function repsFor(pattern: Pattern, reps: number): number[] {
  const all = Array.from({ length: reps }, (_, i) => i + 1);
  return pattern === 'every' ? all : pattern === 'ends' ? all.filter((r) => r <= 2 || r > reps - 2) : all.filter((r) => r % 3 === 1);
}
/** Deals the cues out over the chosen reps, one cue to a rep, in reading order. */
export function deal(cues: readonly Cue[], reps: readonly number[]): Plan {
  const plan: Record<string, number[]> = {};
  if (cues.length) reps.forEach((r, i) => { (plan[cues[i % cues.length].id] ??= []).push(r); });
  return plan;
}
/** One cue to a rep: choosing a taken rep hands it over, choosing it again empties it. */
export function toggleRep(plan: Plan, id: string, rep: number): Plan {
  const had = plan[id]?.includes(rep), next: Record<string, number[]> = {};
  for (const key of new Set([...Object.keys(plan), id])) next[key] = (plan[key] ?? []).filter((r) => r !== rep);
  if (!had) next[id] = [...next[id], rep].sort((a, b) => a - b);
  return next;
}
export const cueAt = (plan: Plan, rep: number): string | null => Object.keys(plan).find((id) => plan[id].includes(rep)) ?? null;

/* ---------------- saying less ---------------- */

/** What someone did when a cue was read: skipped it, asked to hear it again, or let it be. */
export type Habit = Readonly<{ skipped: number; again: number }>;
export const SKIPS_TO_QUIET = 2;
/** After a set: cues skipped twice go quiet, and a cue asked for again moves to the front. */
export function learn(cues: readonly Cue[], habits: Readonly<Record<string, Habit>>): { cues: readonly Cue[]; quiet: readonly Cue[]; first: Cue | null } {
  const quiet = cues.filter((c) => c.on && (habits[c.id]?.skipped ?? 0) >= SKIPS_TO_QUIET), wanted = [...cues].filter((c) => (habits[c.id]?.again ?? 0) > 0).sort((a, b) => habits[b.id].again - habits[a.id].again)[0] ?? null;
  const first = wanted && cues[0]?.id !== wanted.id ? wanted : null, kept = cues.map((c) => (quiet.includes(c) ? { ...c, on: false } : c));
  return { cues: first ? [...kept.filter((c) => c.id === first.id), ...kept.filter((c) => c.id !== first.id)] : kept, quiet, first };
}
