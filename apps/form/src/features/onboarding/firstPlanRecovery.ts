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

// The transport marks 5xx writes uncertain. These two exact responses precede the plan write on the server, so they
// settle a request whose replies all arrived. After a lost reply, only `provesNothingSaved` does.
export function firstPlanGap(error: ApiError): keyof typeof NO_PLAN | null {
  if (error.originalEffectUnknown) return null;
  if (error.status === 501 && error.code === 'first_plan_unavailable') return 'unavailable';
  if (error.status === 503 && error.code === 'first_plan_preparation_unavailable') return 'unavailable';
  if (error.status !== 422 || error.effectUnknown) return null;
  if (error.code === 'first_plan_blocked') return 'blocked';
  if (error.code === 'first_plan_infeasible') return 'infeasible';
  return null;
}

/**
 * True when the server says its refusal is final: it saved that refusal under the request's key, so every repeat gets it.
 * Any other refusal leaves a lost first attempt open. It may still be running, and an older server doesn't say.
 */
export const provesNothingSaved = (error: ApiError): boolean => error.final && !error.originalEffectUnknown;

/** True when the server looked at this very request and refused it. After two of these in a row the person may leave; the key is kept. */
export const refusedRequest = (error: ApiError): boolean =>
  !!firstPlanGap(error) || error.status === 409 && !error.effectUnknown && !error.originalEffectUnknown;
