// Age, height and weight entry for the Body screen (pure). Storage stays canonical: centimetres and kilograms.
// Limits match the server schema. The wheel and number field of a later entry lane are not used here; this module
// is the whole of the numbers, so a later swap only changes the sheet.
import { CM_PER_IN, KG_PER_LB } from '../model';

export type BodyField = 'age' | 'height' | 'weight';
export type HeightUnit = 'cm' | 'ft-in';
export type WeightUnit = 'kg' | 'lb';
export type BodyUnit = HeightUnit | WeightUnit;

export const BODY_LIMITS = {
  age: { min: 13, max: 120 },
  heightCm: { min: 50, max: 260 },
  weightKg: { min: 15, max: 500 },
} as const;
/** Height in whole inches, inside the centimetre limits. */
export const HEIGHT_IN_LIMITS = { min: Math.ceil(BODY_LIMITS.heightCm.min / CM_PER_IN), max: Math.floor(BODY_LIMITS.heightCm.max / CM_PER_IN) } as const;
/** Weight in whole pounds, inside the kilogram limits. */
export const WEIGHT_LB_LIMITS = { min: Math.ceil(BODY_LIMITS.weightKg.min / KG_PER_LB), max: Math.floor(BODY_LIMITS.weightKg.max / KG_PER_LB) } as const;

/** Where a stepper's first press starts, and what an empty field suggests. A seed is never an answer. */
export const SEEDS = { age: 40, heightCm: 170, weightKg: 70 } as const;

export function seedFor(field: BodyField, unit: BodyUnit | null): { value: number; text: string } {
  if (field === 'age') return { value: SEEDS.age, text: String(SEEDS.age) };
  if (field === 'height') {
    if (unit === 'ft-in') { const { feet, inches } = cmToFeetInches(SEEDS.heightCm); return { value: SEEDS.heightCm, text: `${feet}′ ${inches}″` }; }
    return { value: SEEDS.heightCm, text: String(SEEDS.heightCm) };
  }
  return unit === 'lb' ? { value: SEEDS.weightKg, text: String(kgToLb(SEEDS.weightKg)) } : { value: SEEDS.weightKg, text: String(SEEDS.weightKg) };
}

/** An untouched sheet writes nothing: the field is empty (the seed shows only as its placeholder). */
export function isSeedUntouched(text: string): boolean {
  return text.trim() === '';
}

/** US region devices start imperial; everything else starts metric. `locale` is injectable. */
export function defaultUnits(locale: string | undefined = resolvedLocale()): { heightUnit: HeightUnit; loadUnit: WeightUnit } {
  const region = /[-_]([A-Za-z]{2})(?:[-_]|$)/.exec(locale ?? '')?.[1]?.toUpperCase();
  return region === 'US' ? { heightUnit: 'ft-in', loadUnit: 'lb' } : { heightUnit: 'cm', loadUnit: 'kg' };
}

/** The device locale, or undefined where `Intl` is missing. */
export function resolvedLocale(): string | undefined {
  try { return Intl.DateTimeFormat().resolvedOptions().locale; } catch { return undefined; }
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const total = Math.round(cm / CM_PER_IN);
  return { feet: Math.floor(total / 12), inches: total % 12 };
}
export function feetInchesToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * CM_PER_IN * 10) / 10;
}
export const kgToLb = (kg: number): number => Math.round(kg / KG_PER_LB);
export const lbToKg = (lb: number): number => Math.round(lb * KG_PER_LB * 10) / 10;
export const roundHalfKg = (kg: number): number => Math.round(kg * 2) / 2;

export type Clamped = { value: number; clamped: boolean; edge: 'min' | 'max' | null };

export function clampBody(field: 'age' | 'heightCm' | 'weightKg', value: number): Clamped {
  const { min, max } = BODY_LIMITS[field];
  if (value < min) return { value: min, clamped: true, edge: 'min' };
  if (value > max) return { value: max, clamped: true, edge: 'max' };
  return { value, clamped: false, edge: null };
}

/** The sentence announced and shown when a typed number was moved to the edge of its range. */
export function clampAnnouncement(shown: string, edge: 'min' | 'max'): string {
  return `Set to ${shown}, the ${edge === 'max' ? 'most' : 'least'} allowed.`;
}

/** "Between 13 and 120" and its unit variants. */
export function rangeText(field: BodyField, unit: BodyUnit | null): string {
  if (field === 'age') return `Between ${BODY_LIMITS.age.min} and ${BODY_LIMITS.age.max}`;
  if (field === 'height') {
    if (unit === 'ft-in') {
      const low = cmToFeetInches(BODY_LIMITS.heightCm.min), high = cmToFeetInches(BODY_LIMITS.heightCm.max);
      return `Between ${low.feet}′ ${low.inches}″ and ${high.feet}′ ${high.inches}″`;
    }
    return `Between ${BODY_LIMITS.heightCm.min} and ${BODY_LIMITS.heightCm.max} cm`;
  }
  return unit === 'lb'
    ? `Between ${WEIGHT_LB_LIMITS.min} and ${WEIGHT_LB_LIMITS.max} lb`
    : `Between ${BODY_LIMITS.weightKg.min} and ${BODY_LIMITS.weightKg.max} kg`;
}

/** A tile's value and unit: null shows "Not shared", undefined shows "Add". */
export function tileValue(field: BodyField, value: number | null | undefined, unit: BodyUnit | null): { value: string; unit: string } {
  if (value === undefined) return { value: 'Add', unit: '' };
  if (value === null) return { value: 'Not shared', unit: '' };
  if (field === 'age') return { value: String(Math.round(value)), unit: 'years' };
  if (field === 'height') {
    if (unit === 'ft-in') { const { feet, inches } = cmToFeetInches(value); return { value: `${feet}′ ${inches}″`, unit: '' }; }
    return { value: String(Math.round(value)), unit: 'cm' };
  }
  return unit === 'lb' ? { value: String(kgToLb(value)), unit: 'lb' } : { value: String(roundHalfKg(value)), unit: 'kg' };
}

/** Spoken form of a tile, for VoiceOver. */
export function tileSpoken(field: BodyField, value: number | null | undefined, unit: BodyUnit | null): string {
  if (value === undefined) return 'not added';
  if (value === null) return 'not shared';
  if (field === 'age') return `${Math.round(value)} years`;
  if (field === 'height') {
    if (unit === 'ft-in') { const { feet, inches } = cmToFeetInches(value); return `${feet} feet ${inches} inches`; }
    return `${Math.round(value)} centimetres`;
  }
  return unit === 'lb' ? `${kgToLb(value)} pounds` : `${roundHalfKg(value)} kilograms`;
}

/** Typed text to a whole or one-decimal number; null when it is not a number. */
export function parseNumberText(text: string, decimals = 0): number | null {
  const cleaned = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
