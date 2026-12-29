// One short path through a session, shared by the ten versions: today, getting ready, working, resting and done.
// Nothing here is drawn, and nothing here starts by itself: a rest that ends only says that you may begin.
export type Phase = 'today' | 'ready' | 'work' | 'rest' | 'done';
export type MoveKey = 'lunge' | 'calf';
export type Move = {
  key: MoveKey; figure: 'reverse-lunge' | 'calf-raise'; name: string; many: string; sets: number; reps: number;
  /** Said after the count: "on each leg", or nothing. */ each: string;
  /** Pounds in each hand. Null means bodyweight. */ weight: number | null;
  setup: string; cues: readonly [string, string, string]; last: string;
};
export const MOVES: Record<MoveKey, Move> = {
  lunge: {
    key: 'lunge', figure: 'reverse-lunge', name: 'Reverse lunge', many: 'lunges', sets: 3, reps: 8, each: 'on each leg', weight: 15,
    setup: 'Pick up two dumbbells and leave a long step of space behind you.',
    cues: ['Step back and lower straight down.', 'Keep your front foot flat on the floor.', 'Rise by pressing through your front foot.'],
    last: 'Last Thursday: 8 on each leg, 15 lb.',
  },
  calf: {
    key: 'calf', figure: 'calf-raise', name: 'Calf raise', many: 'calf raises', sets: 2, reps: 12, each: '', weight: null,
    setup: 'Put the dumbbells down and stand within reach of a wall.',
    cues: ['Rise until you are high on your toes.', 'Pause for a moment at the top.', 'Lower slowly until your heels touch.'],
    last: 'Last Thursday: 12, bodyweight.',
  },
};
export const SESSION = { name: 'Steady legs', day: 'Tuesday', minutes: 16, rest: 60 } as const;
export type Step = { move: MoveKey; set: number };
export const PLAN: readonly Step[] = (['lunge', 'calf'] as const).flatMap((move) => Array.from({ length: MOVES[move].sets }, (_, i) => ({ move, set: i + 1 })));

