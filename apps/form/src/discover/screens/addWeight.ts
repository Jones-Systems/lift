import type { MovementItem, Prefs } from '../contract';
import { inUnit } from '../data/weight';

type Unit = Prefs['unit'];
/** The weights people actually find written on dumbbells, in pounds. */
const pounds = [1, 2, 3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100];
/** Halves while it is light, whole kilograms after that. */
const kilograms = [...Array.from({ length: 10 }, (_, i) => (i + 1) / 2), ...Array.from({ length: 40 }, (_, i) => i + 6)];

/** The next weight up or down in the person's own unit. Kept in pounds. Below the lightest is bodyweight. */
export function nextLoad(load: number | null, way: 1 | -1, unit: Unit): number | null {
  const ladder = unit === 'lb' ? pounds : kilograms;
  const now = load === null ? 0 : inUnit(load, unit);
  const next = way > 0 ? ladder.find(w => w > now) ?? now : [...ladder].reverse().find(w => w < now) ?? 0;
  return next === 0 ? null : unit === 'lb' ? next : Math.round(next / 0.45359237 * 100) / 100;
}
/** What the number is the weight of. One in each hand is said, because the total counts both. */
export const weightName = (item: MovementItem) => item.loadLabel.startsWith('Each') ? 'Each dumbbell' : 'Weight';
