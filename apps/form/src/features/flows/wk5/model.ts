// The workout as data: which exercises there are, what has been logged, what is open and what is left.
// No drawing and no clock of its own, so the rules can be checked on their own (see flow.check.mjs).
export type MoveId = 'back-squat' | 'bench-press' | 'bent-over-row' | 'reverse-lunge' | 'push-up';
export type Logged = Readonly<{ reps: number; kg: number }>;
export type Item = Readonly<{
  id: MoveId; name: string; reps: number; /** 0 is bodyweight. */ kg: number; sets: number; eachSide: boolean; /** A weight in each hand. */ pair: boolean;
  /** The first one is the one to think about. */ cues: readonly string[]; last: string;
  logged: readonly Logged[]; draft: Logged; out: boolean;
}>;
export type UndoKind = 'log' | 'change' | 'remove' | 'add' | 'later' | 'out';
type Undo = Readonly<{ id: MoveId; kind: UndoKind; item: Item; order: readonly MoveId[]; rest: Rest | null }>;
export type Rest = Readonly<{ endsAt: number; seconds: number }>;
export type State = Readonly<{
  phase: 'plan' | 'on' | 'saved'; items: readonly Item[]; open: MoveId | null;
  /** A logged set being changed, counted from 0. */ editing: number | null; editDraft: Logged | null;
  options: boolean; asking: boolean; rest: Rest | null; undo: Undo | null;
}>;
export type Action =
  | { type: 'open'; id: MoveId } | { type: 'close' } | { type: 'start' } | { type: 'log'; now: number }
  | { type: 'step'; field: 'reps' | 'kg'; by: 1 | -1 } | { type: 'edit'; set: number } | { type: 'edit-cancel' } | { type: 'edit-save' } | { type: 'edit-remove' }
  | { type: 'options' } | { type: 'add-set' } | { type: 'later' } | { type: 'leave-out' } | { type: 'put-back'; id: MoveId }
  | { type: 'undo' } | { type: 'rest-more' } | { type: 'rest-end' } | { type: 'ask' } | { type: 'keep-going' } | { type: 'save' } | { type: 'leave' } | { type: 'reopen' };

export const REST_SECONDS = 90, KG_STEP = 2.5, MOST_SETS = 6, MINUTES_PER_SET = 2.5;
export const WORKOUT = 'Full-body strength';

const item = (id: MoveId, name: string, sets: number, reps: number, kg: number, last: string, cues: string[], hands: Pick<Item, 'eachSide' | 'pair'> = { eachSide: false, pair: false }): Item =>
  ({ id, name, sets, reps, kg, last, cues, ...hands, logged: [], draft: { reps, kg }, out: false });
const ITEMS: readonly Item[] = [
  item('back-squat', 'Back squat', 3, 8, 40, '8, 8, 7 at 40 kg', ['Sit down between your feet', 'Knees follow your toes', 'Whole foot stays flat']),
  item('bench-press', 'Bench press', 3, 8, 30, '8, 8, 8 at 27.5 kg', ['Lower the bar slowly to your lower chest', 'Shoulder blades back and down', 'Forearms stay upright']),
  item('bent-over-row', 'Bent-over row', 3, 10, 25, '10, 10, 9 at 25 kg', ['Pull toward your belly', 'Back stays at one angle', 'Elbows close to your ribs']),
  item('reverse-lunge', 'Reverse lunge', 2, 8, 8, '8, 8 with 8 kg each', ['Drop straight down', 'Front foot stays flat', 'Front knee follows your toes'], { eachSide: true, pair: true }),
  item('push-up', 'Push-up', 2, 8, 0, '8, 7', ['Keep one long line', 'Elbows angle back, not straight out', 'Head, hips and heels move together']),
];

export const START: State = { phase: 'plan', items: ITEMS, open: null, editing: null, editDraft: null, options: false, asking: false, rest: null, undo: null };

