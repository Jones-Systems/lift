// Exercise snack, from a nudge to done. Everything the flow can do is here, as plain data: when Form asks, what a snack holds,
// what was recorded and how to take a step back. Sample content only; nothing is sent or kept.
export type MoveId = 'calf-raise' | 'reverse-lunge' | 'push-up' | 'lateral-raise' | 'biceps-curl';
export type Move = {
  id: MoveId; name: string; /** As the nudge lists it. */ plural: string; cue: string; easier: string;
  reps: number; /** How the amount reads: "About 8 each side". */ amount: string; /** Where the weight starts, in pounds. 0 is bodyweight. */ weight: number; /** Counted for each leg. */ sided?: boolean; needs: string;
};
export const MOVES: Record<MoveId, Move> = {
  'calf-raise': { id: 'calf-raise', name: 'Calf raise', plural: 'calf raises', cue: 'Rise tall, pause, then lower slowly.', easier: 'Rest your fingertips on a wall.', reps: 12, amount: 'About 12', weight: 0, needs: 'No equipment' },
  'reverse-lunge': { id: 'reverse-lunge', name: 'Reverse lunge', plural: 'reverse lunges', cue: 'Step back, then drop straight down.', easier: 'Hold a chair back. Go part way.', reps: 8, amount: 'About 8 each side', weight: 0, sided: true, needs: 'No equipment' },
  'push-up': { id: 'push-up', name: 'Push-up', plural: 'push-ups', cue: 'One long line, head to heels.', easier: 'Put your hands on a counter.', reps: 8, amount: 'About 8', weight: 0, needs: 'No equipment' },
  'lateral-raise': { id: 'lateral-raise', name: 'Lateral raise', plural: 'lateral raises', cue: 'Lift sideways to shoulder height.', easier: 'Go lighter, or without weights.', reps: 10, amount: 'About 10', weight: 5, needs: 'Two dumbbells' },
  'biceps-curl': { id: 'biceps-curl', name: 'Biceps curl', plural: 'biceps curls', cue: 'Lower slower than you lift.', easier: 'One arm at a time.', reps: 10, amount: 'About 10', weight: 10, needs: 'Two dumbbells' },
};
/** What Form offers, one after the other, day by day. */
export const SNACKS: readonly (readonly MoveId[])[] = [['calf-raise', 'reverse-lunge', 'push-up'], ['push-up', 'calf-raise']];
export const MOST_SETS = 6, MOST_ROUNDS = 3, WEIGHT_STEP = 5, MOST_WEIGHT = 100, MOST_REPS = 50, TIME_STEP = 15, LATER_MINUTES = 30, FIRST_TIME = 6 * 60, LAST_TIME = 21 * 60;

