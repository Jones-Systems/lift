// Progress charts: the arithmetic behind every design in this folder. Pure functions with no React and no theme, so a
// chart, its headline and the session list under it always come from the same sets.
// Weight lifted is reps x weight, counted once per hand for a pair of dumbbells. A body weight set has no lifted weight:
// it counts as a set and as reps, and is never shown as zero.

export type Area = 'legs' | 'chest' | 'back' | 'shoulders' | 'arms' | 'core';
export const AREAS: readonly { id: Area; label: string }[] = [
  { id: 'legs', label: 'Legs' }, { id: 'chest', label: 'Chest' }, { id: 'back', label: 'Back' },
  { id: 'shoulders', label: 'Shoulders' }, { id: 'arms', label: 'Arms' }, { id: 'core', label: 'Core' },
];

export type Exercise = { id: string; name: string; area: Area; /** Dumbbells in play: the logged weight is per hand. */ hands: 1 | 2; bodyWeight?: boolean };
/** `lb` is the weight on the bar, or in one hand; null for a body weight set. */
export type LoggedSet = { exercise: string; reps: number; lb: number | null };
/** `day` is whole days since 1970-01-01, so date arithmetic never meets a time zone. */
/** A snack is a few minutes of movement on its own. It counts in every total, and is always named beside full workouts. */
export type SessionKind = 'workout' | 'snack';
export type Session = { id: string; day: number; name: string; kind: SessionKind; minutes: number; sets: readonly LoggedSet[] };
export type TrainingLog = { today: number; exercises: readonly Exercise[]; /** Oldest first. */ sessions: readonly Session[]; /** Body weight check-ins, oldest first. */ weighIns: readonly WeighIn[] };
export type WeighIn = { day: number; lb: number };

export type Unit = 'lb' | 'kg';
export type Range = 'week' | 'month' | 'year' | 'lifetime';
export const RANGES: readonly Range[] = ['week', 'month', 'year', 'lifetime'];
export const RANGE_LABEL: Record<Range, string> = { week: 'Week', month: 'Month', year: 'Year', lifetime: 'Lifetime' };
export type Filter = { kind: 'all' } | { kind: 'area'; area: Area } | { kind: 'exercise'; id: string };
export const EVERYTHING: Filter = { kind: 'all' };
export type Measure = 'weight' | 'minutes' | 'sets' | 'sessions' | 'reps';
export type Grain = 'day' | 'week' | 'month' | 'quarter' | 'year';

/* ---------------- calendar ---------------- */

const MS_PER_DAY = 86_400_000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SHORT = 3;

export const dayOf = (year: number, month: number, date: number) => Math.round(Date.UTC(year, month - 1, date) / MS_PER_DAY);
export function dateOf(day: number) {
  const date = new Date(day * MS_PER_DAY);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, date: date.getUTCDate(), /** 0 is Monday. */ weekday: (date.getUTCDay() + 6) % 7 };
}
export const weekdayName = (day: number) => DAYS[dateOf(day).weekday];
export const shortDate = (day: number) => { const d = dateOf(day); return `${MONTHS[d.month - 1].slice(0, SHORT)} ${d.date}`; };
export const longDate = (day: number) => `${weekdayName(day).slice(0, SHORT)}, ${shortDate(day)}`;

export type Bucket = { start: number; end: number; /** Under the chart. */ label: string; /** Read aloud and used in sentences. */ name: string };
export type Period = { range: Range; offset: number; start: number; end: number; /** "this month", "last week", "2024". */ name: string; title: string };

