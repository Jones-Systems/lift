import type { Prefs } from '../contract';

type Unit = Prefs['unit'];
/** Pounds as the number someone would read on the dumbbell. Kilograms go to the nearest half. */
export const inUnit = (pounds: number, unit: Unit) => unit === 'lb' ? pounds : Math.round(pounds * 0.45359237 * 2) / 2;
/** "20 lb" or "9 kg", with the number and its unit kept on one line. Totals use whole numbers. */
export const weigh = (pounds: number, unit: Unit) => {
  const value = inUnit(pounds, unit);
  return `${(value >= 100 ? Math.round(value) : value).toLocaleString('en-US')}\u00a0${unit}`;
};
