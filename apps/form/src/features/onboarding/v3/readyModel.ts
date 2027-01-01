// What Ready shows, from a verified plan only (pure). Nothing here invents a field: every value comes from the
// decoded receipt or a readback, the exercise catalog, and answers the person gave.
import type { Exercise, LegacyPlan, StoredPlan } from '../../../api/domain';
import { areasPhrase } from '../model';
import type { DraftInjury } from '../draft';
import type { Weekday } from '../flow';
import { weekLabel } from './weekPlacement';

/** The movement names listed on Ready before "and n more". */
export const MAX_MOVEMENTS = 5;

export type ReadySummary = {
  title: string;
  /** The verified plan's id: the continuity id of the workout it starts is `today-workout:{planId}`. */
  planId: string;
  planName: string;
  duration: string;
  movements: string[];
  /** Movements not listed: unknown ids and any beyond the first five. */
  more: number;
  /** "Wed · Fri · Sun", only when the schedule stage finished. */
  days: string | null;
  /** "Your knee is noted.", only when an area was given. */
  injury: string | null;
};

/** A legacy plan has no `schema`; a source plan names `form.source-prescription-plan/v1`. */
export function isLegacyPlan(plan: StoredPlan): plan is LegacyPlan {
  return !('schema' in plan);
}

/** "35 min" for a legacy plan, "30–40 min" for a source plan's estimated range. */
export function planDuration(plan: StoredPlan): string {
  if (isLegacyPlan(plan)) return `${plan.minutes} min`;
  const { minMinutes, maxMinutes } = plan.duration;
  return minMinutes === maxMinutes ? `${minMinutes} min` : `${minMinutes}–${maxMinutes} min`;
}

function exerciseIds(plan: StoredPlan): string[] {
  return isLegacyPlan(plan) ? plan.items.map(item => item.exerciseId) : plan.items.map(item => item.registeredDomain.exerciseId);
}

export function readySummary(input: {
  name: string; plan: StoredPlan; exercises: readonly Exercise[];
  weekdays: readonly Weekday[] | null; scheduled: boolean; injury?: DraftInjury;
}): ReadySummary {
  const catalog = new Map(input.exercises.map(exercise => [exercise.id, exercise.name]));
  const ids = exerciseIds(input.plan);
  const known = ids.map(id => catalog.get(id)).filter((name): name is string => !!name);
  const movements = known.slice(0, MAX_MOVEMENTS);
  const areas = input.injury?.areas ?? [];
  const phrase = areasPhrase(areas);
  return {
    title: `${input.name}, your first plan is ready.`,
    planId: input.plan.id,
    planName: input.plan.name,
    duration: planDuration(input.plan),
    movements,
    more: ids.length - movements.length,
    days: input.scheduled && input.weekdays?.length ? weekLabel(input.weekdays) : null,
    injury: areas.length ? `Your ${phrase} ${areas.length === 1 ? 'is' : 'are'} noted.` : null,
  };
}

/**
 * Whether Ready may offer "Start my first workout": a live plan, a Home that can present the started workout and,
 * for a source plan, a source-aware training renderer. Otherwise Ready offers "Go to Today" only.
 */
export function canStartFirstWorkout(plan: StoredPlan | null, caps: { renderHome: boolean; renderSourceTraining: boolean }): boolean {
  return !!plan && !plan.archived && caps.renderHome && (isLegacyPlan(plan) || caps.renderSourceTraining);
}

/** "1 hr 45 min", "40 min", "2 hr". */
export function formatMinutes(total: number): string {
  const minutes = Math.max(0, Math.round(total));
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

/**
 * "3 workouts a week" before a length is chosen, then "3 × 35 min = 1 hr 45 min a week". `shownTotal` is the
 * (possibly still rolling) total minutes; it defaults to the exact product.
 */
export function formatWeekTotal(days: number, minutes?: number, shownTotal?: number): string {
  if (minutes === undefined) return `${days} workouts a week`;
  return `${days} × ${minutes} min = ${formatMinutes(shownTotal ?? days * minutes)} a week`;
}
