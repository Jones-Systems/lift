// Progress ranges and per-movement drilldowns. Pure: type-only imports from the API domain plus the training model's own
// helpers, so a test loads this file with `./model` injected and nothing else. No React, native, network or clock reads:
// every function takes `now` or the sessions it should look at.
//
// Honesty rules this file carries (champion spec D4 § 2 I1):
//  - Only confirmed sets count. A finished workout counts by its `completedAt`; a set counts by its session's `startedAt`.
//  - A ranged figure is only as good as the pages behind it: `rangeCoverage` says whether the loaded history provably
//    reaches back to the start of the range. All time never uses loaded pages for its totals (the server's stats do).
import type { AppMode, History, Stats, WorkoutSession } from '../../api/domain';
import type { Remote } from './model';
import { historyCovers, isConfirmed, loadLabel, plural, weekStart } from './model';

export type RangeId = '4w' | '12w' | 'all';
export const RANGE_IDS: readonly RangeId[] = ['4w', '12w', 'all'];
/** Weeks in a range; All time has none. */
export const RANGE_WEEKS: Readonly<Record<RangeId, number | null>> = { '4w': 4, '12w': 12, all: null };
/** At most this many distinct older pages are requested for one range selection before the screen gives up and says so. */
export const RANGE_PAGE_CAP = 8;
/** The most points the heaviest-set trend draws. */
export const TREND_LIMIT = 12;

const HEADINGS: Readonly<Record<RangeId, string>> = { '4w': 'Last 4 weeks', '12w': 'Last 12 weeks', all: 'All time' };
/** "Last 4 weeks", "Last 12 weeks" or "All time". */
export const rangeHeading = (range: RangeId): string => HEADINGS[range];

/**
 * Monday 00:00 local of the first week of the range: the current week counts as week one, as the weekly bars count it.
 * Calendar arithmetic (not milliseconds), so a range that crosses a daylight-saving change still starts at midnight.
 * Null for All time.
 */
export function rangeSince(range: RangeId, now: Date): Date | null {
  const weeks = RANGE_WEEKS[range];
  if (weeks === null) return null;
  const start = weekStart(now);
  start.setDate(start.getDate() - 7 * (weeks - 1));
  return start;
}

export type Coverage =
  /** Every page has been loaded. */
  | { kind: 'complete' }
  /** More pages exist, but the oldest loaded workout began before the range did. */
  | { kind: 'covered'; since: Date }
  /** More pages exist and the range start is not reached yet. */
  | { kind: 'partial'; oldestLoaded: string | null };

export function rangeCoverage(history: History, range: RangeId, now: Date): Coverage {
  if (history.nextBefore === null) return { kind: 'complete' };
  const since = rangeSince(range, now);
  if (since !== null && historyCovers(history, since)) return { kind: 'covered', since };
  return { kind: 'partial', oldestLoaded: history.items.at(-1)?.startedAt ?? null };
}

/**
 * True when the caller should ask for one more page for this range right now. `pagesLoadedForRange` is the number of
 * distinct older pages requested since the range was chosen. Never while a page is in flight or after one failed
 * (a retry is the person's to ask for), and never for All time.
 */
export function wantsMorePages(
  coverage: Coverage, range: RangeId, pagesLoadedForRange: number,
  more: { state: 'idle' | 'loading'; error: unknown | null },
): boolean {
  return range !== 'all' && coverage.kind === 'partial' && pagesLoadedForRange < RANGE_PAGE_CAP
    && more.state === 'idle' && !more.error;
}

export type RangeLoad = 'loading' | 'error' | 'partial-loading' | 'partial-failed' | 'too-many' | 'ready';

/** Still on its way: the first page or an older one is loading. Every other state is an answer (or a reason there is none). */
export const rangePending = (state: RangeLoad): state is 'loading' | 'partial-loading' => state === 'loading' || state === 'partial-loading';

/**
 * The line beside a previous range's figures kept on screen while the chosen range loads, so they are never read as the
 * new range's: "Showing last 4 weeks while this range loads."
 */
export const heldCaption = (shown: RangeId): string => `Showing ${rangeHeading(shown).toLowerCase()} while this range loads.`;

/**
 * What the loaded history can say about a ranged (not All time) selection: `ready` with the sessions that began in the
 * range, or why it cannot yet. A partial range is `partial-loading` until a page fails (`partial-failed`) or
 * `pagesLoaded` reaches the cap with the range start still out of reach (`too-many`). No partial figure is ever offered.
 */
