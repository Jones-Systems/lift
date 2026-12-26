import type { PlanFields } from '../../schemas.js';
import { exerciseSeed } from '../../catalog.js';
import type { Effort } from './contracts.js';

type Dose = { kg: number; sets: number; reps: number; work: number; most: number };
// Zero on these means that no weight has been chosen, not that there is no load.
const weighted = new Set(exerciseSeed.filter(entry => !/^(?:Bodyweight|Band)/.test(entry.loadLabel)).map(entry => entry.id));

function doses(plan: PlanFields): Map<string, Dose> {
  const result = new Map<string, Dose>();
  for (const { exerciseId, setTarget, repMax, targetKg } of plan.items) {
    const dose = result.get(exerciseId) ?? { kg: 0, sets: 0, reps: 0, work: 0, most: 0 };
    dose.kg = Math.max(dose.kg, targetKg);
    dose.sets += setTarget;
    dose.reps += setTarget * repMax;
    dose.most = Math.max(dose.most, repMax);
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
    // The person's own weight cannot be swapped for an unset one: nothing would limit what comes next.
    if (weighted.has(exerciseId) && base.kg > 0 && dose.kg === 0) return progress ? 'load_jump' : 'effort_label_mismatch';
    const longer = base.kg === 0 || dose.kg === 0 || dose.kg === base.kg ? dose.reps > base.reps : dose.work > base.work;
    if (!progress) {
      if (heavier || longer) return 'effort_label_mismatch';
    } else if (dose.kg > Math.max(base.kg * 1.1, base.kg + 2) || dose.sets > base.sets + 1 ||
      dose.most > base.most + Math.max(2, Math.ceil(base.most * 0.2)) || (heavier && dose.reps > base.reps)) return 'load_jump';
  }
  return null;
}