export type Done = { reps: number; weight: number | null };
export type State = {
  phase: Phase; /** The step being prepared, worked or rested towards. */ at: number;
  sets: readonly (Done | null)[]; reps: number; weight: number | null;
  left: number; whole: number; held: boolean; note: string; /** Put off to tomorrow from Today. */ later: boolean; saved: boolean;
  /** What just happened, in a sentence, and the state it can go back to. */ said: string | null; before: State | null;
};
export type Action =
  | { type: 'prepare' } | { type: 'start' } | { type: 'log' } | { type: 'next' } | { type: 'tick' } | { type: 'more' }
  | { type: 'reps'; by: number } | { type: 'weight'; by: number } | { type: 'fix'; index: number; by: number }
  | { type: 'finish' } | { type: 'hold' } | { type: 'resume' } | { type: 'undo' } | { type: 'later' } | { type: 'save' } | { type: 'close' } | { type: 'note'; text: string };

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** Numbers up to ninety-nine as a book would set them. */
export const words = (n: number): string => (n <= 20 ? WORDS[Math.max(0, n)] : n > 99 ? String(n) : `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${WORDS[n % 10]}` : ''}`);
export const upper = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const clock = (sec: number): string => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
export const stepOf = (s: State): Step => PLAN[Math.min(s.at, PLAN.length - 1)];
export const moveOf = (s: State): Move => MOVES[stepOf(s).move];
export const load = (weight: number | null): string => (weight === null ? 'Bodyweight' : `${weight} lb in each hand`);
export const reps = (n: number, m: Move): string => `${n}${m.each ? ` ${m.each}` : ' reps'}`;
export const setsDone = (s: State): number => s.sets.filter(Boolean).length;
/** Every rep of one movement, counting both legs. */
export const total = (s: State, move: MoveKey): number => s.sets.reduce((n, d, i) => n + (d && PLAN[i].move === move ? d.reps * (MOVES[move].each ? 2 : 1) : 0), 0);
/** What was done, as one sentence. */
export function summary(s: State): string {
  const l = total(s, 'lunge'), c = total(s, 'calf'), parts = [l ? `${words(l)} lunges` : '', c ? `${words(c)} calf raises` : ''].filter(Boolean);
  return parts.length ? `You did ${parts.join(' and ')}.` : 'You stopped before the first set, and that is fine.';
}

const blank: State = { phase: 'today', at: 0, sets: PLAN.map(() => null), reps: MOVES.lunge.reps, weight: MOVES.lunge.weight, left: 0, whole: SESSION.rest, held: false, note: '', later: false, saved: false, said: null, before: null };
const target = (s: State, at: number): Pick<State, 'at' | 'reps' | 'weight'> => {
  const m = MOVES[PLAN[at].move], same = PLAN[s.at].move === PLAN[at].move;
  return { at, reps: m.reps, weight: same ? s.weight : m.weight };
};
const undoable = (s: State, next: State, said: string): State => ({ ...next, said, before: { ...s, before: null, said: null } });

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'prepare': return { ...blank, phase: 'ready', note: s.note };
    case 'start': return s.phase === 'ready' ? { ...s, phase: 'work', said: null, before: null } : s;
    case 'log': {
      if (s.phase !== 'work') return s;
      const sets = s.sets.map((d, i) => (i === s.at ? { reps: s.reps, weight: s.weight } : d)), said = s.at === PLAN.length - 1 ? 'The last set is saved.' : `Set ${stepOf(s).set} is saved.`;
      if (s.at === PLAN.length - 1) return undoable(s, { ...s, sets, phase: 'done' }, said);
      return undoable(s, { ...s, sets, ...target(s, s.at + 1), phase: 'rest', left: SESSION.rest, whole: SESSION.rest }, said);
    }
    case 'next': return s.phase === 'rest' ? { ...s, phase: 'ready', left: 0, held: false } : s;
    case 'tick': return s.phase !== 'rest' || s.held ? s : s.left <= 1 ? reducer(s, { type: 'next' }) : { ...s, left: s.left - 1 };
    case 'more': return s.phase === 'rest' ? { ...s, left: s.left + 30, whole: Math.max(s.whole, s.left + 30) } : s;
    case 'reps': return { ...s, reps: Math.min(30, Math.max(1, s.reps + a.by)) };
    case 'weight': return s.weight === null ? s : { ...s, weight: Math.min(100, Math.max(5, s.weight + a.by)) };
    case 'fix': return { ...s, sets: s.sets.map((d, i) => (d && i === a.index ? { ...d, reps: Math.min(30, Math.max(1, d.reps + a.by)) } : d)) };
    case 'finish': return undoable(s, { ...s, phase: 'done', held: false }, 'You finished early.');
    case 'hold': return { ...s, held: true };
    case 'resume': return { ...s, held: false };
    case 'undo': return s.before ?? s;
    case 'later': return undoable(s, { ...s, later: true }, 'Moved to Wednesday.');
    case 'save': return undoable(s, { ...blank, saved: true, note: s.note, sets: s.sets }, 'Your session is saved.');
    case 'close': return { ...s, said: null, before: null };
    case 'note': return { ...s, note: a.text };
  }
}

/** The main moments, by name, for `&state=`. */
const PART_WAY = 38;
export function opening(name: string | null): State {
  const run = (...actions: Action[]) => actions.reduce(reducer, blank);
  const set: Action[] = [{ type: 'start' }, { type: 'log' }, { type: 'next' }];
  switch (name) {
    case 'ready': return run({ type: 'prepare' });
    case 'work': return run({ type: 'prepare' }, ...set, { type: 'start' });
    case 'rest': return { ...run({ type: 'prepare' }, ...set, { type: 'start' }, { type: 'log' }), left: PART_WAY };
    case 'held': return { ...run({ type: 'prepare' }, ...set, { type: 'start' }), held: true };
    case 'done': return run({ type: 'prepare' }, ...set, ...set, ...set, ...set, ...set);
    default: return blank;
  }
}
