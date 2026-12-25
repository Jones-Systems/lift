import type { ApiError } from '../../api/transport';

export const NO_PLAN = {
  unavailable: 'Starter plans are unavailable right now. No plan was created.',
  blocked: 'Form couldn’t confirm a match for your answers. No plan was created.',
  infeasible: 'None of the available workouts fit your preferences. No plan was created.',
} as const;

/** The server says which answer stopped the plan. A server that does not know sends only its general line. */
export function noPlanText(gap: keyof typeof NO_PLAN, error: ApiError): string {
  return gap === 'unavailable' || !error.message || error.message === 'No qualified plan was saved.'
    ? NO_PLAN[gap] : `${error.message} No plan was created.`;
}

// The transport marks all 5xx writes uncertain. These two exact responses precede the plan
// write on the server. Neither can resolve an earlier attempt whose receipt was lost.
export function firstPlanGap(error: ApiError): keyof typeof NO_PLAN | null {
  if (error.originalEffectUnknown) return null;
  if (error.status === 501 && error.code === 'first_plan_unavailable') return 'unavailable';
  if (error.status === 503 && error.code === 'first_plan_preparation_unavailable') return 'unavailable';
  if (error.status !== 422 || error.effectUnknown) return null;
  if (error.code === 'first_plan_blocked') return 'blocked';
  if (error.code === 'first_plan_infeasible') return 'infeasible';
  return null;
}
