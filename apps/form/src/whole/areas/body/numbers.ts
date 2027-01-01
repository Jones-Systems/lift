// Body weight and what a phone can read, for the sample person. Shown only. None of it changes a plan by itself.
import { addDays, TODAY } from '../../core/dates';
import type { Facts } from '../../core/types';
import { keptOf } from './plan';

export type Weight = { date: string; lb: number };
/** About one a week, newest first, back to where the sample history begins. */
const SAMPLE: readonly Weight[] = [168.4, 168.8, 168.2, 169, 169.6, 169.2, 170.2, 170, 170.8, 171.4, 171].map((lb, i) => ({ date: addDays(TODAY, -2 - i * 7), lb }));
/** Newest first. Someone with no history yet starts with none. */
export const weightsOf = (f: Pick<Facts, 'areas' | 'sessions'>): readonly Weight[] => keptOf(f).weights ?? (f.sessions.length ? SAMPLE : []);
const inUnits = (lb: number, units: 'lb' | 'kg') => Math.round((units === 'kg' ? lb / 2.2046 : lb) * 10) / 10;
export const sayWeight = (lb: number, units: 'lb' | 'kg') => `${inUnits(lb, units)} ${units}`;
export const toPounds = (n: number, units: 'lb' | 'kg') => Math.round((units === 'kg' ? n * 2.2046 : n) * 10) / 10;
export { inUnits };
/** What changed between the first and the last, said plainly and never graded. */
export function sayTrend(list: readonly Weight[], units: 'lb' | 'kg', since: string): string {
  if (list.length < 2) return 'One more and you’ll see a line.'; const by = Math.round((inUnits(list[0].lb, units) - inUnits(list[list.length - 1].lb, units)) * 10) / 10;
  return Math.abs(by) < (units === 'kg' ? 0.5 : 1) ? `Steady since ${since}` : `${Math.abs(by)} ${units} ${by < 0 ? 'less' : 'more'} than ${since}`;
}

export type ReadId = 'sleep' | 'pulse' | 'steps' | 'weight';
export const reads: Record<ReadId, { name: string; sub: string; icon: 'moon' | 'heart' | 'footprints' | 'weight'; /** Oldest first, one a day. */ days: readonly number[]; say: (n: number) => string; each: string }> = {
  sleep: { name: 'Sleep', sub: 'Hours asleep each night', icon: 'moon', days: [430, 412, 445, 398, 425, 460, 418, 435, 402, 441, 428, 410, 395, 425], say: (n) => `${Math.floor(n / 60)} h ${n % 60} min`, each: 'Last night' },
  pulse: { name: 'Resting heart rate', sub: 'Beats a minute while you rest', icon: 'heart', days: [63, 62, 64, 61, 63, 65, 62, 61, 63, 62, 64, 62, 63, 62], say: (n) => `${n} beats a minute`, each: 'Today' },
  steps: { name: 'Steps', sub: 'How much you walk in a day', icon: 'footprints', days: [6200, 7400, 5100, 8800, 6900, 4300, 7200, 8100, 5600, 6600, 9100, 7000, 4800, 6400], say: (n) => `${n.toLocaleString('en-US')} steps`, each: 'Yesterday' },
  weight: { name: 'Body weight', sub: 'From a scale that’s linked to your phone', icon: 'weight', days: [], say: (n) => `${n}`, each: '' },
};
export const readIds = Object.keys(reads) as ReadId[];
/** The middle of the last two weeks. */
export function usual(id: ReadId): string { const d = [...reads[id].days].sort((a, b) => a - b), mid = d[Math.floor(d.length / 2)]; return `Usually about ${id === 'sleep' ? `${Math.round(mid / 30) / 2} hours` : id === 'steps' ? (Math.round(mid / 100) * 100).toLocaleString('en-US') : mid}`; }
