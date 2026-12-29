import type { Unit } from '../port';
import { shownLoad as exact } from '../weight';

/**
 * A weight as someone would read it off a dumbbell. A weight kept in pounds is 9.072 kg on paper; nobody owns that one,
 * so it reads 9 kg. Weights entered in kilograms stay as they were entered. Totals use the exact weight.
 */
export function shownLoad(kg: number, unit: Unit) {
  const whole = (value: number) => Math.abs(value - Math.round(value)) < 1e-6;
  return unit === 'lb' || whole(kg * 4) || whole(kg * 10) ? exact(kg, unit) : Math.max(0.5, Math.round(kg * 2) / 2);
}
/** The next weight up or down that sits on the step: 9 kg goes to 10, then 12.5. */
export const nextLoad = (value: number, by: number, sign: 1 | -1) => sign > 0 ? Math.floor(value / by + 1e-6) * by + by : Math.ceil(value / by - 1e-6) * by - by;
