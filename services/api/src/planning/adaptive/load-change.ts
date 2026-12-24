import type { PlanFields } from '../../schemas.js';
import type { Effort } from './contracts.js';

type Dose = { kg: number; sets: number; reps: number; work: number };

function doses(plan: PlanFields): Map<string, Dose> {
  const result = new Map<string, Dose>();
  for (const { exerciseId, setTarget, repMax, targetKg } of plan.items) {
    const dose = result.get(exerciseId) ?? { kg: 0, sets: 0, reps: 0, work: 0 };
    dose.kg = Math.max(dose.kg, targetKg);
    dose.sets += setTarget;
    dose.reps += setTarget * repMax;
    dose.work += setTarget * repMax * targetKg;
    result.set(exerciseId, dose);
  }
  return result;
}
const sets = (plan: PlanFields) => plan.items.reduce((sum, item) => sum + item.setTarget, 0);

/**
 * A catalog's effort label is a claim. Compare it with the plan the person has now.
 * Steady and lighter options may not add weight, work or sets. A progress option may take
 * one small step per exercise. The step size is a product limit, not an injury threshold.
 */
export function loadChangeCode(current: PlanFields, next: PlanFields, effort: Effort): string | null {
  const before = doses(current);
  const progress = effort === 'progress';
  if (!progress && sets(next) > sets(current)) return 'effort_label_mismatch';
  for (const [exerciseId, dose] of doses(next)) {
    const base = before.get(exerciseId);
    // Different movements have no comparable weight. The set total above still applies.
    if (!base) continue;
    const heavier = dose.kg > base.kg;
    const longer = base.kg === 0 || dose.kg === base.kg ? dose.reps > base.reps : dose.work > base.work;
    if (!progress) {
      if (heavier || longer) return 'effort_label_mismatch';
    } else if (dose.kg > Math.max(base.kg * 1.1, base.kg + 2) || dose.sets > base.sets + 1 ||
      (heavier && dose.reps > base.reps)) return 'load_jump';
  }
  return null;
}
