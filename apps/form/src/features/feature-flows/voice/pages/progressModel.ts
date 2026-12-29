// Progress page data: one sample training log that every number on the page comes from, so the totals, the minutes
// and the history always agree. Weights are in kilograms; push-ups have no weight, so they are counted in
// repetitions. All of it is invented sample content.
import { useSyncExternalStore } from 'react';
import { MOVES, type AppState, type LiftId, type MoveId, type RangeId, type SetItem } from '../model';
import { workedMinutes } from './workoutRest';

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
export type EntryKind = 'strength' | 'walk' | 'snack';
export type Entry = Readonly<{
  id: string;
  /** Days from Monday of this week: 0 is Monday, 2 is today, -1 is last Sunday. */
  at: number;
  title: string;
  minutes: number;
  kind: EntryKind;
  moves: readonly LoggedMove[];
  /** Today's workout, just finished. */
  fresh?: boolean;
}>;

const TODAY = 2;
export const WEEKS = 6;
const same = (move: MoveId, count: number, reps: number, kg: number | null): LoggedMove => ({ move, sets: Array.from({ length: count }, () => ({ reps, kg })) });
const strength = (at: number, minutes: number, squat: readonly [number, number, number], push: readonly [number, number] | null, hinge: readonly [number, number, number], rows = 0): Entry => ({
  id: `s${at}`, at, minutes, kind: 'strength', title: push ? 'Full-body strength' : 'Legs and back',
  moves: [
    same('dumbbell-squat', ...squat), ...(push ? [same('push-up', push[0], push[1], null)] : []), same('romanian-deadlift', ...hinge),
    ...(rows ? [same('bent-over-row', rows, 10, 20)] : []),
  ],
});
const other = (kind: 'walk' | 'snack', at: number, title: string, minutes: number, moves: readonly LoggedMove[] = []): Entry => ({ id: `${kind}${at}-${minutes}`, at, title, minutes, kind, moves });
const squats = (at: number, count: number, reps: number, minutes: number) => other('snack', at, 'Short set of squats', minutes, [same('bodyweight-squat', count, reps, null)]);

const LOG: readonly Entry[] = [
  other('snack', 2, 'Morning stretch', 3),
  other('snack', 1, 'Stairs at work', 6), squats(1, 2, 10, 4),
  other('snack', 0, 'Evening stretch', 6),
  strength(0, 40, [4, 8, 16], [3, 8], [3, 8, 20], 2),
  other('walk', -2, 'Easy walk', 28),
  other('snack', -3, 'Morning stretch', 5),
  strength(-3, 35, [3, 8, 16], null, [4, 8, 20]),
  other('snack', -4, 'Short brisk walk', 10),
  strength(-5, 41, [4, 8, 16], [3, 8], [3, 8, 20]),
  other('snack', -6, 'Desk stretch', 4),
  strength(-7, 38, [4, 8, 14], [3, 8], [3, 8, 18]),
  other('walk', -8, 'Easy walk', 22),
  strength(-10, 37, [4, 8, 14], [3, 7], [3, 8, 18]),
  squats(-12, 2, 8, 4),
  strength(-14, 36, [3, 8, 14], [3, 7], [3, 8, 18]),
  strength(-17, 33, [3, 8, 14], null, [4, 8, 16]),
  other('snack', -18, 'Stairs at work', 5),
  strength(-19, 36, [3, 8, 14], [3, 7], [3, 8, 16]),
  strength(-21, 35, [3, 8, 14], [3, 7], [3, 8, 16]),
  other('walk', -23, 'Easy walk', 20),
  strength(-24, 34, [3, 10, 12], [3, 6], [3, 8, 16]),
  strength(-27, 34, [3, 10, 12], [3, 6], [3, 8, 16]),
  other('snack', -29, 'Morning stretch', 3),
  strength(-32, 32, [3, 8, 12], [3, 6], [3, 8, 16]),
  strength(-34, 30, [3, 8, 12], [2, 6], [3, 8, 16]),
];

