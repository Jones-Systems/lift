import { kgFromDisplay, KG_PER_LB } from '../features/training/model';
import type { Unit } from './port';

/** Keep the equipment basis on the weight control and side counts on the rep control. */
export function setFieldLabels(loadLabel: string) {
  return {
    weightLabel: loadLabel.replace(/\s*·\s*reps per side$/i, '') || 'Weight',
    repLabel: /reps per side/i.test(loadLabel) ? 'Reps per side' : 'Reps',
  };
}

/** Use the same conversion in the picker, the rest preview and all volume calculations. */
export function shownLoad(kg: number, unit: Unit) {
  if (unit === 'kg') return kg;
  const pounds = kg / KG_PER_LB;
  // Recover a keypad value only if converting it back gives the exact confirmed kilograms.
  const short = Math.round(pounds * 100) / 100;
  return kgFromDisplay(short, unit) === kg ? short : pounds;
}

/** Pounds rarely land on tidy kilograms. A converted weight reads to one decimal; one typed in kilograms stays as typed. */
export function tidyLoad(shown: number, unit: Unit) {
  return unit === 'kg' && Math.abs(shown * 100 - Math.round(shown * 100)) > 1e-6 ? Math.round(shown * 10) / 10 : shown;
}

/** One step from a converted weight lands on the next half kilogram instead of carrying its decimals along. */
export function tidyStep(from: number, to: number, unit: Unit) {
  const change = to - from;
  if (unit !== 'kg' || Math.abs(Math.abs(change) - 0.5) > 1e-6 || Number.isInteger(from * 2)) return to;
  return change > 0 ? Math.floor(to * 2) / 2 : Math.ceil(to * 2) / 2;
}
