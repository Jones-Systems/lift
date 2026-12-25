// Synthetic statistics for the gallery page and the renderer suite. Invented numbers; no account data.
import type { Exercise, ExerciseSeries, MovementGroupWeek, StatsBucket, StatsRecords, StatsSeries, Trends } from '../../api/domain';

const e1rm = { formula: 'epley', maxReps: 12, label: 'estimated' } as const;
const units = { load: 'kg', volume: 'kg-repetitions' } as const;
const zone = 'America/New_York';
const exercise = (id: string, name: string): Exercise => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] });
export const trendExercises: Record<string, Exercise> = {
  'goblet-squat': exercise('goblet-squat', 'Goblet squat'), 'supported-row': exercise('supported-row', 'Supported row'), 'calf-raise': exercise('calf-raise', 'Calf raise'),
};
const starts: Record<StatsBucket, string[]> = {
  week: ['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'],
  month: ['2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01'],
  year: ['2022-01-01', '2023-01-01', '2024-01-01', '2025-01-01', '2026-01-01'],
};
const sessions: Record<StatsBucket, number[]> = { week: [2, 3, 0, 3, 4, 2], month: [0, 5, 9, 11, 12, 10], year: [0, 0, 0, 0, 47] };
const period = (completedSessions: number) => ({ completedSessions, confirmedSets: completedSessions * 9, repetitions: completedSessions * 84, volumeKg: completedSessions * 1510 });

export function trendSeries(bucket: StatsBucket, kind: 'full' | 'one' | 'none' = 'full'): StatsSeries {
  const counts = kind === 'full' ? sessions[bucket] : sessions[bucket].map((_, i, all) => kind === 'one' && i === all.length - 1 ? 1 : 0);
  return { bucket, items: starts[bucket].map((start, i) => ({ start, ...period(counts[i]!) })),
    streak: kind === 'full' ? { weeks: 3, activeThisWeek: true } : { weeks: kind === 'one' ? 1 : 0, activeThisWeek: kind === 'one' },
    allTime: period(kind === 'full' ? 47 : kind === 'one' ? 1 : 0), units, includesActiveConfirmedSets: true };
}
const record = (n: number, exerciseId: string, date: string, weightKg: number, reps: number, e1rmKg: number, previous: [number, number] | null) =>
  (['e1rm', 'weight'] as const).map(kind => ({ exerciseId, date, sessionId: `session-${n}`, setId: `set-${n}`, kind, weightKg, reps, e1rmKg,
    previousKg: previous ? previous[kind === 'weight' ? 0 : 1] : null }));
export function trendRecords(kind: 'full' | 'one' | 'none' = 'full'): StatsRecords {
  const first = record(1, 'goblet-squat', '2026-08-04', 20, 10, 26.67, null);
  return { hasMore: false, e1rm, items: kind === 'none' ? [] : kind === 'one' ? first
    : [...record(3, 'goblet-squat', '2026-12-22', 30, 8, 38, [28, 35.47]), ...record(2, 'supported-row', '2026-12-15', 22.5, 10, 30, [20, 26.67]), ...first] };
}
export function trendLift(exerciseId: string, kind: 'full' | 'one' | 'none' = 'full'): ExerciseSeries {
  const bodyweight = exerciseId === 'calf-raise', weights = [20, 20, 22, 24, 24, 26, 28, 30].slice(kind === 'full' ? 0 : -1);
  return { exerciseId, e1rm, items: kind === 'none' ? [] : weights.map((weight, i) => {
    const date = starts.week[Math.min(5, i)]!.replace(/\d\d$/, day => String(Number(day) + (i > 5 ? i - 5 : 0)).padStart(2, '0'));
    const set = { setId: `lift-set-${i}`, date, reps: bodyweight ? 12 + i : 8 }, load = { ...set, weightKg: weight, isRecord: i === 0 || weight > weights[i - 1]! };
    return { date, sessionId: `lift-${i}`, status: 'completed', confirmedSets: 3, heaviest: bodyweight ? null : load,
      e1rm: bodyweight ? null : { ...load, e1rmKg: Math.round(weight * 126.6667) / 100 }, volumeKg: bodyweight ? null : weight * 24, mostReps: { ...set, measuredLoad: !bodyweight } };
  }) };
}
export function trendGroups(kind: 'full' | 'one' | 'none' = 'full'): MovementGroupWeek {
  const counts = kind === 'full' ? { quads: 12, glutes: 22, hamstrings: 10, chest: 6, shoulders: 6, triceps: 6, back: 16, biceps: 6, calves: 0 }
    : kind === 'one' ? { quads: 3, glutes: 3, hamstrings: 0, chest: 3, shoulders: 3, triceps: 3, back: 3, biceps: 3, calves: 0 }
      : { quads: 0, glutes: 0, hamstrings: 0, chest: 0, shoulders: 0, triceps: 0, back: 0, biceps: 0, calves: 0 };
  return { week: '2026-12-21', basis: 'movement_pattern_default', typicalRange: { min: 10, max: 20 }, unmapped: [],
    items: (Object.entries(counts) as [MovementGroupWeek['items'][number]['group'], number][]).map(([group, confirmedSets]) => ({ group, confirmedSets,
      status: confirmedSets < 10 ? 'below' : confirmedSets > 20 ? 'above' : 'within', intensity: Math.min(1, confirmedSets / 20) })) };
}
export function trendsAnswer({ kind = 'full', bucket = 'week', exercise = 'goblet-squat' }: { kind?: 'full' | 'one' | 'none'; bucket?: StatsBucket; exercise?: string | undefined } = {}): Trends {
  const exercises = kind === 'none' ? [] : [{ exerciseId: 'goblet-squat', confirmedSets: 9 },
    ...(kind === 'one' ? [] : [{ exerciseId: 'supported-row', confirmedSets: 6 }, { exerciseId: 'calf-raise', confirmedSets: 3 }])];
  return { zone, today: '2026-12-25', series: trendSeries(bucket, kind), records: trendRecords(kind), groups: trendGroups(kind), exercises,
    exercise: exercises.length ? trendLift(exercise, kind) : null };
}
