// Pure models behind the entry controls: wheel geometry and settling, the gesture model the wheel test
// reasons with, typed-number parsing and the hold-to-repeat timing. No React, no animation library, so the
// rules are testable without rendering and the components stay thin.
import { clamp, rangeDecimals, roundTo, snapToStep, stepCount, valueAtStep } from './units';

export type EntryRange = Readonly<{ min: number; max: number; step?: number }>;

/* ---------------- wheel geometry ---------------- */

/** Selectable values on a wheel column. */
export function countOf(range: EntryRange): number {
  return stepCount(range.min, range.max, range.step ?? 1);
}

/** The value at a row index; the index is clamped and the result carries no floating-point drift. */
export function valueAtIndex(range: EntryRange, index: number): number {
  const row = clamp(Math.round(index), 0, countOf(range) - 1);
  return valueAtStep(range.min, range.max, range.step ?? 1, row);
}

/** The row index of the value nearest `value` (clamped into the range). */
export function indexOfValue(range: EntryRange, value: number): number {
  const step = range.step ?? 1;
  return clamp(Math.round((value - range.min) / step), 0, countOf(range) - 1);
}

/** Row index under a scroll offset (points), clamped to the column. */
export function indexAtOffset(offset: number, rowHeight: number, count: number): number {
  return clamp(Math.round(offset / rowHeight), 0, Math.max(0, count - 1));
}

/** The scroll offset after dragging by `translationY` from `startOffset`; rigid at both ends (no rubber band). */
export function dragOffset(startOffset: number, translationY: number, rowHeight: number, count: number): number {
  // A finger moving up (negative translation) brings later rows into the band.
  return clamp(startOffset - translationY, 0, Math.max(0, count - 1) * rowHeight);
}

/* ---------------- momentum ---------------- */

export const wheelMotion = {
  /**
   * Per-millisecond velocity retention of a native scroll view's momentum. It decides how far a release travels
   * (`flingDistance`) and so which row the wheel picks. It is not handed to Reanimated: `withDecay` multiplies the
   * speed by its own total-elapsed-time factor every frame and covers about 69% of this distance at 60 Hz and 50% at
   * 120 Hz, so the glide is a timed move straight to the row that was picked (`glideDuration`).
   */
  deceleration: 0.998,
  /** Release velocity is capped here (points per second) so one flick cannot shoot past everything. */
  maxFlingVelocity: 6000,
  /** A release slower than this (points per second) just settles on its row; there is no glide to speak of. */
  minGlideVelocity: 120,
  /**
   * Longest glide in milliseconds. A release at the capped speed needs 3 * distance / speed, about 1.5 s; this is
   * momentum that a touch interrupts, not a UI transition, so the 400 ms transition ceiling does not apply to it.
   */
  maxGlideMs: 1600,
  /** Rows kept rendered on each side of the band beyond the visible ones. */
  overscanRows: 3,
  /**
   * Extra rows kept rendered ahead of the band in the direction it travels, so a glide never outruns the window
   * while the window catches up. It is also the longest stretch a timed move animates: a longer jump (Home, End,
   * a typed number) lands this many rows from its target and slides the rest.
   */
  leadRows: 12,
} as const;

/** Points a release at `velocity` (pt/s, positive toward later rows) would travel on its own. */
export function flingDistance(velocity: number): number {
  const capped = clamp(velocity, -wheelMotion.maxFlingVelocity, wheelMotion.maxFlingVelocity);
  return (capped * wheelMotion.deceleration) / (1 - wheelMotion.deceleration) / 1000;
}

/** The row a release settles on: the offset plus the momentum, snapped to a row inside the column. */
export function settleIndex(args: { offset: number; velocity: number; rowHeight: number; count: number }): number {
  return indexAtOffset(args.offset + flingDistance(args.velocity), args.rowHeight, args.count);
}

/**
 * How long a timed move takes for `rows` rows: 160 ms for a nudge, 8 ms more per row, never past the 400 ms
 * transition ceiling. The wheel only times short moves this way (at most `wheelMotion.leadRows`, so under 260 ms); a
 * flick takes `glideDuration`. The bounds are passed in so this stays free of the motion module.
 */
export function settleDuration(rows: number, bounds: Readonly<{ min: number; max: number }>): number {
  return clamp(bounds.min + Math.abs(rows) * 8, bounds.min, bounds.max);
}

/** Speed at the start of an ease-out cubic move, in distances per duration: `1 - (1 - t) ** 3` starts at 3. */
const CUBIC_OUT_START_SLOPE = 3;

/**
 * How long a glide of `points` takes when it leaves at `velocity` (pt/s). An ease-out cubic starts at
 * `3 * distance / duration`, so `duration = 3 * distance / speed` makes the glide start at the finger's own speed and
 * slow to rest exactly on the row the release picked. Held inside `bounds` (milliseconds), so a short run to the end
 * of the column is not a blink and a slow release is not a crawl.
 */
export function glideDuration(points: number, velocity: number, bounds: Readonly<{ min: number; max: number }>): number {
  const speed = Math.abs(velocity);
  const raw = speed > 0 ? (CUBIC_OUT_START_SLOPE * Math.abs(points) * 1000) / speed : bounds.min;
  return clamp(raw, bounds.min, bounds.max);
}

/* ---------------- row fade ---------------- */

/** Opacity of a row 0, 1, 2 and 3 rows from the band. Beyond three it is gone. */
const FADE = [1, 0.62, 0.32, 0] as const;

/**
 * Opacity of a row `distance` rows from the band (fractional while the rows move): linear between the steps
 * of FADE. A per-row value, never a gradient mask. A worklet, so the animated row style can call it on the UI thread.
 */
