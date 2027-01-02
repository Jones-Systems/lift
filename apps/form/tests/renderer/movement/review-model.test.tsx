import { describe, expect, test } from '@jest/globals';
import { act, cleanup, render, screen, within } from '@testing-library/react-native';
import { decodeMovementCapabilities } from '../../../src/api/movementAssessments';
import { MC } from '../../../src/features/movement/copy';
import { MovementCapabilitiesSection } from '../../../src/features/movement/MovementCapabilitiesSection';
import { angleText, MovementReviewView } from '../../../src/features/movement/MovementReviewView';
import {
  assessmentFingerprint, badgeText, coreProportions, nativeProportions, reviewFromInput, reviewFromLiveSummary, reviewFromRecord, sampleClipFor, sampleInput,
} from '../../../src/features/movement/review';
import { toLiftSetInput } from '../../../src/native/movementVision';
import { analyzeLiftSet, EXERCISE_KINDS, POSE_COPY, findProhibitedClaims, withheldSentence, type ExerciseKind } from '../../../src/pose';
import { collectStrings } from '../../../src/pose/copy';
import { CLEAR_TEMPO, generateClip, MOVEMENTS, squatMovement } from '../../../src/pose/fixtures';
import { CLIP, SAVED_PROPORTIONS, calibrationFor, clipResult, emptySummary, fakeStore, liveRep, ports, record } from './harness';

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

describe('a set whose bottom the camera could not follow', () => {
  // A plate or a rack hides the leg in the lowest part of every rep of a deep squat.
  const clear = sampleInput('squat', null, null);
  const hips = clear.frames.map(f => f.joints.leftHip!.y), low = [...hips].sort((a, b) => a - b)[Math.floor(hips.length * 0.71)]!;
  const hidden = { ...clear, frames: clear.frames.map((f, i) => (hips[i]! > low ? { ...f, joints: Object.fromEntries(Object.entries(f.joints)
    .map(([joint, at]) => [joint, /Knee|Ankle/.test(joint) ? { ...at!, confidence: 0.1 } : at])) } : f)) } as typeof clear;

  test('names what was not seen instead of saying there is nothing to flag, and shows no depth numbers', () => {
    const seen = reviewFromInput(clear, { captureMode: 'post_clip' }), review = reviewFromInput(hidden, { captureMode: 'post_clip' });
    expect(seen.notSeen).toEqual([]);
    expect(seen.summary).toContain('Nothing to work on');
    expect(review.reps).toHaveLength(seen.reps.length);
    expect(review.issues).toEqual([]);
    expect(review.summary).not.toContain('Nothing to work on');
    expect(review.notSeen).toContain(`${POSE_COPY.labels.depth}: ${withheldSentence('joints_not_seen')}`);
    expect(review.scores).toMatchObject({ depth: null, rom: null });
    expect(review.reps.map(r => [r.thighAngleDeg, r.kneeAngleDeg])).toEqual(review.reps.map(() => [null, null]));
    const saved = record('unseen', review.saveInput!);
    expect(saved.summary.avgBottomThighAngleDeg).toBeNull();
    expect(reviewFromRecord(saved).notSeen).toHaveLength(1);
    expect(reviewFromRecord(record('seen', seen.saveInput!)).notSeen).toEqual([]);
  });

  test('a rep with nothing measured shows no times beside "Not measured", and stays out of the saved averages', () => {
    // The plates hide the hands for the whole deadlift set, and the shoulder for part of the second rep.
    const set = sampleInput('deadlift', null, null), clean = reviewFromInput({ ...set, bar: null }, { captureMode: 'post_clip' });
    const frames = set.frames.map(f => ({ ...f, joints: Object.fromEntries(Object.entries(f.joints).map(([joint, at]) =>
      [joint, /Wrist/.test(joint) || (/Shoulder/.test(joint) && f.t > 4.59 && f.t < 6.38) ? { ...at!, confidence: 0.1 } : at])) })) as typeof set.frames;
    const review = reviewFromInput({ ...set, bar: null, frames }, { captureMode: 'post_clip' });
    expect(review.reps.map(r => r.status === 'withheld')).toEqual([false, true, false, false, false]);
    expect(review.reps[1]).toEqual({ rep: 2, status: 'withheld', kneeAngleDeg: null, thighAngleDeg: null, elbowAngleDeg: null, torsoLeanDeg: null,
      eccentricS: null, pauseS: null, concentricS: null, driftPct: null, driftCm: null, velocityMps: null });
    const others = clean.reps.filter(r => r.rep !== 2).map(r => r.eccentricS!);
    expect(review.saveInput!.summary.avgEccentricSec).toBeCloseTo(others.reduce((a, b) => a + b) / others.length, 1);
  });

  test('has no overall score, says so, and is saved without one', async () => {
    const review = reviewFromInput(hidden, { captureMode: 'post_clip' });
    expect(review.scores).toMatchObject({ overall: null, depth: null, rom: null });
    expect(review.scores.tempo).not.toBeNull();
    expect(review.saveBlocked).toBeNull();
    const saved = record('partial', review.saveInput!);
    expect(saved.capability.overallScore).toBeNull();
    expect(badgeText(saved)).toBe(`Form check · ${saved.summary.repCount} reps`);
    for (const shown of [review, reviewFromRecord(saved)]) {
      await render(<MovementReviewView review={shown} store={null} />);
      expect(screen.getByTestId('movement-no-overall')).toBeTruthy();
      expect(screen.getByTestId('movement-scores-overall').props.accessibilityLabel).toBe(`${MC.scores.overall}: ${MC.notMeasured}`);
      await cleanup();
    }
    await render(<MovementReviewView review={reviewFromInput(clear, { captureMode: 'post_clip' })} store={null} />);
    expect(screen.queryByTestId('movement-no-overall')).toBeNull();
    await cleanup();
  });

  test('the screen lists it where the findings go', async () => {
    await render(<MovementReviewView review={reviewFromInput(hidden, { captureMode: 'post_clip' })} store={null} />);
    expect(screen.queryByText(MC.noIssues)).toBeNull();
    expect(screen.getByText(`${POSE_COPY.labels.depth}: ${withheldSentence('joints_not_seen')}`)).toBeTruthy();
    await cleanup();
  });
});