export type SetEntry = { reps: number; weight: number };
export type Item = { move: MoveId; status: 'todo' | 'done' | 'skipped'; /** How often it was done without counting. */ rounds: number; sets: SetEntry[] | null; easier: boolean };
export type Snack = { items: Item[]; at: number; round: number; tray: 'record' | 'swap' | null; set: number };
export type Settings = { on: boolean; twice: boolean; times: [number, number]; /** Monday first. */ days: boolean[]; /** No nudge before this day. */ from: number };
export type Place = 'lock' | 'move' | 'done' | 'when';
/** What the lock screen shows. */
export type Nudge = 'asking' | 'options' | 'later' | 'skipped' | 'stopped' | 'paused' | 'quiet';
export type Part = 'count' | 'time' | 'days';
export type State = {
  place: Place; nudge: Nudge; day: number; clock: number; settings: Settings; snack: Snack | null; part: Part; from: Place;
  /** Set when "in half an hour" was chosen. */ later: number | null; note: { text: string; before: State } | null;
};
export type Action =
  | { type: 'start' | 'options' | 'later' | 'not-today' | 'stop' | 'open-when' | 'close-when' | 'undo' | 'skip-ahead' | 'done' | 'easier' | 'skip' | 'add-set' | 'drop-set' | 'pause' | 'resume' | 'finish' | 'again' | 'close' | 'turn-off' | 'turn-on' | 'week-off' }
  | { type: 'go'; to: number } | { type: 'tray'; tray: 'record' | 'swap' } | { type: 'swap'; to: MoveId } | { type: 'reps' | 'weight'; by: 1 | -1 } | { type: 'pick-set'; set: number }
  | { type: 'all' } | { type: 'row'; at: number } | { type: 'tick'; at: number } | { type: 'part'; part: Part } | { type: 'twice'; twice: boolean } | { type: 'time'; which: 0 | 1; to: number } | { type: 'day'; day: number } | { type: 'days'; days: boolean[] };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const WEEKDAYS = [true, true, true, true, true, false, false], EVERY_DAY = WEEKDAYS.map(() => true);
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Day 0 of the sample is Tuesday, March 9. */
const FIRST_WEEKDAY = 1, FIRST_DATE = 9;
export const weekday = (day: number) => (day + FIRST_WEEKDAY) % 7;
export const dateText = (day: number) => DAY_NAMES[weekday(day)] + ', ' + new Date(Date.UTC(2027, 2, FIRST_DATE + day)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
export const timeText = (m: number, half = true) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')}${half ? (m < 720 ? ' am' : ' pm') : ''}`;
export const timesOf = (s: Settings): number[] => (s.twice ? [...s.times] : [s.times[0]]);

/** The next time Form asks by itself, or null when it is off. */
export function nextAsk({ settings, day, clock }: Pick<State, 'settings' | 'day' | 'clock'>): { day: number; time: number } | null {
  if (!settings.on) return null;
  for (let d = Math.max(day, settings.from); d < Math.max(day, settings.from) + 8; d += 1) if (settings.days[weekday(d)]) for (const time of timesOf(settings)) if (d > day || time > clock) return { day: d, time };
  return null;
}
export function whenText(s: Pick<State, 'settings' | 'day' | 'clock'>): string {
  const next = nextAsk(s); if (!next) return '';
  const away = next.day - s.day, on = away === 0 ? 'today' : away === 1 ? 'tomorrow' : away < 7 ? `on ${DAY_NAMES[weekday(next.day)]}` : `on ${dateText(next.day)}`;
  return `${on} at ${timeText(next.time)}`;
}
export function daysText(days: readonly boolean[]): string {
  const on = days.flatMap((d, i) => (d ? [i] : [])), same = (as: readonly boolean[]) => as.every((d, i) => d === days[i]);
  if (same(EVERY_DAY)) return 'every day'; if (same(WEEKDAYS)) return 'on weekdays'; if (same(WEEKDAYS.map((d) => !d))) return 'on weekends';
  const names = on.map((i) => (on.length === 1 ? DAY_NAMES[i] : DAY_NAMES[i].slice(0, 3))); return 'on ' + list(names);
}
export const list = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
export const offered = (day: number) => SNACKS[day % SNACKS.length];
export const weightText = (w: number) => (w ? `${w} lb` : 'bodyweight');
/** What one movement comes to, in words. Nothing is made up: without counting it only says that it was done. */
export function resultText(item: Item): string {
  if (item.status !== 'done') return item.status === 'skipped' ? 'Skipped' : 'Not done';
  if (!item.sets) return item.rounds > 1 ? `Done, ${item.rounds} times` : 'Done';
  const same = item.sets.every((x) => x.weight === item.sets![0].weight);
  const unit = MOVES[item.move].sided ? 'reps each side' : 'reps';
  return same ? `${item.sets.map((x) => x.reps).join(', ')} ${unit} · ${weightText(item.sets[0].weight)}` : item.sets.map((x) => `${x.reps} × ${weightText(x.weight)}`).join(', ');
}
/** Movements to choose instead: ones that are not in this snack. */
export const swapsFor = (snack: Snack): MoveId[] => (Object.keys(MOVES) as MoveId[]).filter((id) => !snack.items.some((i) => i.move === id));

const newItem = (move: MoveId): Item => ({ move, status: 'todo', rounds: 0, sets: null, easier: false });
export const newSnack = (day: number): Snack => ({ items: offered(day).map(newItem), at: 0, round: 1, tray: null, set: 0 });
const start = (state: State): State => ({ ...state, place: 'move', nudge: 'quiet', later: null, snack: newSnack(state.day), note: null });
const mark = (before: State, text: string, next: State): State => ({ ...next, note: { text, before: { ...before, note: null } } });
const setItem = (snack: Snack, change: (item: Item) => Item): Snack => ({ ...snack, items: snack.items.map((item, i) => (i === snack.at ? change(item) : item)) });
const lastSet = (item: Item): SetEntry => item.sets?.[item.sets.length - 1] ?? { reps: MOVES[item.move].reps, weight: MOVES[item.move].weight };

/** While someone is recording, every movement they come to has a set ready, filled in with the last one. */
function ready(snack: Snack, place: Place): Snack {
  if (snack.tray !== 'record') return snack;
  const item = snack.items[snack.at], want = place === 'done' ? 1 : snack.round, have = item.sets?.length ?? 0;
  const next = have >= want || item.status === 'done' && have ? snack : setItem(snack, (i) => ({ ...i, sets: [...(i.sets ?? []), lastSet(i)] }));
  return { ...next, set: next.items[next.at].sets!.length - 1 };
}
const at = (snack: Snack, to: number, place: Place): Snack => ready({ ...snack, at: to, set: 0, tray: snack.tray === 'record' ? 'record' : null }, place);
const change = (settings: Settings, by: Partial<Settings>): Settings => ({ ...settings, ...by });

export function reducer(state: State, action: Action): State {
  const { snack, settings } = state;
  switch (action.type) {
    case 'undo': return state.note ? state.note.before : state;
    case 'start': return start(state);
    case 'options': return { ...state, nudge: state.nudge === 'options' ? 'asking' : 'options', note: null };
    case 'later': return mark({ ...state, nudge: 'asking' }, '', { ...state, nudge: 'later', later: state.clock + LATER_MINUTES });
    case 'not-today': return mark({ ...state, nudge: 'asking' }, '', { ...state, nudge: 'skipped', later: null, settings: change(settings, { from: Math.max(settings.from, state.day + 1) }) });
    case 'stop': return mark({ ...state, nudge: 'asking' }, '', { ...state, nudge: 'stopped', later: null, settings: change(settings, { on: false }) });
    case 'open-when': return { ...state, place: 'when', from: state.place, note: null, part: 'time' };
    case 'close-when': return { ...state, place: state.from, note: null, nudge: state.from === 'lock' ? 'quiet' : state.nudge };
    case 'skip-ahead': {
      const next = state.later !== null ? { day: state.day, time: state.later } : nextAsk(state);
      return next ? { ...state, place: 'lock', nudge: 'asking', day: next.day, clock: next.time, later: null, note: null } : state;
    }
    case 'part': return { ...state, part: action.part, note: null };
    case 'twice': return { ...state, settings: change(settings, { twice: action.twice }), note: null };
    case 'time': {
      const times: [number, number] = [...settings.times]; times[action.which] = clamp(action.to, FIRST_TIME, LAST_TIME);
      // The second nudge always comes after the first; moving one pushes the other along.
      if (settings.twice || action.which === 0) { const gap = 60; if (action.which === 0) { times[0] = Math.min(times[0], LAST_TIME - gap); times[1] = Math.max(times[1], times[0] + gap); } else { times[1] = Math.max(times[1], FIRST_TIME + gap); times[0] = Math.min(times[0], times[1] - gap); } }
      return { ...state, settings: change(settings, { times }), note: null };
    }
    case 'day': { const days = settings.days.map((d, i) => (i === action.day ? !d : d)); return days.some(Boolean) ? { ...state, settings: change(settings, { days }), note: null } : state; }
    case 'days': return { ...state, settings: change(settings, { days: action.days }), note: null };
    case 'turn-off': return mark(state, 'Turned off', { ...state, later: null, settings: change(settings, { on: false }) });
    case 'turn-on': return { ...state, settings: change(settings, { on: true, from: 0 }), note: null };
    case 'week-off': return mark(state, 'A week off', { ...state, later: null, settings: change(settings, { from: state.day + 7 }) });
    default:
  }
  if (!snack) return state;
  const item = snack.items[snack.at], { name } = MOVES[item.move];
  // Undo leads back to the movement itself, with the list of other movements put away.
  const here: State = snack.tray === 'swap' ? { ...state, snack: { ...snack, tray: null } } : state;
  const onward = (items: Item[], text: string): State => {
    const left = items.findIndex((i, n) => n > snack.at && i.status === 'todo'), next = left >= 0 ? left : items.findIndex((i) => i.status === 'todo');
    if (next < 0) return mark(here, text, { ...state, place: 'done', snack: { ...snack, items, tray: null } });
    return mark(here, text, { ...state, snack: at({ ...snack, items }, next, 'move') });
  };
  switch (action.type) {
    case 'done': return onward(snack.items.map((i, n) => (n === snack.at ? { ...i, status: 'done', rounds: i.status === 'done' ? i.rounds : i.rounds + 1 } : i)), `${name} done`);
    case 'skip': return onward(snack.items.map((i, n) => (n === snack.at ? { ...i, status: i.rounds ? 'done' : 'skipped' } : i)), `${name} skipped`);
    case 'go': return { ...state, snack: at(snack, action.to, 'move'), note: null };
    case 'tray': return { ...state, note: null, snack: snack.tray === action.tray ? { ...snack, tray: null } : ready({ ...snack, tray: action.tray }, state.place) };
    case 'easier': return { ...state, note: null, snack: setItem(snack, (i) => ({ ...i, easier: !i.easier })) };
    case 'swap': return mark(here, `Swapped for ${MOVES[action.to].name.toLowerCase()}`, { ...state, snack: { ...setItem(snack, () => newItem(action.to)), tray: null } });
    case 'reps': case 'weight': return { ...state, note: null, snack: setItem(snack, (i) => ({ ...i, sets: (i.sets ?? []).map((x, n) => (n !== snack.set ? x : action.type === 'reps' ? { ...x, reps: clamp(x.reps + action.by, 1, MOST_REPS) } : { ...x, weight: clamp(x.weight + action.by * WEIGHT_STEP, 0, MOST_WEIGHT) })) })) };
    case 'pick-set': return { ...state, note: null, snack: { ...snack, set: action.set } };
    case 'add-set': return (item.sets?.length ?? 0) >= MOST_SETS ? state : { ...state, note: null, snack: { ...setItem(snack, (i) => ({ ...i, sets: [...(i.sets ?? []), lastSet(i)] })), set: item.sets?.length ?? 0 } };
    case 'drop-set': {
      const sets = (item.sets ?? []).filter((_, n) => n !== snack.set), none = !sets.length;
      return mark(state, none ? 'Not recording this one' : `Set ${snack.set + 1} removed`, { ...state, snack: { ...setItem(snack, (i) => ({ ...i, sets: none ? null : sets })), set: Math.max(0, Math.min(snack.set, sets.length - 1)), tray: none ? null : snack.tray } });
    }
    case 'pause': return { ...state, place: 'lock', nudge: 'paused', note: null };
    case 'resume': return { ...state, place: 'move', nudge: 'quiet', note: null };
    // Stopping early keeps what was done, and the movement on screen if its reps were recorded.
    case 'finish': return mark({ ...state, place: 'move', nudge: 'quiet' }, 'Not finished?', { ...state, place: 'done', nudge: 'quiet', snack: { ...snack, tray: null, items: snack.items.map((i) => (i.status === 'todo' && (i.rounds || i.sets) ? { ...i, status: 'done' } : i)) } });
    case 'again': return { ...state, place: 'move', note: null, snack: at({ ...snack, round: snack.round + 1, tray: snack.items.some((i) => i.sets) ? 'record' : null, items: snack.items.map((i) => (i.status === 'done' ? { ...i, status: 'todo' } : i)) }, Math.max(0, snack.items.findIndex((i) => i.status === 'done')), 'move') };
    case 'row': return { ...state, note: null, snack: snack.tray === 'record' && snack.at === action.at ? { ...snack, tray: null } : ready({ ...snack, at: action.at, tray: 'record', items: snack.items.map((i, n) => (n === action.at && i.status !== 'done' ? { ...i, status: 'done', rounds: 1 } : i)) }, 'done') };
    case 'tick': return { ...state, note: null, snack: { ...snack, tray: snack.at === action.at ? null : snack.tray, items: snack.items.map((i, n) => (n !== action.at ? i : i.status === 'done' ? { ...i, status: 'todo' } : { ...i, status: 'done', rounds: Math.max(1, i.rounds) })) } };
    case 'all': return mark(state, 'All ticked', { ...state, snack: { ...snack, items: snack.items.map((i) => ({ ...i, status: 'done', rounds: Math.max(1, i.rounds) })) } });
    case 'close': return { ...state, place: 'lock', nudge: 'quiet', snack: null, note: null };
    default: return state;
  }
}

export const FRESH: State = { place: 'lock', nudge: 'asking', day: 0, clock: 630, settings: { on: true, twice: false, times: [630, 930], days: WEEKDAYS, from: 0 }, snack: null, part: 'time', from: 'lock', later: null, note: null };
/** Every state a link can open, reached by the same taps a person would make. */
const PATHS: Record<string, readonly Action[]> = {
  nudge: [], options: [{ type: 'options' }], later: [{ type: 'later' }], skipped: [{ type: 'not-today' }], stopped: [{ type: 'stop' }],
  'move-1': [{ type: 'start' }], 'move-2': [{ type: 'start' }, { type: 'done' }], 'move-3': [{ type: 'start' }, { type: 'done' }, { type: 'done' }],
  easier: [{ type: 'start' }, { type: 'done' }, { type: 'easier' }], swap: [{ type: 'start' }, { type: 'done' }, { type: 'tray', tray: 'swap' }],
  record: [{ type: 'start' }, { type: 'tray', tray: 'record' }, { type: 'add-set' }], paused: [{ type: 'start' }, { type: 'done' }, { type: 'pause' }],
  done: [{ type: 'start' }, { type: 'done' }, { type: 'done' }, { type: 'done' }], 'done-edit': [{ type: 'start' }, { type: 'done' }, { type: 'done' }, { type: 'done' }, { type: 'row', at: 1 }],
  'done-early': [{ type: 'start' }, { type: 'done' }, { type: 'finish' }],
  when: [{ type: 'open-when' }], 'when-days': [{ type: 'open-when' }, { type: 'part', part: 'days' }], 'when-twice': [{ type: 'open-when' }, { type: 'twice', twice: true }], off: [{ type: 'open-when' }, { type: 'turn-off' }],
};
export const STATE_NAMES = Object.keys(PATHS);
export const openState = (name: string | null | undefined): State => (PATHS[name ?? ''] ?? []).reduce(reducer, FRESH);
/** The name of what is on screen, in the same words as the links. */
export function screenOf(s: State): string {
  if (s.place === 'lock') return s.nudge === 'asking' ? 'nudge' : s.nudge;
  if (s.place === 'when') return !s.settings.on ? 'off' : s.part === 'days' ? 'when-days' : s.settings.twice ? 'when-twice' : 'when';
  if (s.place === 'done') return s.snack?.tray === 'record' ? 'done-edit' : s.snack?.items.some((i) => i.status !== 'done') ? 'done-early' : 'done';
  return s.snack!.tray ?? (s.snack!.items[s.snack!.at].easier ? 'easier' : `move-${s.snack!.at + 1}`);
}