/** `long` is minutes of workouts and walks; `snack` is minutes of exercise snacks, a few at a time. */
type Sum = Readonly<{ squat: number; hinge: number; push: number; days: number; workouts: number; long: number; snack: number }>;
const NONE: Sum = { squat: 0, hinge: 0, push: 0, days: 0, workouts: 0, long: 0, snack: 0 };
const plus = (a: Sum, b: Sum): Sum => ({
  squat: a.squat + b.squat, hinge: a.hinge + b.hinge, push: a.push + b.push, days: a.days + b.days, workouts: a.workouts + b.workouts, long: a.long + b.long, snack: a.snack + b.snack,
});

/** Four weeks at a time from the start in February until the detailed log takes over, oldest first. */
const MONTHS: readonly Sum[] = [
  { squat: 384, hinge: 448, push: 12, days: 4, workouts: 2, long: 58, snack: 6 },
  { squat: 480, hinge: 592, push: 20, days: 5, workouts: 3, long: 84, snack: 10 },
  { squat: 576, hinge: 720, push: 28, days: 7, workouts: 4, long: 118, snack: 14 },
  { squat: 1008, hinge: 1296, push: 48, days: 8, workouts: 5, long: 172, snack: 21 },
  { squat: 1536, hinge: 1920, push: 72, days: 10, workouts: 6, long: 214, snack: 26 },
  { squat: 2112, hinge: 2528, push: 104, days: 12, workouts: 8, long: 296, snack: 34 },
  { squat: 1920, hinge: 2272, push: 96, days: 11, workouts: 7, long: 251, snack: 30 },
  { squat: 2496, hinge: 2952, push: 120, days: 13, workouts: 8, long: 302, snack: 41 },
];
/** Months drawn as bars; the lifetime line has them all. */
const BARS = 6;

const PLANNED_LEGS = strength(4, 35, [3, 8, 16], null, [4, 8, 20]).moves;

