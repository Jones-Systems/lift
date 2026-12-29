import type { Finished } from '../contract';
import { civil, dayText, monday, shift } from '../../journeys/dates';

/** Made-up history for the preview: what someone lifted, in pounds times reps, and how long they moved. */
export type Past = Finished;

const plans: [name: string, minutes: number, weight: number, moves: string[]][] = [
  ['Full body', 22, 1180, ['goblet-squat', 'supported-row', 'wall-push-up', 'dead-bug']],
  ['Short kitchen session', 5, 0, ['bodyweight-squat', 'calf-raise']],
  ['Legs and balance', 16, 640, ['goblet-squat', 'glute-bridge', 'calf-raise']],
  ['Arms and core', 18, 760, ['overhead-press', 'bicep-curl', 'forearm-plank']],
];
export function samplePast(today = civil()): Past[] {
  const rows: Past[] = [];
  for (let back = 1; back < 176; back++) {
    const date = shift(today, -back);
    const week = Math.floor(back / 7);
    // An ordinary half year: most weeks have two to four sessions, one was a holiday.
    if (week === 9 || ![1, 3, 4, 6].includes((back + week) % 7)) continue;
    if ((back * 7 + week) % 5 === 0) continue;
    const [name, minutes, weight, moves] = plans[(back + week) % plans.length];
    const grown = 1 - week * 0.022 + 0.05 * Math.sin(back * 1.7);
    rows.push({ id: date, date, name, minutes: minutes + (back % 3), weight: Math.round(weight * grown / 5) * 5, moves, snack: minutes < 10 });
  }
  return rows;
}

export type Bar = { key: string; label: string; value: number; full: string; /** The part of it from short sessions. */ brief: number; /** The sessions it counts. */ rows: Past[] };
export type Span = 'weeks' | 'months' | 'all';
export type Measure = 'weight' | 'minutes';
const briefly = (rows: Past[], what: Measure) => total(rows.filter(r => r.snack), what);
const total = (rows: Past[], what: Measure) => rows.reduce((sum, r) => sum + r[what], 0);

/** Bars for a chart, oldest first. */
export function bars(past: Past[], span: Span, what: Measure, today = civil()): Bar[] {
  if (span === 'weeks') return Array.from({ length: 6 }, (_, i) => {
    const from = shift(monday(today), (i - 5) * 7), to = shift(from, 6);
    const rows = past.filter(r => r.date >= from && r.date <= to);
    return { rows, key: from, brief: briefly(rows, what), label: i === 5 ? 'Now' : dayText(from, { month: 'numeric', day: 'numeric' }), value: total(rows, what),
      full: i === 5 ? 'This week' : 'Week of ' + dayText(from, { month: 'long', day: 'numeric' }) };
  });
  const months = [...new Set(past.map(r => r.date.slice(0, 7)))].sort().slice(-6);
  let sum = 0;
  const sofar: Past[] = [];
  return months.map(month => {
    const rows = past.filter(r => r.date.startsWith(month));
    const value = total(rows, what);
    sofar.push(...rows);
    sum += value;
    const name = dayText(month + '-01', { month: 'long' });
    return { rows: span === 'all' ? [...sofar] : rows, brief: briefly(span === 'all' ? sofar : rows, what), key: month, label: name.slice(0, 3), value: span === 'all' ? sum : value, full: span !== 'all' ? name : month === months[months.length - 1] ? 'Up to today' : 'Up to the end of ' + name };
  });
}
export const short = (n: number) => n >= 10000 ? Math.round(n / 1000) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n);
