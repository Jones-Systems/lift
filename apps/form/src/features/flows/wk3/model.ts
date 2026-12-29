// One cue at the right moment: the whole flow as plain data. A set goes set up, lower, press, finish. One cue is on screen
// at a time, and logging is possible at every step with the planned numbers already filled in.

export type Step = 'setup' | 'lower' | 'press' | 'finish';
export const STEPS: readonly Step[] = ['setup', 'lower', 'press', 'finish'];
export const STEP_NAME: Record<Step, string> = { setup: 'Set up', lower: 'Lower', press: 'Press', finish: 'Finish' };

export type MoveId = 'bench-press' | 'back-squat' | 'push-up';
export type Move = {
  id: MoveId; name: string; sets: number; reps: number; /** Pounds, or null for bodyweight. */ weight: number | null; restSeconds: number;
  /** Every step has one cue in use and others to swap in. Few enough words to read from across the room. */
  cues: Record<Step, readonly string[]>;
};

export const WORKOUT = 'Press and squat';
export const MOVES: readonly Move[] = [
  { id: 'bench-press', name: 'Bench press', sets: 3, reps: 8, weight: 95, restSeconds: 90, cues: {
    setup: ['Feet flat, shoulders back', 'Eyes right under the bar', 'Hands just past your shoulders'],
    lower: ['Slowly, to your chest', 'Elbows halfway out', 'Wrists over elbows'],
    press: ['Push up, breathe out', 'Push yourself into the bench', 'Drive through your feet'],
    finish: ['Last rep, then rack it', 'Arms straight, then rack it'],
  } },
  { id: 'back-squat', name: 'Back squat', sets: 3, reps: 8, weight: 115, restSeconds: 90, cues: {
    setup: ['Big breath, belly firm', 'Feet a little turned out', 'Bar across your upper back'],
    lower: ['Sit between your feet', 'Knees follow your toes', 'Keep your heels down'],
    press: ['Push the floor away', 'Chest and hips rise together', 'Stand up, breathe out'],
    finish: ['Last rep, then rack it', 'Stand tall, walk it in'],
  } },
  { id: 'push-up', name: 'Push-up', sets: 2, reps: 10, weight: null, restSeconds: 60, cues: {
    setup: ['One line, head to heels', 'Hands under your shoulders', 'Squeeze your legs'],
    lower: ['Chest toward the floor', 'Elbows angle back', 'Hips stay level'],
    press: ['Push the floor away', 'Breathe out as you rise', 'Keep that one line'],
    finish: ['Last rep, then knees down'],
  } },
];

export type SetEntry = { reps: number; weight: number | null; logged: boolean };
export type Place = { move: number; set: number };
export type Screen = 'plan' | 'set' | 'rest' | 'stopped' | 'done';
export type State = {
  screen: Screen; at: Place; step: Step; sets: readonly (readonly SetEntry[])[];
  /** Which cue is in use, by `move:step`. The choice stays for the sets that follow. */ cue: Readonly<Record<string, number>>;
  /** What is open in the middle of a set. */ panel: null | 'numbers' | 'stop';
  /** The set the numbers panel changes, and all numbers as they were when it opened. */ editing: number; before: State['sets'] | null;
  /** The set logged last, for Undo. */ last: Place | null;
  /** When the rest ends, in clock time, so time away from the app counts. */ restEnds: number;
  /** Cues move on by themselves. */ handsFree: boolean; /** The hands-free clock is going. It waits for a tap before every set. */ running: boolean;
  /** Goes up when a step is asked for again, so its movement plays again. */ turn: number;
  sound: boolean;
};

export type Action =
  | { type: 'start' | 'next' | 'swapCue' | 'openNumbers' | 'openStop' | 'close' | 'putBack' | 'undo' | 'skip' | 'stop' | 'resume' | 'again' | 'handsFree' | 'sound' | 'interrupted' }
  | { type: 'goto'; step: Step } | { type: 'log' | 'moreRest' | 'restOver'; now: number }
  | { type: 'edit'; field: 'reps' | 'weight'; by: 1 | -1 } | { type: 'choose'; set: number };

