import { describe, expect, test } from '@jest/globals';
import { MC } from '../../../src/features/movement/copy';
import {
  assessmentFingerprint, coreProportions, nativeProportions, reviewFromInput, reviewFromLiveSummary, reviewFromRecord, sampleInput,
} from '../../../src/features/movement/review';
import { toLiftSetInput } from '../../../src/native/movementVision';
import { EXERCISE_KINDS, findProhibitedClaims, type ExerciseKind } from '../../../src/pose';
import { collectStrings } from '../../../src/pose/copy';
import { CLIP, SAVED_PROPORTIONS, calibrationFor, clipResult, emptySummary, liveRep, record } from './harness';

const FINGERPRINT = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,95}$/;
const link = { workoutSessionId: 'session-1', exerciseOccurrenceId: 'occ-1', setId: 'set-1', setRevision: 2 };

describe('every reviewed lift, end to end through the pose core', () => {
  test.each(EXERCISE_KINDS.map(k => [k]))('%s sample: reviewed, scored and blocked from saving', (exercise: ExerciseKind) => {
    const review = reviewFromInput(sampleInput(exercise, null, null), { captureMode: 'post_clip', sample: true });
    expect(review.status).toBe('reviewed');
    expect(review.reps.length).toBeGreaterThan(0);
    expect(review.scores.overall).not.toBeNull();
    // A hack squat has no free bar, so there is no path to draw and no bar path score.
    if (exercise === 'hack_squat') expect([review.replay?.paths.length, review.scores.barPath]).toEqual([0, null]);
    else expect(review.replay?.paths.length).toBeGreaterThan(0);
    expect(review.sample).toBe(true);
    expect(review.saveInput).toBeNull();
    expect(review.saveBlocked).toBe(MC.saveSampleBlocked);
  });

  test.each(EXERCISE_KINDS.map(k => [k]))('%s on-device result: the save payload passes the API contract', (exercise: ExerciseKind) => {
    const input = toLiftSetInput(clipResult(CLIP, exercise, true) as never, coreProportions(SAVED_PROPORTIONS));
    const review = reviewFromInput(input, { captureMode: 'post_clip', link, bodyScanId: SAVED_PROPORTIONS.scanId });
    expect(review.saveBlocked).toBeNull();
    const saved = record('a1', review.saveInput!);
    expect(saved.captureProtocol.protocolFingerprint).toMatch(FINGERPRINT);
    expect(saved.captureProtocol.plateCalibrated).toBe(true);
    expect(saved.captureProtocol.plateDiameterMm).toBe(450);
    expect(saved).toMatchObject(link);
    expect(saved.barPathSummary!.length).toBeLessThanOrEqual(120);
    if (exercise !== 'hack_squat') expect(saved.barPathSummary!.length).toBeGreaterThan(0);
  });
});

