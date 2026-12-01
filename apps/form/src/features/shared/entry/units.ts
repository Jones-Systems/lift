// Pure unit conversion, rounding and clamping for body entry (height, weight, age). No React, no I/O.
//
// Conversions round once, at the edge, to the resolution people actually enter: whole inches and whole
// centimetres for height, tenths for weight. Stability is the rule that matters for the wheels: converting a
// value to the other unit and back never moves it by more than the coarser unit's resolution, and a value that
// has already been through a conversion is a fixed point (`170 cm → 5 ft 7 in → 170 cm`, and every whole
// foot/inch pair survives a trip to centimetres and back unchanged).

export const CM_PER_IN = 2.54;
export const IN_PER_FT = 12;
/** Exact by definition of the international pound. */
export const KG_PER_LB = 0.45359237;

export type UnitSystem = 'metric' | 'imperial';

/** Accepted ranges, in the canonical (metric) unit. Matches what onboarding has always enforced. */
export const bodyLimits = {
  age: { min: 13, max: 120 },
  heightCm: { min: 50, max: 260 },
  weightKg: { min: 15, max: 500 },
} as const;

export type FeetInches = Readonly<{ feet: number; inches: number }>;

/* ---------------- rounding and clamping ---------------- */

/** Decimal places needed to write `step` exactly (0.5 → 1, 0.25 → 2, 5 → 0). Capped at 6. */
export function decimalsOf(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  for (let places = 0; places < 6; places += 1) {
    const scaled = step * 10 ** places;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-9) return places;
  }
  return 6;
}

/** Precision shared by the step, the start of its grid, and the bounds. */
export function rangeDecimals(min: number, max: number, step = 1): number {
  return Math.max(decimalsOf(Math.abs(min)), decimalsOf(Math.abs(max)), decimalsOf(step));
}

/** Rounds to `places` decimal places, half away from zero (so 2.5 → 3 and -2.5 → -3). */
export function roundTo(value: number, places = 0): number {
  if (!Number.isFinite(value)) return value;
  const factor = 10 ** places;
  const scaled = Math.abs(value) * factor;
  // The epsilon absorbs binary noise such as 1.005 * 100 = 100.49999999999999.
  const rounded = Math.floor(scaled + 0.5 + 1e-9) / factor;
  return value < 0 ? -rounded : rounded;
}

/** Limits `value` to `[min, max]`. A non-finite value becomes `min`. */
export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** Snaps `value` to the nearest `min + k * step` inside `[min, max]`. */
export function snapToStep(value: number, min: number, max: number, step = 1): number {
  if (!(step > 0)) return clamp(value, min, max);
  const index = clamp(Math.round((value - min) / step), 0, stepCount(min, max, step) - 1);
  return valueAtStep(min, max, step, index);
}

/** Reads a step from the grid, removing floating-point drift and keeping the result within the bounds. */
export function valueAtStep(min: number, max: number, step: number, index: number): number {
  return clamp(roundTo(min + index * step, rangeDecimals(min, max, step)), min, max);
}

/** Number of selectable values in `[min, max]` at `step` (both ends included). */
export function stepCount(min: number, max: number, step = 1): number {
  if (!(step > 0) || max < min) return 1;
  return Math.floor((max - min) / step + 1e-9) + 1;
}

/* ---------------- height ---------------- */

/** Centimetres to whole inches, rounded to the nearest inch. */
export function cmToInches(cm: number): number {
  return Math.round(cm / CM_PER_IN);
}

export function inchesToFeetInches(totalInches: number): FeetInches {
  const whole = Math.round(totalInches);
  return { feet: Math.floor(whole / IN_PER_FT), inches: whole - Math.floor(whole / IN_PER_FT) * IN_PER_FT };
}

export function feetInchesToInches({ feet, inches }: FeetInches): number {
  return feet * IN_PER_FT + inches;
}

/** 170 cm → 5 ft 7 in. Always carries: 182 cm is 6 ft 0 in, never 5 ft 12 in. */
export function cmToFeetInches(cm: number): FeetInches {
  return inchesToFeetInches(cmToInches(cm));
}

/** 5 ft 7 in → 170 cm, rounded to the nearest whole centimetre. */
export function feetInchesToCm(value: FeetInches): number {
  return Math.round(feetInchesToInches(value) * CM_PER_IN);
}

/** The imperial equivalent of `bodyLimits.heightCm`, in whole inches (1 ft 8 in … 8 ft 6 in). */
export const heightInchLimits = {
  min: cmToInches(bodyLimits.heightCm.min),
  max: cmToInches(bodyLimits.heightCm.max),
} as const;

export function clampHeightCm(cm: number): number {
  return Math.round(clamp(cm, bodyLimits.heightCm.min, bodyLimits.heightCm.max));
}

/** Clamps a feet/inches pair to the allowed height range and re-carries it. */
export function clampFeetInches(value: FeetInches): FeetInches {
  return inchesToFeetInches(clamp(feetInchesToInches(value), heightInchLimits.min, heightInchLimits.max));
}

/** `5′ 7″`, the compact form used on screen. */
export function formatFeetInches({ feet, inches }: FeetInches): string {
  return `${feet}′ ${inches}″`;
}

/** `5 feet 7 inches`, for assistive tech. */
export function spokenFeetInches({ feet, inches }: FeetInches): string {
  return `${feet} ${feet === 1 ? 'foot' : 'feet'} ${inches} ${inches === 1 ? 'inch' : 'inches'}`;
}

/* ---------------- weight ---------------- */

/** Kilograms to pounds, rounded to `places` (default one decimal). */
export function kgToLb(kg: number, places = 1): number {
  return roundTo(kg / KG_PER_LB, places);
}

/** Pounds to kilograms, rounded to `places` (default one decimal). */
export function lbToKg(lb: number, places = 1): number {
  return roundTo(lb * KG_PER_LB, places);
}

export function clampWeightKg(kg: number): number {
  return clamp(kg, bodyLimits.weightKg.min, bodyLimits.weightKg.max);
}

/**
 * The whole-pound range whose conversions (to one decimal) stay inside `bodyLimits.weightKg`: 33 lb is
 * 14.97 kg, which rounds to the 15.0 kg minimum, so it is allowed; 32 lb is 14.5 kg, so it is not.
 */
export const weightLbLimits = (() => {
  const { min: lowKg, max: highKg } = bodyLimits.weightKg;
  let min = Math.floor(lowKg / KG_PER_LB);
  while (lbToKg(min) < lowKg) min += 1;
  while (lbToKg(min - 1) >= lowKg) min -= 1;
  let max = Math.ceil(highKg / KG_PER_LB);
  while (lbToKg(max) > highKg) max -= 1;
  while (lbToKg(max + 1) <= highKg) max += 1;
  return { min, max } as const;
})();

/* ---------------- display ---------------- */

/** Writes a number with exactly the decimals its step needs (`12` for step 1, `12.0` and `12.5` for step 0.5). */
export function formatNumber(value: number, step = 1): string {
  return roundTo(value, decimalsOf(step)).toFixed(decimalsOf(step));
}

/** `70.5 kg` or `155.4 lb`. */
export function formatWeight(kg: number, unit: 'kg' | 'lb'): string {
  return unit === 'kg' ? `${formatNumber(kg, 0.1)} kg` : `${formatNumber(kgToLb(kg), 0.1)} lb`;
}