const planned = (): State['sets'] => MOVES.map((m) => Array.from({ length: m.sets }, () => ({ reps: m.reps, weight: m.weight, logged: false })));
export const START: State = {
  screen: 'plan', at: { move: 0, set: 0 }, step: 'setup', sets: planned(), cue: {}, panel: null, editing: 0, before: null, last: null,
  restEnds: 0, handsFree: false, running: false, turn: 0, sound: false,
};

export const moveOf = (s: State): Move => MOVES[s.at.move];
export const setOf = (s: State): SetEntry => s.sets[s.at.move][s.at.set];
export const cueOf = (s: State, step: Step = s.step): string => { const m = moveOf(s), list = m.cues[step]; return list[(s.cue[`${m.id}:${step}`] ?? 0) % list.length]; };
export const nextStep = (step: Step): Step | null => STEPS[STEPS.indexOf(step) + 1] ?? null;
/** The set after a place, going on to the next movement, or null after the last. */
export function after(at: Place): Place | null {
  if (at.set + 1 < MOVES[at.move].sets) return { move: at.move, set: at.set + 1 };
  return at.move + 1 < MOVES.length ? { move: at.move + 1, set: 0 } : null;
}
export const loadText = (weight: number | null): string => (weight === null ? 'bodyweight' : `${weight} lb`);
export const loggedSets = (s: State): number => s.sets.flat().filter((x) => x.logged).length;
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
/** Seconds of rest left. */
export const restLeft = (s: State, now: number): number => Math.max(0, Math.ceil((s.restEnds - now) / 1000));

/** Seconds to get from the phone into position, and a roomy guess at one rep. A cue half way through the set need not be exact. */
export const GET_READY = 10, REP = 4.5;
/** How long a cue stays up hands-free, in seconds. Set up is time to get into place, lower is the first half of the reps, press the second. */
export function holdFor(s: State): number | null {
  if (s.step === 'finish') return null;
  return s.step === 'setup' ? GET_READY : Math.round(setOf(s).reps * REP / 2);
}

const change = (sets: State['sets'], at: Place, how: (x: SetEntry) => SetEntry): State['sets'] => sets.map((list, m) => (m === at.move ? list.map((x, i) => (i === at.set ? how(x) : x)) : list));
const fresh = { step: 'setup', panel: null, running: false } as const;

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case 'start': return { ...s, ...fresh, screen: 'set' };
    // A tap anywhere. It wakes a waiting hands-free clock first; otherwise it brings the next cue. It never logs.
    case 'next': {
      if (s.panel) return s;
      if (s.screen === 'rest') return { ...s, ...fresh, screen: 'set' };
      if (s.screen !== 'set') return s;
      const to = nextStep(s.step);
      if (!to) return s;
      return s.handsFree && !s.running ? { ...s, running: true } : { ...s, step: to };
    }
    case 'goto': return { ...s, panel: null, step: a.step, turn: s.turn + 1, running: s.handsFree && a.step !== 'setup' };
    case 'swapCue': { const m = moveOf(s), key = `${m.id}:${s.step}`; return { ...s, cue: { ...s.cue, [key]: ((s.cue[key] ?? 0) + 1) % m.cues[s.step].length } }; }
    case 'openNumbers': return { ...s, panel: 'numbers', editing: s.at.set, before: s.sets };
    case 'openStop': return { ...s, panel: 'stop' };
    case 'close': return { ...s, panel: null, before: null };
    case 'choose': return { ...s, editing: a.set };
    case 'edit': {
      const at = { move: s.at.move, set: s.editing }, was = s.sets[at.move][at.set];
      if (a.field === 'reps') return { ...s, sets: change(s.sets, at, (x) => ({ ...x, reps: Math.min(50, Math.max(0, x.reps + a.by)) })) };
      if (was.weight === null) return s;
      const weight = Math.min(600, Math.max(0, was.weight + 5 * a.by));
      // A new weight is meant for the sets still to come as well. Sets already logged keep what was lifted.
      return { ...s, sets: s.sets.map((list, m) => (m === at.move ? list.map((x, i) => (i === at.set || (i > at.set && !x.logged) ? { ...x, weight } : x)) : list)) };
    }
    case 'putBack': return s.before ? { ...s, sets: s.before } : s;
    case 'log': {
      const sets = change(s.sets, s.at, (x) => ({ ...x, logged: true })), to = after(s.at), done = { ...s, ...fresh, sets, last: s.at, before: null };
      return to ? { ...done, at: to, screen: 'rest', restEnds: a.now + moveOf(s).restSeconds * 1000 } : { ...done, screen: 'done' };
    }
    // Back to the end of that set, with its numbers, ready to change or log again.
    case 'undo': return s.last ? { ...s, ...fresh, screen: 'set', step: 'finish', at: s.last, sets: change(s.sets, s.last, (x) => ({ ...x, logged: false })), last: null } : s;
    case 'moreRest': return { ...s, restEnds: Math.max(s.restEnds, a.now) + 30_000 };
    case 'restOver': return s.screen === 'rest' && !s.panel && restLeft(s, a.now) === 0 ? { ...s, ...fresh, screen: 'set' } : s;
    case 'skip': return s.at.move + 1 < MOVES.length ? { ...s, ...fresh, screen: 'set', at: { move: s.at.move + 1, set: 0 } } : { ...s, ...fresh, screen: 'done' };
    case 'stop': return { ...s, ...fresh, screen: 'stopped' };
    case 'resume': return { ...s, ...fresh, screen: 'set' };
    case 'again': return { ...START, sound: s.sound, handsFree: s.handsFree };
    case 'handsFree': { const on = !s.handsFree; return { ...s, handsFree: on, running: on && s.screen === 'set' && s.step !== 'setup' }; }
    case 'sound': return { ...s, sound: !s.sound };
    // A call or a locked phone: the cues wait where they are.
    case 'interrupted': return s.running ? { ...s, running: false } : s;
  }
}

