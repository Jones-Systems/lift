import { addDays, dayMonth, dayNumber, monthName, monthShort, moves, number, today, weekStart, type Bucket, type Entry, type MoveId, type PlannedSet, type Span } from '../data/sample';

/** Everything Progress says is worked out here from the entries, so a sentence can never disagree with its chart. */
export const thousands = (n: number) => n === 0 ? '0' : (n / 1000).toFixed(1);
export const plural = (n: number, one: string, many = one + 's') => number(n) + ' ' + (n === 1 ? one : many);
export const hours = (minutes: number) => {
  const h = Math.floor(minutes / 60), m = Math.round(minutes - h * 60);
  return h ? plural(h, 'hour') + (m ? ' ' + m + ' min' : '') : plural(m, 'minute');
};
const units: Record<Span, string> = { week: 'week', month: 'month', lifetime: 'month' };
export const counts = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const inWords = (n: number) => counts[n] ?? number(n);
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const part = (date: string) => (dayNumber(date) <= 10 ? 'early ' : dayNumber(date) <= 20 ? 'mid ' : 'late ') + monthName(date);
export const monthYear = (date: string) => monthName(date) + ' ' + date.slice(0, 4);

export type Finding = { headline: string; lead: string; best: number | null };
/** The finding for a span. `best` is the mark it points at, or null when there is nothing to point at. */
export function finding(list: Bucket[], span: Span, entries: readonly Entry[], workout?: string): Finding {
  const mine = entries.filter(e => e.kind === 'workout' && (!workout || e.workout === workout));
  const name = workout ? mine[0]?.name ?? entries.find(e => e.workout === workout)?.name ?? '' : '';
  const total = mine.reduce((n, e) => n + e.weight, 0);
  if (span === 'lifetime') {
    if (!total) return { headline: 'Nothing here yet.', lead: 'Your first workout starts this line.', best: null };
    const first = mine[mine.length - 1].date;
    let after = 0, at = list.length - 1;
    while (at > 0 && after <= total / 2) { after += list[at].weight; at -= 1; }
    // `at` is now the last month before the later half, so the statement holds whatever the numbers are.
    const half = after > total / 2 && after < total && at < list.length - 2;
    return { headline: number(total) + ' pounds lifted' + (name ? ' in ' + name : '') + ' since ' + monthYear(first) + '.', best: null,
      lead: half ? 'More than half of it came after ' + monthName(list[at].key + '-01') + '.' : 'Across ' + plural(mine.length, 'workout') + '.' };
  }
  const unit = units[span], size = inWords(list.length), now = list[list.length - 1], full = list.slice(0, -1);
  const top = Math.max(...list.map(b => b.weight));
  if (!top) return { headline: 'No ' + (name || 'workouts') + ' in these ' + size + ' ' + unit + 's.', lead: 'Try another workout, or a longer span.', best: null };
  const best = list.map(b => b.weight).lastIndexOf(top), b = list[best], tie = list.filter(x => x.weight === top).length > 1;
  const kind = (name ? name + ' ' : '') + unit;
  const when = b.current ? 'This ' + unit : span === 'month' ? monthName(b.key + '-01') : best === full.length - 1 ? 'Last week' : capital(part(b.key));
  const ever = span === 'month' && !tie && monthsOf(mine).every(([key, w]) => key === b.key || w < top);
  const headline = b.current ? when + ' is already your strongest ' + kind + (ever ? ' yet.' : ' in ' + size + '.')
    : tie ? when + ' matched your strongest ' + kind + ' in ' + size + '.'
      : when + ' was your strongest ' + kind + (ever ? ' yet.' : ' in ' + size + '.');
  const from = full.find(x => x.weight > 0), rise = from && from !== b ? Math.round((top / from.weight - 1) * 100) : 0;
  return { headline, best, lead: span === 'week'
    ? number(top) + ' pounds, in the week of ' + dayMonth(b.key) + '.'
    : number(top) + ' pounds' + (from && rise >= 2 ? ', ' + rise + ' percent more than in ' + monthName(from.key + '-01') + '.' : '.') };
}
export function monthsOf(entries: readonly Entry[]): [string, number][] {
  const sum = new Map<string, number>();
  entries.forEach(e => sum.set(e.date.slice(0, 7), (sum.get(e.date.slice(0, 7)) ?? 0) + e.weight));
  return [...sum];
}
export const workoutsIn = (entries: readonly Entry[], b: Bucket, span: Span, workout?: string) => entries.filter(e => e.kind === 'workout'
  && (!workout || e.workout === workout) && (span === 'week' ? e.date >= b.key && e.date < addDays(b.key, 7) : e.date.startsWith(b.key))).length;
export const named = (b: Bucket, span: Span) => span === 'week' ? (b.current ? 'This week so far' : 'Week of ' + dayMonth(b.key))
  : (b.current ? monthName(b.key + '-01') + ' so far' : monthYear(b.key + '-01'));