export const itemOf = (s: State, id: MoveId | null): Item | null => s.items.find((x) => x.id === id) ?? null;
export const leftOf = (x: Item): number => (x.out ? 0 : Math.max(0, x.sets - x.logged.length));
export const setsLeft = (s: State): number => s.items.reduce((n, x) => n + leftOf(x), 0);
export const setsDone = (s: State): number => s.items.reduce((n, x) => n + x.logged.length, 0);
/** The first one down the list that still has sets. Anything passed over because a machine was taken comes round again. */
export const nextOf = (s: State): MoveId | null => s.items.find((x) => leftOf(x) > 0)?.id ?? null;
export const minutesLeft = (s: State): number => Math.max(5, Math.round(setsLeft(s) * MINUTES_PER_SET / 5) * 5);
export const restLeft = (rest: Rest | null, now: number): number => (rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0);

export const kgWords = (kg: number, pair = false): string => (kg > 0 ? `${kg} kg${pair ? ' each hand' : ''}` : 'bodyweight');
export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
export const planWords = (x: Item): string => `${plural(x.sets, 'set')} of ${x.reps}${x.eachSide ? ' each side' : ''}, ${kgWords(x.kg, x.pair)}`;
export const doneWords = (x: Item): string => {
  const same = x.logged.every((l) => l.kg === x.logged[0].kg), reps = x.logged.map((l) => l.reps).join(', ');
  return same ? `${reps}${x.logged[0].kg ? ' at' : ','} ${kgWords(x.logged[0].kg)}${x.pair && x.logged[0].kg ? ' each' : ''}` : x.logged.map((l) => `${l.reps} at ${kgWords(l.kg)}`).join(', ');
};
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const change = (s: State, id: MoveId, patch: Partial<Item>): State => ({ ...s, items: s.items.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
const remember = (s: State, x: Item, kind: UndoKind): Undo => ({ id: x.id, kind, item: x, order: s.items.map((i) => i.id), rest: s.rest });
const settled = { editing: null, editDraft: null, options: false, asking: false } as const;
const stepped = (l: Logged, field: 'reps' | 'kg', by: number): Logged =>
  (field === 'reps' ? { ...l, reps: Math.min(50, Math.max(1, l.reps + by)) } : { ...l, kg: Math.min(400, Math.max(0, l.kg + by * KG_STEP)) });

export function reduce(s: State, a: Action): State {
  const x = itemOf(s, s.open);
  switch (a.type) {
    case 'open': return s.phase === 'saved' ? s : { ...s, ...settled, open: a.id };
    case 'close': return { ...s, ...settled, open: null };
    case 'start': return { ...s, ...settled, phase: 'on', open: nextOf(s) };
    case 'log': {
      if (!x || s.phase !== 'on') return s;
      const over = x.logged.length + 1 >= x.sets;
      const after = change({ ...s, ...settled, undo: remember(s, x, 'log') }, x.id, { logged: [...x.logged, x.draft], sets: Math.max(x.sets, x.logged.length + 1), draft: { reps: x.reps, kg: x.draft.kg } });
      const next = nextOf(after);
      return { ...after, open: over ? next : x.id, rest: next ? { endsAt: a.now + REST_SECONDS * 1000, seconds: REST_SECONDS } : null };
    }
    case 'step': {
      if (!x) return s;
      if (s.editDraft) return { ...s, editDraft: stepped(s.editDraft, a.field, a.by) };
      return change(s, x.id, { draft: stepped(x.draft, a.field, a.by) });
    }
    case 'edit': return x?.logged[a.set] ? { ...s, ...settled, editing: a.set, editDraft: x.logged[a.set] } : s;
    case 'edit-cancel': return { ...s, ...settled };
    case 'edit-save': return x && s.editing !== null && s.editDraft
      ? change({ ...s, ...settled, undo: remember(s, x, 'change') }, x.id, { logged: x.logged.map((l, i) => (i === s.editing ? s.editDraft! : l)) }) : s;
    case 'edit-remove': return x && s.editing !== null
      ? change({ ...s, ...settled, undo: remember(s, x, 'remove') }, x.id, { logged: x.logged.filter((_, i) => i !== s.editing) }) : s;
    case 'options': return { ...s, ...settled, options: !s.options };
    case 'add-set': return x && x.sets < MOST_SETS ? change({ ...s, ...settled, undo: remember(s, x, 'add') }, x.id, { sets: x.sets + 1 }) : s;
    case 'later': {
      if (!x) return s;
      const after: State = { ...s, ...settled, undo: remember(s, x, 'later'), items: [...s.items.filter((i) => i.id !== x.id), x] };
      return { ...after, open: nextOf(after) };
    }
    case 'leave-out': {
      if (!x) return s;
      const after = change({ ...s, ...settled, undo: remember(s, x, 'out') }, x.id, { out: true });
      return { ...after, open: nextOf(after), rest: nextOf(after) ? s.rest : null };
    }
    case 'put-back': return { ...change(s, a.id, { out: false }), ...settled, open: a.id, undo: s.undo?.id === a.id ? null : s.undo };
    case 'undo': {
      const u = s.undo; if (!u) return s;
      // Only what the change touched goes back. Anything done since, on another exercise, stays.
      const items = u.order.map((id) => (id === u.id ? u.item : itemOf(s, id)!));
      return { ...s, ...settled, items, open: u.id, undo: null, rest: u.kind === 'log' ? u.rest : s.rest };
    }
    case 'rest-more': return s.rest ? { ...s, rest: { endsAt: s.rest.endsAt + 30_000, seconds: s.rest.seconds + 30 } } : s;
    case 'rest-end': return { ...s, rest: null };
    case 'ask': return { ...s, ...settled, asking: true };
    case 'keep-going': return { ...s, ...settled, open: s.open ?? nextOf(s) };
    case 'save': return { ...s, ...settled, phase: 'saved', open: null, rest: null, undo: null };
    case 'leave': return START;
    case 'reopen': return { ...s, ...settled, phase: 'on', open: nextOf(s) };
  }
}

export const SCENES = ['plan', 'look', 'set', 'rest', 'elsewhere', 'change', 'options', 'comeback', 'finish', 'done', 'saved'] as const;
export type Scene = (typeof SCENES)[number];

/** Opens the flow part way through by doing what a person would do, so no scene can show something tapping cannot reach. */
export function sceneOf(name: string | null | undefined, now: number): State {
  const run = (s: State, ...actions: Action[]) => actions.reduce(reduce, s);
  const log: Action = { type: 'log', now }, done: Action = { type: 'rest-end' }, open = (id: MoveId): Action => ({ type: 'open', id });
  const on = run(START, { type: 'start' }), two = run(on, log, done, log);
  const all = run(on, ...ITEMS.flatMap((x) => Array.from({ length: x.sets }, () => log)));
  switch (name) {
    case 'look': return run(START, open('bench-press'));
    case 'set': return on;
    case 'rest': return two;
    case 'elsewhere': return run(two, log, done, open('bent-over-row'), log, done);
    case 'change': return run(two, done, { type: 'edit', set: 0 });
    case 'options': return run(two, log, done, { type: 'options' });
    case 'comeback': return run(two, log, open('bent-over-row'), log, log, log, open('reverse-lunge'), log, log, done);
    case 'finish': return run(two, log, done, { type: 'ask' });
    case 'done': return all;
    case 'saved': return run(all, { type: 'save' });
    default: return START;
  }
}

/** What the page that frames the preview is told. */
export function screenOf(s: State, resting: boolean): string {
  if (s.phase === 'saved') return 'Workout saved';
  if (s.phase === 'plan') return s.open ? 'Look before starting' : 'Before you start';
  if (s.asking) return 'Finish early';
  if (s.editing !== null) return 'Change a set';
  if (s.options) return 'Change an exercise';
  if (!s.open && !setsLeft(s)) return 'Every set done';
  return `${itemOf(s, s.open)?.name ?? 'Workout'}${resting ? ', resting' : ''}`;
}
