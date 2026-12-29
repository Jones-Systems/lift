// The one sample day, and everything a snack can do to it. Every version reads and changes the same state, so the numbers
// always agree: a set logged now is a set less tonight.
import { useEffect, useMemo, useReducer, useState } from 'react';
import type { MoveId } from './moves';

export type SnackId = MoveId | 'stairs';
export type Snack = {
  id: SnackId; name: string; /** After a number: "10 squats". */ unit: string; reps: number; sets: number; seconds: number;
  cues: readonly string[]; easier: string; harder: string; place: string; canLoad: boolean;
};
export const SNACKS: Record<SnackId, Snack> = {
  squat: { id: 'squat', name: 'Squats', unit: 'squats', reps: 10, sets: 2, seconds: 40, cues: ['Sit back, then stand tall.', 'Keep your whole foot down.', 'Knees follow your toes.'], easier: 'Sit down to a chair and stand up again.', harder: 'Pause for two seconds at the bottom.', place: 'Next to your desk', canLoad: true },
  calf: { id: 'calf', name: 'Calf raises', unit: 'calf raises', reps: 12, sets: 2, seconds: 40, cues: ['Rise, pause, then lower slowly.', 'Press through your big toe.', 'Let your heels touch each time.'], easier: 'Rest your fingertips on a counter.', harder: 'Take three seconds to lower.', place: 'Anywhere you can stand', canLoad: true },
  pushup: { id: 'pushup', name: 'Push-ups', unit: 'push-ups', reps: 8, sets: 2, seconds: 30, cues: ['Keep one long line, head to heel.', 'Lower with control.', 'Push the floor away.'], easier: 'Put your hands on a counter or desk.', harder: 'Take three seconds to lower.', place: 'On clear floor', canLoad: false },
  lunge: { id: 'lunge', name: 'Reverse lunges', unit: 'lunges', reps: 8, sets: 2, seconds: 40, cues: ['Step back, then drop straight down.', 'Stay tall through your chest.', 'Push up through your front foot.'], easier: 'Hold the back of a chair.', harder: 'Bring your knee up as you stand.', place: 'With one step of room', canLoad: true },
  stairs: { id: 'stairs', name: 'Stairs', unit: 'stairs', reps: 0, sets: 1, seconds: 180, cues: ['Use the rail whenever you want it.', 'Whole foot on each step.', 'Slow down before you need to stop.'], easier: 'Walk the hallway instead.', harder: 'Skip the pause at the top.', place: 'On your stairs', canLoad: false },
};
export const ORDER: readonly MoveId[] = ['squat', 'calf', 'pushup', 'lunge'];
export const movesBody = (id: SnackId): id is MoveId => id !== 'stairs';

/** Tonight: 11 sets, about three minutes each with rests. */
export const PLAN: readonly { move: MoveId; sets: number; reps: number }[] = [
  { move: 'squat', sets: 3, reps: 10 }, { move: 'pushup', sets: 3, reps: 8 }, { move: 'calf', sets: 3, reps: 12 }, { move: 'lunge', sets: 2, reps: 8 },
];
export const TONIGHT = { name: 'Strength at home', at: '6:00 PM' };
export const MIN_PER_SET = 3;
export const NOW = '10:40';

/** The workday, in minutes after midnight. */
export type Block = { from: number; to: number; name: string | null };
export const DAY: readonly Block[] = [
  { from: 540, to: 570, name: 'Team check-in' }, { from: 570, to: 640, name: 'Focus time' }, { from: 640, to: 660, name: null },
  { from: 660, to: 720, name: 'Project review' }, { from: 720, to: 755, name: 'Lunch' }, { from: 755, to: 780, name: null },
  { from: 780, to: 870, name: 'Planning' }, { from: 870, to: 900, name: null }, { from: 900, to: 1020, name: 'Focus time' },
];
export const clock = (min: number): string => `${((Math.floor(min / 60) + 11) % 12) + 1}:${String(min % 60).padStart(2, '0')}`;

export type Entry = { move: SnackId; reps: number | null; seconds: number | null; weight: number };
export type Reminders = { on: boolean; most: number; from: string; to: string; days: string; free: number; paused: 'no' | 'today' | 'week' };
export type View = 'offer' | 'doing' | 'done' | 'notice' | 'reminders' | 'later';
export type State = {
  view: View; snack: SnackId; mode: 'reps' | 'time'; reps: number; seconds: number; weight: number; sets: number; way: 'usual' | 'easier' | 'harder';
  done: Entry[]; /** Sets borrowed from tonight, in order, when they are not all one movement. */ queue: readonly MoveId[] | null; /** Take these sets off tonight. */ counts: boolean; stoppedEarly: boolean;
  /** The countdown of a timed set. */ endsAt: number | null; left: number | null;
  /** Minutes after midnight of the gap the snack sits in. */ slot: number; reminders: Reminders;
  undo: { says: string; back: State } | null;
};

