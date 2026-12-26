// Progress page data: one sample training log that every number on the page comes from, so the week totals, the
// month totals, the minutes and the history always agree. Weights are in kilograms; push-ups and other
// bodyweight moves have no weight, so they are counted in repetitions. All of it is invented sample content.
import { useSyncExternalStore } from 'react';
import { MOVES, type AppState, type LiftId, type MoveId, type RangeId, type SetItem } from '../model';

/* ---------------- history open or closed ---------------- */

// The page and its seat button are separate components, so this one bit lives beside both of them.
let historyOpen = false;
const listeners = new Set<() => void>();
const setHistory = (open: boolean) => {
  if (open === historyOpen) return;
  historyOpen = open;
  listeners.forEach((run) => run());
};
const subscribe = (run: () => void) => { listeners.add(run); return () => { listeners.delete(run); }; };
const read = () => historyOpen;
/** Another page may call this before it goes to Progress, to land on History. Leaving Progress closes it again. */
export const showHistory = () => setHistory(true);
export const hideHistory = () => setHistory(false);
export const useHistoryOpen = () => useSyncExternalStore(subscribe, read, read);

/* ---------------- the log ---------------- */

export type LoggedSet = Readonly<{ reps: number; kg: number | null }>;
export type LoggedMove = Readonly<{ move: MoveId; sets: readonly LoggedSet[] }>;
export type Entry = Readonly<{
  id: string;
  /** Days from Monday of this week: 0 is Monday, 2 is today, -1 is last Sunday. */
  at: number;
  title: string;
  minutes: number;
  kind: 'strength' | 'walk' | 'snack';
  moves: readonly LoggedMove[];
  /** Today's workout, just finished. */
  fresh?: boolean;
}>;

const TODAY = 2;
export const WEEKS = 6;
const same = (move: MoveId, count: number, reps: number, kg: number | null): LoggedMove => ({ move, sets: Array.from({ length: count }, () => ({ reps, kg })) });
const strength = (at: number, minutes: number, squat: readonly [number, number, number], push: readonly [number, number] | null, hinge: readonly [number, number, number], chair = 0): Entry => ({
  id: `s${at}`, at, minutes, kind: 'strength', title: push ? 'Full-body strength' : 'Legs and back',
  moves: [
    same('goblet-squat', ...squat), ...(push ? [same('push-up', push[0], push[1], null)] : []), same('romanian-deadlift', ...hinge),
    ...(chair ? [same('chair-squat', chair, 10, null)] : []),
  ],
});
const other = (kind: 'walk' | 'snack', at: number, title: string, minutes: number): Entry => ({ id: `${kind}${at}${title}`, at, title, minutes, kind, moves: [] });

const LOG: readonly Entry[] = [
  other('snack', 2, 'Morning stretch', 3),
  other('snack', 1, 'Stairs, twice', 6), other('snack', 1, 'Squats by the kettle', 4),
  strength(0, 40, [4, 8, 16], [3, 8], [3, 8, 20], 2),
  other('snack', -1, 'Bedtime stretch', 5),
  other('walk', -2, 'Walk by the river', 28),
  strength(-3, 35, [3, 8, 16], null, [4, 8, 20]),
  other('snack', -4, 'Round the block', 10),
  strength(-5, 41, [4, 8, 16], [3, 8], [3, 8, 20]),
  other('snack', -6, 'Desk stretch', 4),
  strength(-7, 38, [4, 8, 14], [3, 8], [3, 8, 18]),
  other('walk', -8, 'Sunday walk', 22),
  strength(-10, 37, [4, 8, 14], [3, 7], [3, 8, 18]),
  other('snack', -12, 'Desk stretch', 4),
  strength(-14, 36, [3, 8, 14], [3, 7], [3, 8, 18]),
  strength(-17, 33, [3, 8, 14], null, [4, 8, 16]),
  other('snack', -18, 'Stairs, twice', 5),
  strength(-19, 36, [3, 8, 14], [3, 7], [3, 8, 16]),
  strength(-21, 35, [3, 8, 14], [3, 7], [3, 8, 16]),
  other('walk', -23, 'Walk to the shops', 20),
  strength(-24, 34, [3, 10, 12], [3, 6], [3, 8, 16]),
  strength(-27, 34, [3, 10, 12], [3, 6], [3, 8, 16]),
  other('snack', -29, 'Morning stretch', 3),
  strength(-32, 32, [3, 8, 12], [3, 6], [3, 8, 16]),
  strength(-34, 30, [3, 8, 12], [2, 6], [3, 8, 16]),
];