/** The calendar period `offset` steps back from today. Lifetime runs from the first session to today. */
export function periodFor(log: TrainingLog, range: Range, offset = 0): Period {
  const now = dateOf(log.today);
  if (range === 'week') {
    const start = log.today - now.weekday - offset * DAYS.length;
    const end = start + DAYS.length - 1;
    const title = `${shortDate(start)} – ${dateOf(start).month === dateOf(end).month ? dateOf(end).date : shortDate(end)}`;
    return { range, offset, start, end, title, name: offset === 0 ? 'this week' : offset === 1 ? 'last week' : `the week of ${shortDate(start)}` };
  }
  if (range === 'month') {
    const index = now.year * MONTHS.length + now.month - 1 - offset;
    const year = Math.floor(index / MONTHS.length);
    const month = (index % MONTHS.length) + 1;
    const title = `${MONTHS[month - 1]} ${year}`;
    return { range, offset, start: dayOf(year, month, 1), end: dayOf(year, month + 1, 1) - 1, title, name: offset === 0 ? 'this month' : offset === 1 ? 'last month' : title };
  }
  if (range === 'year') {
    const year = now.year - offset;
    return { range, offset, start: dayOf(year, 1, 1), end: dayOf(year + 1, 1, 1) - 1, title: String(year), name: offset === 0 ? 'this year' : offset === 1 ? 'last year' : String(year) };
  }
  const start = log.sessions[0]?.day ?? log.today;
  const from = dateOf(start);
  return { range, offset: 0, start, end: log.today, title: `Since ${MONTHS[from.month - 1]} ${from.year}`, name: 'all time' };
}

/** How many periods back the one holding `day` is. */
export function offsetOf(log: TrainingLog, range: Exclude<Range, 'lifetime'>, day: number): number {
  const now = dateOf(log.today);
  const then = dateOf(day);
  if (range === 'year') return now.year - then.year;
  if (range === 'month') return (now.year - then.year) * MONTHS.length + now.month - then.month;
  return (log.today - now.weekday - (day - then.weekday)) / DAYS.length;
}

/** Whether there is anything recorded before this period, so "back" always leads somewhere. */
export const canGoBack = (log: TrainingLog, period: Period) =>
  period.range !== 'lifetime' && log.sessions.length > 0 && log.sessions[0].day < period.start;

/** Splits a period into chart buckets. Buckets are clipped to the period, so they always add up to exactly it. */
export function bucketsFor(period: Period, grain: Grain): Bucket[] {
  const out: Bucket[] = [];
  let start = period.start;
  while (start <= period.end) {
    const d = dateOf(start);
    let end = start;
    if (grain === 'week') end = start + DAYS.length - 1 - d.weekday;
    if (grain === 'month') end = dayOf(d.year, d.month + 1, 1) - 1;
    if (grain === 'quarter') end = dayOf(d.year, Math.floor((d.month - 1) / SHORT) * SHORT + 1 + SHORT, 1) - 1;
    if (grain === 'year') end = dayOf(d.year + 1, 1, 1) - 1;
    end = Math.min(end, period.end);
    const last = dateOf(end);
    const span = end === start ? shortDate(start) : `${shortDate(start)}–${last.month === d.month ? last.date : shortDate(end)}`;
    if (grain === 'day') out.push({ start, end, label: period.range === 'week' ? DAYS[d.weekday].slice(0, SHORT) : String(d.date), name: longDate(start) });
    if (grain === 'week') out.push({ start, end, label: period.range === 'month' ? (end === start ? String(d.date) : `${d.date}–${last.date}`) : shortDate(start), name: span });
    if (grain === 'month') out.push({ start, end, label: MONTHS[d.month - 1].slice(0, SHORT), name: `${MONTHS[d.month - 1]} ${d.year}` });
    if (grain === 'quarter') {
      const [from, to] = [d.month, last.month].map((month) => MONTHS[month - 1].slice(0, SHORT));
      out.push({ start, end, label: `${from} ’${String(d.year).slice(2)}`, name: `${from === to ? from : `${from}–${to}`} ${d.year}` });
    }
    if (grain === 'year') out.push({ start, end, label: String(d.year), name: String(d.year) });
    start = end + 1;
  }
  return out;
}