export type Action =
  | { type: 'view'; view: View } | { type: 'choose'; snack: SnackId } | { type: 'set'; patch: Partial<Pick<State, 'mode' | 'reps' | 'seconds' | 'weight' | 'sets' | 'way' | 'counts'>>; says?: string }
  | { type: 'step'; field: 'reps' | 'weight' | 'seconds'; by: number } | { type: 'start' } | { type: 'log'; reps?: number; weight?: number }
  | { type: 'time-start'; now: number } | { type: 'time-pause'; now: number } | { type: 'time-end' } | { type: 'stop' } | { type: 'resume' }
  | { type: 'slot'; at: number } | { type: 'remind'; patch: Partial<Reminders>; says?: string } | { type: 'skip' } | { type: 'undo' } | { type: 'again' }
  | { type: 'queue'; moves: readonly MoveId[] };

const fresh = (snack: SnackId) => { const s = SNACKS[snack]; return { snack, reps: s.reps, sets: s.sets, seconds: s.seconds, weight: 0, mode: snack === 'stairs' ? 'time' as const : 'reps' as const, way: 'usual' as const, done: [], queue: null, endsAt: null, left: null, stoppedEarly: false, counts: snack !== 'stairs' }; };
export const initial: State = { view: 'offer', ...fresh('squat'), slot: 640, reminders: { on: true, most: 3, from: '9:00 AM', to: '5:00 PM', days: 'weekdays', free: 10, paused: 'no' }, undo: null };

/** The next movement, when the borrowed sets change movement. */
const onward = (s: State, n: number): Partial<State> => { const next = s.queue?.[n]; return !next || next === s.snack ? {} : { snack: next, reps: SNACKS[next].reps, seconds: SNACKS[next].seconds, weight: 0 }; };
const keep = (s: State, says: string): State['undo'] => ({ says, back: { ...s, undo: null } });
export const weightText = (w: number): string => (w === 0 ? 'Bodyweight' : `${w} lb`);
export const lengthText = (sec: number): string => (sec % 60 === 0 && sec >= 60 ? `${sec / 60} min` : `${sec} sec`);

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'view': return { ...s, view: a.view };
    case 'choose': return a.snack === s.snack && !s.done.length ? s : { ...s, ...fresh(a.snack), undo: s.done.length ? keep(s, `Changed to ${SNACKS[a.snack].name.toLowerCase()}`) : null };
    case 'set': return { ...s, ...a.patch, undo: a.says ? keep(s, a.says) : s.undo };
    case 'step': {
      if (a.field === 'reps') return { ...s, reps: Math.max(1, Math.min(60, s.reps + a.by)) };
      if (a.field === 'weight') return { ...s, weight: Math.max(0, Math.min(200, s.weight + a.by)) };
      return s.endsAt ? s : { ...s, left: null, seconds: Math.max(10, Math.min(600, s.seconds + a.by)) };
    }
    case 'start': return { ...s, view: 'doing', done: [], stoppedEarly: false, undo: null };
    case 'log': {
      if (s.done.length >= s.sets) return s;
      const entry: Entry = { move: s.snack, reps: a.reps ?? s.reps, seconds: null, weight: a.weight ?? s.weight }, done = [...s.done, entry];
      return { ...s, done, weight: entry.weight, ...onward(s, done.length), view: done.length >= s.sets ? 'done' : s.view, undo: keep(s, `Set ${done.length} saved`) };
    }
    case 'time-start': return { ...s, endsAt: a.now + (s.left ?? s.seconds) * 1000 };
    case 'time-pause': return s.endsAt ? { ...s, left: Math.max(1, Math.ceil((s.endsAt - a.now) / 1000)), endsAt: null } : s;
    case 'time-end': {
      if (s.done.length >= s.sets) return s;
      const did = s.endsAt ? s.seconds : s.seconds - (s.left ?? 0), done = [...s.done, { move: s.snack, reps: null, seconds: Math.max(1, did), weight: s.weight }];
      return { ...s, done, endsAt: null, left: null, ...onward(s, done.length), view: done.length >= s.sets ? 'done' : s.view, undo: keep({ ...s, endsAt: null, left: null }, `Set ${done.length} saved`) };
    }
    case 'stop': return { ...s, view: s.done.length ? 'done' : 'offer', stoppedEarly: s.done.length > 0, endsAt: null, left: null, undo: s.done.length ? s.undo : keep({ ...s, endsAt: null }, 'Stopped. Nothing was saved') };
    case 'resume': return { ...s, view: 'doing', stoppedEarly: false, undo: null };
    case 'slot': return { ...s, slot: a.at, undo: keep(s, `Moved to ${clock(a.at)}`) };
    case 'remind': return { ...s, reminders: { ...s.reminders, ...a.patch }, undo: a.says ? keep(s, a.says) : s.undo };
    case 'skip': return { ...s, view: 'later', undo: keep(s, 'Skipped for today') };
    case 'undo': return s.undo ? s.undo.back : s;
    case 'queue': { const first = a.moves[0]; return first ? { ...s, ...fresh(first), mode: s.mode, queue: a.moves, sets: a.moves.length } : s; }
    case 'again': return { ...s, ...fresh(ORDER[(ORDER.indexOf(s.snack as MoveId) + 1) % ORDER.length]), view: 'offer', undo: null };
  }
}