type Sum = Readonly<{ squat: number; hinge: number; push: number; days: number; workouts: number }>;
const NONE: Sum = { squat: 0, hinge: 0, push: 0, days: 0, workouts: 0 };
const plus = (a: Sum, b: Sum): Sum => ({ squat: a.squat + b.squat, hinge: a.hinge + b.hinge, push: a.push + b.push, days: a.days + b.days, workouts: a.workouts + b.workouts });

/** Four-week months before the detailed log begins, oldest first; the last one holds its first two weeks too. */
const MONTHS: readonly Sum[] = [
  { squat: 1008, hinge: 1296, push: 48, days: 8, workouts: 5 },
  { squat: 1536, hinge: 1920, push: 72, days: 10, workouts: 6 },
  { squat: 2112, hinge: 2528, push: 104, days: 12, workouts: 8 },
  { squat: 1920, hinge: 2272, push: 96, days: 11, workouts: 7 },
  { squat: 2496, hinge: 2952, push: 120, days: 13, workouts: 8 },
];
/** February to April, before the first of those months. */
const EARLIER: Sum = { squat: 1440, hinge: 1760, push: 60, days: 16, workouts: 9 };

const PLANNED_LEGS = strength(4, 35, [3, 8, 16], null, [4, 8, 20]).moves;

export const movesSum = (moves: readonly LoggedMove[]): Pick<Sum, 'squat' | 'hinge' | 'push'> => {
  const sum = { squat: 0, hinge: 0, push: 0 };
  for (const item of moves) {
    const { movement } = MOVES[item.move];
    for (const set of item.sets) {
      if (movement === 'push') sum.push += set.reps;
      else if (movement === 'squat') sum.squat += set.reps * (set.kg ?? 0);
      else sum.hinge += set.reps * (set.kg ?? 0);
    }
  }
  return sum;
};

const blockMoves = (app: AppState, keep: (set: SetItem) => boolean): LoggedMove[] => {
  const moves: { move: MoveId; sets: LoggedSet[] }[] = [];
  for (const set of app.workout.blocks.flatMap((block) => block.sets)) {
    if (!keep(set)) continue;
    const last = moves[moves.length - 1];
    if (last?.move === set.move) last.sets.push({ reps: set.reps, kg: set.kg });
    else moves.push({ move: set.move, sets: [{ reps: set.reps, kg: set.kg }] });
  }
  return moves;
};

/** Everything logged, newest first. A workout finished today joins at the top with the sets that were done. */
export function entriesOf(app: AppState): readonly Entry[] {
  if (app.workout.status !== 'finished') return LOG;
  const moves = blockMoves(app, (set) => set.done);
  if (!moves.length) return LOG;
  const all = app.workout.blocks.flatMap((block) => block.sets);
  const share = all.filter((set) => set.done).length / all.length;
  return [{ id: 'today', at: TODAY, title: app.workout.title, minutes: Math.max(1, Math.round(app.workout.minutes * share)), kind: 'strength', moves, fresh: true }, ...LOG];
}

const weekOf = (at: number) => WEEKS - 1 + Math.floor(at / 7);
const sumOf = (entries: readonly Entry[]): Sum => ({
  ...movesSum(entries.flatMap((entry) => entry.moves)),
  days: new Set(entries.map((entry) => entry.at)).size, workouts: entries.filter((entry) => entry.kind === 'strength').length,
});
export const weekEntries = (entries: readonly Entry[], week: number) => entries.filter((entry) => weekOf(entry.at) === week);