/** The day a bucket's own week, month or quarter really ends, even where the period cut it short. */
export const naturalEnd = (bucket: Bucket, grain: Grain) =>
  bucketsFor({ range: 'lifetime', offset: 0, start: bucket.start, end: bucket.start + 2 * 366, name: '', title: '' }, grain)[0].end;

/** The previous period cut off at the same point as today, so a month in progress is compared fairly. */
export function sameStretchBefore(log: TrainingLog, period: Period): { start: number; end: number; whole: Period } | null {
  if (!canGoBack(log, period)) return null;
  const whole = periodFor(log, period.range, period.offset + 1);
  // A period that has ended is compared with all of the one before it, whatever its length.
  if (log.today >= period.end) return { start: whole.start, end: whole.end, whole };
  return { start: whole.start, end: Math.min(whole.start + log.today - period.start, whole.end), whole };
}

/* ---------------- totals ---------------- */

export const exerciseOf = (log: TrainingLog, id: string): Exercise => {
  const found = log.exercises.find((exercise) => exercise.id === id);
  if (!found) throw new Error(`Unknown exercise: ${id}`);
  return found;
};
export const setPounds = (exercise: Exercise, set: LoggedSet): number => (set.lb === null ? 0 : set.lb * exercise.hands * set.reps);
const matches = (exercise: Exercise, filter: Filter) =>
  filter.kind === 'all' || (filter.kind === 'area' ? exercise.area === filter.area : exercise.id === filter.id);

export type CountedSet = { exercise: Exercise; set: LoggedSet; pounds: number };
export type CountedSession = { session: Session; sets: CountedSet[]; pounds: number };
export type Totals = { pounds: number; sets: number; bodySets: number; reps: number; sessions: number; /** Of `sessions`. */ snacks: number; minutes: number; /** Of `minutes`. */ snackMinutes: number };
export const NOTHING: Totals = { pounds: 0, sets: 0, bodySets: 0, reps: 0, sessions: 0, snacks: 0, minutes: 0, snackMinutes: 0 };

/** Sessions between two days with only the sets the filter keeps; a session with none of them is left out. */
export function sessionsIn(log: TrainingLog, start: number, end: number, filter: Filter = EVERYTHING): CountedSession[] {
  const out: CountedSession[] = [];
  for (const session of log.sessions) {
    if (session.day < start || session.day > end) continue;
    const sets: CountedSet[] = [];
    let pounds = 0;
    for (const set of session.sets) {
      const exercise = exerciseOf(log, set.exercise);
      if (!matches(exercise, filter)) continue;
      const lifted = setPounds(exercise, set);
      sets.push({ exercise, set, pounds: lifted });
      pounds += lifted;
    }
    if (sets.length) out.push({ session, sets, pounds });
  }
  return out;
}

export function totalsOf(sessions: readonly CountedSession[]): Totals {
  const total: Totals = { ...NOTHING, sessions: sessions.length };
  for (const item of sessions) {
    // Minutes are logged for a whole session, so a filter counts the whole of every session it touches.
    total.minutes += item.session.minutes;
    if (item.session.kind === 'snack') { total.snacks += 1; total.snackMinutes += item.session.minutes; }
    total.pounds += item.pounds;
    total.sets += item.sets.length;
    for (const { set } of item.sets) {
      total.reps += set.reps;
      if (set.lb === null) total.bodySets += 1;
    }
  }
  return total;
}

export const measureOf = (totals: Totals, measure: Measure): number =>
  ({ weight: totals.pounds, minutes: totals.minutes, sets: totals.sets, sessions: totals.sessions, reps: totals.reps })[measure];

/** Sets exist but none of them carries weight, so a weight chart would be an empty zero. Show reps and say why. */
export const onlyBodyWeight = (totals: Totals) => totals.sets > 0 && totals.bodySets === totals.sets;
/** The same question about the filter itself, so an empty week of push-ups still reads in reps. */
export function filterHasNoWeight(log: TrainingLog, filter: Filter): boolean {
  if (filter.kind !== 'all') return log.exercises.filter((exercise) => matches(exercise, filter)).every((exercise) => exercise.bodyWeight);
  return log.sessions.length > 0 && log.sessions.every((session) => session.sets.every((set) => set.lb === null));
}

