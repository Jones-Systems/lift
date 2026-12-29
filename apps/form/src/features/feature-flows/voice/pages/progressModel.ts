// Progress page data: one sample training log that every number on the page comes from, so the totals, the minutes
// and the history always agree. Weights are in kilograms; push-ups have no weight, so they are counted in
// repetitions. All of it is invented sample content.
import { useSyncExternalStore } from 'react';
import { MOVES, setTotals, type AppState, type LiftId, type MoveId, type RangeId, type SetItem } from '../model';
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
  /** Stopped before the last set: every set counts, but it is not a whole workout. */
  part?: boolean;
}>;

const TODAY = 2;
export const WEEKS = 6;
const same = (move: MoveId, count: number, reps: number, kg: number | null): LoggedMove => ({ move, sets: Array.from({ length: count }, () => ({ reps, kg })) });
const strength = (at: number, minutes: number, squat: readonly [number, number, number], push: readonly [number, number] | null, hinge: readonly [number, number, number], rows = 0): Entry => ({
  id: `s${at}`, at, minutes, kind: 'strength', title: push ? 'Full-body strength' : 'Legs and back',
  moves: [
    same('dumbbell-squat', ...squat), ...(push ? [same('push-up', push[0], push[1], null)] : []), same('romanian-deadlift', ...hinge), ...(push ? [] : [same('hip-hinge', 2, 12, null)]),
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

/** February, when it all began, to August. September and October come from the detailed log. */
const MONTHS: readonly Sum[] = [
  { squat: 576, hinge: 704, push: 20, days: 7, workouts: 4, long: 130, snack: 4 },
  { squat: 1088, hinge: 1312, push: 48, days: 10, workouts: 6, long: 206, snack: 8 },
  { squat: 1456, hinge: 1760, push: 70, days: 11, workouts: 7, long: 248, snack: 9 },
  { squat: 1888, hinge: 2272, push: 100, days: 12, workouts: 8, long: 286, snack: 11 },
  { squat: 2064, hinge: 2496, push: 112, days: 13, workouts: 8, long: 301, snack: 12 },
  { squat: 2816, hinge: 3384, push: 140, days: 15, workouts: 10, long: 372, snack: 14 },
  { squat: 2352, hinge: 2848, push: 120, days: 12, workouts: 8, long: 296, snack: 10 },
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
  return [{ id: 'today', at: TODAY, title: app.workout.title, minutes: workedMinutes(), kind: 'strength', moves, fresh: true, part: setTotals(app).done < setTotals(app).total }, ...LOG];
}

const minutesOf = (entries: readonly Entry[], snack: boolean) => entries.filter((entry) => (entry.kind === 'snack') === snack).reduce((sum, entry) => sum + entry.minutes, 0);
const weekOf = (at: number) => WEEKS - 1 + Math.floor(at / 7);
const sumOf = (entries: readonly Entry[]): Sum => ({
  ...movesSum(entries.flatMap((entry) => entry.moves)), long: minutesOf(entries, false), snack: minutesOf(entries, true),
  days: new Set(entries.map((entry) => entry.at)).size, workouts: entries.filter((entry) => entry.kind === 'strength' && !entry.part).length,
});
export const liftedIn = (entry: Entry) => { const sum = movesSum(entry.moves); return sum.squat + sum.hinge; };
export const weekEntries = (entries: readonly Entry[], week: number) => entries.filter((entry) => weekOf(entry.at) === week);

/** Work still planned this week: the next workout until it is finished, on whatever day it stands now, and any other strength day to come. */
function plannedSum(app: AppState): Sum {
  const today = app.workout.status === 'finished' ? NONE : { ...NONE, ...movesSum(blockMoves(app, () => true)), workouts: 1 };
  const later = app.week.filter((day, index) => index > TODAY && !day.done && day.item?.kind === 'strength' && day.item.id !== 'w-wed').length;
  return Array.from({ length: later }).reduce<Sum>((sum) => plus(sum, { ...NONE, ...movesSum(PLANNED_LEGS), workouts: 1 }), today);
}

/* ---------------- dates in words ---------------- */

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dateAt = (at: number) => new Date(Date.UTC(2026, 9, 5 + at));
const monthName = (at: number) => MONTH_NAMES[dateAt(at).getUTCMonth()];
/** "Wednesday 30 September", or the short "Wed 30 Sep" for a line that has little room. */
export const dayWords = (at: number) => (at === TODAY ? 'Today' : at === TODAY - 1 ? 'Yesterday' : `${DAYS[dateAt(at).getUTCDay()]} ${dateWords(at)}`);
export const dayBrief = (at: number) => (at >= TODAY - 1 ? dayWords(at) : `${dayShort(at)} ${dateShort(at)}`);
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

/** One bar, or one point on the lifetime line, where `sum` is the running total up to its date, `day` days from the start. */
export type Bucket = Readonly<{ sum: Sum; planned: Sum | null; label: string; words: string; day: number }>;

/** Calendar months, by number: February is 0 and October, still going, is the last. */
const MONTH_COUNT = MONTHS.length + 2;
const NOW_MONTH = MONTH_COUNT - 1;
const dayIn = (month: number, date: number) => Math.round((Date.UTC(2026, month + 1, date) - Date.UTC(2026, 9, 5)) / 86400000);
const monthOf = (at: number) => dateAt(at).getUTCMonth() - 1;
const nameOf = (month: number) => MONTH_NAMES[month + 1];
/** The first workout was on the first Monday of February. */
const START = dayIn(0, 2);
const weekSums = (app: AppState) => { const entries = entriesOf(app); return Array.from({ length: WEEKS }, (_unused, week) => sumOf(weekEntries(entries, week))); };
const monthSums = (app: AppState) => {
  const entries = entriesOf(app);
  return [...MONTHS, ...[NOW_MONTH - 1, NOW_MONTH].map((month) => sumOf(entries.filter((entry) => monthOf(entry.at) === month)))];
};

export function bucketsOf(app: AppState, range: RangeId): readonly Bucket[] {
  if (range === 'week') {
    return weekSums(app).map((sum, week) => {
      const from = (week - WEEKS + 1) * 7;
      const now = week === WEEKS - 1;
      return { sum, planned: now ? plannedSum(app) : null, label: now ? 'Now' : dateShort(from), words: now ? 'This week so far' : span(from, from + 6), day: from - START };
    });
  }
  const months = monthSums(app);
  if (range === 'month') {
    return months.map((sum, month) => ({
      sum, planned: null, label: nameOf(month).slice(0, 3), words: month === NOW_MONTH ? `${nameOf(month)} so far` : nameOf(month), day: dayIn(month, 1) - START,
    })).slice(-BARS);
  }
  let running = NONE;
  // The line starts on the day of the first workout and has a point at the end of every month.
  return [{ sum: NONE, planned: null, label: nameOf(0).slice(0, 3), words: dateWords(START), day: 0 }, ...months.map((month, index): Bucket => {
    const now = index === NOW_MONTH;
    const end = now ? TODAY : dayIn(index + 1, 0);
    running = plus(running, month);
    return { sum: running, planned: null, label: now ? 'Now' : nameOf(index).slice(0, 3), words: now ? 'Since you started in February' : `By ${dateWords(end)}`, day: end - START };
  })];
}
/** Where the months begin on the lifetime line, for its axis: every second one, February first. */
export const MONTH_STARTS: readonly { label: string; day: number }[] = Array.from({ length: MONTH_COUNT }, (_unused, month) => ({ label: nameOf(month).slice(0, 3), day: month ? dayIn(month, 1) - START : 0 })).filter((_month, index) => index % 2 === 0);

export const valueOf = (sum: Pick<Sum, 'squat' | 'hinge' | 'push'>, lift: LiftId) => (lift === 'all' ? sum.squat + sum.hinge : sum[lift]);

/** The movements a chart can be narrowed to. Push-ups are bodyweight, so they are counted in repetitions. */
export const LIFTS: readonly { id: LiftId; label: string; name: string }[] = [
  { id: 'all', label: 'All', name: 'All movements' }, { id: 'squat', label: 'Squats', name: 'Squats' },
  { id: 'push', label: 'Pushes', name: 'Pushes' }, { id: 'hinge', label: 'Hinges', name: 'Hinges and rows' },
];

const against = (now: number, before: number, lift: LiftId, than: string) => {
  const apart = Math.abs(now - before);
  if (!apart) return `The same as ${than}.`;
  if (lift === 'push') return `${apart}${NB}${now > before ? 'more' : 'fewer'} push-up${apart === 1 ? '' : 's'} than ${than}.`;
  return `${amount(apart, lift)} ${now > before ? 'more' : 'less'} than ${than}.`;
};

/**
 * The number over the chart and what it means. It speaks for the running period, or for the bar that was tapped.
 * A week or a month that is still going is compared with the same days of the one before, so it never looks behind.
 */
export function headlineOf(app: AppState, buckets: readonly Bucket[], range: RangeId, lift: LiftId, picked: number) {
  const last = buckets.length - 1;
  const { sum, words, planned } = buckets[picked];
  const value = valueOf(sum, lift);
  const lead = lift === 'all' ? '' : `${LIFTS.find((item) => item.id === lift)!.name}, `;
  const title = lead && /^(This|Since|By)/.test(words) ? lead + words.charAt(0).toLowerCase() + words.slice(1) : lead + words;
  const head = { title, value, unit: lift === 'push' ? 'push-ups' : 'kg lifted' };
  const done = `${plural(sum.workouts, 'workout')} over ${plural(sum.days, 'active day')}.`;
  const between = (from: number, to: number) => valueOf(movesSum(entriesOf(app).filter((entry) => entry.at >= from && entry.at <= to).flatMap((entry) => entry.moves)), lift);
  if (range === 'lifetime') {
    const month = value - (picked ? valueOf(buckets[picked - 1].sum, lift) : 0);
    return { ...head, fact: `${plural(sum.workouts, 'workout')} ${picked === last ? 'so far' : 'by then'}.`, more: `${lift === 'push' ? plural(month, 'push-up') : amount(month, lift)} in ${nameOf(picked - 1)}.` };
  }
  if (range === 'week') {
    if (picked < last) return { ...head, fact: picked ? against(value, valueOf(buckets[picked - 1].sum, lift), lift, 'the week before') : done, more: picked ? done : '' };
    const through = app.workout.status === 'finished' ? TODAY : TODAY - 1;
    const toCome = planned?.workouts ?? 0;
    return {
      ...head, fact: against(between(0, through), between(-7, through - 7), lift, 'at this point last week'),
      more: toCome ? `${toCome === 1 ? 'One workout' : `${['', '', 'Two', 'Three', 'Four'][toCome] ?? toCome} workouts`} still to come.` : 'Every workout this week is done.',
    };
  }
  const all = monthSums(app).map((month) => valueOf(month, lift));
  const month = NOW_MONTH - last + picked;
  if (month < NOW_MONTH) return { ...head, fact: against(value, all[month - 1], lift, nameOf(month - 1)), more: done };
  const from = dayIn(month - 1, 1);
  const to = from + TODAY - dayIn(month, 1);
  const best = all.indexOf(Math.max(...all));
  return { ...head, fact: against(value, between(from, to), lift, `by ${dateWords(to)}`), more: best === month ? 'Already your highest month.' : `${nameOf(best)} was your highest month.` };
}

/* ---------------- the minutes chart ---------------- */

/** One column of minutes: a day or a month. `head` is said beside its total; `list` names what was done on a single day. */
export type Stretch = Readonly<{ label: string; words: string; head: string; now: boolean; long: number; snack: number; list: readonly string[] }>;
export type Stretches = Readonly<{ items: readonly Stretch[]; /** What the total covers. Without it the running month speaks for itself. */ total: string | null; hint: string }>;

/** Follows the range at the top of the page: the last seven days, month by month, or everything since the start. */
export function stretchesOf(app: AppState, range: RangeId): Stretches {
  if (range === 'week') {
    const entries = entriesOf(app);
    return {
      total: 'active in the last 7 days', hint: 'Tap a day to see what you did.',
      items: Array.from({ length: 7 }, (_unused, index) => {
        const at = TODAY - 6 + index;
        const mine = entries.filter((entry) => entry.at === at);
        return {
          label: dayShort(at), words: dayWords(at), head: dayWords(at), now: at === TODAY, long: minutesOf(mine, false), snack: minutesOf(mine, true),
          list: mine.map((entry) => `${entry.title}, ${entry.minutes}${NB}min`),
        };
      }),
    };
  }
  const items = monthSums(app).map((sum, month): Stretch => {
    const now = month === NOW_MONTH;
    const words = now ? `${nameOf(month)} so far` : nameOf(month);
    return { label: nameOf(month).slice(0, 3), words, head: `active in ${words}`, now, long: sum.long, snack: sum.snack, list: [] };
  });
  return range === 'month' ? { total: null, hint: 'Tap a month to look closer.', items: items.slice(-BARS) } : { total: 'active since February', hint: 'Tap or slide to see one month.', items };
}
