import type {
  PlanItem, SavedSet, SourcePrescriptionItem, SourceWorkoutSession, StoredPlan, WorkoutSession,
} from '../../../api/domain';
import type { Entry, Guide, Move, Routine, Session } from '../../port';

export type LiveSession = WorkoutSession | SourceWorkoutSession;
type Item = PlanItem | SourcePrescriptionItem;
const exerciseId = (item: Item) => 'native' in item ? item.registeredDomain.exerciseId : item.exerciseId;

function entry(set: SavedSet): Entry {
  const identity = { id: set.id, key: set.occurrenceId, number: set.setNumber };
  if (!('schema' in set)) return { ...identity, reps: set.reps, kg: set.weightKg };
  const value = set.performance;
  // Reported weights can mean assistance or weight per side. They are never legacy volume inputs.
  return { ...identity, reps: value.kind === 'repetitions' ? value.reps : null, kg: null,
    ...(value.schema === 'form.source-performance/v2' ? { reported: { ...value.load } } : {}) };
}

export function presentation(catalog: Guide[], restSeconds: number) {
  const byId = new Map(catalog.map(guide => [guide.id, guide]));
  function move(item: Item, key: string): Move {
    const id = exerciseId(item);
    const guide: Guide = byId.get(id) ?? {
      id, name: id.replace(/[-_]/g, ' '), movement: null, loadLabel: '',
      steps: [], cues: [], constraints: [],
      focus: 'native' in item ? item.native.movement_pattern : '', equipment: '',
    };
    if ('native' in item) {
      const { sets, rep_range: range, rest_seconds, notes, target_rir } = item.native;
      const details = [...(notes ?? []), ...(target_rir === undefined ? [] : [`Target ${target_rir} reps in reserve.`])];
      return { ...guide, key, sets, reps: range?.[0] ?? null, repMax: range?.[1], kg: null,
        steps: [...guide.steps, ...details], restSeconds: rest_seconds, kind: range ? 'source-reps' : 'source-practice' };
    }
    const unloaded = item.targetKg === 0 && /^(bodyweight|unloaded)$/i.test(guide.loadLabel.trim());
    return { ...guide, key, sets: item.setTarget, reps: item.repMin, repMax: item.repMax, kg: item.targetKg,
      restSeconds, kind: unloaded ? 'unloaded' : 'weighted' };
  }
  function routine(plan: LiveSession['planSnapshot'], id: string, moves: Move[]): Routine {
    if (!('schema' in plan)) return { id, name: plan.name, minutes: plan.minutes, moves };
    const { minMinutes, maxMinutes } = plan.duration;
    return { id, name: plan.name, minutes: maxMinutes, moves,
      note: minMinutes === maxMinutes ? `About ${maxMinutes} minutes` : `Estimated ${minMinutes}–${maxMinutes} minutes` };
  }
  return {
    plan: (plan: StoredPlan) => routine(plan, plan.id, plan.items.map(item => move(item, item.id))),
    session: (session: LiveSession, showMoves = true): Session => ({
      id: session.id, startedAt: session.startedAt, completedAt: session.completedAt,
      routine: routine(session.planSnapshot, session.planId, showMoves ? [...session.occurrences]
        .sort((a, b) => a.position - b.position).map(o => move(o.target, o.id)) : []),
      sets: session.sets.filter(set => set.status === 'confirmed').map(entry),
    }),
  };
}