export type Share = { exercise: Exercise; totals: Totals };
/** Each exercise's part of a period, heaviest first; body weight exercises follow, by sets. */
export function byExercise(sessions: readonly CountedSession[]): Share[] {
  const shares = new Map<string, Share>();
  for (const { sets } of sessions) {
    const seen = new Set<string>();
    for (const { exercise, set, pounds } of sets) {
      const share = shares.get(exercise.id) ?? { exercise, totals: { ...NOTHING } };
      share.totals.pounds += pounds;
      share.totals.sets += 1;
      share.totals.reps += set.reps;
      if (set.lb === null) share.totals.bodySets += 1;
      if (!seen.has(exercise.id)) share.totals.sessions += 1;
      seen.add(exercise.id);
      shares.set(exercise.id, share);
    }
  }
  return [...shares.values()].sort((a, b) => b.totals.pounds - a.totals.pounds || b.totals.sets - a.totals.sets);
}

export type ClimbPoint = { day: number; pounds: number; reps: number };
/** The running total after each training day of a period. */
export function climb(sessions: readonly CountedSession[]): ClimbPoint[] {
  const points: ClimbPoint[] = [];
  let pounds = 0;
  let reps = 0;
  for (const item of sessions) {
    pounds += item.pounds;
    reps += item.sets.reduce((sum, { set }) => sum + set.reps, 0);
    const last = points[points.length - 1];
    if (last?.day === item.session.day) { last.pounds = pounds; last.reps = reps; } else points.push({ day: item.session.day, pounds, reps });
  }
  return points;
}

/* ---------------- exercises, in the order people think of them ---------------- */

export type Done = { exercise: Exercise; /** Workouts and snacks it was part of. */ times: number };
/** Every exercise in the log, the ones done most often first. */
export function mostDone(log: TrainingLog): Done[] {
  const times = new Map<string, number>();
  for (const session of log.sessions) for (const id of new Set(session.sets.map(({ exercise }) => exercise))) times.set(id, (times.get(id) ?? 0) + 1);
  return recordedExercises(log).map((exercise) => ({ exercise, times: times.get(exercise.id) ?? 0 })).sort((a, b) => b.times - a.times);
}
/** Favorites in the order their owner put them, then the rest by how often they are done. */
export function inOrder(log: TrainingLog, favorites: readonly string[]): { starred: Done[]; rest: Done[] } {
  const done = mostDone(log);
  return { starred: favorites.flatMap((id) => done.filter(({ exercise }) => exercise.id === id)), rest: done.filter(({ exercise }) => !favorites.includes(exercise.id)) };
}
/** The lifts Progress follows: favorites first, then the most done, weighted lifts before body weight ones. */
export function mainLifts(log: TrainingLog, favorites: readonly string[], count: number): Exercise[] {
  const { starred, rest } = inOrder(log, favorites);
  const weighted = [...rest].sort((a, b) => Number(!!a.exercise.bodyWeight) - Number(!!b.exercise.bodyWeight));
  return [...starred, ...weighted].slice(0, Math.max(count, starred.length)).map(({ exercise }) => exercise);
}

