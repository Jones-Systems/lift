import { kgFromDisplay } from '../../features/training/model';
import type { Unit } from '../port';
import { shownLoad as exact } from '../weight';
import { displayNumber } from '../wheel/model';

const whole = (value: number) => Math.abs(value - Math.round(value)) < 1e-6;
const neat = (value: number) => whole(value * 4) || whole(value * 10);
/**
 * A weight as someone would read it off a dumbbell. A weight kept in pounds is 9.072 kg on paper; nobody owns that one,
 * so it reads 9 kg, and 10 kg reads 22 lb. Weights stay as entered in the unit they were entered in. Totals use the exact weight.
 */
export function shownLoad(kg: number, unit: Unit) {
  const lb = exact(kg, 'lb');
  if (unit === 'lb') return !neat(lb) && neat(kg) ? Math.max(0.5, Math.round(lb * 2) / 2) : lb;
  return neat(kg) ? exact(kg, unit) : Math.max(0.5, Math.round(kg * 2) / 2);
}
/** The next weight up or down that sits on the step: 9 kg goes to 10, then 12.5. */
export const nextLoad = (value: number, by: number, sign: 1 | -1) => sign > 0 ? Math.floor(value / by + 1e-6) * by + by : Math.ceil(value / by - 1e-6) * by - by;
/** The same reading for a weight already in the person's unit, such as a heaviest set. */
export const loadOf = (value: number, unit: Unit) => displayNumber(shownLoad(unit === 'lb' ? kgFromDisplay(value, unit) : value, unit));
