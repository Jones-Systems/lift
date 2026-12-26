import { expect, test } from '@jest/globals';
import { figureGuidanceDemand } from '../../../src/features/shared/figure3d/fit/guidanceDemand';

type Setup = Parameters<typeof figureGuidanceDemand>[0];
type Fit = Parameters<typeof figureGuidanceDemand>[1];

const squat: Setup = { exercise: 'squat', variantId: 'back-squat', setupId: 'fixture-flat-setup', fitVersion: 'fixture-fit' };
const hip = { degrees: 62, error: 4, course: [0, 62], at: 1 };
const ankle = { degrees: 40, error: 3, course: [0, 40], at: 1 };
const fit: Fit = {
  needs: { lift: squat.variantId, ankle, hip }, setupId: squat.setupId, fitVersion: squat.fitVersion,
  comparison: { joint: 'ankle', sure: 'maybe', short: 9 }, qualifiedForPerson: true, ankleConvention: 'flat-foot-support-normal',
};
const unknown = { status: 'cannot tell', demand: null };

test('maps a matching ankle demand and its interval into the plain input', () => {
  expect(figureGuidanceDemand(squat, fit)).toEqual({ status: 'matched', demand: {
    observedLift: 'back-squat', setupId: squat.setupId, fitVersion: squat.fitVersion,
    flatFootShinDeg: { value: 40, low: 37, high: 43 },
  } });
});

test('abstains on unknown comparison, missing person fit, scope mismatch and unsupported geometry', () => {
  for (const candidate of [
    { ...fit, comparison: { sure: 'cannot tell' } } as const,
    { ...fit, qualifiedForPerson: false }, { ...fit, setupId: 'other' }, { ...fit, fitVersion: 'other' },
    { ...fit, needs: { ...fit.needs, lift: undefined } },
    { ...fit, needs: { ...fit.needs, lift: 'front-squat' } },
    { ...fit, ankleConvention: 'unknown' } as const,
  ]) expect(figureGuidanceDemand(squat, candidate)).toEqual(unknown);

  for (const exercise of ['hack_squat', 'bench_press'] as const) {
    expect(figureGuidanceDemand({ ...squat, exercise }, fit)).toEqual(unknown);
  }
  const frontSquat = { ...squat, variantId: 'front-squat' };
  expect(figureGuidanceDemand(frontSquat, { ...fit, needs: { ...fit.needs, lift: 'front-squat' } })).toEqual(unknown);
  const rdl: Setup = { ...squat, exercise: 'rdl', variantId: 'romanian-deadlift' };
  expect(figureGuidanceDemand(rdl, fit)).toEqual(unknown);
  expect(figureGuidanceDemand(rdl, { ...fit, needs: { ...fit.needs, lift: rdl.variantId } })).toMatchObject({ status: 'matched' });
});

test('keeps a filmed trunk angle out of the hip input and uses distinct qualified measurements', () => {
  const observed = { degrees: 51, error: 2, qualified: true, variantId: squat.variantId, setupId: squat.setupId };
  const independent = { degrees: 57, error: 3, qualified: true };
  const pelvis = { ...observed, metric: 'pelvisThighFlexionDeg' } as const;
  for (const evidence of [
    { observedHip: { ...observed, metric: 'trunkThighBendDeg' } as const, independentHingeLimit: independent },
    { observedHip: { ...pelvis, error: 6 }, independentHingeLimit: independent },
    { observedHip: { ...pelvis, setupId: 'other' }, independentHingeLimit: independent },
    { observedHip: { ...pelvis, qualified: false }, independentHingeLimit: independent },
    { observedHip: pelvis }, { observedHip: pelvis, independentHingeLimit: { ...independent, error: 0 } },
    { observedHip: pelvis, independentHingeLimit: { ...independent, degrees: 40 } },
  ]) expect(figureGuidanceDemand(squat, { ...fit, ...evidence }).demand).not.toHaveProperty('pelvisThighFlexionDeg');

  expect(figureGuidanceDemand(squat, { ...fit, observedHip: pelvis, independentHingeLimit: independent }).demand)
    .toMatchObject({ pelvisThighFlexionDeg: { value: 62, low: 58, high: 66 },
      independentHingeLimitDeg: { value: 57, low: 54, high: 60 } });
});

test('drops invalid bounds and a contrary figure result even when validated readings are supplied', () => {
  for (const invalidAnkle of [{ ...ankle, error: NaN }, { ...ankle, degrees: 181 }, { ...ankle, error: 0 }]) {
    expect(figureGuidanceDemand(squat, { ...fit, needs: { ...fit.needs, ankle: invalidAnkle } })).toEqual(unknown);
  }
  const result = figureGuidanceDemand(squat, {
    ...fit, comparison: { sure: 'cannot tell' },
    observedHip: { metric: 'pelvisThighFlexionDeg', variantId: squat.variantId, setupId: squat.setupId, qualified: true, degrees: 60, error: 2 },
    independentHingeLimit: { qualified: true, degrees: 56, error: 3 },
  });
  expect(result).toEqual(unknown);
});
