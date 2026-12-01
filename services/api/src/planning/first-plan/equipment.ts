/**
 * Server-side planning boundary for equipment availability keys.
 *
 * Onboarding stores `dumbbells`, `barbell`, `machines`, `bands` and `bodyweight`
 * (apps/form/src/features/onboarding/model.ts). Planning policies and the native
 * movement catalog name equipment differently, so every planning reader of
 * `preferences.equipment` goes through this function instead of comparing the
 * stored keys directly. Stored keys and the onboarding UI are unchanged.
 *
 * - `machines` also provides `machine`.
 * - `bodyweight` also provides `wall`: any training space has a wall.
 *
 * Input keys are always kept; derived keys are only added, never removed, so
 * unrelated keys pass through untouched. Result is de-duplicated and keeps the
 * first-seen order, with derived keys following the stored ones.
 */
export function normalizePlanningEquipment(equipment: readonly string[]): string[] {
  const available = new Set(equipment);
  if (available.has('machines')) available.add('machine');
  if (available.has('bodyweight')) available.add('wall');
  return [...available];
}