describe('a shallow set whose every bottom the camera lost', () => {
  const clip = generateClip(squatMovement({ thighAboveLevel: 25, bottomLean: 36 }), { fps: 30, reps: 3, bar: false, timing: CLEAR_TEMPO });
  const whole = { exercise: 'squat' as const, frames: clip.frames, rollDeg: 0 };
  const bottoms = analyzeLiftSet(whole).reps.map(r => r.measures.bottomT);
  const review = reviewFromInput({ ...whole, frames: clip.frames.map(f => (bottoms.some(t => Math.abs(f.t - t) < 0.2)
    ? { ...f, joints: Object.fromEntries(Object.entries(f.joints).filter(([joint]) => !/Hip|Knee/.test(joint))) } : f)) as typeof clip.frames },
  { captureMode: 'post_clip' });

  test('is called shallow without a grade, on the screen', async () => {
    await render(<MovementReviewView review={review} store={null} />);
    const issue = within(screen.getByTestId('movement-issue-depth'));
    expect(issue.getByText(MC.status.unsized)).toBeTruthy();
    expect([issue.queryByText(MC.status.warn), issue.queryByText(MC.status.issue)]).toEqual([null, null]);
    expect(issue.getByText(/All 3 reps stopped above parallel, but the camera missed the lowest point/i)).toBeTruthy();
    expect(review.reps.map(r => [r.thighAngleDeg, r.kneeAngleDeg, r.torsoLeanDeg])).toEqual(Array(3).fill([null, null, null]));
    await cleanup();
  });

  test('is saved as shallow with the missing size in its title, and no rep is saved with a grade it never got', () => {
    const saved = record('lost', review.saveInput!);
    expect(saved.capability.overallScore).toBeNull();
    expect(saved.critique.issues.find(i => i.code === 'depth')).toMatchObject({ title: 'Depth: how far wasn’t seen', reps: [1, 2, 3] });
    expect(saved.reps.filter(r => r.status === 'warn' || r.status === 'issue' || r.bottomThighAngleDeg !== null)).toEqual([]);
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
    const fp = assessmentFingerprint('engine:3|lift:overhead_press|view:side|bar:pose_proxy|proportions:body_scan|tempo:1.5-3', 450);
    expect(fp).toMatch(FINGERPRINT);
    expect(fp).toBe('v1.3.overhead_press.side.pose_proxy.body_scan.1.5-3.p450');
    expect(assessmentFingerprint('engine:3|lift:squat|view:side|bar:none|proportions:reference|tempo:none', null))
      .toBe('v1.3.squat.side.none.reference.none.p0');
  });
});