export const caption: Record<Span, string> = {
  week: 'Each bar is one week, Monday to Sunday. The open bar is this week so far.',
  month: 'Each bar is one month. The open bar is this month so far.',
  lifetime: 'The line is your running total, and it only climbs. The bars beneath it are what each month added.',
};
/** What a screen reader hears in place of the chart. */
export const weightSummary = (list: Bucket[], span: Span, what: string) => 'Weight lifted, ' + what + '. '
  + list.map(b => named(b, span) + ', ' + number(b.weight) + ' pounds').join('. ') + '.';
export const minutesSummary = (list: Bucket[], span: Span) => 'Minutes worked out. '
  + list.map(b => named(b, span) + ', ' + plural(b.workoutMinutes, 'minute') + ' in workouts' + (b.snackMinutes ? ' and ' + b.snackMinutes + ' in short snacks' : '')).join('. ') + '.';

export function minutesFinding(list: Bucket[], span: Span): { headline: string; lead: string } {
  const all = (l: Bucket[]) => l.reduce((n, b) => n + b.workoutMinutes + b.snackMinutes, 0), snacks = (l: Bucket[]) => l.reduce((n, b) => n + b.snackMinutes, 0);
  if (!all(list)) return { headline: 'No minutes here yet.', lead: 'They add up from the first one.' };
  if (span === 'lifetime') return { headline: number(Math.floor(all(list) / 60)) + ' hours of moving, a little at a time.',
    lead: snacks(list) ? 'Short exercise snacks made up ' + hours(snacks(list)) + ' of it.' : 'All of it in workouts.' };
  const full = list.slice(0, -1), mean = Math.round(all(full) / full.length), short = Math.round(snacks(full) / full.length);
  return { headline: 'About ' + (span === 'week' ? plural(mean, 'minute') : hours(Math.round(mean / 5) * 5)) + ' of moving a ' + units[span] + '.',
    lead: short ? 'Short exercise snacks add ' + short + ' of those minutes.' : 'All of it in workouts.' };
}

/** Milestones the running total has passed: two to four round numbers and the month each was reached. */
export function milestones(list: Bucket[]): { at: number; value: number; month: string }[] {
  const total = list.reduce((n, b) => n + b.weight, 0);
  const step = [5e3, 1e4, 2.5e4, 5e4, 1e5, 2.5e5, 5e5].find(s => total / s <= 4.4) ?? 1e6;
  const out: { at: number; value: number; month: string }[] = [];
  let sum = 0;
  list.forEach((b, i) => {
    for (let next = (Math.floor(sum / step) + 1) * step; b.weight && next <= sum + b.weight; next += step)
      out.push({ at: i + (next - sum) / b.weight, value: next, month: monthName(b.key + '-01') });
    sum += b.weight;
  });
  return out;
}

/** Epley's formula: weight times one plus a thirtieth of the repetitions. */
const oneRep = (s: PlannedSet) => s.load * (1 + s.reps / 30);
export type Strength = { move: MoveId; best: PlannedSet; bestOn: string; points: { key: string; value: number }[] };
export function strength(entries: readonly Entry[], workout?: string): Strength[] {
  const found = new Map<MoveId, Strength>();
  [...entries].reverse().filter(e => !workout || e.workout === workout).forEach(e => (Object.entries(e.sets ?? {}) as [MoveId, PlannedSet[]][]).forEach(([move, sets]) => sets.forEach(s => {
    if (!s.load) return;
    const key = e.date.slice(0, 7), now = found.get(move) ?? { move, best: s, bestOn: e.date, points: [] };
    if (oneRep(s) >= oneRep(now.best)) { now.best = s; now.bestOn = e.date; }
    const last = now.points[now.points.length - 1];
    if (last?.key === key) last.value = Math.max(last.value, oneRep(s)); else now.points.push({ key, value: oneRep(s) });
    found.set(move, now);
  })));
  return [...found.values()].sort((a, b) => oneRep(b.best) - oneRep(a.best));
}
/** Sets that worked each muscle group in the last full week. */
export function setsByMuscle(entries: readonly Entry[], workout?: string): { muscle: string; sets: number }[] {
  const to = weekStart(today), from = addDays(to, -7), sum = new Map<string, number>();
  entries.filter(e => e.date >= from && e.date < to && (!workout || e.workout === workout)).forEach(e =>
    (Object.entries(e.sets ?? {}) as [MoveId, PlannedSet[]][]).forEach(([move, sets]) => moves[move].muscles.forEach(m => sum.set(m, (sum.get(m) ?? 0) + sets.length))));
  return [...sum].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets);
}

/** The words under each mark: days with their month where it changes, months, or initials with their year. */
export function axisOf(list: Bucket[], span: Span, i: number): { axis: string; axis2?: string } {
  const b = list[i], date = span === 'week' ? b.key : b.key + '-01', prev = i ? list[i - 1].key : '';
  if (span === 'week') return { axis: String(dayNumber(date)), axis2: b.key.slice(0, 7) !== prev.slice(0, 7) ? monthShort(date) : undefined };
  if (span === 'month') return { axis: b.label };
  return { axis: b.label[0], axis2: b.key.slice(0, 4) !== prev.slice(0, 4) && i < list.length - 1 ? b.key.slice(0, 4) : undefined };
}

