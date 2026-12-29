// Body measurements: units, the 0.1 step, where the tape goes, saved entries and the plain-language summaries. Values are kept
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

/** Where the tape goes for each part, in one plain line, and how to hold it there. */
export const PART_GUIDE: Record<MeasureKind, { place: string; hold: string }> = {
  waist: { place: 'At your belly button', hold: 'Level, not tight.' },
  hips: { place: 'Round the widest part', hold: 'Level all round.' },
  chest: { place: 'High, under your arms', hold: 'Breathing easily.' },
  thigh: { place: 'Midway from hip to knee', hold: 'Weight on both feet.' },
  upper_arm: { place: 'Halfway to your elbow', hold: 'Let your arm hang.' },
};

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

/** A number as it was typed, with a point or a comma. Null if it is not a number, `out` if a tape does not go there. */
export function readTyped(text: string, unit: LengthUnit): number | 'out' | null {
  const plain = text.trim().replace(',', '.'), value = /^\d*\.?\d*$/.test(plain) && /\d/.test(plain) ? toStep(Number(plain)) : null, [low, high] = UNIT_RANGE[unit];
  return value === null ? null : value < low || value > high ? 'out' : value;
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
  if (change === 0) return `The same as ${formatDay(prior.day)}`;
  return `${formatValue(Math.abs(change))} ${unit} ${change < 0 ? 'lower' : 'higher'} than ${formatDay(prior.day).replace(' ', '\u00a0')}`;
}

/** One sentence for the trend: first and last value, the span and the difference. Nothing about what it means. */
export function describeTrend(entries: readonly SavedEntry[], unit: LengthUnit): string {
  if (entries.length === 0) return 'Nothing saved yet.';
  const first = entries[0], last = entries[entries.length - 1];
  const from = `${formatValue(fromCm(first.cm, unit))}\u00a0${unit}`, to = `${formatValue(fromCm(last.cm, unit))}\u00a0${unit}`;
  if (entries.length === 1) return `One entry so far: ${from} on ${formatDay(first.day)}.`;
  const change = toStep(fromCm(last.cm, unit) - fromCm(first.cm, unit)), weeks = weeksOf(entries), span = `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
  if (change === 0) return `${from} at the start and at the end of ${span}.`;
  return `From ${from} to ${to} over ${span}, which is ${formatValue(Math.abs(change))}\u00a0${unit} ${change < 0 ? 'lower' : 'higher'}.`;
}
/** Whole weeks from the first entry to the last, at least one. */
export const weeksOf = (entries: readonly SavedEntry[]) => (entries.length < 2 ? 0 : Math.max(1, Math.round(daysBetween(entries[0].day, entries[entries.length - 1].day) / 7)));

/* ---------------- how much of the trend is shown ---------------- */

export type MeasureRange = 'recent' | 'all';
export const RECENT_WEEKS = 4;
/** A shorter range is offered only when it would leave something out and still leave a line to look at. */
export const inRange = (entries: readonly SavedEntry[], range: MeasureRange) => {
  const last = entries.at(-1);
  return range === 'all' || !last ? entries : entries.filter((entry) => daysBetween(entry.day, last.day) <= RECENT_WEEKS * 7);
};
export const rangeWorthwhile = (entries: readonly SavedEntry[]) => { const recent = inRange(entries, 'recent').length; return recent >= 3 && recent < entries.length; };

/* ---------------- saving ---------------- */

/** One number a day for each part: saving again on the same day puts the new number in place of the earlier one. */
export function withEntry(entries: readonly SavedEntry[], entry: SavedEntry): readonly SavedEntry[] {
  return [...entries.filter((other) => other.kind !== entry.kind || other.day !== entry.day), entry];
}
/** The last number saved before `day`: what today's number is compared with. */
export const priorTo = (entries: readonly SavedEntry[], day: string) => entries.filter((entry) => entry.day < day).at(-1) ?? null;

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
/** Where the rule stands for a part with nothing saved. It is only a place to slide from: it is never shown as anyone's number. */
const RULE_FROM_CM: Record<MeasureKind, number> = { waist: 90, hips: 100, chest: 100, thigh: 55, upper_arm: 30 };
/** The numbers the person has set and not saved yet, in centimetres. */
export type Drafts = Partial<Record<MeasureKind, number>>;
/** What a part opens on: the person's own number if they set one or saved one today, or else the last one saved, which is not today's until they say so. */
export function opensOn(kind: MeasureKind, drafts: Drafts, entries: readonly SavedEntry[]): Readonly<{ cm: number; ready: boolean }> {
  const own = drafts[kind], last = entries.filter((entry) => entry.kind === kind).at(-1);
  if (own !== undefined) return { cm: own, ready: true };
  return last ? { cm: last.cm, ready: last.day === SAMPLE_TODAY } : { cm: RULE_FROM_CM[kind], ready: false };
}

/** "Saved" entries of one part, oldest first. */
export const ofKind = (entries: readonly SavedEntry[], kind: MeasureKind) => entries.filter((entry) => entry.kind === kind);

/* ---------------- the chart's scale ---------------- */

export type ChartScale = Readonly<{ low: number; high: number; major: number }>;
/** The chart never zooms in further than this, so a millimetre or two cannot look like a cliff. */
const LEAST_SPAN: Record<LengthUnit, number> = { cm: 3, in: 1.5 };
const MAJORS: Record<LengthUnit, readonly number[]> = { cm: [1, 2, 5, 10, 20, 50], in: [0.5, 1, 2, 5, 10, 20] };
const MOST_MAJORS = 5;

/** A whole-number scale around the saved values, with a little room either side. */
export function chartScale(values: readonly number[], unit: LengthUnit): ChartScale {
  const room = unit === 'cm' ? 0.3 : 0.1;
  const least = Math.min(...values) - room;
  const most = Math.max(...values) + room;
  const major = MAJORS[unit].find((step) => (Math.ceil(most / step) - Math.floor(least / step)) <= MOST_MAJORS) ?? 50;
  let low = Math.floor(toStep(least) / major);
  let high = Math.ceil(toStep(most) / major);
  // Widen evenly until the scale is at least the smallest span.
  for (let up = false; (high - low) * major < LEAST_SPAN[unit]; up = !up) { if (up) high += 1; else low -= 1; }
  return { low: toStep(low * major), high: toStep(high * major), major };
}

const plainNumber = (value: number) => (Number.isInteger(value) ? String(value) : formatValue(value));
/** Says what the chart's scale covers, because a short scale makes small changes look bigger. */
export function describeScale(scale: ChartScale, unit: LengthUnit): string {
  return `Shown from ${plainNumber(scale.low)} to ${plainNumber(scale.high)} ${unit}, so small changes look bigger than they are.`;
}
export const scaleLabel = plainNumber;

/** What Measurements remembers while the person is in the other view: their entries, unit and saving choice. */
export type MeasureMemory = {
  entries: readonly SavedEntry[]; unit: LengthUnit; savingOn: boolean; kind: MeasureKind; drafts: Drafts; view: 'entry' | 'trend';
};