describe('derived-only, calibration-honest payloads', () => {
  test('nothing media-like is ever in the payload', () => {
    const input = toLiftSetInput(clipResult(CLIP, 'squat', true) as never, null);
    const payload = reviewFromInput(input, { captureMode: 'post_clip' }).saveInput!;
    const keys = JSON.stringify(payload).match(/"([A-Za-z]+)":/g)!.map(k => k.slice(1, -2));
    for (const key of keys) {
      if (key === 'validFrameRatio') continue;
      expect(key).not.toMatch(/video|frame|image|photo|pixel|uri|url|landmark|joint|skeleton|media|recording/i);
    }
    expect(JSON.stringify(payload)).not.toMatch(/file:\/\//);
  });

  test('without a confirmed plate: no centimetres, no velocity, anywhere', () => {
    const input = toLiftSetInput(clipResult(CLIP, 'squat', false) as never, null);
    const review = reviewFromInput(input, { captureMode: 'post_clip' });
    expect(review.calibration).toEqual({ calibrated: false, plateDiameterMm: null });
    expect(review.reps.every(r => r.driftCm === null && r.velocityMps === null)).toBe(true);
    const p = review.saveInput!;
    expect(p.captureProtocol).toMatchObject({ plateCalibrated: false, plateDiameterMm: null });
    expect(p.summary.maxHorizontalDriftCm).toBeNull();
    expect(p.summary.meanConcentricVelocityMs).toBeNull();
    expect(p.reps.every(r => r.horizontalDriftCm === null && r.meanVelocityMs === null)).toBe(true);
    expect(() => record('a2', p)).not.toThrow();
  });

  test('with a confirmed plate: velocity per rep and a different protocol fingerprint', () => {
    const cal = reviewFromInput(toLiftSetInput(clipResult(CLIP, 'squat', true) as never, null), { captureMode: 'post_clip' });
    const uncal = reviewFromInput(toLiftSetInput(clipResult(CLIP, 'squat', false) as never, null), { captureMode: 'post_clip' });
    expect(cal.reps.some(r => r.velocityMps !== null)).toBe(true);
    expect(cal.saveInput!.summary.meanConcentricVelocityMs).not.toBeNull();
    expect(cal.saveInput!.captureProtocol.protocolFingerprint).not.toBe(uncal.saveInput!.captureProtocol.protocolFingerprint);
  });

  test('Body Scan proportions adapt the review and link the scan; reference proportions do not', () => {
    const adapted = reviewFromInput(toLiftSetInput(clipResult(CLIP, 'squat', false) as never, coreProportions(SAVED_PROPORTIONS)),
      { captureMode: 'post_clip', bodyScanId: 'scan-1' });
    const plain = reviewFromInput(toLiftSetInput(clipResult(CLIP, 'squat', false) as never, null), { captureMode: 'post_clip', bodyScanId: 'scan-1' });
    expect(adapted.proportionAdjusted).toBe(true);
    expect(adapted.saveInput!.critique.proportionAdjusted).toBe(true);
    expect(adapted.saveInput!.bodyScanId).toBe('scan-1');
    expect(plain.proportionAdjusted).toBe(false);
    expect(plain.saveInput!.bodyScanId).toBeUndefined();
    expect(adapted.saveInput!.captureProtocol.protocolFingerprint).not.toBe(plain.saveInput!.captureProtocol.protocolFingerprint);
  });

  test('native proportions stay inside the bridge range', () => {
    expect(nativeProportions(SAVED_PROPORTIONS)).toEqual({ torsoToLeg: 0.55, femurToTibia: 1.15 });
    expect(nativeProportions({ ...SAVED_PROPORTIONS, torsoToLegMidpoint: 3, femurToTibiaRatio: 0.1 })).toBeNull();
    expect(nativeProportions(null)).toBeNull();
  });

  test('fingerprints keep the API alphabet and length', () => {
    const fp = assessmentFingerprint('engine:2|lift:overhead_press|view:side|bar:pose_proxy|proportions:body_scan|tempo:1.5-3', 450);
    expect(fp).toMatch(FINGERPRINT);
    expect(fp).toBe('v1.2.overhead_press.side.pose_proxy.body_scan.1.5-3.p450');
    expect(assessmentFingerprint('engine:2|lift:squat|view:side|bar:none|proportions:reference|tempo:none', null))
      .toBe('v1.2.squat.side.none.reference.none.p0');
  });
});

describe('other review sources', () => {
  test('a saved record reads back with its derived bar path and no skeleton', () => {
    const input = toLiftSetInput(clipResult(CLIP, 'squat', true) as never, null);
    const saved = record('a3', reviewFromInput(input, { captureMode: 'live' }).saveInput!);
    const review = reviewFromRecord(saved);
    expect(review).toMatchObject({ source: 'saved', savedId: 'a3', captureMode: 'live', saveInput: null });
    expect(review.replay?.frames).toHaveLength(0);
    expect(review.replay?.paths.length).toBeGreaterThan(0);
    expect(review.reps).toHaveLength(saved.summary.repCount);
  });

  test('a live count without a replay is shown but never saved, and withholds metric units when uncalibrated', () => {
    const summary = emptySummary('squat', calibrationFor(null, false), [liveRep(0), liveRep(1, { reachedTargetZone: false })]);
    const review = reviewFromLiveSummary(summary as never, { proportionAdjusted: false });
    expect(review.reps.map(r => r.status)).toEqual(['pass', 'warn']);
    expect(review.saveInput).toBeNull();
    expect(review.saveBlocked).toBe(MC.saveSummaryBlocked);
    expect(review.reps.every(r => r.velocityMps === null && r.driftCm === null)).toBe(true);
  });

  test('a clip with no reps abstains and cannot be saved', () => {
    const still = sampleInput('squat', null, null);
    const review = reviewFromInput({ ...still, frames: still.frames.slice(0, 10), bar: null }, { captureMode: 'post_clip' });
    expect(review.status).toBe('abstained');
    expect(review.saveInput).toBeNull();
    expect(review.saveBlocked).toBe(MC.saveAbstained);
  });
});

test('Form Check copy and generated reviews make no prohibited claims', () => {
  const texts = [...collectStrings(MC), ...Object.values(MC as Record<string, unknown>)
    .filter((v): v is (...a: unknown[]) => string => typeof v === 'function')
    .map(f => String(f(2, 3)))];
  for (const exercise of EXERCISE_KINDS) {
    const review = reviewFromInput(sampleInput(exercise, 450, coreProportions(SAVED_PROPORTIONS)), { captureMode: 'post_clip', sample: true });
    texts.push(...review.strengths, ...review.issues.flatMap(i => [i.title, i.cue, i.seen ?? '', i.note ?? '']), ...review.notes, review.summary);
  }
  for (const text of texts) expect([text, findProhibitedClaims(text)]).toEqual([text, []]);
});