const RECENT = 28;
const ONE_YEAR = 365;
export type Strength = { /** Heaviest set, or most reps in a set for a body weight move. */ now: number; then: number | null; /** "a year ago", "in Aug 2026". */ when: string; steps: { name: string; best: number }[] };
/** One lift over a long stretch. Day to day it hardly moves, so it is read a month or a quarter at a time, against a year ago. */
export function strengthOf(log: TrainingLog, exercise: Exercise): Strength | null {
  const sets = log.sessions.flatMap(({ day, sets: own }) => own.filter((set) => set.exercise === exercise.id).map((set) => ({ day, value: exercise.bodyWeight ? set.reps : set.lb ?? 0 })));
  if (!sets.length) return null;
  const best = (from: number, to: number) => sets.reduce((top, { day, value }) => (day >= from && day <= to ? Math.max(top, value) : top), 0);
  const first = sets[0].day;
  const last = sets[sets.length - 1].day;
  const yearBack = best(last - ONE_YEAR - RECENT, last - ONE_YEAR);
  const begun = dateOf(first);
  const early = last - first >= 2 * RECENT ? best(first, first + RECENT / 2) : 0;
  const whole: Period = { range: 'lifetime', offset: 0, start: first, end: last, name: '', title: '' };
  const steps = bucketsFor(whole, last - first > ONE_YEAR + 2 * RECENT ? 'quarter' : 'month').map(({ start, end, name }) => ({ name, best: best(start, end) }));
  return { now: best(last - RECENT + 1, last), then: yearBack || early || null, when: yearBack ? 'a year ago' : `in ${MONTHS[begun.month - 1]}`, steps };
}

/** Body weight changes slowly and wobbles daily, so it is never drawn over less than three months. */
export function weightStretch(log: TrainingLog, range: Range): { weighIns: readonly WeighIn[]; title: string } {
  const days = range === 'lifetime' ? Infinity : range === 'year' ? ONE_YEAR : 91;
  const weighIns = log.weighIns.filter(({ day }) => log.today - day <= days);
  const all = weighIns.length === log.weighIns.length && weighIns.length > 0;
  return { weighIns, title: all ? `since ${MONTHS[dateOf(weighIns[0].day).month - 1]} ${dateOf(weighIns[0].day).year}` : range === 'year' ? 'over the last year' : 'over the last three months' };
}
/** The run of check-ins with the daily wobble taken out: each is averaged with its neighbours. */
export const smoothed = (weighIns: readonly WeighIn[]): WeighIn[] => weighIns.map(({ day }, index) => {
  const near = weighIns.slice(Math.max(0, index - 2), index + 3);
  return { day, lb: near.reduce((sum, { lb }) => sum + lb, 0) / near.length };
});
export const bodyWeightText = (lb: number, unit: Unit) => `${inUnit(lb, unit).toFixed(1)} ${unit}`;

/* ---------------- words and numbers ---------------- */

const KG_PER_LB = 0.45359237;
const THOUSAND = 1000;
const MILLION = 1_000_000;
/** Sets are logged in pounds. Kilograms are converted from the exact total and rounded once, never added up rounded. */
export const inUnit = (pounds: number, unit: Unit) => (unit === 'lb' ? pounds : pounds * KG_PER_LB);
export const commas = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const weightText = (pounds: number, unit: Unit) => `${commas(inUnit(pounds, unit))} ${unit}`;
const trim = (value: number, places: number) => String(Number(value.toFixed(places)));
/** 950, 12.4k, 1.24M: for marks and tight places. */
export function compact(value: number): string {
  const rounded = Math.round(value);
  if (rounded < THOUSAND) return String(rounded);
  if (rounded < 100 * THOUSAND) return `${trim(rounded / THOUSAND, 1)}k`;
  if (rounded < 999.5 * THOUSAND) return `${Math.round(rounded / THOUSAND)}k`;
  return `${trim(rounded / MILLION, 2)}M`;
}
export const plural = (count: number, one: string, many = `${one}s`) => `${commas(count)} ${count === 1 ? one : many}`;
export const MEASURE_WORD: Record<Exclude<Measure, 'weight' | 'minutes'>, string> = { sets: 'set', sessions: 'session', reps: 'rep' };
const MINUTES = 60;
const WHOLE_HOURS_FROM = 100;
/** "45 min", "3 h 5 min", "412 h": minutes stop being printed once they no longer say anything. */
export function timeText(minutes: number): string {
  const hours = Math.floor(minutes / MINUTES);
  // No-break spaces: a time never splits across two lines.
  if (hours === 0) return `${minutes}\u00a0min`;
  if (hours >= WHOLE_HOURS_FROM) return `${commas(minutes / MINUTES)}\u00a0h`;
  return minutes % MINUTES ? `${hours}\u00a0h ${minutes % MINUTES}\u00a0min` : `${hours}\u00a0h`;
}
export const timeSpoken = (minutes: number) => timeText(minutes).replace(/\u00a0h\b/, minutes < 2 * MINUTES ? ' hour' : ' hours').replace(/\u00a0min\b/, ' minutes');
export const measureText = (value: number, measure: Measure, unit: Unit) =>
  (measure === 'weight' ? weightText(value, unit) : measure === 'minutes' ? timeText(value) : plural(value, MEASURE_WORD[measure]));