export function rangeLoad(
  history: Remote<History>, range: RangeId, now: Date, more: { state: 'idle' | 'loading'; error: unknown | null }, pagesLoaded: number,
): { state: RangeLoad; sessions: WorkoutSession[] } {
  if (history.status !== 'ready') return { state: history.status, sessions: [] };
  const coverage = rangeCoverage(history.value, range, now);
  if (coverage.kind === 'partial') {
    const state = more.error ? 'partial-failed' : pagesLoaded >= RANGE_PAGE_CAP && more.state === 'idle' ? 'too-many' : 'partial-loading';
    return { state, sessions: [] };
  }
  return { state: 'ready', sessions: inRange(history.value.items, rangeSince(range, now)) };
}

export type RangeTotals = {
  completedSessions: number; confirmedSets: number; repetitions: number; volumeKg: number;
  /** A workout in progress inside the range has at least one confirmed set, and those sets are counted. */
  includesActive: boolean;
};

const startedAfter = (session: WorkoutSession, since: Date | null) => since === null || Date.parse(session.startedAt) >= since.getTime();

/** Totals from loaded sessions. Null `since` takes every session given. Voided and draft sets are never counted. */
export function rangeTotals(sessions: readonly WorkoutSession[], since: Date | null): RangeTotals {
  const totals: RangeTotals = { completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, includesActive: false };
  for (const session of sessions) {
    if (session.status === 'completed' && session.completedAt
      && (since === null || Date.parse(session.completedAt) >= since.getTime())) totals.completedSessions++;
    if (!startedAfter(session, since)) continue;
    let confirmed = 0;
    for (const set of session.sets) {
      if (!isConfirmed(set)) continue;
      confirmed++;
      totals.repetitions += set.reps;
      totals.volumeKg += set.reps * set.weightKg;
    }
    totals.confirmedSets += confirmed;
    if (session.status === 'active' && confirmed > 0) totals.includesActive = true;
  }
  return totals;
}

export function statsTotals(stats: Stats): RangeTotals {
  return {
    completedSessions: stats.completedSessions, confirmedSets: stats.confirmedSets, repetitions: stats.repetitions,
    volumeKg: stats.volumeKg, includesActive: stats.includesActiveConfirmedSets,
  };
}

export type BestSet = { reps: number; weightKg: number; sessionId: string; startedAt: string };
export type MovementSummary = {
  exerciseId: string; confirmedSets: number; repetitions: number; volumeKg: number;
  /** The heaviest confirmed set's load in kg; 0 when every confirmed set was bodyweight. */
  bestKg: number;
  /** The heaviest set (ties: more reps, then the latest). Null when the data has no per-set identity (server stats). */
  bestSet: BestSet | null;
  /** The set with the most reps (ties: heavier, then the latest). */
  bestRepsSet: BestSet | null;
  /** Workouts with at least one confirmed set of this movement. */
  sessions: number;
  /** When the latest such workout began; null for server stats. */
  lastAt: string | null;
};

type Candidate = BestSet & { at: number; setNumber: number };

const later = (a: Candidate, b: Candidate) => a.at - b.at || a.setNumber - b.setNumber;
const heavier = (a: Candidate, b: Candidate) => a.weightKg - b.weightKg || a.reps - b.reps || later(a, b);
const moreReps = (a: Candidate, b: Candidate) => a.reps - b.reps || a.weightKg - b.weightKg || later(a, b);
const best = (current: Candidate | null, next: Candidate, compare: (a: Candidate, b: Candidate) => number) =>
  (current && compare(current, next) >= 0 ? current : next);
const publicSet = ({ reps, weightKg, sessionId, startedAt }: Candidate): BestSet => ({ reps, weightKg, sessionId, startedAt });

/** The confirmed sets of one movement in one session. */
function confirmedSetsOf(session: WorkoutSession, exerciseId: string) {
  const occurrenceIds = new Set(session.occurrences.filter((o) => o.exerciseId === exerciseId).map((o) => o.id));
  return session.sets.filter((set) => isConfirmed(set) && occurrenceIds.has(set.occurrenceId));
}

const byNewest = (a: WorkoutSession, b: WorkoutSession) => Date.parse(b.startedAt) - Date.parse(a.startedAt);

