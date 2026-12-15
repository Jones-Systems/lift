import type { Exercise, History, PerformedSet, Plan, Schedule, Stats, WorkoutSession } from '../../api/domain';
import { ready } from '../../features/training/model';
import { movementSummaries, rangeTotals } from '../../features/training/progressModel';

// A fixed synthetic schedule and training history shared across editions.
export const name = 'Sam';
export const now = new Date(2026, 0, 14, 12);
export const weekdays = [1, 3, 5] as const;
const createdAt = '2026-01-01T12:00:00.000Z';
const movements = [
  { id: 'goblet-squat', name: 'Goblet squat', kg: 16, sets: 3 },
  { id: 'dumbbell-row', name: 'Dumbbell row', kg: 12, sets: 3 },
  { id: 'push-up', name: 'Push-up', kg: 0, sets: 2 },
];
export const exercises = Object.fromEntries(movements.map(({ id, name }): [string, Exercise] => [
  id, { id, name, retired: false, loadLabel: 'kg', provenance: {}, requiredConstraints: [], cues: [] },
]));
export const plan: Plan = {
  id: 'strength', name: 'Full-body strength', revision: 1, archived: false, minutes: 35, createdAt, updatedAt: createdAt,
  items: movements.map(({ id, kg, sets }) => ({
    id: `item-${id}`, exerciseId: id, setTarget: sets, repMin: 6, repMax: 12, targetKg: kg,
  })),
};
export const schedule = ready<Schedule>({
  revision: 1, derived: false, zone: 'Etc/UTC', today: '2026-01-14', changes: [],
  template: weekdays.map(weekday => ({ weekday, planId: plan.id })),
  days: ['2026-01-12', '2026-01-14', '2026-01-16'].map((date, i) => ({
    date, planId: plan.id, planName: plan.name, status: i === 0 ? 'done' : 'planned',
  })),
});

function session(day: number, peak: number, state: 'full' | 'partial' | 'active' = 'full'): WorkoutSession {
  const id = `strength-${day}-${state}`;
  const time = (minutes: number) => new Date(2026, 0, day, 12, minutes).toISOString();
  const occurrences = plan.items.map((target, position) => ({
    id: `${id}-${position}`, itemId: target.id, exerciseId: target.exerciseId, position, target,
  }));
  const recorded = occurrences.flatMap(({ id: occurrenceId, target, position }) =>
    Array.from({ length: target.setTarget }, (_, i) => ({
      id: `${occurrenceId}-${i + 1}`, occurrenceId, setNumber: i + 1, revision: 1,
      reps: (position === 0 ? peak : 10) - i, weightKg: target.targetKg,
    })));
  const count = state === 'active' ? 2 : state === 'partial' ? 6 : recorded.length;
  // Only four sets count on the partial receipt. Include the two excluded statuses deliberately.
  const sets = recorded.slice(0, count).map((set, i): PerformedSet => ({
    ...set, createdAt: time(2 + i * 3), updatedAt: time(2 + i * 3),
    status: state === 'partial' && i >= 4 ? (i === 4 ? 'draft' : 'voided') : 'confirmed',
  }));
  return {
    id, planId: plan.id, planRevision: plan.revision, planSnapshot: plan, revision: sets.length + (state === 'active' ? 1 : 2),
    occurrences, sets, status: state === 'active' ? 'active' : 'completed',
    startedAt: time(0), completedAt: state === 'active' ? null : time(state === 'partial' ? 18 : 31),
  };
}

export const active = session(14, 12, 'active');
export const complete = session(14, 12);
export const partial = session(14, 12, 'partial');
const items = [session(12, 11), session(9, 9), session(7, 10), session(5, 8)];
export const history = ready<History>({ items, nextBefore: null });
const { includesActive, ...totals } = rangeTotals(items, null);
export const stats = ready<Stats>({
  ...totals, includesActiveConfirmedSets: includesActive, units: { load: 'kg', volume: 'kg-repetitions' },
  byExercise: movementSummaries(items, null).map(({ exerciseId, confirmedSets, repetitions, volumeKg, bestKg }) =>
    ({ exerciseId, confirmedSets, repetitions, volumeKg, maxWeightKg: bestKg })),
});
