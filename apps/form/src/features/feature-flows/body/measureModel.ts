// Body measurements v2: units, the 0.1 step, saved entries and the plain-language summaries. Values are kept
// in centimetres to one decimal and shown in the unit the person picked. Copy describes numbers only: no
// targets, no judgement, no colour for "better" or "worse".

export type LengthUnit = 'cm' | 'in';
export type MeasureKind = 'waist' | 'hips' | 'chest' | 'thigh' | 'upper_arm';

export const MEASURE_KINDS: readonly { value: MeasureKind; label: string }[] = [
  { value: 'waist', label: 'Waist' },
  { value: 'hips', label: 'Hips' },
  { value: 'chest', label: 'Chest' },
  { value: 'thigh', label: 'Thigh' },
  { value: 'upper_arm', label: 'Upper arm' },
];
export const kindLabel = (kind: MeasureKind) => MEASURE_KINDS.find((item) => item.value === kind)?.label ?? 'Measurement';

export const UNITS: readonly { value: LengthUnit; label: string; name: string }[] = [
  { value: 'cm', label: 'cm', name: 'centimetres' },
  { value: 'in', label: 'in', name: 'inches' },
];
export const unitName = (unit: LengthUnit) => (unit === 'cm' ? 'centimetres' : 'inches');

const CM_PER_INCH = 2.54;
/** Tape limits in each unit, one decimal. */
export const UNIT_RANGE: Record<LengthUnit, readonly [number, number]> = { cm: [20, 250], in: [8, 98] };

const tenths = (value: number) => Math.round(value * 10);
/** Rounds to the tape's 0.1 step. */
export const toStep = (value: number) => tenths(value) / 10;
export const formatValue = (value: number) => toStep(value).toFixed(1);

export function fromCm(cm: number, unit: LengthUnit): number {
  return toStep(unit === 'cm' ? cm : cm / CM_PER_INCH);
}

export function toCm(value: number, unit: LengthUnit): number {
  return toStep(unit === 'cm' ? value : value * CM_PER_INCH);
}

/** Moves `value` by whole 0.1 steps and keeps it on the tape. */
export function stepBy(value: number, steps: number, unit: LengthUnit): number {
  const [low, high] = UNIT_RANGE[unit];
  return Math.min(high, Math.max(low, (tenths(value) + Math.round(steps)) / 10));
}

export type SavedEntry = Readonly<{ id: string; kind: MeasureKind; cm: number; day: string }>;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** `2026-12-08` → `8 Dec`. Calendar days only; no time zone arithmetic. */
export function formatDay(day: string): string {
  const [, month, date] = day.split('-').map(Number);
  return `${date} ${MONTHS[(month || 1) - 1]}`;
}

function daysBetween(from: string, to: string): number {
  const utc = (day: string) => { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, (m || 1) - 1, d || 1); };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** "0.6 cm lower than 8 Dec", "the same as 8 Dec". States the difference and nothing else. */
export function compareWithPrior(value: number, prior: SavedEntry, unit: LengthUnit): string {
  const was = fromCm(prior.cm, unit);
  const change = toStep(value - was);
  if (change === 0) return `The same as ${formatDay(prior.day)}.`;
  return `${formatValue(Math.abs(change))} ${unit} ${change < 0 ? 'lower' : 'higher'} than ${formatDay(prior.day)}.`;
}

/** One sentence for the trend: first and last value, the span and the difference. */
export function describeTrend(entries: readonly SavedEntry[], unit: LengthUnit): string {
  if (entries.length === 0) return 'Nothing saved yet.';
  const first = entries[0];
  const last = entries[entries.length - 1];
  if (entries.length === 1) return `One entry: ${formatValue(fromCm(first.cm, unit))} ${unit} on ${formatDay(first.day)}.`;
  const from = fromCm(first.cm, unit);
  const to = fromCm(last.cm, unit);
  const change = toStep(to - from);
  const weeks = Math.max(1, Math.round(daysBetween(first.day, last.day) / 7));
  const span = `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
  if (change === 0) return `${formatValue(from)} ${unit} at both ends of ${span}.`;
  return `From ${formatValue(from)} to ${formatValue(to)} ${unit} over ${span}: ${formatValue(Math.abs(change))} ${unit} ${change < 0 ? 'lower' : 'higher'}.`;
}

/** Invented waist entries, one a week. `SAMPLE_TODAY` is the day the next entry would be saved. */
export const SAMPLE_TODAY = '2026-12-15';
export const SAMPLE_HISTORY: readonly SavedEntry[] = [
  { id: 'm-1', kind: 'waist', cm: 83.2, day: '2026-10-27' },
  { id: 'm-2', kind: 'waist', cm: 82.9, day: '2026-11-03' },
  { id: 'm-3', kind: 'waist', cm: 83.1, day: '2026-11-10' },
  { id: 'm-4', kind: 'waist', cm: 82.6, day: '2026-11-17' },
  { id: 'm-5', kind: 'waist', cm: 82.4, day: '2026-11-24' },
  { id: 'm-6', kind: 'waist', cm: 82.5, day: '2026-12-01' },
  { id: 'm-7', kind: 'waist', cm: 82.0, day: '2026-12-08' },
];
/** The value the tape opens on when there is nothing saved to start from. */
export const SAMPLE_START_CM = 81.4;