export function rowFade(distance: number): number {
  'worklet';
  const away = Math.abs(distance);
  if (away >= 3) return 0;
  const step = Math.floor(away);
  return FADE[step] + (FADE[step + 1] - FADE[step]) * (away - step);
}

/* ---------------- gesture model ---------------- */

/** One touch gesture in finger coordinates: a drag of `translationY` points released at `velocityY` pt/s. */
export type WheelGesture = Readonly<{ translationY: number; velocityY: number }>;

/** The row reached by performing `gesture` with the band on `startIndex`. */
export function applyGesture(startIndex: number, gesture: WheelGesture, rowHeight: number, count: number): number {
  const offset = dragOffset(startIndex * rowHeight, gesture.translationY, rowHeight, count);
  return settleIndex({ offset, velocity: -gesture.velocityY, rowHeight, count });
}

/**
 * Most rows one gesture can move: a drag across the visible rows of the column plus a release at the capped
 * velocity. This is the wheel test's gesture model; a larger move needs another gesture.
 */
export function maxRowsPerGesture(rowHeight: number, visibleRows: number): number {
  return Math.floor((visibleRows * rowHeight + flingDistance(wheelMotion.maxFlingVelocity)) / rowHeight);
}

/** The gestures that carry the band from `from` to `to`, using as few as the model allows. */
export function planGestures(from: number, to: number, rowHeight: number, visibleRows: number, count: number): WheelGesture[] {
  const reach = maxRowsPerGesture(rowHeight, visibleRows);
  const plan: WheelGesture[] = [];
  let at = from;
  while (at !== to && plan.length < count) {
    const rows = clamp(to - at, -reach, reach);
    const points = Math.abs(rows) * rowHeight;
    const drag = Math.min(points, visibleRows * rowHeight);
    const flingPoints = points - drag;
    // Invert flingDistance for the velocity that covers the remaining points.
    const speed = (flingPoints * 1000 * (1 - wheelMotion.deceleration)) / wheelMotion.deceleration;
    const direction = Math.sign(rows);
    // Moving to later rows means the finger moves up: negative translation and velocity.
    plan.push({ translationY: -direction * drag, velocityY: -direction * speed });
    at = applyGesture(at, plan[plan.length - 1], rowHeight, count);
  }
  return plan;
}

/* ---------------- typed numbers ---------------- */

export type TypedNumber =
  | Readonly<{ kind: 'empty' }>
  | Readonly<{ kind: 'invalid' }>
  | Readonly<{ kind: 'value'; value: number; clamped: 'min' | 'max' | null }>;

/**
 * Normalises what a number pad produced, preserving a leading minus and accepting a decimal comma.
 * Where decimals are not allowed the fraction is dropped ("12.5" reads as 12).
 */
export function cleanNumberText(text: string, allowDecimal: boolean): string {
  let seen = false;
  let out = '';
  for (const char of text.trim().replace(',', '.')) {
    if (char >= '0' && char <= '9') out += char;
    else if ((char === '-' || char === '−') && out === '') out = '-';
    else if (char === '.') {
      if (!allowDecimal) break;
      if (!seen) { seen = true; out += char; }
    }
  }
  return out;
}

/**
 * Reads typed text for a column: empty text, text with no digits and a lone point are not values; a number
 * outside the range is clamped (and says which end) because a wheel can only land inside its range.
 */
export function parseTyped(text: string, range: EntryRange): TypedNumber {
  const decimals = rangeDecimals(range.min, range.max, range.step);
  const cleaned = cleanNumberText(text, decimals > 0);
  if (cleaned === '') return text.trim() === '' ? { kind: 'empty' } : { kind: 'invalid' };
  const number = Number(cleaned);
  if (!Number.isFinite(number)) return { kind: 'invalid' };
  const clamped = number < range.min ? 'min' : number > range.max ? 'max' : null;
  return { kind: 'value', value: snapToStep(number, range.min, range.max, range.step ?? 1), clamped };
}

export type NumberCheck =
  | Readonly<{ ok: true; value: number }>
  | Readonly<{ ok: false; reason: 'empty' | 'invalid' | 'range' }>;

/** Strict reading for the number field: a value outside the range is an error to show, never a silent clamp. */
export function checkTyped(text: string, range: EntryRange): NumberCheck {
  const decimals = rangeDecimals(range.min, range.max, range.step);
  const cleaned = cleanNumberText(text, decimals > 0);
  if (cleaned === '') return { ok: false, reason: text.trim() === '' ? 'empty' : 'invalid' };
  const number = Number(cleaned);
  if (!Number.isFinite(number)) return { ok: false, reason: 'invalid' };
  // A typed value keeps the digits the person entered up to the range's precision; it is not snapped to a step
  // grid, so 13 stays 13 in a field that steps by 5.
  const value = roundTo(number, decimals);
  if (value < range.min || value > range.max) return { ok: false, reason: 'range' };
  return { ok: true, value };
}

/** Formats a value at the precision of its entry range. */
export function formatEntryValue(value: number, range: EntryRange): string {
  const decimals = rangeDecimals(range.min, range.max, range.step);
  return roundTo(value, decimals).toFixed(decimals);
}

/** `Enter a number from 12 to 20 kg.` The one message for an out-of-range or unreadable entry. */
export function rangeMessage(range: EntryRange, unit?: string, format: (n: number) => string = String): string {
  const suffix = unit ? ` ${unit}` : '';
  return `Enter a number from ${format(range.min)} to ${format(range.max)}${suffix}.`;
}

/* ---------------- hold to repeat ---------------- */

export const holdRepeat = {
  /** Hold time before the first repeat. */
  delayMs: 400,
  /** Time between repeats afterwards. */
  intervalMs: 80,
  /** Haptic ticks for a held repeat stop after this many; the long run is silent. */
  hapticTicks: 3,
} as const;