describe('other review sources', () => {
  test.each(['bench_press', 'overhead_press'] as const)('%s keeps measured elbow angles and their average after saving', async exercise => {
    const fresh = reviewFromInput(sampleInput(exercise, null, null), { captureMode: 'post_clip' });
    const angles = fresh.reps.map(rep => rep.elbowAngleDeg!);
    expect(angles.length).toBeGreaterThan(0);
    expect(angles.every(Number.isFinite)).toBe(true);
    const store = fakeStore().store;
    const saved = await store.saveMovementAssessment(fresh.saveInput!, 'angles');
    const reopened = reviewFromRecord(await store.getMovementAssessment(saved.id));
    expect(reopened.reps.map(rep => rep.elbowAngleDeg)).toEqual(angles.map(angle => Math.round(angle * 10) / 10));
    expect(reopened.savedRecord!.summary.avgBottomElbowAngleDeg).toBeCloseTo(angles.reduce((a, b) => a + b) / angles.length, 1);
    await render(<MovementReviewView review={reopened} store={store} />);
    const angle = angleText(fresh.reps[0]!, 'press');
    expect(within(screen.getByTestId('movement-row-1')).getByText(angle)).toBeTruthy();
    expect(screen.getByTestId('movement-readout').props.accessibilityLabel).toContain(angle);
    await cleanup();
  });

  test('a filmed set keeps its full count and shows how many rows are available before and after reopening', async () => {
    const clip = generateClip(MOVEMENTS.squat, { reps: 53, fps: 15, timing: CLEAR_TEMPO });
    const fresh = reviewFromInput({ exercise: 'squat', frames: clip.frames, bar: clip.bar ?? null, rollDeg: 0,
      protocol: { mode: 'offline', view: 'side', nominalFps: 15 } }, { captureMode: 'post_clip' });
    expect(fresh.reps).toHaveLength(53);
    const input = fresh.saveInput!;
    expect(input.summary).toMatchObject({ repCount: 50, totalRepCount: 53 });
    expect(input.reps.map(r => r.repIndex)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(input.barPathSummary!.every(point => point.repIndex <= 50)).toBe(true);
    const saved = record('long', input), reopened = reviewFromRecord(saved);
    expect(reopened.reps).toHaveLength(50);
    expect(reopened.summary).toBe('53 reps');
    expect(badgeText(saved)).toContain('53 reps');
    for (const review of [fresh, reopened]) {
      await render(<MovementReviewView review={review} store={null} />);
      expect(screen.getByText('Showing the first 50 of 53')).toBeTruthy();
      expect(screen.getByTestId('movement-row-50')).toBeTruthy();
      expect(screen.queryByTestId('movement-row-51')).toBeNull();
      await cleanup();
    }
  });

  test('a saved clip is redrawn in the shape it was filmed in, and one saved before shapes were kept stays upright', () => {
    for (const [exercise, shape] of [['bench_press', 16 / 9], ['squat', 9 / 16]] as const) {
      const fresh = reviewFromInput(toLiftSetInput(clipResult(CLIP, exercise, true) as never, null), { captureMode: 'post_clip' });
      expect(fresh.replay!.aspectRatio).toBeCloseTo(shape, 3);
      expect(reviewFromRecord(record('shape-1', fresh.saveInput!)).replay!.aspectRatio).toBeCloseTo(shape, 3);
      const { aspectRatio, ...captureProtocol } = fresh.saveInput!.captureProtocol;
      expect(aspectRatio).toBeCloseTo(shape, 3);
      expect(reviewFromRecord(record('shape-2', { ...fresh.saveInput!, captureProtocol })).replay!.aspectRatio).toBe(9 / 16);
    }
  });

  test('a saved record reads back with its derived bar path and no skeleton', () => {
    const input = toLiftSetInput(clipResult(CLIP, 'squat', true) as never, null);
    const saved = record('a3', reviewFromInput(input, { captureMode: 'live' }).saveInput!);
    const review = reviewFromRecord(saved);
    expect(review).toMatchObject({ source: 'saved', savedId: 'a3', captureMode: 'live', saveInput: null });
    expect(review.replay?.frames).toHaveLength(0);
    expect(review.replay?.paths.length).toBeGreaterThan(0);
    expect(review.reps).toHaveLength(saved.summary.repCount);
  });

  test('a clip with no reps abstains and cannot be saved', () => {
    const still = sampleInput('squat', null, null);
    const review = reviewFromInput({ ...still, frames: still.frames.slice(0, 10), bar: null }, { captureMode: 'post_clip' });
    expect(review.status).toBe('abstained');
    expect(review.saveInput).toBeNull();
    expect(review.saveBlocked).toBe(MC.saveAbstained);
  });
});

/** Every key anywhere in a payload, to prove no media or landmark field can ride along. */
const allKeys = (value: unknown, out: string[] = []): string[] => {
  if (Array.isArray(value)) value.forEach(item => allKeys(item, out));
  else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) { out.push(key); allKeys(item, out); }
  return out;
};
const MEDIA_KEY = /video|clip|uri|image|photo|frames|landmark|joint|pose|thumbnail|recording|replay/i;
const liveOnly = (exercise: ExerciseKind, calibration: unknown, reps: unknown[], overrides: Record<string, unknown> = {}) =>
  ({ ...emptySummary(exercise, calibration, reps), ...overrides }) as never;