/** Sorted by confirmed sets (most first), then the latest workout, then id. Movements with no confirmed set are omitted. */
export function movementSummaries(sessions: readonly WorkoutSession[], since: Date | null): MovementSummary[] {
  type Work = MovementSummary & { heaviest: Candidate | null; reps: Candidate | null; lastTime: number };
  const found = new Map<string, Work>();
  for (const session of sessions) {
    if (!startedAfter(session, since)) continue;
    const exerciseOf = new Map(session.occurrences.map((o) => [o.id, o.exerciseId]));
    const touched = new Set<string>();
    const startedAt = Date.parse(session.startedAt);
    for (const set of session.sets) {
      const exerciseId = exerciseOf.get(set.occurrenceId);
      if (!exerciseId || !isConfirmed(set)) continue;
      let work = found.get(exerciseId);
      if (!work) {
        work = { exerciseId, confirmedSets: 0, repetitions: 0, volumeKg: 0, bestKg: 0, bestSet: null, bestRepsSet: null,
          sessions: 0, lastAt: null, heaviest: null, reps: null, lastTime: Number.NEGATIVE_INFINITY };
        found.set(exerciseId, work);
      }
      work.confirmedSets++; work.repetitions += set.reps; work.volumeKg += set.reps * set.weightKg;
      const candidate: Candidate = { reps: set.reps, weightKg: set.weightKg, sessionId: session.id, startedAt: session.startedAt, at: startedAt, setNumber: set.setNumber };
      work.heaviest = best(work.heaviest, candidate, heavier);
      work.reps = best(work.reps, candidate, moreReps);
      if (!touched.has(exerciseId)) {
        touched.add(exerciseId); work.sessions++;
        if (startedAt > work.lastTime) { work.lastTime = startedAt; work.lastAt = session.startedAt; }
      }
    }
  }
  return [...found.values()].map((work): MovementSummary => ({
    exerciseId: work.exerciseId, confirmedSets: work.confirmedSets, repetitions: work.repetitions, volumeKg: work.volumeKg,
    bestKg: work.heaviest?.weightKg ?? 0, bestSet: work.heaviest ? publicSet(work.heaviest) : null,
    bestRepsSet: work.reps ? publicSet(work.reps) : null, sessions: work.sessions, lastAt: work.lastAt,
  })).sort((a, b) => b.confirmedSets - a.confirmedSets
    || (b.lastAt ? Date.parse(b.lastAt) : 0) - (a.lastAt ? Date.parse(a.lastAt) : 0)
    || a.exerciseId.localeCompare(b.exerciseId));
}

/** The server's per-movement totals. They carry no per-set identity, so there is no best set and no last workout. */
export function statsMovementSummaries(stats: Stats): MovementSummary[] {
  return stats.byExercise
    .filter((entry) => entry.confirmedSets > 0)
    .map((entry): MovementSummary => ({
      exerciseId: entry.exerciseId, confirmedSets: entry.confirmedSets, repetitions: entry.repetitions, volumeKg: entry.volumeKg,
      bestKg: entry.maxWeightKg, bestSet: null, bestRepsSet: null, sessions: 0, lastAt: null,
    }))
    .sort((a, b) => b.confirmedSets - a.confirmedSets || a.exerciseId.localeCompare(b.exerciseId));
}

export type SeriesPoint = {
  sessionId: string; startedAt: string; sets: number; reps: number; bestKg: number; bestReps: number; volumeKg: number;
};

/** One point per workout with at least one confirmed set of the movement, oldest to newest, the latest `limit` of them. */
export function movementSeries(sessions: readonly WorkoutSession[], exerciseId: string, since: Date | null, limit: number = TREND_LIMIT): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  for (const session of sessions) {
    if (!startedAfter(session, since)) continue;
    const sets = confirmedSetsOf(session, exerciseId);
    if (!sets.length) continue;
    points.push({
      sessionId: session.id, startedAt: session.startedAt, sets: sets.length,
      reps: sets.reduce((n, set) => n + set.reps, 0), bestKg: Math.max(...sets.map((set) => set.weightKg)),
      bestReps: Math.max(...sets.map((set) => set.reps)), volumeKg: sets.reduce((n, set) => n + set.reps * set.weightKg, 0),
    });
  }
  points.sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  return limit > 0 ? points.slice(-limit) : [];
}

/**
 * Bar heights for a trend, tallest at `maxHeight`: every positive value gets at least `stub` so a small one stays visible;
 * zero (and anything when every value is zero) is no bar at all.
 */
export function trendHeights(values: readonly number[], maxHeight: number, stub: number): number[] {
  const max = values.reduce((top, value) => Math.max(top, value), 0);
  return values.map((value) => (value <= 0 || max <= 0 ? 0 : Math.max(stub, (value / max) * maxHeight)));
}

