import type { FirstPlanProvenance } from '../../api/firstPlan';
import type { ApiError } from '../../api/transport';

export const STARTER_NOTICE = 'This starter uses editable defaults for sets, reps and weight. Review them before you start.';

export function isGenericStarter(provenance: FirstPlanProvenance): boolean {
  return provenance.sources.some(source => source.id === 'form-generic-starter');
}

// The transport marks all 5xx writes uncertain. These two exact responses precede the plan
// write on the server. Neither can resolve an earlier attempt whose receipt was lost.
export function firstPlanGap(error: ApiError): 'unavailable' | 'blocked' | 'infeasible' | null {
  if (error.originalEffectUnknown) return null;
  if (error.status === 501 && error.code === 'first_plan_unavailable') return 'unavailable';
  if (error.status === 503 && error.code === 'first_plan_preparation_unavailable') return 'unavailable';
  if (error.status !== 422 || error.effectUnknown) return null;
  if (error.code === 'first_plan_blocked') return 'blocked';
  if (error.code === 'first_plan_infeasible') return 'infeasible';
  return null;
}