export function measureMark(value: number, measure: Measure, unit: Unit): string {
  if (measure === 'minutes') return value < MINUTES ? `${value}m` : `${trim(value / MINUTES, value < 10 * MINUTES ? 1 : 0)}h`;
  return compact(measure === 'weight' ? inUnit(value, unit) : value);
}
/** "4 workouts and 4 snacks": the two are always named apart. */
export function sessionsText({ sessions, snacks }: Pick<Totals, 'sessions' | 'snacks'>): string {
  const parts = [sessions - snacks ? plural(sessions - snacks, 'workout') : '', snacks ? plural(snacks, 'snack') : ''].filter(Boolean);
  return parts.join(' and ') || 'No sessions';
}
/** "4 workouts, 4 snacks, 70 sets": what someone did, before how much it weighed or how long it took. */
export const didText = (totals: Totals) =>
  [totals.sessions - totals.snacks ? plural(totals.sessions - totals.snacks, 'workout') : '', totals.snacks ? plural(totals.snacks, 'snack') : '', plural(totals.sets, 'set')].filter(Boolean).join(', ');

/** What one set weighed: "165 lb", "2 × 25 lb", "Body weight". */
export function loadText({ exercise, set }: CountedSet, unit: Unit): string {
  if (set.lb === null) return 'Body weight';
  return `${exercise.hands === 2 ? '2 × ' : ''}${trim(inUnit(set.lb, unit), 1)} ${unit}`;
}

export function filterLabel(log: TrainingLog, filter: Filter): string {
  if (filter.kind === 'all') return 'Everything';
  if (filter.kind === 'exercise') return exerciseOf(log, filter.id).name;
  return AREAS.find((area) => area.id === filter.area)?.label ?? '';
}
export const sameFilter = (a: Filter, b: Filter) => JSON.stringify(a) === JSON.stringify(b);
/** Only exercises someone has actually done are offered as filters. */
export function recordedExercises(log: TrainingLog): Exercise[] {
  const done = new Set(log.sessions.flatMap((session) => session.sets.map((set) => set.exercise)));
  return log.exercises.filter((exercise) => done.has(exercise.id));
}

/** A clean top for an axis: 1, 2, 2.5 or 5 times a power of ten, at or above the largest value. */
/** The top of a chart's scale, round in the unit the reader sees: kilograms, whole hours, whole sets. */
export function scaleTop(value: number, measure: Measure, unit: Unit): number {
  if (measure === 'weight') return niceTop(inUnit(value, unit)) / inUnit(1, unit);
  if (measure !== 'minutes') return Math.max(2, 2 * Math.ceil(niceTop(value) / 2));
  if (value > 2 * MINUTES) return MINUTES * 2 * Math.ceil(niceTop(value / MINUTES) / 2);
  return [20, 30, 60, 90, 2 * MINUTES].find((top) => top >= value) ?? 2 * MINUTES;
}

export function niceTop(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((step) => step * power).find((top) => top >= value) ?? 10 * power;
}