/** Loads are compared to this precision, so a value that made a round trip through the server still matches. */
const LOAD_TOLERANCE_KG = 1e-6;

/**
 * The confirmed set of a movement at exactly `kg` (most reps, then the latest) among the given workouts, or null when
 * none of them holds one. Server totals know the heaviest load but not its reps; when the loaded workouts contain a set at
 * that load, this is the set to name. It says only what one real set did: with older pages unloaded, an unloaded set at
 * the same load may have had more reps.
 */
export function setAtLoad(sessions: readonly WorkoutSession[], exerciseId: string, kg: number): BestSet | null {
  if (!(kg > 0)) return null;
  let found: Candidate | null = null;
  for (const session of sessions) {
    const at = Date.parse(session.startedAt);
    for (const set of confirmedSetsOf(session, exerciseId)) {
      if (Math.abs(set.weightKg - kg) > LOAD_TOLERANCE_KG) continue;
      found = best(found, { reps: set.reps, weightKg: set.weightKg, sessionId: session.id, startedAt: session.startedAt, at, setNumber: set.setNumber }, moreReps);
    }
  }
  return found ? publicSet(found) : null;
}

/** Workouts with at least one confirmed set of the movement, newest first. */
export function movementSessions(sessions: readonly WorkoutSession[], exerciseId: string, since: Date | null): WorkoutSession[] {
  return sessions.filter((session) => startedAfter(session, since) && confirmedSetsOf(session, exerciseId).length > 0).sort(byNewest);
}

export type Focal =
  | { kind: 'load'; kg: number; reps: number | null; at: string | null }
  | { kind: 'reps'; reps: number; at: string | null }
  | { kind: 'sets'; sets: number };

/**
 * The one number a movement page leads with. Basic never shows a weight. Advanced shows the heaviest set, or, when every
 * set was bodyweight, the most reps in a set. Server totals have no reps for the best set, so `reps` is null there.
 */
export function movementFocal(summary: MovementSummary, mode: AppMode): Focal {
  if (mode !== 'advanced') return { kind: 'sets', sets: summary.confirmedSets };
  if (summary.bestKg > 0) {
    return { kind: 'load', kg: summary.bestKg, reps: summary.bestSet?.reps ?? null, at: summary.bestSet?.startedAt ?? null };
  }
  if (summary.bestRepsSet) return { kind: 'reps', reps: summary.bestRepsSet.reps, at: summary.bestRepsSet.startedAt };
  return { kind: 'sets', sets: summary.confirmedSets };
}

/** Heaviest set per workout in Advanced when any workout has a load; reps per workout otherwise (and always in Basic). */
export function trendMetric(points: readonly SeriesPoint[], mode: AppMode): 'bestKg' | 'reps' {
  return mode === 'advanced' && points.some((point) => point.bestKg > 0) ? 'bestKg' : 'reps';
}

/** The fewest workouts a trend line needs: one workout is a value, not a trend. */
export const TREND_MIN_POINTS = 2;

/**
 * A movement's trend across workouts, oldest to newest: the heaviest set of each (Advanced, when any workout of the
 * movement was loaded) or the reps of each (a bodyweight movement, and every movement in Basic, which never shows a
 * weight). `values` are kilograms or repetitions as `metric` says.
 */
export type MovementTrend = { metric: 'bestKg' | 'reps'; values: number[]; first: number; last: number; workouts: number };

/**
 * The trend of every movement that has one, by exercise id. It reads finished workouts only (a workout in progress
 * would end the line on a half-done session), the latest `TREND_LIMIT` of them per movement, and leaves out a movement
 * with fewer than `TREND_MIN_POINTS` workouts. The sessions are the ones the caller's range covers; with history
 * loaded newest first, the latest workouts of a movement are always among the loaded ones.
 */
export function movementTrends(sessions: readonly WorkoutSession[], exerciseIds: readonly string[], mode: AppMode): Map<string, MovementTrend> {
  const finished = sessions.filter((session) => session.status !== 'active');
  const trends = new Map<string, MovementTrend>();
  for (const exerciseId of exerciseIds) {
    const points = movementSeries(finished, exerciseId, null);
    if (points.length < TREND_MIN_POINTS) continue;
    const metric = trendMetric(points, mode);
    const values = points.map((point) => point[metric]);
    trends.set(exerciseId, { metric, values, first: values[0], last: values[values.length - 1], workouts: values.length });
  }
  return trends;
}