/** The addresses that open each main state directly. */
export const OPENINGS = ['plan', 'setup', 'lower', 'press', 'finish', 'hands-free', 'numbers', 'rest', 'next-move', 'squat', 'push-up', 'stop', 'stopped', 'done'] as const;
export type Opening = (typeof OPENINGS)[number];
export function openAt(name: string | null, now: number): State {
  const run = (...list: Action[]) => list.reduce(reduce, START), go = (step: Step): Action => ({ type: 'goto', step }), log: Action = { type: 'log', now }, next: Action = { type: 'next' };
  switch (name as Opening) {
    case 'setup': return run({ type: 'start' });
    case 'lower': case 'press': case 'finish': return run({ type: 'start' }, go(name as Step));
    case 'hands-free': return run({ type: 'handsFree' }, { type: 'start' });
    case 'numbers': return run({ type: 'start' }, go('finish'), { type: 'openNumbers' });
    case 'rest': return run({ type: 'start' }, go('finish'), log);
    case 'next-move': return run({ type: 'start' }, log, next, log, next, go('finish'), log);
    case 'squat': return run({ type: 'start' }, { type: 'skip' }, go('lower'));
    case 'push-up': return run({ type: 'start' }, { type: 'skip' }, { type: 'skip' }, go('lower'));
    case 'stop': return run({ type: 'start' }, log, next, { type: 'openStop' });
    case 'stopped': return run({ type: 'start' }, log, next, { type: 'stop' });
    case 'done': { let s = run({ type: 'start' }); while (s.screen !== 'done') s = reduce(reduce(s, log), next); return s; }
    default: return START;
  }
}
/** What the person is looking at, by name. */
export function screenName(s: State): string {
  if (s.screen === 'plan') return 'What is in it';
  if (s.screen === 'done') return 'All sets done';
  if (s.screen === 'stopped') return 'Stopped for now';
  if (s.panel) return s.panel === 'numbers' ? 'Change the numbers' : 'Stop or skip';
  return s.screen === 'rest' ? 'Rest' : `Cue: ${STEP_NAME[s.step]}`;
}