/** Sets tonight that a snack has already covered. */
export function covered(s: State, move: MoveId): number {
  if (!s.counts) return 0;
  return Math.min(PLAN.find((p) => p.move === move)?.sets ?? 0, s.done.filter((e) => e.move === move).length);
}
export function tonight(s: State): { sets: number; minutes: number; off: number } {
  const all = PLAN.reduce((n, p) => n + p.sets, 0), off = ORDER.reduce((n, m) => n + covered(s, m), 0);
  return { sets: all - off, minutes: (all - off) * MIN_PER_SET, off };
}
export const totalReps = (s: State): number => s.done.reduce((n, e) => n + (e.reps ?? 0), 0);
/** "20 squats" or "80 seconds of squats", with any weight. */
export function didText(s: State): string {
  const parts = [...new Set(s.done.map((e) => e.move))].map((move) => {
    const { unit } = SNACKS[move], own = s.done.filter((e) => e.move === move), reps = own.reduce((n, e) => n + (e.reps ?? 0), 0), sec = own.reduce((n, e) => n + (e.seconds ?? 0), 0);
    return reps && sec ? `${reps} ${unit} plus ${lengthText(sec)}` : sec ? `${lengthText(sec)} of ${unit}` : `${reps} ${unit}`;
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] ?? '';
}
export const entryText = (e: Entry): string => (e.reps !== null ? `${e.reps}` : lengthText(e.seconds ?? 0));
export const planText = (s: State): string => (s.mode === 'time' ? (s.sets === 1 ? lengthText(s.seconds) : `${s.sets} sets of ${lengthText(s.seconds)}`) : `${s.sets} sets of ${s.reps}`);
/** How long a number of sets takes as a snack. */
export const snackMinutes = (sets: number): number => Math.round(sets * 2.5);
/** Free moments still ahead today that fit the reminders, first one first. */
export function moments(s: State, after = 640, all = false): number[] {
  const { on, paused, free, most, to } = s.reminders; if (!on || paused !== 'no') return [];
  const end = to === '12:00 PM' ? 720 : to === '3:00 PM' ? 900 : 1020;
  return DAY.filter((b) => b.name === null && b.from > after && b.from < end && b.to - b.from >= free).map((b) => b.from).slice(0, Math.max(0, all ? most : most - 1));
}
export const cueNow = (s: State): string => (s.way === 'easier' ? SNACKS[s.snack].easier : s.way === 'harder' ? SNACKS[s.snack].harder : SNACKS[s.snack].cues[Math.min(s.done.length, 2)]);

const start = (s: State = initial) => reducer(s, { type: 'start' }), log = (s: State) => reducer(s, { type: 'log' });
/** The main states, by the name in the address. */
export const NAMED: Record<string, () => State> = {
  offer: () => initial,
  doing: () => start(),
  timed: () => start({ ...initial, mode: 'time' }),
  second: () => log(start()),
  done: () => log(log(start())),
  later: () => ({ ...log(log(start())), view: 'later', undo: null }),
  notice: () => ({ ...initial, view: 'notice' }),
  reminders: () => ({ ...initial, view: 'reminders' }),
};
export type Flow = { s: State; act: (a: Action) => void; /** Seconds left in a running or paused timed set. */ left: number; running: boolean };

export function useFlow(name: string | null): Flow {
  const [s, act] = useReducer(reducer, name, (n) => (NAMED[n ?? 'offer'] ?? NAMED.offer)());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!s.endsAt) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => { const t = Date.now(); setNow(t); if (s.endsAt && t >= s.endsAt) act({ type: 'time-end' }); }, 200);
    return () => clearInterval(timer);
  }, [s.endsAt]);
  const left = s.endsAt ? Math.max(0, Math.ceil((s.endsAt - now) / 1000)) : s.left ?? s.seconds;
  return useMemo(() => ({ s, act, left, running: s.endsAt !== null }), [s, left]);
}