export type SparkPoint = { x: number; y: number };

/**
 * A series laid out in a `width` × `height` box: oldest at the left edge, newest at the right, the largest value at the
 * top and the smallest at the bottom, all kept `inset` from every edge so the stroke and the end dot stay inside the
 * box. A flat series runs along the middle. The scale is the series' own range (not zero-based): the line shows the
 * direction of change, and the figures beside it carry the amounts.
 */
export function sparkPoints(values: readonly number[], width: number, height: number, inset: number): SparkPoint[] {
  if (!values.length) return [];
  const low = Math.min(...values);
  const high = Math.max(...values);
  const spanX = Math.max(0, width - inset * 2);
  const spanY = Math.max(0, height - inset * 2);
  const step = values.length > 1 ? spanX / (values.length - 1) : 0;
  return values.map((value, index) => ({
    x: values.length > 1 ? inset + index * step : width / 2,
    y: high === low ? height / 2 : inset + (1 - (value - low) / (high - low)) * spanY,
  }));
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * A smooth SVG path through the points (monotone cubic interpolation). Between two workouts the curve never rises
 * above the higher of them or dips below the lower, so it cannot suggest a peak or a drop that no workout recorded.
 * One point is a bare move; none is an empty path.
 */
export function sparkPath(points: readonly SparkPoint[]): string {
  if (!points.length) return '';
  const n = points.length;
  let d = `M${round2(points[0].x)} ${round2(points[0].y)}`;
  if (n === 1) return d;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    dx.push(points[i + 1].x - points[i].x);
    slope.push(dx[i] === 0 ? 0 : (points[i + 1].y - points[i].y) / dx[i]);
  }
  // Tangents: flat at every turning point, otherwise the harmonic mean of the slopes either side (Fritsch–Carlson).
  const tangent = points.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    if (slope[i - 1] * slope[i] <= 0) return 0;
    return (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / slope[i - 1] + (dx[i] + 2 * dx[i - 1]) / slope[i]);
  });
  for (let i = 0; i < n - 1; i += 1) {
    const third = dx[i] / 3;
    d += ` C${round2(points[i].x + third)} ${round2(points[i].y + tangent[i] * third)} `
      + `${round2(points[i + 1].x - third)} ${round2(points[i + 1].y - tangent[i + 1] * third)} `
      + `${round2(points[i + 1].x)} ${round2(points[i + 1].y)}`;
  }
  return d;
}

export type MonthGroup = { key: string; label: string; items: WorkoutSession[] };

/** Consecutive sessions of one local month, input order preserved: "2026-12" and "December 2026". */
export function monthGroups(sessions: readonly WorkoutSession[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const session of sessions) {
    const date = new Date(session.startedAt);
    const valid = !Number.isNaN(date.getTime());
    const key = valid ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : 'unknown';
    const label = valid ? date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : session.startedAt;
    const last = groups.at(-1);
    if (last && last.key === key) last.items.push(session);
    else groups.push({ key, label, items: [session] });
  }
  return groups;
}

/** One line of the History list: a month header or a workout row (`last` in its month, so it draws no divider). */
export type HistoryEntry =
  | { kind: 'month'; key: string; month: string; label: string }
  | { kind: 'row'; key: string; session: WorkoutSession; last: boolean };

/** The month groups as one flat list, the unit History renders a window of. Keys are unique even if a month repeats. */
export function historyEntries(groups: readonly MonthGroup[]): HistoryEntry[] {
  return groups.flatMap((group, index): HistoryEntry[] => [
    { kind: 'month', key: `month-${group.key}-${index}`, month: group.key, label: group.label },
    ...group.items.map((session, i): HistoryEntry => ({ kind: 'row', key: `row-${session.id}`, session, last: i === group.items.length - 1 })),
  ]);
}

/**
 * History renders `initial` entries first and at least `step` more each time the reader nears the end of what is drawn.
 * Entries within `overscan` screen heights of the screen are always drawn; only those more than twice that far away are
 * dropped, so a small scroll back and forth never adds and removes the same rows.
 */
export const HISTORY_WINDOW = { initial: 40, step: 30, overscan: 1.5 } as const;

export type WindowSlice = { start: number; end: number };

/**
 * Which entries of a long list to draw: the slice `[start, end)`. Entries are measured as they draw, top to bottom, so
 * `heights` is known for a prefix of the list. Only measured entries are ever dropped (the caller keeps their space with a
 * spacer of exactly their height, so nothing on screen moves); unmeasured ones are drawn `step` at a time once the
 * measured part no longer reaches past the screen. `top` and `bottom` are the visible span in the list's own coordinates.
 */
