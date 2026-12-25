import type { ApiError } from '../../api/transport';

export const NO_PLAN = {
  unavailable: 'Starter plans are unavailable right now. No plan was created.',
  blocked: 'Form couldn’t confirm a match for your answers. No plan was created.',
  infeasible: 'None of the available workouts fit your preferences. No plan was created.',
} as const;

// The transport marks all 5xx writes uncertain. These two exact responses precede the plan
// write on the server, which looks for the saved receipt of a repeated key first.
export function firstPlanGap(error: ApiError): keyof typeof NO_PLAN | null {
  if (error.originalEffectUnknown) return null;
  if (error.status === 501 && error.code === 'first_plan_unavailable') return 'unavailable';
  if (error.status === 503 && error.code === 'first_plan_preparation_unavailable') return 'unavailable';
  if (error.status !== 422 || error.effectUnknown) return null;
  if (error.code === 'first_plan_blocked') return 'blocked';
  if (error.code === 'first_plan_infeasible') return 'infeasible';
  return null;
}

const REFUSED_AFTER_LOOKUP = new Set(['409 first_plan_confirmation_stale', '409 first_plan_sources_changed',
  '409 stale_revision', '422 onboarding_incomplete']);

/**
 * True when the server found no saved receipt for this key and then refused, so an earlier attempt whose reply was lost
 * saved nothing. Sign-in, permission, limit and request checks answer before that lookup, and `idempotency_mismatch`
 * means it did find one: those prove nothing. Covers the first plan and the onboarding finish.
 */
export function provesNothingSaved(error: ApiError): boolean {
  return firstPlanGap(error) !== null ||
    !error.effectUnknown && !error.originalEffectUnknown && REFUSED_AFTER_LOOKUP.has(`${error.status} ${error.code}`);
}