describe('a live set with no replay recording', () => {
  const uncalibrated = calibrationFor(null, false);
  const two = [liveRep(0), liveRep(1, { reachedTargetZone: false, minThighDeg: 12 })];

  test('only measured presses keep elbow angles and exactly 50 reps need no disclosure', async () => {
    const reps = Array.from({ length: 50 }, (_, i) => liveRep(i, { minElbowDeg: i === 0 ? null : 84 }));
    for (const exercise of ['squat', 'deadlift', 'bench_press'] as const) {
      const input = reviewFromLiveSummary(liveOnly(exercise, uncalibrated, reps), { proportionAdjusted: false }).saveInput!;
      const saved = record('exact', input);
      expect(input.summary.repCount).toBe(50);
      expect(input.summary).not.toHaveProperty('totalRepCount');
      expect(input.reps[0]).not.toHaveProperty('bottomElbowAngleDeg');
      if (exercise === 'bench_press') {
        expect(saved.summary.avgBottomElbowAngleDeg).toBe(84);
        expect(reviewFromRecord(saved).reps[0]!.elbowAngleDeg).toBeNull();
        await render(<MovementReviewView review={reviewFromRecord(saved)} store={null} />);
        expect(screen.queryByText(/Showing the first/)).toBeNull();
        await cleanup();
      } else {
        expect(input.summary).not.toHaveProperty('avgBottomElbowAngleDeg');
        expect(input.reps.some(r => 'bottomElbowAngleDeg' in r)).toBe(false);
        expect(reviewFromRecord(saved).reps.every(r => r.elbowAngleDeg === null)).toBe(true);
      }
    }
  });

  test('with completed reps it saves directly as a live assessment: derived numbers only, nothing from the camera', () => {
    const review = reviewFromLiveSummary(liveOnly('squat', uncalibrated, two), {
      proportionAdjusted: true, link, bodyScanId: SAVED_PROPORTIONS.scanId, exerciseLabel: 'Back squat',
    });
    expect(review).toMatchObject({ source: 'live_summary', captureMode: 'live', status: 'reviewed', sample: false, saveBlocked: null, replay: null });
    const input = review.saveInput!;
    expect(input).toMatchObject({ schemaVersion: 1, exerciseKind: 'squat', exerciseLabel: 'Back squat', captureMode: 'live', ...link,
      bodyScanId: SAVED_PROPORTIONS.scanId, barPathSummary: [] });
    expect(input.summary.repCount).toBe(2);
    expect(input.summary.validFrameRatio).toBe(1);
    expect(input.captureProtocol).toMatchObject({ cameraView: 'side', trackerMode: 'pose_only', plateCalibrated: false, plateDiameterMm: null });
    expect(input.captureProtocol.protocolFingerprint).toMatch(FINGERPRINT);
    expect(input.captureProtocol.protocolFingerprint).toBe('v1.4-live.squat.side.none.body_scan.2-3.p0');
    expect(input.reps.map(r => [r.repIndex, r.status])).toEqual([[1, 'pass'], [2, 'warn']]);
    expect(input.critique.issues).toEqual([expect.objectContaining({ code: 'target_zone', severity: 'medium', reps: [2] })]);
    expect(input.critique.strengths.length).toBeGreaterThan(0);
    for (const key of ['overallScore', 'depthConsistency', 'tempoControl', 'romScore'] as const) {
      expect(input.capability[key]).toBeGreaterThanOrEqual(0);
      expect(input.capability[key]).toBeLessThanOrEqual(100);
    }
    // No bar path was tracked in the live count, so none is invented.
    expect(input.capability.barPathEfficiency).toBeNull();
    expect(allKeys(input).filter(key => MEDIA_KEY.test(key))).toEqual([]);
    // The real API decoder accepts exactly this payload.
    expect(record('live-1', input)).toMatchObject({ id: 'live-1', captureMode: 'live' });
  });

  test('an unconfirmed plate withholds centimetres and metres per second everywhere, even if the tracker reported them', () => {
    const forged = [liveRep(0, { barDriftMaxM: 0.04, meanConcentricVelocityMps: 0.55, rangeOfMotionM: 0.5 }),
      liveRep(1, { barDriftMaxM: 0.05, meanConcentricVelocityMps: 0.5 })];
    for (const calibration of [uncalibrated, { ...calibrationFor(sampleClipFor('squat'), true), pixelsPerMeter: null }]) {
      const review = reviewFromLiveSummary(liveOnly('squat', calibration, forged, { maxBarDriftM: 0.05, meanConcentricVelocityMps: 0.52, velocityLossFraction: 0.1 }),
        { proportionAdjusted: false });
      const input = review.saveInput!;
      expect(review.calibration).toEqual({ calibrated: false, plateDiameterMm: null });
      expect(input.captureProtocol).toMatchObject({ plateCalibrated: false, plateDiameterMm: null });
      expect(input.summary).toMatchObject({ maxHorizontalDriftCm: null, meanConcentricVelocityMs: null, velocityLossPct: null });
      expect(input.reps.every(r => r.horizontalDriftCm === null && r.meanVelocityMs === null)).toBe(true);
      expect(review.reps.every(r => r.driftCm === null && r.velocityMps === null)).toBe(true);
      expect(input.captureProtocol.protocolFingerprint.endsWith('.p0')).toBe(true);
      expect(review.notes).toContain(POSE_COPY.review.speedWithheld);
      expect(record('live-uncalibrated', input).captureProtocol.plateCalibrated).toBe(false);
    }
  });

  test('a confirmed plate keeps its physical units, and the cohort fingerprint carries the plate', () => {
    const calibration = calibrationFor(sampleClipFor('squat'), true);
    const reps = [liveRep(0, { barDriftMaxM: 0.04, meanConcentricVelocityMps: 0.55 }), liveRep(1, { barDriftMaxM: 0.06, meanConcentricVelocityMps: 0.5 })];
    const review = reviewFromLiveSummary(liveOnly('squat', calibration, reps, { velocityLossFraction: 0.09 }), { proportionAdjusted: false });
    const input = review.saveInput!;
    expect(input.captureProtocol).toMatchObject({ plateCalibrated: true, plateDiameterMm: 450, trackerMode: 'pose_and_plate' });
    expect(input.captureProtocol.protocolFingerprint).toBe('v1.4-live.squat.side.none.reference.2-3.p450');
    expect(input.summary).toMatchObject({ maxHorizontalDriftCm: 6, meanConcentricVelocityMs: 0.53, velocityLossPct: 9 });
    expect(input.reps.map(r => [r.horizontalDriftCm, r.meanVelocityMs])).toEqual([[4, 0.55], [6, 0.5]]);
    expect(record('live-calibrated', input).captureProtocol.plateDiameterMm).toBe(450);
  });

  test('a live set missing a part has no overall score and can still be saved', () => {
    const review = reviewFromLiveSummary(liveOnly('squat', uncalibrated, [liveRep(0), liveRep(1, { maxHipDeg: null })]), { proportionAdjusted: false });
    expect(review.scores).toMatchObject({ overall: null, rom: null });
    expect(review.scores.depth).not.toBeNull();
    expect(record('live-partial', review.saveInput!).capability.overallScore).toBeNull();
  });

  test('no completed rep, or too little of the person seen, abstains and cannot be saved', () => {
    const none = reviewFromLiveSummary(liveOnly('squat', uncalibrated, []), { proportionAdjusted: false });
    expect(none).toMatchObject({ status: 'abstained', saveInput: null, saveBlocked: MC.saveAbstained, reps: [], summary: POSE_COPY.withheld.no_reps });
    const unseen = reviewFromLiveSummary(liveOnly('squat', uncalibrated, two, { framesEvaluated: 300, framesWithPose: 120 }), { proportionAdjusted: false });
    expect(unseen).toMatchObject({ status: 'abstained', saveInput: null, saveBlocked: MC.saveAbstained, reps: [], scores: { overall: null } });
    expect(unseen.summary).toBe(withheldSentence('joints_not_seen'));
    const blind = reviewFromLiveSummary(liveOnly('squat', uncalibrated, two, { framesEvaluated: 0, framesWithPose: 0 }), { proportionAdjusted: false });
    expect(blind).toMatchObject({ status: 'abstained', saveInput: null });
    // Reps the tracker barely saw can't be graded, so there is nothing honest to score or save.
    const faint = reviewFromLiveSummary(liveOnly('squat', uncalibrated, [liveRep(0, { meanPoseConfidence: 0.2 })]), { proportionAdjusted: false });
    expect(faint).toMatchObject({ status: 'abstained', saveInput: null, saveBlocked: MC.saveAbstained, scores: { overall: null } });
    // One faint rep among good ones leaves the set-wide scores unmeasured, so there is nothing honest to save either.
    const mixed = reviewFromLiveSummary(liveOnly('squat', uncalibrated, [liveRep(0), liveRep(1, { meanPoseConfidence: 0.2 })]), { proportionAdjusted: false });
    expect(mixed).toMatchObject({ status: 'reviewed', saveInput: null, saveBlocked: MC.saveAbstained, scores: { overall: null } });
    expect(mixed.reps.map(r => r.status)).toEqual(['pass', 'withheld']);
    expect(mixed.summary).not.toContain('Nothing to work on');
    expect(mixed.notSeen).toContain(`${MC.targetDepth}: ${withheldSentence('joints_not_seen')}`);
    // A rep marked as not measured shows no angle or time beside it.
    expect(mixed.reps[1]).toMatchObject({ kneeAngleDeg: null, thighAngleDeg: null, torsoLeanDeg: null, eccentricS: null, concentricS: null });
    expect(mixed.reps[0]).toMatchObject({ kneeAngleDeg: 72, thighAngleDeg: -12, eccentricS: 2.5 });
  });

  test('is deterministic and covers every lift with a payload the API accepts', () => {
    for (const exercise of EXERCISE_KINDS) {
      const summary = liveOnly(exercise, uncalibrated, [liveRep(0, { minElbowDeg: 80, maxElbowDeg: 175 }), liveRep(1, { eccentricSec: 0.8, maxHipDeg: 150, minElbowDeg: 90, maxElbowDeg: 150 })]);
      const a = reviewFromLiveSummary(summary, { proportionAdjusted: false, link });
      const b = reviewFromLiveSummary(summary, { proportionAdjusted: false, link });
      expect(a).toEqual(b);
      expect(a.status).toBe('reviewed');
      expect(record(`live-${exercise.replace(/_/g, '-')}`, a.saveInput!).exerciseKind).toBe(exercise);
      for (const text of [a.summary, ...a.strengths, ...a.issues.flatMap(i => [i.title, i.cue, i.seen ?? '', i.note ?? '']), ...a.notes]) {
        expect([text, findProhibitedClaims(text)]).toEqual([text, []]);
      }
    }
  });

  test('a fast lowering and a short lockout show up as graded issues with cues', () => {
    const review = reviewFromLiveSummary(liveOnly('squat', uncalibrated, [liveRep(0, { eccentricSec: 0.7, maxHipDeg: 140 }), liveRep(1)]), { proportionAdjusted: false });
    expect(review.issues.map(i => [i.code, i.severity, i.reps])).toEqual([['eccentric_tempo', 'issue', [1]], ['lockout', 'issue', [1]]]);
    expect(review.reps.map(r => r.status)).toEqual(['issue', 'pass']);
    expect(review.issues.every(i => i.cue.length > 0)).toBe(true);
    expect(review.saveInput!.critique.issues.map(i => i.severity)).toEqual(['high', 'high']);
  });
});

