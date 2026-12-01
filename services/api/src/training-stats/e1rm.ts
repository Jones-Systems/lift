// Estimated one-repetition maximum (e1RM). Every value is an estimate and the app labels it "estimated".
//
// Formula: Epley, weight × (1 + reps ÷ 30), with a single repetition returning the weight itself.
// Brzycki, weight × 36 ÷ (37 − reps), agrees with Epley to within four percent up to ten repetitions
// (exactly at 1 and 10); it is exported for comparison only and is never mixed into one series.
// Rep cap: both formulas lose accuracy as repetitions rise, so sets above E1RM_MAX_REPS return null.

export const E1RM_FORMULA = 'epley' as const;
export const E1RM_MAX_REPS = 12;
export const e1rmBasis = Object.freeze({ formula: E1RM_FORMULA, maxReps: E1RM_MAX_REPS, label: 'estimated' as const });

const valid = (weightKg: number, reps: number) =>
  Number.isFinite(weightKg) && weightKg >= 0 && Number.isSafeInteger(reps) && reps >= 1 && reps <= E1RM_MAX_REPS;

/** Round to 0.01 kg so equal lifts compare equal regardless of floating-point noise. */
export const roundKg = (value: number): number => Math.round(value * 100) / 100;

export function epley(weightKg: number, reps: number): number | null {
  if (!valid(weightKg, reps)) return null;
  return roundKg(reps === 1 ? weightKg : weightKg * (1 + reps / 30));
}

export function brzycki(weightKg: number, reps: number): number | null {
  if (!valid(weightKg, reps)) return null;
  return roundKg(reps === 1 ? weightKg : weightKg * 36 / (37 - reps));
}

/** The e1RM used by every training-stats response. */
export const estimateOneRepMax = epley;