/** Work still planned this week: today's workout until it is finished, and any strength day after today. */
function plannedSum(app: AppState): Sum {
  const today = app.workout.status === 'finished' ? NONE : { ...NONE, ...movesSum(blockMoves(app, () => true)), workouts: 1 };
  const later = app.week.filter((day, index) => index > TODAY && !day.done && day.item?.kind === 'strength').length;
  return Array.from({ length: later }).reduce<Sum>((sum) => plus(sum, { ...NONE, ...movesSum(PLANNED_LEGS), workouts: 1 }), today);
}

/* ---------------- dates in words ---------------- */

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dateAt = (at: number) => new Date(Date.UTC(2026, 9, 5 + at));
const monthName = (at: number) => MONTH_NAMES[dateAt(at).getUTCMonth()];
export const dayWords = (at: number) => (at === TODAY ? 'Today' : at === TODAY - 1 ? 'Yesterday' : `${DAYS[dateAt(at).getUTCDay()]} ${dateAt(at).getUTCDate()}`);
const dayShort = (at: number) => DAYS[dateAt(at).getUTCDay()].slice(0, 3);
const dateWords = (at: number) => `${dateAt(at).getUTCDate()} ${monthName(at)}`;
const span = (from: number, to: number) => (monthName(from) === monthName(to) ? `${dateAt(from).getUTCDate()} to ${dateWords(to)}` : `${dateWords(from)} to ${dateWords(to)}`);
export const weekWords = (week: number) => {
  const from = (week - WEEKS + 1) * 7;
  return week === WEEKS - 1 ? 'This week' : week === WEEKS - 2 ? 'Last week' : span(from, from + 6);
};

/* ---------------- the chart ---------------- */

/** One stack on the chart. In the lifetime view each stack is the running total up to its date. */
export type Bucket = Readonly<{ sum: Sum; planned: Sum | null; label: string; words: string }>;

export function bucketsOf(app: AppState, range: RangeId): readonly Bucket[] {
  const entries = entriesOf(app);
  const weeks = Array.from({ length: WEEKS }, (_unused, week) => sumOf(weekEntries(entries, week)));
  if (range === 'week') {
    return weeks.map((sum, week) => {
      const from = (week - WEEKS + 1) * 7;
      const now = week === WEEKS - 1;
      return { sum, planned: now ? plannedSum(app) : null, label: now ? 'Now' : `${dateAt(from).getUTCDate()} ${monthName(from).slice(0, 3)}`, words: now ? 'This week so far' : span(from, from + 6) };
    });
  }
  const months = [...MONTHS, weeks.slice(2).reduce(plus, NONE)];
  let running = EARLIER;
  return months.map((month, index) => {
    const end = (index - months.length + 1) * 28 + 6;
    const now = index === months.length - 1;
    running = plus(running, month);
    return {
      sum: range === 'month' ? month : running, planned: null, label: now ? 'Now' : monthName(end).slice(0, 3),
      words: range === 'month' ? (now ? 'The last 4 weeks' : span(end - 27, end)) : now ? 'Up to today' : `Up to ${dateWords(end)}`,
    };
  });
}

export const valueOf = (sum: Pick<Sum, 'squat' | 'hinge' | 'push'>, lift: LiftId) => (lift === 'all' ? sum.squat + sum.hinge : sum[lift]);
/** What one drawn plate stands for. Push-ups are bodyweight, so their plates are counted in repetitions. */
export const plateOf = (range: RangeId, lift: LiftId) => (lift === 'push' ? { week: 10, month: 25, lifetime: 100 }[range] : { week: 200, month: 500, lifetime: 2000 }[range]);

/** Keeps a number and its unit on one line. */
export const NB = '\u00a0';

/** Whole plates and one thinner one for the rest. The rest is never so thin that it reads as a stray line. */
export const platesFor = (value: number, plate: number) => {
  const whole = Math.floor(value / plate);
  const rest = value / plate - whole;
  return whole + (rest < 0.2 ? 0 : Math.max(0.4, rest));
};

export const grouped = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const amount = (n: number, lift: LiftId) => (lift === 'push' ? `${grouped(n)}${NB}push-up${Math.round(n) === 1 ? '' : 's'}` : `${grouped(n)}${NB}kg`);
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