test('a thigh that rounds to level has no minus sign', () => {
  const rep = (thighAngleDeg: number) => ({ thighAngleDeg }) as Parameters<typeof angleText>[0];
  expect([-0.3, 0.3, -4.6].map(degrees => angleText(rep(degrees), 'squat'))).toEqual(['0° thigh', '0° thigh', '−5° thigh']);
});

test('a change from baseline too small to round to a point has no sign', () => {
  expect([0.33, -0.33, 0, 1.6, -4].map(MC.vsBaseline)).toEqual(['±0 vs baseline', '±0 vs baseline', '±0 vs baseline', '+2 vs baseline', '−4 vs baseline']);
});

test('fifty newer checks of another lift do not hide this lift’s range score or its recent checks', async () => {
  const review = reviewFromInput(toLiftSetInput(clipResult(CLIP, 'squat', false) as never, null), { captureMode: 'post_clip' });
  const squat = record('a-1', review.saveInput!, '2026-12-15T09:30:00.000Z');
  const others = Array.from({ length: 50 }, (_, i) => ({ ...squat, id: `b-${i}`, createdAt: `2026-12-16T09:00:${String(i).padStart(2, '0')}.000Z`,
    exerciseKind: 'bench_press' as const }));
  const trend = { status: 'insufficient_history', sampleCount: 1, latest: 80, baseline: null, deltaFromBaseline: null, recentDelta: null, direction: null, assessment: null };
  const capabilities = decodeMovementCapabilities({
    schema: 'form.movement-capabilities/v1', generatedAt: '2026-12-16T12:00:00.000Z', window: { assessmentCount: 51, limit: 200, truncated: false },
    exercises: [{ exerciseKind: 'squat', assessmentCount: 1, latestAt: squat.createdAt,
      comparability: { status: 'single_protocol', currentProtocolFingerprint: 'p1', comparableAssessmentCount: 1, excludedAssessmentCount: 0 },
      cohorts: [{ protocolFingerprint: 'p1', isCurrent: true, cameraView: 'side', trackerMode: 'pose_only', plateCalibrated: false, plateDiameterMm: null,
        fps: 30, assessmentCount: 1, captureModes: { post_clip: 1, live: 0 }, firstAt: squat.createdAt, lastAt: squat.createdAt, latestAssessmentId: 'a-1',
        metrics: Object.fromEntries(['overallScore', 'depthConsistency', 'tempoControl', 'barPathEfficiency', 'avgEccentricSec', 'maxHorizontalDriftPct']
          .map(name => [name, trend])),
        velocity: { status: 'uncalibrated', sampleCount: 0 },
        faults: { counts: { recurring: 0, resolved: 0, new: 0 }, recurring: [], resolved: [], new: [] } }] }],
  });
  const { store } = fakeStore([squat, ...others], capabilities);
  // The server answers with the newest first and never more than the limit.
  const all = store.listMovementAssessments.getMockImplementation()!;
  store.listMovementAssessments.mockImplementation(async filters => ({ items: [...(await all(filters)).items]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, (filters as { limit?: number } | undefined)?.limit ?? 50) }));
  await render(<MovementCapabilitiesSection ports={ports({ assessments: store })} />);
  await act(async () => {});
  expect(screen.getByTestId('movement-recent-a-1')).toBeTruthy();
  expect(within(screen.getByTestId('movement-capability-squat-scores-rom')).getByText(String(squat.capability.romScore))).toBeTruthy();
  expect(screen.getByTestId('movement-capability-squat-overall').props.children).toBe('80');
  await cleanup();

  // The newest check has no overall score: the last one that did isn't shown in its place.
  const unscored = fakeStore([{ ...squat, capability: { ...squat.capability, overallScore: null } }], capabilities);
  await render(<MovementCapabilitiesSection ports={ports({ assessments: unscored.store })} />);
  await act(async () => {});
  expect(screen.getByTestId('movement-capability-squat-overall').props.children).toBe('—');
  expect(screen.getByTestId('movement-capability-squat-delta').props.children).toBe(MC.noOverallLast);
  await cleanup();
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
