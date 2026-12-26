import type { ExerciseKind } from '../../../../pose/types';
import type { Needs, Stuck } from './needs';

const standingVariants: Partial<Record<ExerciseKind, string>> = {
  squat: 'back-squat', deadlift: 'deadlift', rdl: 'romanian-deadlift', overhead_press: 'overhead-press',
};

type ConfirmedSetup = Readonly<{
  exercise: ExerciseKind;
  variantId: string;
  setupId: string;
  fitVersion: string;
}>;

type AngleReading = Readonly<{ degrees: number; error: number }>;

type FigureFit = Readonly<{
  needs: Needs;
  comparison: Stuck;
  setupId: string;
  fitVersion: string;
  qualifiedForPerson: boolean;
  ankleConvention: 'flat-foot-support-normal' | 'unknown';
  observedHip?: AngleReading & Readonly<{
    metric: 'pelvisThighFlexionDeg' | 'trunkThighBendDeg';
    qualified: boolean;
    variantId: string;
    setupId: string;
  }>;
  independentHingeLimit?: AngleReading & Readonly<{ qualified: boolean }>;
}>;

const cannotTell = { status: 'cannot tell', demand: null } as const;

function bounds(reading?: AngleReading) {
  if (!reading) return;
  const { degrees: value, error } = reading;
  if (!Number.isFinite(value) || value < 0 || value > 180 || !Number.isFinite(error) || error <= 0 || error > 180) return;
  return { value, low: Math.max(0, value - error), high: Math.min(180, value + error) };
}

/** Translate qualified figure estimates into the plain movement guidance input. */
export function figureGuidanceDemand(confirmed: ConfirmedSetup, fit: FigureFit) {
  const { variantId, setupId, fitVersion } = confirmed;
  if (!variantId || !setupId || !fitVersion || standingVariants[confirmed.exercise] !== variantId ||
      fit.needs.lift !== variantId || fit.setupId !== setupId || fit.fitVersion !== fitVersion ||
      fit.qualifiedForPerson !== true || fit.comparison.sure === 'cannot tell' || !fit.comparison.joint) return cannotTell;

  const flatFootShinDeg = fit.ankleConvention === 'flat-foot-support-normal' ? bounds(fit.needs.ankle) : undefined;
  const { observedHip, independentHingeLimit } = fit;
  const measuredHip = observedHip?.metric === 'pelvisThighFlexionDeg' && observedHip.qualified === true &&
    observedHip.variantId === variantId && observedHip.setupId === setupId && observedHip.error <= 5 && bounds(observedHip);
  const independent = independentHingeLimit?.qualified === true ? bounds(independentHingeLimit) : undefined;
  const pelvisThighFlexionDeg = measuredHip && independent && measuredHip.low <= independent.high
    ? bounds(fit.needs.hip) : undefined;
  if (!flatFootShinDeg && !pelvisThighFlexionDeg) return cannotTell;

  return {
    status: 'matched' as const,
    demand: {
      observedLift: variantId, setupId, fitVersion,
      ...(flatFootShinDeg ? { flatFootShinDeg } : {}),
      ...(pelvisThighFlexionDeg ? { pelvisThighFlexionDeg, independentHingeLimitDeg: independent } : {}),
    },
  };
}