export const movesSum = (moves: readonly LoggedMove[]): Pick<Sum, 'squat' | 'hinge' | 'push'> => {
  const sum = { squat: 0, hinge: 0, push: 0 };
  for (const item of moves) {
    const { family } = MOVES[item.move];
    for (const set of item.sets) {
      if (family === 'push') sum.push += set.reps;
      else if (family === 'squat') sum.squat += set.reps * (set.kg ?? 0);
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
  return [{ id: 'today', at: TODAY, title: app.workout.title, minutes: workedMinutes(), kind: 'strength', moves, fresh: true }, ...LOG];
}

const minutesOf = (entries: readonly Entry[], snack: boolean) => entries.filter((entry) => (entry.kind === 'snack') === snack).reduce((sum, entry) => sum + entry.minutes, 0);
const weekOf = (at: number) => WEEKS - 1 + Math.floor(at / 7);
const sumOf = (entries: readonly Entry[]): Sum => ({
  ...movesSum(entries.flatMap((entry) => entry.moves)), long: minutesOf(entries, false), snack: minutesOf(entries, true),
  days: new Set(entries.map((entry) => entry.at)).size, workouts: entries.filter((entry) => entry.kind === 'strength').length,
});
export const liftedIn = (entry: Entry) => { const sum = movesSum(entry.moves); return sum.squat + sum.hinge; };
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
/** The same day in a few letters, for a line that has little room. */
export const dayBrief = (at: number) => (at >= TODAY - 1 ? dayWords(at) : `${dayShort(at)} ${dateAt(at).getUTCDate()}`);
const dayShort = (at: number) => DAYS[dateAt(at).getUTCDay()].slice(0, 3);
const dateWords = (at: number) => `${dateAt(at).getUTCDate()} ${monthName(at)}`;
const dateShort = (at: number) => `${dateAt(at).getUTCDate()} ${monthName(at).slice(0, 3)}`;
const span = (from: number, to: number) => (monthName(from) === monthName(to) ? `${dateAt(from).getUTCDate()} to ${dateWords(to)}` : `${dateWords(from)} to ${dateWords(to)}`);
export const weekWords = (week: number) => {
  const from = (week - WEEKS + 1) * 7;
  return week === WEEKS - 1 ? 'This week' : week === WEEKS - 2 ? 'Last week' : span(from, from + 6);
};

/* ---------------- words for amounts ---------------- */

/** Keeps a number and its unit on one line. */
export const NB = '\u00a0';
export const grouped = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const unitOf = (lift: LiftId) => (lift === 'push' ? 'reps' : 'kg');
export const amount = (n: number, lift: LiftId) => `${grouped(n)}${NB}${unitOf(lift)}`;
export const plural = (n: number, one: string) => `${n}${NB}${one}${n === 1 ? '' : 's'}`;
export const hoursWords = (minutes: number) => {
  const whole = Math.round(minutes);
  return whole < 60 ? `${whole}${NB}min` : `${Math.floor(whole / 60)}${NB}h${whole % 60 ? ` ${whole % 60}${NB}min` : ''}`;
};

/* ---------------- the weight chart ---------------- */

/** One bar, or one point on the lifetime line, where `sum` is the running total up to its date. */
export type Bucket = Readonly<{ sum: Sum; planned: Sum | null; label: string; words: string }>;

const monthEnd = (index: number) => (index - MONTHS.length) * 28 + 6;
const weekSums = (app: AppState) => { const entries = entriesOf(app); return Array.from({ length: WEEKS }, (_unused, week) => sumOf(weekEntries(entries, week))); };
const monthSums = (app: AppState) => [...MONTHS, weekSums(app).slice(2).reduce(plus, NONE)];

export function bucketsOf(app: AppState, range: RangeId): readonly Bucket[] {
  if (range === 'week') {
    return weekSums(app).map((sum, week) => {
      const from = (week - WEEKS + 1) * 7;
      const now = week === WEEKS - 1;
      return { sum, planned: now ? plannedSum(app) : null, label: now ? 'Now' : dateShort(from), words: now ? 'This week so far' : span(from, from + 6) };
    });
  }
  let running = NONE;
  const months = monthSums(app).map((month, index, all): Bucket => {
    const end = monthEnd(index);
    const now = index === all.length - 1;
    running = plus(running, month);
    const label = now ? 'Now' : monthName(end).slice(0, 3);
    return range === 'month' ? { sum: month, planned: null, label, words: now ? 'The last 4 weeks' : span(end - 27, end) } : { sum: running, planned: null, label, words: now ? 'Since you started in February' : `By ${dateWords(end)}` };
  });
  // The line starts on the day of the first workout.
  return range === 'month' ? months.slice(-BARS) : [{ sum: NONE, planned: null, label: monthName(monthEnd(0) - 27).slice(0, 3), words: dateWords(monthEnd(0) - 27) }, ...months];
}

export const valueOf = (sum: Pick<Sum, 'squat' | 'hinge' | 'push'>, lift: LiftId) => (lift === 'all' ? sum.squat + sum.hinge : sum[lift]);

/** The movements a chart can be narrowed to. Push-ups are bodyweight, so they are counted in repetitions. */
export const LIFTS: readonly { id: LiftId; label: string; name: string }[] = [
  { id: 'all', label: 'All', name: 'All movements' }, { id: 'squat', label: 'Squats', name: 'Squats' },
  { id: 'push', label: 'Pushes', name: 'Pushes' }, { id: 'hinge', label: 'Hinges', name: 'Hinges and rows' },
];

const FOUR = `4${NB}weeks`;
const against = (now: number, before: number, lift: LiftId, than: string) => (now === before ? `The same as ${than}.` : `${amount(Math.abs(now - before), lift)} ${now > before ? 'more' : 'less'} than ${than}.`);

/**
 * The number over the chart and what it means. It speaks for the running period, or for the bar that was tapped.
 * A week that is still going is compared with the same days of the week before, so it never looks behind too early.
 */
export function headlineOf(app: AppState, buckets: readonly Bucket[], range: RangeId, lift: LiftId, picked: number) {
  const last = buckets.length - 1;
  const { sum, words, planned } = buckets[picked];
  const value = valueOf(sum, lift);
  const lead = lift === 'all' ? '' : `${LIFTS.find((item) => item.id === lift)!.name}, `;
  const title = lead && /^(The|This|Since|By)/.test(words) ? lead + words.charAt(0).toLowerCase() + words.slice(1) : lead + words;
  const unit = lift === 'push' ? 'push-ups' : 'kg lifted';
  const earlier = picked > 0 ? valueOf(buckets[picked - 1].sum, lift) : null;
  const done = `${plural(sum.workouts, 'workout')} over ${plural(sum.days, 'active day')}.`;
  if (range === 'lifetime') {
    const month = value - (earlier ?? 0);
    return { title, value, unit, fact: `${plural(sum.workouts, 'workout')} ${picked === last ? 'so far' : 'by then'}.`, more: `${amount(month, lift)} of ${lift === 'push' ? 'them' : 'it'} in the ${picked === last ? `last ${FOUR}` : `${FOUR} before`}.` };
  }
  if (range === 'week' && picked === last) {
    const through = app.workout.status === 'finished' ? TODAY : TODAY - 1;
    const upTo = (week: number) => valueOf(movesSum(entriesOf(app).filter((entry) => weekOf(entry.at) === week && entry.at <= through - (last - week) * 7).flatMap((entry) => entry.moves)), lift);
    const toCome = planned?.workouts ?? 0;
    return { title, value, unit, fact: against(upTo(last), upTo(last - 1), lift, 'at this point last week'), more: toCome ? `${toCome === 1 ? 'One workout' : `${['', '', 'Two', 'Three', 'Four'][toCome] ?? toCome} workouts`} still to come.` : 'Every workout this week is done.' };
  }
  const than = range === 'week' ? 'the week before' : `the ${FOUR} before`;
  const best = range === 'month' && picked === last && value >= Math.max(...buckets.map((bucket) => valueOf(bucket.sum, lift)));
  return { title, value, unit, fact: earlier === null ? done : against(value, earlier, lift, than), more: best ? `Your most so far, over ${plural(sum.days, 'active day')}.` : earlier === null ? '' : done };
}

/* ---------------- the minutes chart ---------------- */

/** One column of minutes: a day, a week or four weeks. `list` names what was done, when it is a single day. */
export type Stretch = Readonly<{ label: string; words: string; now: boolean; long: number; snack: number; list: readonly string[] }>;

/** Follows the range at the top of the page: the last seven days, the last four weeks, or everything since the start. */
export function stretchesOf(app: AppState, range: RangeId): { over: string; each: string; items: readonly Stretch[] } {
  if (range === 'week') {
    const entries = entriesOf(app);
    return {
      over: 'active in the last 7 days', each: 'Tap a day to see what you did.',
      items: Array.from({ length: 7 }, (_unused, index) => {
        const at = TODAY - 6 + index;
        const mine = entries.filter((entry) => entry.at === at);
        return {
          label: dayShort(at), words: dayWords(at), now: at === TODAY, long: minutesOf(mine, false), snack: minutesOf(mine, true),
          list: mine.map((entry) => `${entry.title}, ${entry.minutes}${NB}min`),
        };
      }),
    };
  }
  const from = range === 'month' ? bucketsOf(app, 'week').slice(2) : bucketsOf(app, 'month');
  const sums = range === 'month' ? from.map((bucket) => bucket.sum) : monthSums(app);
  return {
    over: range === 'month' ? 'active in the last 4 weeks' : 'active since February',
    each: range === 'month' ? 'Minutes, week by week. Tap a week to look closer.' : 'Minutes, four weeks at a time. Tap or slide to look closer.',
    items: sums.map((sum, index) => {
      const now = index === sums.length - 1;
      const end = monthEnd(index);
      return {
        label: range === 'month' ? from[index].label : now ? 'Now' : monthName(end).slice(0, 3), words: range === 'month' ? (now ? 'This week' : from[index].words) : now ? 'The last 4 weeks' : span(end - 27, end),
        now, long: sum.long, snack: sum.snack, list: [],
      };
    }),
  };
}
