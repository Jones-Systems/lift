import { kgFromDisplay, KG_PER_LB } from '../features/training/model';
import type { Unit } from './port';

/** Use the same conversion in the picker, the rest preview and all volume calculations. */
export function shownLoad(kg: number, unit: Unit) {
  if (unit === 'kg') return kg;
  const pounds = kg / KG_PER_LB;
  // Recover a keypad value only if converting it back gives the exact confirmed kilograms.
  const short = Math.round(pounds * 100) / 100;
  return kgFromDisplay(short, unit) === kg ? short : pounds;
}