const ELEPHANT_KG = 5000;
const elephants = (kg: number) => {
  const whole = Math.floor(kg / ELEPHANT_KG);
  const rest = kg / ELEPHANT_KG - whole;
  return rest > 0.7 ? `nearly ${whole + 1}` : `more than ${whole}`;
};

/** The total over the chart, and one true sentence about it. A tapped stack speaks for itself instead. */
export function headlineOf(buckets: readonly Bucket[], range: RangeId, lift: LiftId, picked: number | null) {
  const values = buckets.map((bucket) => valueOf(bucket.sum, lift));
  const last = values.length - 1;
  const unit = lift === 'push' ? 'push-ups' : 'kg lifted';
  if (picked !== null) {
    const { sum, words } = buckets[picked];
    return { title: words, value: values[picked], unit, fact: `${plural(sum.workouts, 'workout')}, and you moved on ${plural(sum.days, 'day')}.` };
  }
  const name = { all: '', squat: 'Squats, ', push: 'Push-ups, ', hinge: 'Hinges, ' }[lift];
  if (range === 'lifetime') {
    return { title: lift === 'all' ? 'Since you started in February' : `${name}since February`, value: values[last], unit, 
      fact: `${lift === 'push' ? 'Bodyweight, so we count reps.' : `That’s ${elephants(values[last])} elephants. Really.`} You got here in ${buckets[last].sum.workouts} workouts.`,
    };
  }
  const title = `${lift === 'all' ? 'The last' : `${name}last`} ${values.length} ${range === 'week' ? 'weeks' : 'months'}`;
  const value = values.reduce((sum, item) => sum + item, 0);
  if (range === 'month') {
    const more = values[last] - values[last - 1];
    const best = values[last] >= Math.max(...values);
    const days = buckets[last].sum.days;
    const before = buckets[last - 1].sum.days;
    return { title, value, unit, fact: `${best ? 'Your strongest month so far' : `${amount(values[last], lift)} this month`}${more > 0 ? `, up ${amount(more, lift)}` : ''}. Moved on ${days} days${days > before ? `, up from ${before}` : ''}.` };
  }
  // The week in progress is left out: it still has workouts to come.
  const rises = values.slice(1, last).filter((item, index) => item > values[index]).length;
  const climbing = rises * 2 > last - 1;
  const ahead = buckets[last].planned;
  if (lift === 'push') return { title, value, unit, fact: `Bodyweight, so we count reps. ${climbing ? 'Climbing most weeks, ' : ''}${values[last]} so far this week.` };
  const toCome = ahead?.workouts ?? 0;
  return { title, value, unit, fact: `${climbing ? 'Climbing most weeks. ' : ''}${amount(values[last], lift)} so far this week${toCome ? `, with ${toCome === 1 ? 'one workout' : `${toCome === 2 ? 'two' : toCome} workouts`} to come` : ''}.` };
}

/* ---------------- minutes ---------------- */

export type Day = Readonly<{ at: number; label: string; words: string; today: boolean; minutes: number; long: number; snacks: readonly number[]; done: string }>;

/** The last seven days. `long` is workouts and walks; `snacks` are the short ones, a few minutes each. */
export function daysOf(app: AppState): readonly Day[] {
  const entries = entriesOf(app);
  return Array.from({ length: 7 }, (_unused, index) => {
    const at = TODAY - 6 + index;
    const mine = entries.filter((entry) => entry.at === at);
    const add = (items: readonly Entry[]) => items.reduce((sum, entry) => sum + entry.minutes, 0);
    const snacks = mine.filter((entry) => entry.kind === 'snack');
    return {
      at, label: dayShort(at), words: dayWords(at), today: at === TODAY, minutes: add(mine), long: add(mine.filter((entry) => entry.kind !== 'snack')),
      snacks: snacks.map((entry) => entry.minutes), done: mine.map((entry) => `${entry.title}, ${entry.minutes}${NB}min`).join('. '),
    };
  });
}

export const hoursWords = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${Math.round(minutes) % 60} min`);