export function historyWindow({ count, heights, top, bottom, current, step = HISTORY_WINDOW.step, overscan = HISTORY_WINDOW.overscan }: {
  count: number; heights: readonly (number | undefined)[]; top: number; bottom: number; current: WindowSlice;
  step?: number; overscan?: number;
}): WindowSlice {
  if (count <= 0) return { start: 0, end: 0 };
  const reach = Math.max(0, bottom - top) * overscan;
  const offsets: number[] = [];
  let measuredHeight = 0;
  for (let i = 0; i < count; i++) {
    const height = heights[i];
    if (height === undefined) break;
    offsets.push(measuredHeight);
    measuredHeight += height;
  }
  const measured = offsets.length;
  const endOf = (i: number) => (i + 1 < measured ? offsets[i + 1] : measuredHeight);
  /** The first measured entry that ends below `y`, or the first unmeasured one. */
  const firstEndingBelow = (y: number) => { let i = 0; while (i < measured && endOf(i) <= y) i++; return i; };
  /** The first measured entry that starts at or below `y`, or null when every measured one starts above it. */
  const firstStartingAtOrBelow = (y: number) => { for (let i = 0; i < measured; i++) if (offsets[i] >= y) return i; return null; };

  const keepStart = firstEndingBelow(top - reach);
  const dropStart = firstEndingBelow(top - 2 * reach);
  const from = Math.min(Math.max(current.start, 0), count);
  const start = from > keepStart ? keepStart : from < dropStart ? dropStart : from;

  const beyondKeep = firstStartingAtOrBelow(bottom + reach);
  const keepEnd = beyondKeep ?? (measuredHeight < bottom + reach ? Math.min(count, measured + step) : measured);
  const dropEnd = firstStartingAtOrBelow(bottom + 2 * reach) ?? count;
  const to = Math.min(Math.max(current.end, 0), count);
  const end = to < keepEnd ? keepEnd : to > dropEnd ? dropEnd : to;
  return { start: Math.min(start, end), end };
}

/** Sessions that began in the range (null: all of them). */
export function inRange(sessions: readonly WorkoutSession[], since: Date | null): WorkoutSession[] {
  return sessions.filter((session) => startedAfter(session, since));
}

/**
 * The one sentence a screen reader gets for a range: "Last 4 weeks: 6 workouts finished, 52 confirmed sets, 418 reps,
 * 4,210 kg volume." Volume only in Advanced and only when above zero, so bodyweight work never reads "0 kg".
 */
export function totalsAnnouncement(range: RangeId, totals: RangeTotals, mode: AppMode, unit: 'kg' | 'lb'): string {
  const parts = [
    `${plural(totals.completedSessions, 'workout', 'workouts')} finished`,
    plural(totals.confirmedSets, 'confirmed set', 'confirmed sets'),
    plural(totals.repetitions, 'rep', 'reps'),
  ];
  if (mode === 'advanced' && totals.volumeKg > 0) parts.push(`${loadLabel(totals.volumeKg, unit)} volume`);
  return `${rangeHeading(range)}: ${parts.join(', ')}.`;
}

/** Weeks the weekly bars show for a range: 4 for 4 weeks and All time, 12 for 12 weeks. */
export const weeklyBarCount = (range: RangeId): number => (range === '12w' ? 12 : 4);

/* ---------------- weight lifted ledger ---------------- */

/** Total load lifted (kg) this calendar month, this calendar year and all time. Null: the figure can't be stated yet. */
export type LiftedLedger = Readonly<{ month: number | null; year: number | null; allTime: number | null }>;

/**
 * This month and this year come from loaded workouts, and only when those pages provably reach the period's first day
 * (local time); otherwise they stay null rather than understate. All time is the server's total. Voided and draft sets
 * never count (see `rangeTotals`).
 */
export function liftedLedger(history: History | null, allTimeKg: number | null, clock: Date): LiftedLedger {
  const monthStart = new Date(clock.getFullYear(), clock.getMonth(), 1);
  const yearStart = new Date(clock.getFullYear(), 0, 1);
  const within = (since: Date) => (history && historyCovers(history, since) ? rangeTotals(history.items, since).volumeKg : null);
  return { month: within(monthStart), year: within(yearStart), allTime: allTimeKg };
}
