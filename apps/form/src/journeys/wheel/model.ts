import type { Ref } from 'react';
import { KG_PER_POUND } from '../../activity/drafts/metrics';

export type QuantityProps = {
  kind: 'load' | 'reps';
  /** Both directions use the displayed unit, including off-step loads. */
  value: number;
  unit: 'lb' | 'kg';
  onChange: (value: number) => void;
  variant: 'harbor' | 'tempo';
  disabled?: boolean;
  disabledReason?: string;
  label?: string;
  accent?: string;
  ink?: string;
  surface?: string;
  compact?: boolean;
};

export function rangeFor(kind: QuantityProps['kind'], unit: QuantityProps['unit']) {
  // Confirmed repetitions are constrained by the training codec.
  if (kind === 'reps') return { min: 1, max: 100, step: 1, suffix: 'reps' };
  return { min: 0, max: unit === 'kg' ? 500 : 500 / KG_PER_POUND, step: unit === 'kg' ? 0.5 : 1, suffix: unit };
}
export type Range = ReturnType<typeof rangeFor>;

export function parseEntry(text: string, range: Range): number | null {
  const clean = text.trim().replace(',', '.');
  if (!(range.suffix === 'reps' ? /^\d+$/ : /^(?:\d+(?:\.\d*)?|\.\d+)$/).test(clean)) return null;
  const value = Number(clean);
  return value >= range.min && value <= range.max ? value : null;
}

export function stepValue(value: number, direction: -1 | 1, { min, max, step }: Range) {
  const next = value + direction * step;
  if (next > max) return Math.max(value, Math.floor(max));
  return Math.max(min, next);
}

export function wheelRows(range: Range, initial: number) {
  const rows = Array.from({ length: Math.floor((range.max - range.min) / range.step) + 1 },
    (_, i) => range.min + i * range.step);
  // Keep a precise starting value selectable without shifting all other stops.
  const index = (initial - range.min) / range.step;
  const nearest = Math.round(index);
  if (displayNumber(rows[nearest]) === displayNumber(initial)) rows[nearest] = initial;
  else rows.splice(Math.ceil(index), 0, initial);
  return rows;
}

export const displayNumber = (value: number) => String(Number(value.toFixed(3)));
/** Quick controls in the wheel sheet move by a plate-sized jump for loads and one rep for reps. */
export const quickStep = ({ suffix }: Range) => suffix === 'reps' ? 1 : suffix === 'kg' ? 2.5 : 5;
/** The row nearest a requested value, clamped to the wheel. */
export function nearestRow(rows: number[], value: number) {
  let best = 0;
  for (let i = 1; i < rows.length; i++) if (Math.abs(rows[i] - value) < Math.abs(rows[best] - value)) best = i;
  return best;
}
export const indexAt = (y: number, height: number, count: number) =>
  Math.max(0, Math.min(count - 1, Math.round(y / height)));

/** `nudge` spins by a signed amount in the displayed unit; reading during a spin returns its destination. */
export type WheelHandle = { read: () => number; nudge: (delta: number) => void; focus?: () => void };
export type WheelProps = {
  ref: Ref<WheelHandle>;
  rows: number[];
  initial: number;
  label: string;
  suffix: string;
  rowHeight: number;
  flank: number;
  ink: string;
  reduceMotion: boolean;
  onDone: () => void;
};
