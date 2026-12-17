// The plan editor's draft: name, length and movements, and the rules around them. Pure: type-only imports, so a unit test
// loads this file as it is. Nothing here sends a request; the editor decides when a save happens.
import type { Plan, PlanItem } from '../../api/domain';

export type PlanDraft = { name: string; minutes: number; items: PlanItem[] };

export const NAME_MAX = 100;
export const MINUTES_MIN = 5;
export const MINUTES_MAX = 180;
export const MINUTES_STEP = 5;
export const LENGTH_PRESETS = [20, 30, 45, 60] as const;
export const NEW_PLAN_NAME = 'New plan';

const clampMinutes = (minutes: number) => Math.min(MINUTES_MAX, Math.max(MINUTES_MIN, Math.round(minutes)));

/** An existing plan is shown exactly as saved. A new one starts as "New plan" at the default length, kept in range. */
export function draftFrom(plan: Plan | null, defaultMinutes: number): PlanDraft {
  if (plan) return { name: plan.name, minutes: plan.minutes, items: [...plan.items] };
  return { name: NEW_PLAN_NAME, minutes: clampMinutes(defaultMinutes), items: [] };
}

export function nameError(name: string): 'name_missing' | null {
  return name.trim().length === 0 ? 'name_missing' : null;
}

/** One step on the 5-minute grid. A length off the grid (32) snaps to the next grid line in that direction (35, 30). */
export function stepMinutes(minutes: number, delta: -1 | 1): number {
  const next = delta > 0
    ? (Math.floor(minutes / MINUTES_STEP) + 1) * MINUTES_STEP
    : (Math.ceil(minutes / MINUTES_STEP) - 1) * MINUTES_STEP;
  return Math.min(MINUTES_MAX, Math.max(MINUTES_MIN, next));
}

/** Moves one movement to a new position, clamped to the list. The same array comes back when nothing moves. */
export function moveItem(items: PlanItem[], from: number, to: number): PlanItem[] {
  if (!Number.isInteger(from) || from < 0 || from >= items.length) return items;
  const target = Math.min(items.length - 1, Math.max(0, Math.round(to)));
  if (target === from) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(target, 0, moved);
  return next;
}

/**
 * Puts another movement in the same position with a new id. Sets and reps stay; the weight stays only for the same
 * movement, because a target for one lift says nothing about another.
 */
export function swapItem(items: PlanItem[], itemId: string, exerciseId: string, newId: string): PlanItem[] {
  return items.map((item) => (item.id === itemId
    ? { ...item, id: newId, exerciseId, targetKg: item.exerciseId === exerciseId ? item.targetKg : 0 }
    : item));
}

const sameItems = (a: readonly PlanItem[], b: readonly PlanItem[]) => JSON.stringify(a) === JSON.stringify(b);

/** Unsaved changes. A new plan counts only once it has a movement, so leaving an empty one asks nothing. */
export function isDirty(original: Plan | null, draft: PlanDraft): boolean {
  if (!original) return draft.items.length >= 1;
  return draft.name.trim() !== original.name || draft.minutes !== original.minutes || !sameItems(original.items, draft.items);
}

/** Only what changed, so a field the person never touched is never sent. The name is trimmed. */
export function planPatch(original: Plan, draft: PlanDraft): Partial<Pick<Plan, 'name' | 'minutes' | 'items'>> {
  const patch: Partial<Pick<Plan, 'name' | 'minutes' | 'items'>> = {};
  const name = draft.name.trim();
  if (name !== original.name) patch.name = name;
  if (draft.minutes !== original.minutes) patch.minutes = draft.minutes;
  if (!sameItems(original.items, draft.items)) patch.items = draft.items.map((item) => ({ ...item }));
  return patch;
}

/** Everything a new plan is created with. The name is trimmed. */
export function createFields(draft: PlanDraft): Pick<Plan, 'name' | 'minutes' | 'items'> {
  return { name: draft.name.trim(), minutes: draft.minutes, items: draft.items.map((item) => ({ ...item })) };
}
