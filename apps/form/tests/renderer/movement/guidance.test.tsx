import { expect, test } from '@jest/globals';
import type { AdaptiveHold, AdaptiveRequest, Symptom } from '../../../../../services/api/src/planning/adaptive/contracts';
import { localStop, type Warning } from '../../../src/features/adaptive/safety';
import { snapshot } from '../../../src/features/movement/guidance/snapshot';
import { guidanceStop, strongestStop } from '../../../src/features/movement/guidance/safety';
import { emptyBaseline, emptyResult, readBaseline, WARNING_CHOICES } from '../../../src/features/baseline/model';
import {
  GUIDANCE_PREREQUISITES, GUIDANCE_RETEST, GUIDANCE_RULES, GUIDANCE_RULE_VERSION, type GuidanceRule,
} from '../../../src/features/movement/guidance/catalogue';
import {
  consider, createMovementGuidance, suggest, type GuidanceFinding, type MovementGuidanceContext, type MovementGuidanceReview,
} from '../../../src/features/movement/guidance/guidance';
import { MovementVisionBridge } from '../../../src/native/movementVision';
import { filmFindings, issueFilmCalibration, readFilmSamples } from '../../../src/features/movement/guidance/filmFindings';
import { analyzeAngleEvidence } from '../../../src/pose/angleEvidence';
import { readRepBarEvidence } from '../../../src/pose/barEvidence';
import { collectStrings, findProhibitedClaims } from '../../../src/pose/copy';
import { checkFilming } from '../../../src/pose/filming';
import { generateClip, hingeMovement, MOVEMENTS, type Movement } from '../../../src/pose/fixtures';
import type { Film, FilmFinding, Observation, PreviewPoseEvent, Reason, RetestOutcome } from '../../../src/pose/movementAssessment';
import { movementRecognitionEnabled, recognize } from '../../../src/pose/recognition';
import type { ExerciseKind } from '../../../src/pose/types';
import { MIN_TRACKED_FRAME_SHARE } from '../../../src/pose/thresholds';
import { CLIP, fakeNative } from './harness';

// Invented reviewed rule. No production rule is made eligible by these fixtures.
const rule: GuidanceRule = {
  exercise: 'squat', pattern: 'squat', variantId: 'fixture-squat', status: 'reviewed',
  signals: [{ key: 'heel', rows: ['H+', 'H−'] }], probe: { factor: 'raised_heels', result: 'depth', from: 'flat', to: 'raised' },
  evidenceIds: ['doi:10.0000/fictional-test-only'],
  question: 'Does a different foot support change the movement?',
  alternatives: ['You might shift your balance.', 'You might choose a different depth.'],
  check: {
    protocolId: 'fixture-comparison', instructions: 'Try the other foot support.', keepConstant: ['load', 'stance'],
    supports: 'More depth gives you another setup to try.', weakens: 'Similar depth leaves the choice open.',
    stopRuleId: 'existing-stop',
  },
  practice: { exerciseId: 'fixture-squat', setup: 'Raised support', cue: 'Repeat the comparison setup.', equipment: ['wedge'] },
  easier: {
    exerciseId: 'fixture-easier', setupId: 'easier', setup: 'Shorter range', cue: 'Use the shorter range.', equipment: ['bench'],
    demand: 'lower',
  },
};

const checkIn = (value: Symptom = 'none'): AdaptiveRequest => ({
  planId: 'fixture-plan', expectedRevision: 1,
  turns: [
    { id: 'turn', at: '2026-01-01T12:00:00.000Z', source: 'user', facts: [{ id: 'answer', kind: 'symptoms', value }] },
  ],
});

const reviewToken = Symbol();
const comparison: MovementGuidanceReview['comparisons'][number] = {
  reviewToken, protocolId: rule.check.protocolId, factor: 'raised_heels', registeredAtMs: 110,
  original: { id: 'original', fixedConditionsId: 'fixed', changedFactorValue: 'flat' },
  trial: { id: 'trial', fixedConditionsId: 'fixed', changedFactorValue: 'raised' },
  start: { observedAtMs: 100, applicability: 'applicable' },
  rows: [...GUIDANCE_PREREQUISITES, 'H+', 'H−', 'D', 'G'],
};

const confirmation = {
  reviewToken, status: 'confirmed', source: 'person', exercise: 'squat', variantId: rule.variantId, reviewGeneration: 1, confirmedAtMs: 105,
} as const satisfies MovementGuidanceReview['confirmation'];

const retestResult = (outcome: RetestOutcome) => ({ ...film({ kind: 'retest', outcome }), observedAtMs: 130 });
const retest: NonNullable<MovementGuidanceReview['retest']> = {
  reviewToken, protocolId: GUIDANCE_RETEST.protocolId, comparisonProtocolId: rule.check.protocolId, fixedConditionsId: 'fixed',
  originalAtMs: 100, trialAtMs: 120, rested: true, result: retestResult('supports_comparison'),
};
const review: MovementGuidanceReview = {
  reviewToken, generation: 1, openedAtMs: 10, purposeId: 'fixture-purpose', variantId: rule.variantId,
  side: 'left', view: 'side', confirmedHeelAtMs: 100,
  recognition: { reviewToken, status: 'identified', exercise: 'squat', pattern: 'squat', confidence: 'high', patternConfidence: 'high' },
  confirmation,
  release: {
    ruleVersion: GUIDANCE_RULE_VERSION, expiresAtMs: 2_000_000, readerVersion: 'fixture-reader', basis: 'fixture-reference',
    fitVersion: 'fixture-fit', retestProtocolIds: [GUIDANCE_RETEST.protocolId],
  },
  comparisons: [comparison],
  followUp: {
    reviewToken, protocolId: rule.check.protocolId, originalAtMs: 100, trialAtMs: 120, rested: true, independentlyReviewedDepth: true,
  },
  retest,
};
const eligibility: NonNullable<MovementGuidanceContext['eligibility']> = {
  reviewToken, status: 'eligible', goalId: 'goal', checkedAtMs: 135, changedAtMs: 20, reviewGeneration: 1,
  equipmentIds: ['bar', 'wedge', 'bench'], exclusions: [],
  permitted: [
    { exerciseId: rule.variantId, setupId: 'original', goalId: 'goal', equipmentIds: ['bar'] },
    { exerciseId: rule.variantId, setupId: 'trial', goalId: 'goal', equipmentIds: ['bar', 'wedge'] },
    { exerciseId: rule.easier.exerciseId, setupId: 'easier', goalId: 'goal', equipmentIds: ['bench'], easierThanSetupId: 'trial' },
  ],
};
const safetyInput: NonNullable<MovementGuidanceContext['safetyInput']> = {
  reviewToken, help: 'clear', attempt: 'complete', hold: null, checkIn: checkIn(), changedAtMs: 20,
  checkedAtMs: 135, reviewGeneration: 1,
};
const context: MovementGuidanceContext = {
  exercise: 'squat', variantId: rule.variantId, setupId: 'original', nowMs: 135, reviewGeneration: 1,
  goalId: 'goal', ruleVersion: GUIDANCE_RULE_VERSION, demand: null,
  safety: 'eligible_for_review', safetyInput, eligibility, review, movementRecognitionEnabled: true, movementGuidanceEnabled: true,
};

function film<T extends Observation>(observation: T, isTrial = false): GuidanceFinding<T> {
  const clipToken = Symbol();
  return {
    reviewToken, clipToken,
    filming: {
      reviewToken, clipToken, side: 'left', view: 'side',
      status: 'ready', confidence: 'high', measurements: [
        { target: 'heel', status: 'framed', confidence: 'high' },
        { target: 'trunkThighBendDeg', status: 'framed', confidence: 'high' },
      ],
    },
    kind: 'film_finding', version: 1, readerVersion: 'fixture-reader', observedAtMs: isTrial ? 120 : 100, expiresAtMs: 1000,
    applicability: {
      exercise: 'squat', variantId: rule.variantId, view: 'side', side: 'left', purposeId: 'fixture-purpose',
      reviewGeneration: 1, setupId: isTrial ? 'trial' : 'original',
    },
    finding: { status: 'observed', observation, rep: 0, basis: 'fixture-reference', confidence: 'high', view: 'side', side: 'left' },
  };
}

const original = film({ kind: 'heel', lifted: true, onsetDeg: { low: 19, value: 20, high: 21 } });
const trial = film({ kind: 'comparison', change: 'raised_heels', deeper: true }, true);
const engine = createMovementGuidance([rule]);
const considerContext = {
  ...context, nowMs: 110, safetyInput: { ...safetyInput, checkedAtMs: 110 }, eligibility: { ...eligibility, checkedAtMs: 110 },
  review: { ...review, followUp: undefined, retest: undefined },
};
const limit = engine.consider([original], considerContext);

test('refuses an unproved gate when person confirmation is missing', () => {
  const missing = { ...review, confirmation: undefined } as unknown as MovementGuidanceReview;
  expectBothWithheld({ review: missing }, 'movement_unconfirmed');
});

test('refuses an unproved gate when the support is changed in reverse', () => {
  const reversed: typeof comparison = {
    ...comparison,
    original: { ...comparison.original, changedFactorValue: 'raised' },
    trial: { ...comparison.trial, changedFactorValue: 'flat' },
  };
  expectBothWithheld({ review: { ...review, comparisons: [reversed] } }, 'comparison_wrong_direction');
});

test('refuses an unproved gate when the retest outcome is missing', () => {
  expect(engine.suggest(limit, trial, { ...context, review: { ...review, retest: undefined } }))
    .toMatchObject({ status: 'withheld', reason: 'retest_missing' });
});

test('refuses an unproved gate when safety and eligibility are carried into a later decision', () => {
  expectBothWithheld({ nowMs: context.nowMs + 1 }, 'stale_review');
});

test.each<[string, MovementGuidanceReview['confirmation'], Reason]>([
  ['unknown', { status: 'unknown' }, 'movement_unconfirmed'],
  ['unconfirmed', { status: 'unconfirmed' }, 'movement_unconfirmed'],
  ['untimed', { ...confirmation, confirmedAtMs: NaN }, 'movement_unconfirmed'],
  ['expired', { ...confirmation, confirmedAtMs: 9 }, 'stale_review'],
  ['future', { ...confirmation, confirmedAtMs: 136 }, 'stale_review'],
  ['prior generation', { ...confirmation, reviewGeneration: 0 }, 'stale_review'],
  ['different exercise', { ...confirmation, exercise: 'hack_squat' }, 'not_comparable'],
  ['different variant', { ...confirmation, variantId: 'other-variant' }, 'not_comparable'],
])('withholds both calls for %s confirmation', (_label, value, reason) => {
  expectBothWithheld({ review: { ...review, confirmation: value } }, reason);
});

test('a person-confirmed label cannot replace recognition', () => {
  for (const recognition of [
    { status: 'not_sure', confidence: 'low', reason: 'ambiguous' },
    { status: 'pattern_only', confidence: 'high', pattern: 'squat', reason: 'ambiguous' },
    { ...review.recognition, status: 'identified', exercise: 'hack_squat', confidence: 'high',
      pattern: 'squat', patternConfidence: 'high' },
  ] as const) expectBothWithheld({ review: { ...review, recognition } }, 'insufficient_evidence');
  expectBothWithheld({ movementRecognitionEnabled: false }, 'disabled');
});

test('fresh safety and eligibility checks are each required at the decision time', () => {
  const next = { nowMs: 136 };
  expectBothWithheld({ ...next, eligibility: { ...eligibility, checkedAtMs: 136 } }, 'stale_review');
  expectBothWithheld({ ...next, safetyInput: { ...safetyInput, checkedAtMs: 136 } }, 'stale_review');
  expectBothWithheld({ safetyInput: { ...safetyInput, checkedAtMs: NaN } }, 'safety_unverified');
  expectBothWithheld({ safetyInput: { ...safetyInput, hold: undefined } as unknown as typeof safetyInput }, 'safety_hold');
  expectBothWithheld({ safetyInput: { ...safetyInput, reviewGeneration: 0 } }, 'not_comparable');
  expectBothWithheld({ safetyInput: { ...safetyInput, checkedAtMs: 136 } }, 'stale_review');
  expectBothWithheld({ eligibility: undefined }, 'eligibility_unknown');
  expectBothWithheld({ eligibility: { ...eligibility, status: 'unknown' } }, 'eligibility_unknown');
  expectBothWithheld({ eligibility: { ...eligibility, status: 'ineligible' } }, 'ineligible');
  expectBothWithheld({ eligibility: { ...eligibility, status: 'needs_clinician_decision' } }, 'needs_clinician_decision');
  expectBothWithheld({ eligibility: { ...eligibility, reviewGeneration: 0 } }, 'not_comparable');
  expectBothWithheld({ eligibility: { ...eligibility, goalId: 'conflicting-goal' } }, 'not_comparable');
  expectBothWithheld({ eligibility: { ...eligibility, permitted: [...eligibility.permitted, eligibility.permitted[0]!] } }, 'ambiguous');
});

test('later safety or eligibility changes invalidate a previously offered comparison', () => {
  const updatedSafety = { ...safetyInput, changedAtMs: 115 };
  expect(engine.suggest(limit, trial, { ...context, safetyInput: updatedSafety })).toMatchObject({ status: 'withheld' });
  expect(engine.suggest(limit, trial, { ...context, eligibility: { ...eligibility, changedAtMs: 115 } }))
    .toMatchObject({ status: 'withheld', reason: 'not_comparable' });
  const laterLimit = engine.consider([original], context);
  const earlierDecision = { ...context, nowMs: 131, safetyInput: { ...safetyInput, checkedAtMs: 131 },
    eligibility: { ...eligibility, checkedAtMs: 131 } };
  expect(engine.suggest(laterLimit, trial, earlierDecision)).toMatchObject({ status: 'withheld', reason: 'stale_review' });
});

test('an existing emergency wins even when both decision checks are stale', () => {
  const current = { ...context, nowMs: 136, safetyInput: { ...safetyInput, checkIn: checkIn('chest_pain_or_pressure') } };
  const outcome = { status: 'withheld', reason: 'safety_hold', stop: { status: 'local', ...localStop(new Set(['chest_pain_or_pressure'])) } };
  expect(engine.consider([original], current)).toMatchObject(outcome);
  expect(engine.suggest(limit, trial, current)).toMatchObject(outcome);
});

test.each<[string, typeof comparison, Reason]>([
  ['absent setting', { ...comparison, trial: { id: 'trial', fixedConditionsId: 'fixed' } as typeof comparison.trial }, 'comparison_direction_unknown'],
  ['unknown setting', { ...comparison, trial: { ...comparison.trial, changedFactorValue: 'unknown' } }, 'comparison_direction_unknown'],
  ['same setting', { ...comparison, trial: { ...comparison.trial, changedFactorValue: 'flat' } }, 'comparison_wrong_direction'],
  ['prior registration', { ...comparison, registeredAtMs: 9 }, 'stale_review'],
  ['conflicting factor', { ...comparison, factor: 'holding_on' }, 'not_comparable'],
  ['absent start assessment', { ...comparison, start: undefined } as unknown as typeof comparison, 'insufficient_evidence'],
  ['unknown start applicability', { ...comparison, start: { ...comparison.start, applicability: 'unknown' } }, 'insufficient_evidence'],
  ['start awaiting clinician input', { ...comparison, start: { ...comparison.start, applicability: 'needs_clinician_decision' } }, 'needs_clinician_decision'],
  ['different starting observation', { ...comparison, start: { ...comparison.start, observedAtMs: 90 } }, 'not_comparable'],
])('withholds a comparison with %s', (_label, value, reason) => {
  expectBothWithheld({ review: { ...review, comparisons: [value] } }, reason);
});

test('the easier demand needs rule approval and fresh permission for the exact relationship', () => {
  const pending = createMovementGuidance([{ ...rule, easier: { ...rule.easier, demand: 'needs_clinician_decision' } }]);
  const pendingLimit = pending.consider([original], considerContext);
  expect(pendingLimit.status).toBe('possible');
  expect(pending.suggest(pendingLimit, trial, context)).toMatchObject({ status: 'withheld', reason: 'needs_clinician_decision' });

  const missing = createMovementGuidance([{ ...rule, easier: { ...rule.easier, demand: undefined } as unknown as GuidanceRule['easier'] }]);
  const missingLimit = missing.consider([original], considerContext);
  expect(missingLimit.status).toBe('possible');
  expect(missing.suggest(missingLimit, trial, context)).toMatchObject({ status: 'withheld', reason: 'insufficient_evidence' });

  const sameSetup = createMovementGuidance([{ ...rule, easier: { ...rule.easier, setupId: comparison.trial.id } }]);
  const sameSetupLimit = sameSetup.consider([original], considerContext);
  expect(sameSetupLimit.status).toBe('possible');
  expect(sameSetup.suggest(sameSetupLimit, trial, context)).toMatchObject({ status: 'withheld', reason: 'not_comparable' });

  const options = eligibility.permitted.map(option => option.setupId === rule.easier.setupId
    ? { ...option, easierThanSetupId: 'something-else' } : option);
  expect(engine.suggest(limit, trial, { ...context, eligibility: { ...eligibility, permitted: options } }))
    .toMatchObject({ status: 'withheld', reason: 'not_comparable' });
});

test.each<[RetestOutcome, Reason]>([
  ['unchanged', 'retest_unchanged'], ['worse', 'retest_worse'], ['unclear', 'retest_unclear'],
  ['unknown', 'retest_unknown'], ['needs_clinician_decision', 'needs_clinician_decision'],
])('a retest classified as %s withholds with its own reason', (outcome, reason) => {
  const current = { ...context, review: { ...review, retest: { ...retest, result: retestResult(outcome) } } };
  expect(engine.suggest(limit, trial, current)).toMatchObject({ status: 'withheld', reason });
});

test('the recorded retest must match the reviewed pair, original setup and current evidence', () => {
  const apply = (patch: Partial<typeof retest>, reason: Reason) => {
    const current = { ...context, review: { ...review, retest: { ...retest, ...patch } } };
    expect(engine.suggest(limit, trial, current)).toMatchObject({ status: 'withheld', reason });
  };
  apply({ result: undefined }, 'retest_missing');
  apply({ rested: null }, 'retest_unknown');
  apply({ rested: false }, 'retest_unknown');
  apply({ protocolId: 'another-retest' }, 'not_comparable');
  apply({ comparisonProtocolId: 'another-pair' }, 'not_comparable');
  apply({ fixedConditionsId: 'different-load' }, 'not_comparable');
  apply({ originalAtMs: 99 }, 'not_comparable');
  apply({ trialAtMs: 121 }, 'not_comparable');
  apply({ result: { ...retest.result, expiresAtMs: 135 } }, 'stale_review');
  apply({ result: { ...retest.result, observedAtMs: 136 } }, 'stale_review');
  apply({ result: { ...retest.result, observedAtMs: 120 } }, 'not_comparable');
  for (const patch of [{ setupId: 'trial' }, { side: 'right' }, { purposeId: 'another-purpose' }, { reviewGeneration: 0 }] as const) {
    apply({ result: { ...retest.result, applicability: { ...retest.result.applicability, ...patch } } }, 'not_comparable');
  }
  const missingOutcome = { ...retest.result, finding: { ...retest.result.finding, observation: { kind: 'retest' } } };
  apply({ result: missingOutcome as typeof retest.result }, 'retest_unknown');
  const malformedRelease = { ...review.release, retestProtocolIds: GUIDANCE_RETEST.protocolId } as unknown as typeof review.release;
  expect(engine.suggest(limit, trial, { ...context, review: { ...review, release: malformedRelease } }))
    .toMatchObject({ status: 'withheld', reason: 'not_comparable' });
});

test('a generated preview with an unknown view stays uncertain through filming and recognition, with guidance disabled', async () => {
  const clip = generateClip(MOVEMENTS.squat, { fps: 5, reps: 1 });
  const fake = fakeNative();
  let receipt: { ageSec: number; event: PreviewPoseEvent } | undefined;
  const bridge = new MovementVisionBridge({ module: {
    ...fake.native,
    getCapabilities: () => ({ ...fake.native.getCapabilities(), posePreview: true }),
    newPosePreviewId: () => CLIP,
    startPosePreview: async sessionId => ({ sessionId }),
    stopPosePreview: async () => {},
    takePosePreview: () => receipt,
  } });
  const port = bridge.getPosePreviewPort(new AbortController().signal);
  if (!port) throw new Error('The synthetic native module did not expose preview');
  const events: PreviewPoseEvent[] = [];
  const { sessionId } = await port.startPosePreview({ exerciseKind: 'squat', requiredView: 'side' }, event => events.push(event));
  try {
    clip.frames.forEach((frame, index) => {
      const point = clip.bar?.[index];
      receipt = { ageSec: 0, event: {
        schema: 'movement.preview-pose/v1', sessionId, sequence: index + 1, frame,
        bar: point ? { source: 'tracked', point } : null, view: 'unknown', actualFps: 5,
        signals: { footPoints: true, supportPlane: false, plateTracker: true }, singleSubject: true,
      } };
      fake.emit('onPreviewPose', { sessionId });
    });
  } finally {
    await port.stopPosePreview(sessionId);
  }
  expect(events.map(event => event.frame.t)).toEqual(clip.frames.map(frame => frame.t));
  const first = events[0]!;
  const input: Film = {
    frames: events.map(event => event.frame),
    bar: events.flatMap(event => event.bar === null ? [] : [event.bar]),
    previewSignals: first.signals, protocol: { mode: 'live', view: first.view, nominalFps: first.actualFps },
    calibration: { calibrated: false }, support: 'unknown',
    singleSubject: true, // The generator supplied one subject for the entire clip.
  };
  const unknown = { status: 'not_sure', confidence: 'low', reason: 'unknown_view' } as const;
  expect(checkFilming(input, 'squat', 'side', ['reps'])).toEqual({
    evidence: { singleSubject: true, subjectCoveredS: null, protocolView: 'unknown', window: null, targets: { reps: { sustainedChain: null } } },
    ...unknown, measurements: [{ target: 'reps', status: 'not_sure', reason: 'unknown_view' }],
  });
  const recognition = recognize(input);
  expect(recognition).toEqual(unknown);
  expect(consider([], { ...context, review: { ...review, recognition },
    movementRecognitionEnabled, movementGuidanceEnabled: false,
  })).toEqual({ status: 'withheld', confidence: 'low', reason: 'disabled' });
});

function expectBothWithheld(contextPatch: Partial<MovementGuidanceContext>, reason?: Reason) {
  const current = { ...context, ...contextPatch };
  const result = reason === undefined ? { status: 'withheld' } : { status: 'withheld', reason };
  expect(engine.consider([original], current)).toMatchObject(result);
  expect(engine.suggest(limit, trial, current)).toMatchObject(result);
}

test('a reviewed comparison yields two explanations, a practice choice, a separately permitted easier choice and an original-setup retest', () => {
  expect(limit).toMatchObject({ status: 'possible', observation: original, followUp: rule.check, alternatives: rule.alternatives });
  expect(engine.suggest(limit, trial, context)).toMatchObject({
    status: 'suggestion', followUpResult: trial,
    practice: { exerciseId: rule.practice.exerciseId, doseId: null },
    easier: { exerciseId: rule.easier.exerciseId, doseId: null },
    retest: GUIDANCE_RETEST, replacesExerciseId: null,
  });
});

test.each([
  [false, false], [false, true], [true, false], [true, true],
])('recognition %s and guidance %s gate both calls', (recognition, guidance) => {
  const switches = { movementRecognitionEnabled: recognition, movementGuidanceEnabled: guidance };
  if (recognition && guidance) {
    expect(engine.consider([original], { ...context, ...switches }).status).toBe('possible');
    expect(engine.suggest(limit, trial, { ...context, ...switches }).status).toBe('suggestion');
  } else expectBothWithheld(switches, 'disabled');
});

test('missing, malformed, stale and mismatched switch qualifications default off', () => {
  expectBothWithheld({ movementGuidanceEnabled: undefined }, 'disabled');
  expectBothWithheld({ movementRecognitionEnabled: undefined }, 'disabled');
  expectBothWithheld({ review: undefined }, 'disabled');
  expectBothWithheld({ review: { ...review, release: { ...review.release, expiresAtMs: context.nowMs } } }, 'disabled');
  expectBothWithheld({ ruleVersion: 'unrecognized' }, 'disabled');
  const ruleVersion = 'movement-guidance/v2';
  expectBothWithheld({ ruleVersion, review: { ...review, release: { ...review.release, ruleVersion } } }, 'disabled');
  expectBothWithheld({ movementGuidanceEnabled: 'true' } as unknown as Partial<MovementGuidanceContext>, 'disabled');
});

test('every real candidate stays inactive and carries only public source IDs and limited wording', () => {
  expect(GUIDANCE_RULES).toHaveLength(6);
  for (const candidate of GUIDANCE_RULES) {
    expect(candidate.status).toBe('inactive');
    expect(candidate.easier.demand).toBe('needs_clinician_decision');
    expect(candidate.evidenceIds).toEqual(candidate.evidenceIds.filter(id => /^(doi:10\.\d+\/\S+|pmid:\d+)$/.test(id)));
    expect(candidate.evidenceIds.length).toBeGreaterThan(0);
    expect(new Set(candidate.alternatives).size).toBeGreaterThanOrEqual(2);
  }
  expect(consider([original], context)).toMatchObject({ status: 'withheld' });
  expect(suggest(limit, trial, context)).toMatchObject({ status: 'withheld' });
  const wording = collectStrings([GUIDANCE_RULES, engine.suggest(limit, trial, context)]);
  expect(wording.flatMap(findProhibitedClaims)).toEqual([]);
  const overclaim = /\b(diagnos\w*|injur\w*|tear|sprain|strain|fracture|tendinitis|cure\w*|guarantee\w*|will (fix|improve|prevent|heal)|caused by)\b/i;
  expect(wording.filter(line => overclaim.test(line))).toEqual([]);
  expect(wording.filter(line => /\bpain\b|\bweakness\b/i.test(line))).toEqual([]);
});

test('the shipped back-squat candidate withholds even when its comparison inputs match', () => {
  const candidate = GUIDANCE_RULES.find(item => item.variantId === 'back-squat')!;
  const variantId = candidate.variantId;
  const matchedFinding = { ...original, applicability: { ...original.applicability, variantId } };
  const approved = { ...context, variantId,
    eligibility: { ...eligibility, equipmentIds: ['bar', 'barbell', 'wedge', 'heel-wedge', 'bench'],
      permitted: eligibility.permitted.map(option => option.exerciseId === rule.variantId
      ? { ...option, exerciseId: variantId } : option) },
    review: { ...review, variantId, confirmation: { ...confirmation, variantId },
      comparisons: [{ ...comparison, protocolId: candidate.check.protocolId }] } };
  expect(createMovementGuidance([{ ...candidate, status: 'reviewed' }]).consider([matchedFinding], approved).status).toBe('possible');
  expect(consider([matchedFinding], approved)).toMatchObject({ status: 'withheld', reason: 'insufficient_evidence' });
});

test('missing, expired, overlong, future or unproven findings do not become observations', () => {
  expect(engine.consider([], context)).toMatchObject({ status: 'withheld', reason: 'insufficient_evidence' });
  for (const patched of [
    { expiresAtMs: context.nowMs }, { expiresAtMs: original.observedAtMs + 1_800_001 },
    { observedAtMs: context.nowMs + 1 }, { observedAtMs: NaN }, { readerVersion: 'other' },
    { finding: { ...original.finding, basis: 'unknown' } },
  ]) expect(engine.consider([{ ...original, ...patched }], context).status).toBe('withheld');
  expectBothWithheld({ nowMs: original.expiresAtMs, safetyInput: { ...safetyInput, checkedAtMs: original.expiresAtMs },
    eligibility: { ...eligibility, checkedAtMs: original.expiresAtMs } }, 'insufficient_evidence');
  expect(engine.suggest(limit, { ...trial, expiresAtMs: context.nowMs }, context).status).toBe('withheld');
});

test('findings are bound to exercise, exact variant, view, side, setup, purpose and correction generation', () => {
  const patches: Partial<FilmFinding['applicability']>[] = [
    { exercise: 'hack_squat' }, { variantId: 'other-squat' }, { view: 'front' }, { side: 'right' },
    { setupId: 'some-other-setup' }, { purposeId: 'another-purpose' }, { reviewGeneration: 2 },
  ];
  for (const patch of patches) {
    const badOriginal = { ...original, applicability: { ...original.applicability, ...patch } };
    const badTrial = { ...trial, applicability: { ...trial.applicability, ...patch } };
    expect(engine.consider([badOriginal], context).status).toBe('withheld');
    expect(engine.suggest(limit, badTrial, context).status).toBe('withheld');
  }
  expectBothWithheld({ reviewGeneration: 2, review: { ...review, generation: 2 } });
  expectBothWithheld({ review: { ...review, openedAtMs: 101 } });
  expectBothWithheld({ review: { ...review, confirmedHeelAtMs: undefined } });
  expectBothWithheld({ safetyInput: { ...safetyInput, changedAtMs: original.observedAtMs } });
  expectBothWithheld({ review: { ...review, recognition: {
    status: 'pattern_only', confidence: 'high', pattern: 'squat', reason: 'ambiguous',
  } } });
});

test('demand is optional, must match the fit and supplies no finding by itself', () => {
  const demand = { observedLift: rule.variantId, setupId: 'original', fitVersion: 'fixture-fit',
    flatFootShinDeg: { value: 40, low: 36, high: 44 } };
  expect(engine.consider([], { ...context, demand }).status).toBe('withheld');
  expect(engine.consider([original], { ...context, demand }).status).toBe('possible');
  for (const patch of [{ observedLift: 'other' }, { fitVersion: 'other' }, { setupId: 'other' },
    { flatFootShinDeg: { value: 30, low: 40, high: 50 } }]) expectBothWithheld({ demand: { ...demand, ...patch } });
});

test('conflicting observations and equally eligible rules withhold in either order', () => {
  const contrary = film({ kind: 'heel', lifted: false });
  for (const findings of [[original, contrary], [contrary, original]]) {
    expect(engine.consider(findings, context)).toMatchObject({ status: 'withheld', reason: 'ambiguous' });
  }
  const another = { ...rule, check: { ...rule.check, protocolId: 'second-protocol' } };
  const more = { ...context, review: { ...review, comparisons: [comparison, { ...comparison, protocolId: another.check.protocolId }] } };
  for (const rules of [[rule, another], [another, rule]]) {
    expect(createMovementGuidance(rules).consider([original], more)).toMatchObject({ status: 'withheld', reason: 'ambiguous' });
  }
});

test('comparison, options and retest each require their own applicable permission', () => {
  for (const patch of [{ equipmentIds: ['wedge', 'bench'] }, { equipmentIds: ['bar', 'bench'] },
    { exclusions: ['trial'] }, { exclusions: [rule.variantId] }]) {
    expectBothWithheld({ eligibility: { ...eligibility, ...patch } }, 'ineligible');
  }
  expectBothWithheld({ goalId: 'a-different-goal' });
  for (const patch of [
    { eligibility: { ...eligibility, equipmentIds: ['bar', 'wedge'] } },
    { eligibility: { ...eligibility, exclusions: [rule.easier.exerciseId] } },
    { eligibility: { ...eligibility, exclusions: [rule.easier.setupId] } },
    { eligibility: { ...eligibility, permitted: eligibility.permitted.slice(0, 2) } },
    { review: { ...review, release: { ...review.release, retestProtocolIds: [] } } },
    { review: { ...review, comparisons: [{ ...comparison, rows: comparison.rows.filter(row => row !== 'G') }] } },
  ]) {
    expect(engine.consider([original], { ...context, ...patch }).status).toBe('possible');
    expect(engine.suggest(limit, trial, { ...context, ...patch }).status).toBe('withheld');
  }
});

test('contradictory, changed, unlinked and withheld follow-ups supply no suggestion', () => {
  for (const followUp of [
    film({ kind: 'comparison', change: 'raised_heels', deeper: false }, true),
    film({ kind: 'comparison', change: 'holding_on', deeper: true }, true),
    { status: 'withheld', reason: 'not_comparable', confidence: 'low' } as const,
  ]) expect(engine.suggest(limit, followUp, context).status).toBe('withheld');
  for (const followUp of [undefined, { ...review.followUp!, originalAtMs: 90 }, { ...review.followUp!, rested: false }]) {
    expect(engine.suggest(limit, trial, { ...context, review: { ...review, followUp } }).status).toBe('withheld');
  }
  expectBothWithheld({ review: { ...review, comparisons: [{
    ...comparison, trial: { ...comparison.trial, fixedConditionsId: 'different-load' },
  }] } });
  expect(engine.suggest(JSON.parse(JSON.stringify(limit)), trial, context).status).toBe('withheld');
});

test('app-estimated depth, path and counts supply no guidance trigger or confirming comparison', () => {
  for (const observation of [
    { kind: 'number', metric: 'hipDropCm', estimate: { value: 30, low: 29, high: 31 } },
    { kind: 'number', metric: 'driftShare', estimate: { value: 0.4, low: 0.35, high: 0.45 } },
    { kind: 'reps', count: 1 },
  ] as const) {
    expect(engine.consider([film(observation)], context).status).toBe('withheld');
    expect(engine.suggest(limit, film(observation, true), context).status).toBe('withheld');
  }
  expect(engine.suggest(limit, trial, { ...context, review: {
    ...review, followUp: { ...review.followUp!, independentlyReviewedDepth: false },
  } }).status).toBe('withheld');
});

test('a numeric follow-up has to clear the uncertainty and the registered change in the intended direction', () => {
  const numericRule: GuidanceRule = {
    ...rule, signals: [{ key: 'trunkThighBendDeg', rows: ['Q2'] }],
    probe: { factor: 'range', result: 'angle', settingDirection: 'down', signal: 'trunkThighBendDeg', direction: 'down' },
  };
  const numericComparison: typeof comparison = {
    ...comparison, factor: 'range', rows: [...GUIDANCE_PREREQUISITES, 'Q2', 'G'], minimumChange: 10,
    original: { ...comparison.original, changedFactorValue: { unit: 'cm', estimate: { value: 40, low: 38, high: 42 } } },
    trial: { ...comparison.trial, changedFactorValue: { unit: 'cm', estimate: { value: 25, low: 23, high: 27 } } },
  };
  const numericContext: MovementGuidanceContext = { ...context, review: { ...review, comparisons: [numericComparison] } };
  const numeric = createMovementGuidance([numericRule]);
  const bend = (value: number, isTrial: boolean) => film({
    kind: 'number', metric: 'trunkThighBendDeg', estimate: { low: value - 2, value, high: value + 2 },
  }, isTrial);
  const numericLimit = numeric.consider([bend(50, false)], {
    ...considerContext, review: { ...considerContext.review, comparisons: [numericComparison] },
  });
  expect(numeric.suggest(numericLimit, bend(35, true), numericContext).status).toBe('suggestion');
  const rightFilm = { ...bend(50, false).filming, side: 'right' as const, reviewToken: Symbol() };
  const borrowed = { ...bend(50, false), filming: rightFilm };
  expect(numeric.consider([borrowed], numericContext).status).toBe('withheld');
  const borrowedTrial = { ...bend(35, true), filming: rightFilm };
  expect(numeric.suggest(numericLimit, borrowedTrial, numericContext).status).toBe('withheld');
  const result = { ...retest.result, filming: rightFilm };
  const changed = { ...numericContext, review: { ...numericContext.review!, retest: { ...retest, result } } };
  expect(numeric.suggest(numericLimit, bend(35, true), changed).status).toBe('withheld');
  for (const view of ['front', 'oblique'] as const) {
    const reading = bend(50, false);
    const wrongView = { ...reading, applicability: { ...reading.applicability, view },
      finding: { ...reading.finding, view }, filming: { ...reading.filming, view } };
    expect(numeric.consider([wrongView], { ...numericContext, review: { ...numericContext.review!, view } }).status).toBe('withheld');
  }
  for (const value of [36, 49, 70, NaN]) {
    expect(numeric.suggest(numericLimit, bend(value, true), numericContext).status).toBe('withheld');
  }
  for (const [setting, reason] of [
    [{ unit: 'cm', estimate: { value: 46, low: 45, high: 47 } }, 'comparison_wrong_direction'],
    [{ unit: 'cm', estimate: { value: 37, low: 35, high: 39 } }, 'comparison_direction_unknown'],
    [{ unit: 'cm', estimate: { value: 25, low: 27, high: 29 } }, 'comparison_direction_unknown'],
    [{ unit: 'in', estimate: { value: 10, low: 9, high: 11 } }, 'not_comparable'],
    ['unknown', 'comparison_direction_unknown'],
  ] as const) {
    const changed = { ...numericComparison, trial: { ...numericComparison.trial, changedFactorValue: setting } };
    const current = { ...numericContext, review: { ...review, comparisons: [changed] } };
    expect(numeric.consider([bend(50, false)], current)).toMatchObject({ status: 'withheld', reason });
    expect(numeric.suggest(numericLimit, bend(35, true), current)).toMatchObject({ status: 'withheld', reason });
  }
});

const warnings: readonly Warning[] = [
  'new_or_unusual', 'worsening', 'loss_of_function', 'chest_pain_or_pressure', 'severe_breathlessness',
  'fainted_during_exercise', 'sudden_neurological_change', 'back_pain_with_new_saddle_or_bladder_bowel_changes',
  'dark_urine_after_exertion', 'unexpectedly_severe_muscle_pain', 'weakness_preventing_usual_tasks',
  'head_injury_on_anticoagulant', 'painful_one_sided_leg_swelling', 'dark_urine_with_severe_weakness', 'hot_swollen_joint',
  'traumatic_loss_of_arm_lift', 'near_fainting_now', 'near_fainting_recurrent_or_persistent', 'new_leg_radiation', 'fall_with_unsteadiness',
];
test.each(warnings)('existing warning %s takes precedence at both calls, even with the switches off', warning => {
  const current = { ...context, movementRecognitionEnabled: false, movementGuidanceEnabled: false,
    safetyInput: { ...safetyInput, checkIn: checkIn(warning) } };
  const expected = { status: 'withheld', reason: 'safety_hold', stop: { status: 'local', ...localStop(new Set([warning])) } };
  expect(engine.consider([original], current)).toMatchObject(expected);
  expect(engine.suggest(limit, trial, current)).toMatchObject(expected);
});

test.each(['emergency', 'urgent', 'same_day', 'clinical_review'] as const)('passes through a prior %s interruption unchanged', route => {
  const hold: AdaptiveHold = { status: 'interrupt', route, applied: false, evidenceIds: [], references: [], message: 'Existing message' };
  const current = { ...context, safetyInput: { ...safetyInput, hold } };
  expect(engine.consider([original], current)).toMatchObject({ stop: hold });
  expect(engine.suggest(limit, trial, current)).toMatchObject({ stop: hold });
  const result = engine.suggest(limit, trial, current);
  if (result.status !== 'withheld') throw new Error('Missing interruption');
  expect(result.stop).toEqual(hold);
  expect(result.stop).not.toBe(hold);
  expect(Object.isFrozen(result.stop)).toBe(true);
  expect(Object.isFrozen(hold)).toBe(false);
});

test('a later denial cannot retract a warning, and the highest existing route supplies the only message', () => {
  const hold: AdaptiveHold = { status: 'interrupt', route: 'same_day', applied: false, evidenceIds: [], references: [], message: 'Other route' };
  const first = checkIn('chest_pain_or_pressure');
  const denial = { ...first, turns: [...first.turns, ...checkIn().turns] };
  const current = { ...context, safetyInput: { ...safetyInput, hold, checkIn: denial } };
  const expected = { status: 'withheld', reason: 'safety_hold',
    stop: { status: 'local', ...localStop(new Set(['chest_pain_or_pressure'])) } };
  expect(engine.consider([original], current)).toEqual({ ...expected, confidence: 'low' });
  expect(engine.suggest(limit, trial, current)).toEqual({ ...expected, confidence: 'low' });
});

test('get-help, stopped and unknown paths withhold before any guidance', () => {
  const stopped = emptyResult('seated');
  const hold: AdaptiveHold = {
    status: 'clarify', field: 'symptoms', applied: false, evidenceIds: [], question: 'Existing question', message: 'Existing message',
  };
  const paths: Partial<typeof safetyInput>[] = [
    { help: 'get_help_now' }, { help: 'unknown' }, { hold }, { checkIn: null }, { checkIn: checkIn('uncertain') },
    { attempt: 'unwell' }, { attempt: 'stopped' }, { attempt: 'interrupted' }, { attempt: 'skipped' }, { attempt: 'unknown' },
    { baselineStep: { ...stopped, pain: 'new' } }, { baselineStep: { ...stopped, pain: 'familiar' } },
    { baselineStep: { ...stopped, pain: 'unsure' } }, { baselineStep: { ...stopped, stop: 'pain' } },
    { baselineStep: { ...stopped, stop: 'unsteady' } }, { baselineStep: { ...stopped, interrupted: true } },
    { baselineStep: { ...stopped, pain: 'none', stop: 'interrupted' } }, { baselineStep: stopped },
    { baseline: { ...emptyBaseline(), warnings: ['severe_breathlessness'] } },
    { baseline: { ...emptyBaseline(), steps: { 'sit-stand': { ...stopped, pain: 'new' } } } },
  ];
  for (const patch of paths) expectBothWithheld({ safetyInput: { ...safetyInput, ...patch } }, 'safety_hold');
  expectBothWithheld({ safety: 'unknown' }, 'safety_hold');
  expectBothWithheld({ safety: 'hold' }, 'safety_hold');
  expectBothWithheld({ safetyInput: undefined }, 'safety_hold');
  expect(engine.suggest(limit, trial, { ...context, safetyInput: { ...safetyInput, hold } })).toMatchObject({ stop: hold });
  expect(engine.suggest(limit, trial, { ...context, safetyInput: { ...safetyInput, help: 'get_help_now' } }))
    .toMatchObject({ stop: 'get_help_now' });
});

test('a missing input or stray status field cannot supply a decision', () => {
  expect(engine.consider(null!, context).status).toBe('withheld');
  expect(engine.consider([null!], context).status).toBe('withheld');
  expect(engine.suggest(null!, trial, context).status).toBe('withheld');
  expect(engine.suggest(limit, null!, context).status).toBe('withheld');
  expect(engine.consider([original], null!).status).toBe('withheld');
  const extra = { status: 'possible' };
  expect(engine.consider([], { ...context, ...extra }).status).toBe('withheld');
  const comparisons = [{ ...comparison, ...extra }];
  expect(engine.consider([], { ...context, review: { ...review, comparisons } }).status).toBe('withheld');
});

test('even matching unknown references cannot establish provenance', () => {
  const release = { ...review.release, basis: 'unknown' };
  const finding = { ...original.finding, basis: 'unknown' };
  expect(engine.consider([{ ...original, finding }], { ...context, review: { ...review, release } }).status).toBe('withheld');
});

test('two reviews with identical generation, clock and setup still require independent linkage', () => {
  const token = Symbol();
  const other = <T extends object,>(item: T) => ({ ...item, reviewToken: token });
  expect(engine.consider([other(original)], considerContext).status).toBe('withheld');
  expect(engine.suggest(limit, other(trial), context).status).toBe('withheld');
  for (const patch of [
    { recognition: other(review.recognition) }, { confirmation: other(confirmation) },
    { comparisons: [other(comparison)] }, { followUp: other(review.followUp!) },
    { retest: other(retest) }, { retest: { ...retest, result: other(retest.result) } },
  ]) expect(engine.suggest(limit, trial, { ...context, review: { ...review, ...patch } }).status).toBe('withheld');
  expectBothWithheld({ eligibility: other(eligibility) });
  expectBothWithheld({ safetyInput: other(safetyInput) });
  if (limit.status !== 'possible') throw new Error('Missing positive control');
  const next = {
    ...context, safetyInput: other(safetyInput), eligibility: other(eligibility),
    review: {
      ...other(review), recognition: other(review.recognition), confirmation: other(confirmation),
      comparisons: [other(comparison)], followUp: other(review.followUp!),
      retest: { ...other(retest), result: other(retest.result) },
    },
  };
  expect(engine.suggest({ ...limit, observation: other(original) }, other(trial), next).status).toBe('withheld');
});

test('each attempt needs its own filming pass and the measured target must be framed', () => {
  const failed = { ...original.filming, status: 'not_ready', confidence: 'high', measurements: [] } as const;
  const unframed = { ...original.filming, measurements: [] };
  for (const filming of [failed, unframed, undefined]) {
    const before = { ...original, filming };
    expect(engine.consider([before], considerContext).status).toBe('withheld');
  }
  const changedTrial = { ...trial, filming: failed };
  expect(engine.suggest(limit, changedTrial, context).status).toBe('withheld');
  for (const filming of [failed, unframed]) {
    const result = { ...retest.result, filming };
    expect(engine.suggest(limit, trial, { ...context, review: { ...review, retest: { ...retest, result } } }).status)
      .toBe('withheld');
  }
});

test('a good reading cannot mask an invalid or conflicting reading in either order', () => {
  for (const other of [
    { ...original, expiresAtMs: 101 },
    { ...original, observedAtMs: 111 },
    { ...original, reviewToken: Symbol() },
    { ...original, finding: { ...original.finding, confidence: 'low' } } as unknown as FilmFinding,
    film({ kind: 'heel', lifted: true, onsetDeg: null! }),
    { ...film({ kind: 'heel', lifted: true, onsetDeg: { low: 30, value: 31, high: 32 } }), observedAtMs: 90 },
  ]) {
    for (const pair of [[other, original], [original, other]]) expect(engine.consider(pair, context).status).toBe('withheld');
  }
  expect(engine.consider([original, ...Array<FilmFinding>(1)], context).status).toBe('withheld');
});

test('the comparison must be offered before the trial', () => {
  const late = engine.consider([original], context);
  expect(engine.suggest(late, trial, context)).toMatchObject({ status: 'withheld', reason: 'stale_review' });
});

test('a missing answer cannot hide a warning or turn into clearance', () => {
  const broken = { ...checkIn().turns[0]!, facts: [null!] };
  const turns = [broken, ...checkIn().turns];
  expectBothWithheld({ safetyInput: { ...safetyInput, checkIn: { ...checkIn(), turns } } }, 'safety_hold');
  const baseline = { ...emptyBaseline(), steps: null! };
  expectBothWithheld({ safetyInput: { ...safetyInput, baseline: { ...emptyBaseline(), version: null! } } }, 'safety_hold');
  expectBothWithheld({ safetyInput: { ...safetyInput, baseline } }, 'safety_hold');
  for (const warning of warnings) {
    const [answer] = checkIn(warning).turns;
    const stop = { status: 'local', ...localStop(new Set([warning])) };
    for (const neighbor of [broken, null!, checkIn().turns[0]!]) {
      for (const pair of [[neighbor, answer], [answer, neighbor]]) {
        const input = { ...safetyInput, checkIn: { ...checkIn(), turns: pair } };
        const current = { ...context, safetyInput: input };
        expect(engine.consider([original], current)).toMatchObject({ status: 'withheld', stop });
        expect(engine.suggest(limit, trial, current)).toMatchObject({ status: 'withheld', stop });
      }
    }
  }
});

test('a prior stop survives either input of the next decision', () => {
  for (const change of [{ help: 'get_help_now' }, { checkIn: checkIn('severe_breathlessness') }] as const) {
    const safety = { ...considerContext.safetyInput, ...change };
    const stopped = engine.consider([original], { ...considerContext, safetyInput: safety });
    if (stopped.status !== 'withheld' || !stopped.stop) throw new Error('Missing stop');
    expect(engine.suggest(stopped, trial, context)).toEqual(stopped);
    expect(engine.suggest(limit, stopped, context)).toEqual(stopped);
  }
});

test('the strongest existing stop wins across current, limit and follow-up, including missing inputs', () => {
  const clarify: AdaptiveHold = {
    status: 'clarify', field: 'symptoms', applied: false, evidenceIds: [], question: 'Existing question', message: 'Existing message',
  };
  const states: { rank: number; patch: Partial<typeof safetyInput>; missing?: boolean }[] = [
    { rank: 0, patch: {} }, { rank: 0, patch: {}, missing: true }, { rank: 1, patch: { hold: clarify } },
    { rank: 2, patch: { attempt: 'stopped' } }, { rank: 2, patch: { attempt: 'unwell' } },
    { rank: 2, patch: { attempt: 'interrupted' } }, { rank: 2, patch: { attempt: 'skipped' } },
    { rank: 6, patch: { help: 'get_help_now' } },
  ];
  for (const status of ['infeasible', 'unavailable'] as const) {
    states.push({ rank: 1, patch: { hold: {
      status, applied: false, codes: [], evidenceIds: [], excluded: [], message: 'Existing message',
    } } });
  }
  for (const [rank, route, warning] of [
    [3, 'clinical_review', 'new_or_unusual'], [4, 'same_day', 'new_leg_radiation'],
    [5, 'urgent', 'near_fainting_now'], [7, 'emergency', 'chest_pain_or_pressure'],
  ] as const) {
    states.push({ rank, patch: { checkIn: checkIn(warning) } }, { rank, patch: { hold: {
      status: 'interrupt', route, applied: false, evidenceIds: [], references: [], message: 'Existing message',
    } } });
  }
  const inputs = states.map(({ rank, patch, missing }) => {
    const current = missing ? null! : { ...context, safetyInput: { ...safetyInput, ...patch } };
    const result = engine.consider([original], current);
    if (rank && (result.status !== 'withheld' || !result.stop)) throw new Error('Missing single stop');
    const stopped = result.status === 'withheld' && result.stop ? result : undefined;
    return { rank, current, stopped, left: missing ? null! : stopped ?? limit, right: missing ? null! : stopped ?? trial };
  });
  let cases = 0;
  for (const a of inputs) for (const b of inputs) for (const c of inputs) {
    const winner = [a, b, c].reduce((best, next) => next.rank > best.rank ? next : best);
    if (!winner.rank) continue;
    cases++;
    expect(engine.suggest(b.left, c.right, a.current)).toEqual(winner.stopped);
  }
  expect(cases).toBe(18 ** 3 - 2 ** 3);
});

const generic = { status: 'withheld', reason: 'safety_hold', confidence: 'low' } as const;

test('live holes in every safety list keep the full competing decision, including its evidence', () => {
  const server: AdaptiveHold = { status: 'interrupt', route: 'emergency', message: 'Original API message',
    references: ['original-source'], evidenceIds: ['original-id'], applied: false };
  const clarification: AdaptiveHold = { status: 'clarify', field: 'symptoms', message: 'Original clarification',
    question: 'Original question', evidenceIds: ['original-id'], applied: false };
  const strings = () => ['a', 'b', 'c'];
  const warning = 'chest_pain_or_pressure';
  let lists = 0;
  function gaps(list: unknown[], run: () => void) {
    expect(list).toHaveLength(3);
    for (const index of [0, 1, 2]) {
      const item = list[index];
      // Serializing would turn a hole into an explicit null.
      delete list[index];
      const copy = snapshot(list);
      expect(copy.valid).toBe(false);
      expect(copy.data).toHaveLength(3);
      expect(Object.hasOwn(copy.data, index)).toBe(false);
      run();
      list[index] = item;
    }
    lists++;
  }
  function current(list: unknown[], record: object) {
    const input = { ...safetyInput, ...record, hold: server };
    const review = { ...context, safetyInput: input };
    const expected = { ...generic, stop: server };
    gaps(list, () => {
      expect(guidanceStop(context.safety, input)).toStrictEqual(expected);
      expect(consider([original], review)).toStrictEqual(expected);
      expect(engine.suggest(limit, trial, review)).toStrictEqual(expected);
    });
  }
  const step = { ...emptyResult('to-chair'), pain: 'new', stop: 'pain', sensation: ['muscles', 'stretch', 'shaky'],
    effortAt: ['front_thighs', 'back_thighs', 'buttocks'], painAreas: ['neck', 'shoulder', 'hip'] };
  const baseline = { ...emptyBaseline(), warnings: [warning, warning, warning], steps: { 'sit-stand': step } };
  current(baseline.warnings, { baseline });
  for (const list of [step.sensation, step.effortAt, step.painAreas]) {
    current(list, { baseline });
    gaps(list, () => {
      const review = { ...context, safetyInput: { ...safetyInput, baselineStep: step } as typeof safetyInput };
      const prior = { ...generic, stop: 'unwell' } as const;
      expect(engine.suggest(prior, trial, review)).toStrictEqual(prior);
      expect(engine.suggest({ ...generic, stop: server }, trial, review)).toStrictEqual({ ...generic, stop: server });
    });
  }
  const turns = strings().map(id => ({ ...checkIn(warning).turns[0], id, facts: [{ kind: 'symptoms', id, value: warning }] }));
  current(turns, { checkIn: { ...checkIn(), turns } });
  const facts = turns.map(turn => turn.facts[0]);
  current(facts, { checkIn: { ...checkIn(), turns: [{ ...turns[0], facts }] } });
  for (const kind of ['equipment', 'avoidExercises']) {
    const value = strings();
    current(value, { checkIn: { ...checkIn(), turns: [{ ...turns[0], facts: [facts[0], { id: 'extra', kind, value }] }] } });
  }
  function competing(hold: AdaptiveHold, list: unknown[], proper: AdaptiveHold) {
    const prior = { ...generic, stop: proper };
    const other = { ...generic, stop: hold };
    const review = { ...context, safetyInput: { ...safetyInput, hold } };
    expect(engine.suggest(prior, trial, review)).toStrictEqual(other);
    gaps(list, () => {
      expect(engine.suggest(prior, trial, review)).toStrictEqual(prior);
      expect(engine.suggest(other, prior, context)).toStrictEqual(prior);
      expect(engine.suggest(prior, other, context)).toStrictEqual(prior);
    });
  }
  const interrupt = { ...server, evidenceIds: strings(), references: strings(), message: 'Other interrupt' };
  competing(interrupt, interrupt.references, server);
  competing(interrupt, interrupt.evidenceIds, server);
  const question = { ...clarification, evidenceIds: strings(), message: 'Other clarification' };
  competing(question, question.evidenceIds, clarification);
  for (const status of ['infeasible', 'unavailable'] as const) {
    const excluded = strings().map(optionId => ({ optionId, codes: strings() }));
    const hold = { status, excluded, applied: false as const, message: 'Other hold', evidenceIds: strings(), codes: strings() };
    for (const list of [hold.evidenceIds, hold.codes, excluded, excluded[0]!.codes]) competing(hold, list, clarification);
  }
  expect(lists).toBe(22);
});

test('snapshot damage follows every parent and cycle but leaves intact siblings usable', () => {
  let calls = 0;
  const fail = (): never => { throw new Error('Unreadable'); };
  const noKeys = new Proxy([1, 2, 3], { ownKeys: fail });
  const revoked = Proxy.revocable({}, {});
  revoked.revoke();
  for (const bad of [
    { f: () => 0 }, Object.create({ inherited: true }), new Proxy({}, { getPrototypeOf: fail }), revoked.proxy,
    noKeys, new Proxy({ a: true }, { getOwnPropertyDescriptor: fail }),
    new Proxy({ a: true }, { getOwnPropertyDescriptor: () => undefined }),
    Object.defineProperty({}, 'extra', { get() { calls++; return fail(); } }),
    Object.defineProperty({}, 'extra', { value: 1 }), { [Symbol()]: true }, Object.assign([], { extra: true }),
    new Proxy([], { getOwnPropertyDescriptor: fail }), Array(3),
  ]) {
    const shared = { bad };
    const cycle: { shared: typeof shared; self?: object } = { shared };
    cycle.self = cycle;
    const { data, valid, damaged } = snapshot({ shared, cycle, other: { shared }, intact: { ids: ['a'] } });
    expect(valid).toBe(false);
    for (const node of [data, data.shared, data.shared.bad, data.cycle, data.other]) expect(damaged.has(node)).toBe(true);
    expect(data.cycle.self).toBe(data.cycle);
    expect(data.other.shared).toBe(data.shared);
    expect(damaged.has(data.intact)).toBe(false);
    expect(damaged.has(data.intact.ids)).toBe(false);
    expect(Object.isFrozen(data.shared.bad)).toBe(true);
    if (bad === noKeys) expect(data.shared.bad).toHaveLength(3);
  }
  expect(calls).toBe(0);
});

test('a copy that looks complete after dropping a field cannot win an ordinary tie', () => {
  const server: AdaptiveHold = { status: 'interrupt', route: 'emergency', applied: false,
    message: 'Existing API message', references: ['reference'], evidenceIds: ['server'] };
  const proper = { ...generic, stop: server };
  let calls = 0;
  const unreadable = { get() { calls++; return 'unreadable'; } };
  for (const other of [
    Object.defineProperty({ ...server, message: 'Other' }, 'question', unreadable),
    { ...server, message: 'Other', references: Object.defineProperty(['x'], '0', { enumerable: false }) },
    Object.setPrototypeOf({ ...server, message: 'Other' }, { inherited: true }),
  ]) {
    const current = { ...context, safetyInput: { ...safetyInput, hold: other } };
    expect(engine.suggest(proper, trial, current)).toStrictEqual(proper);
    expect(engine.suggest({ ...generic, stop: other }, proper, context)).toStrictEqual(proper);
  }
  const baseline = { ...emptyBaseline(), warnings: ['chest_pain_or_pressure' as const] };
  Object.defineProperty(baseline.steps, 'lost', unreadable);
  const current = { ...context, safetyInput: { ...safetyInput, baseline, hold: server } };
  expect(engine.consider([original], current)).toStrictEqual(proper);
  expect(engine.suggest(limit, trial, current)).toStrictEqual(proper);
  expect(calls).toBe(0);
});

test('only reported codes count and a recovery never wins a tie with a validated stop', () => {
  const code = 'chest_pain_or_pressure';
  const options = WARNING_CHOICES.map(option => ({ ...option, selected: false }));
  const local = { status: 'local', ...localStop(new Set([code])) };
  const mild = { status: 'local', ...localStop(new Set(['new_or_unusual'])) };
  const metadata = { applied: false, evidenceIds: ['answer'], message: 'Existing message' } as const;
  const emergency = { ...metadata, status: 'interrupt', route: 'emergency', references: ['source'] };
  const pause = { ...metadata, status: 'clarify', field: 'symptoms', question: 'Existing question' };
  const lower = { ...emergency, route: 'clinical_review', question: 'Existing question' };
  function check(list: unknown, hold: unknown, expected: unknown) {
    const input = { ...safetyInput, hold, baseline: { ...emptyBaseline(), warnings: list } };
    const current = { ...context, safetyInput: input as typeof safetyInput };
    const result = expected ? { ...generic, stop: expected } : generic;
    for (const api of [engine, { consider, suggest }]) {
      expect(api.consider([original], current)).toStrictEqual(result);
      expect(api.suggest(limit, trial, current)).toStrictEqual(result);
    }
  }
  for (const list of [options, [options], { ...options }, [{ key: code, selected: false }], [{ id: code }],
    [{ label: code }], [{ warnings: [code] }], { [code]: true }, { value: code }, [[[code]]], code]) {
    for (const hold of [null, emergency, pause, lower]) check(list, hold, hold);
  }
  check(['new_or_unusual', ...options], null, mild);
  for (const list of [{ 0: code }, [[code]], [{ 0: code }]]) {
    check(list, null, local);
    check(list, lower, local);
    check(list, emergency, emergency);
    const input = { ...safetyInput, baseline: { ...emptyBaseline(), warnings: list } };
    const carried = { ...generic, stop: emergency };
    expect(engine.suggest(carried as typeof limit, trial, { ...context, safetyInput: input as unknown as typeof safetyInput }))
      .toStrictEqual(carried);
  }
  expect(strongestStop({ metadata: options, message: code, kind: 'goal', value: code })).toBeUndefined();
  for (const patch of [
    { hold: { ...pause, status: ['clarify'] } }, { hold: { ...emergency, route: ['emergency'] } },
    { hold: 'get_help_now' }, { hold: { ...pause, route: null } }, { hold: { ...emergency, evidenceIds: null } },
    { checkIn: { ...checkIn(), turns: [{ ...checkIn().turns[0], facts: [{ kind: ['symptoms'], id: 'a', value: code }] }] } },
  ]) {
    const current = { ...context, safetyInput: { ...safetyInput, ...patch } as unknown as typeof safetyInput };
    expect(engine.consider([original], current)).toStrictEqual(generic);
    expect(engine.suggest(limit, trial, current)).toStrictEqual(generic);
  }
  expect(strongestStop({ copy: [emergency] }, { ...generic, stop: local })).toStrictEqual({ ...generic, stop: local });
  expect(strongestStop({ copy: [lower] })).toStrictEqual({ ...generic, stop: lower });
  const damaged = { ...checkIn(code), turns: [null!, ...checkIn(code).turns] };
  const input = { ...safetyInput, checkIn: damaged, hold: emergency as unknown as AdaptiveHold };
  expect(engine.suggest(limit, trial, { ...context, safetyInput: input })).toStrictEqual({ ...generic, stop: emergency });
});

test('single and paired copy errors preserve only complete decisions and directly reported warnings', () => {
  type Row = Record<string, unknown>;
  let count = 0;
  let preserved = 0;
  // Some baseline readers retain a stopped step with a missing variation.
  const stepId = 'squat-side';
  const retained = readBaseline({ ...emptyBaseline(), steps: {
    [stepId]: { ...emptyResult('free'), way: null, pain: 'new', stop: 'limit' },
  } })?.steps[stepId];
  const acceptsMissingWay = retained && retained !== 'skipped' && retained.way === null;
  function probe(row: Row, key: string, neighbor: string, expected: string | Row, wrap: (item: Row) => Row) {
    // The fixtures have a single warning and fixed object fields. Enumerate permitted copies independently.
    const edits = ['spread', 'wrap', 'unwrap', 'rename', 'delete', 'empty', 'null', 'duplicate', 'json'];
    for (const first of edits) for (const second of ['', ...edits]) {
      let item = { ...row }, outer = true;
      for (const edit of [first, second]) {
        const value = item[key];
        switch (edit) {
          case 'spread': item[key] = { ...(Array.isArray(value) ? value : [value]) }; break;
          case 'wrap': item[key] = [value]; break;
          case 'unwrap':
            if (Array.isArray(value) && value.length) item[key] = value[0];
            else outer = false;
            break;
          case 'rename': item[neighbor + '_'] = item[neighbor]; delete item[neighbor]; break;
          case 'delete': delete item[neighbor]; break;
          case 'empty': item[neighbor] = ''; break;
          case 'null': item[neighbor] = null; break;
          case 'duplicate': item[key] = [value, value]; break;
          case 'json': item = JSON.parse(JSON.stringify(item)); break;
        }
      }
      const current = { ...context, safetyInput: { ...safetyInput, ...(outer ? wrap(item) : item) } };
      const scalar = typeof expected === 'string' && item[key] === expected;
      const carried = neighbor === 'confidence';
      const result = carried ? engine.suggest(limit, item as typeof generic, context) : engine.suggest(limit, trial, current);
      const intact = Object.keys(item).length === Object.keys(row).length && JSON.stringify(item) === JSON.stringify(row);
      let keep = outer && intact;
      if (key === 'warnings') {
        const [code] = row.warnings as string[];
        keep = [[code], [code, code], { 0: code }, { 0: code, 1: code }, [[code]], [[code, code]], [{ 0: code }]]
          .some(allowed => JSON.stringify(allowed) === JSON.stringify(item.warnings));
      } else if (neighbor === 'way' && outer && acceptsMissingWay && expected === 'stopped' && item.way === null) {
        keep = item[key] === row[key] && !Object.hasOwn(item, 'way_');
      } else if (carried) keep = intact;
      else if (key === 'attempt' || key === 'help') keep = scalar;
      // Unwrapping then duplicating a string makes a valid two-entry evidence or code list.
      const repeated = (key === 'evidenceIds' || key === 'codes') && first === 'unwrap' && second === 'duplicate';
      if (keep || repeated) preserved++;
      expect(result).toStrictEqual(repeated ? { ...generic, stop: item } : keep ? { ...generic, stop: expected } : generic);
      count++;
    }
  }
  const same = (row: Row) => row;
  const carried = (stop: Row) => ({ stop });
  for (const code of warnings) {
    const decision = { status: 'local', ...localStop(new Set([code])) };
    probe({ ...emptyBaseline(), warnings: [code] }, 'warnings', 'version', decision, baseline => ({ baseline }));
    probe({ kind: 'symptoms', id: 'a', value: code }, 'value', 'id', decision, fact => ({
      checkIn: { ...checkIn(), turns: [{ ...checkIn().turns[0], facts: [fact] }] },
    }));
    probe(decision, 'route', 'status', decision, carried);
  }
  const metadata = { applied: false, evidenceIds: ['a'], message: 'Existing message' };
  for (const route of ['emergency', 'urgent', 'same_day', 'clinical_review']) {
    const decision = { ...metadata, status: 'interrupt', route, references: ['source'] };
    probe(decision, 'route', 'applied', decision, hold => ({ hold }));
  }
  for (const field of ['symptoms', 'context', 'correction', 'goal', 'equipment', 'minutes', 'avoidExercises', 'effort', 'lastEffort']) {
    const decision = { ...metadata, status: 'clarify', field, question: 'Existing question' };
    probe(decision, 'evidenceIds', 'route', decision, hold => ({ hold }));
  }
  for (const status of ['infeasible', 'unavailable']) {
    const decision = { ...metadata, status, codes: ['a'], excluded: [{ optionId: 'fixture', codes: ['other'] }] };
    probe(decision, 'codes', 'route', decision, carried);
  }
  for (const code of ['stopped', 'interrupted', 'skipped', 'unwell', 'get_help_now']) {
    probe({ ...generic, stop: code }, 'stop', 'confidence', code, same);
    const key = code === 'get_help_now' ? 'help' : 'attempt';
    probe({ [key]: code, changedAtMs: 20 }, key, 'changedAtMs', code, same);
  }
  for (const [key, value, expected] of [
    ['pain', 'new', 'stopped'], ['pain', 'unsure', 'stopped'], ['pain', 'familiar', 'stopped'],
    ['stop', 'unsteady', 'stopped'], ['stop', 'interrupted', 'interrupted'], ['interrupted', true, 'interrupted'],
  ] as const) {
    probe({ ...emptyResult('free'), pain: 'none', stop: 'limit', [key]: value }, key, 'way', expected,
      baselineStep => ({ baselineStep }));
  }
  expect(count).toBe(91 * 90);
  // Four stops each have six edits that only set the variation to null.
  expect(preserved).toBe(1783 + (acceptsMissingWay ? 4 * 6 : 0));
}, 30000);

test('unknown fact kinds block clearance without inventing symptoms or hiding a readable warning', () => {
  const valid = checkIn().turns[0]!;
  for (const warning of warnings) {
    const bad = { id: 'other', kind: 'symptom', value: warning } as unknown as typeof valid.facts[number];
    for (const answer of ['none', warning] as const) {
      const [fact] = checkIn(answer).turns[0]!.facts;
      for (const facts of [[bad, fact], [fact, bad]]) {
        const input = { ...safetyInput, checkIn: { ...checkIn(), turns: [{ ...valid, facts }] } };
        const stop = answer === 'none' ? {} : { stop: { status: 'local', ...localStop(new Set([warning])) } };
        const expected = { status: 'withheld', confidence: 'low', reason: 'safety_hold', ...stop };
        expect(engine.suggest(limit, trial, { ...context, safetyInput: input })).toEqual(expected);
      }
    }
  }
  for (const [kind, value] of [
    ['symptoms', 'unrecognized'], ['minutes', 181], ['goal', ''], ['equipment', ['bar', 'bar']],
    ['avoidExercises', [null]], ['effort', ''], ['lastEffort', true],
  ]) {
    const bad = { id: 'other', kind, value } as unknown as typeof valid.facts[number];
    const turns = [{ ...valid, facts: [...valid.facts, bad] }];
    expectBothWithheld({ safetyInput: { ...safetyInput, checkIn: { ...checkIn(), turns } } }, 'safety_hold');
  }
  const facts = [...valid.facts, { id: 'other', kind: 'goal' as const, value: 'chest_pain_or_pressure' }];
  const current = { ...context, safetyInput: { ...safetyInput, checkIn: { ...checkIn(), turns: [{ ...valid, facts }] } } };
  const issued = engine.consider([original], { ...considerContext, safetyInput: { ...current.safetyInput, checkedAtMs: 110 } });
  expect(engine.suggest(issued, trial, current).status).toBe('suggestion');
});

test('damaged safety fields cannot clear a review or suppress a readable stop', () => {
  const baseline = emptyBaseline();
  const step = { ...emptyResult('to-chair'), pain: 'none' as const, stop: 'limit' as const };
  const turn = checkIn().turns[0]!;
  const complete = { ...safetyInput, baselineStep: step, baseline: { ...baseline, steps: { 'sit-stand': step } } };
  const issued = engine.consider([original], { ...considerContext, safetyInput: { ...complete, checkedAtMs: 110 } });
  expect(engine.suggest(issued, trial, { ...context, safetyInput: complete }).status).toBe('suggestion');
  const withoutEachField = <T extends object,>(record: T) => Object.keys(record).map(key => {
    const copy = { ...record };
    Reflect.deleteProperty(copy, key);
    return copy;
  });
  for (const patch of [
    ...withoutEachField(baseline).map(value => ({ baseline: value })),
    ...withoutEachField(step).flatMap(value => [{ baselineStep: value }, { baseline: { ...baseline, steps: { 'sit-stand': value } } }]),
    ...withoutEachField(checkIn()).map(value => ({ checkIn: value })),
    ...withoutEachField(turn).map(value => ({ checkIn: { ...checkIn(), turns: [value] } })),
    ...withoutEachField(turn.facts[0]!).map(value => ({ checkIn: { ...checkIn(), turns: [{ ...turn, facts: [value] }] } })),
    { baselineStep: { ...step, amount: NaN } }, { baselineStep: { ...step, interrupted: null } },
    { baselineStep: { ...step, stop: null } }, { baselineStep: { ...step, painAreas: [null] } },
    { baselineStep: { pain: 'none' } }, { baselineStep: null }, { baseline: { ...baseline, warnings: [null] } },
    { baseline: { ...baseline, steps: { 'sit-stand': null } } },
  ]) expectBothWithheld({ safetyInput: { ...safetyInput, ...patch } as typeof safetyInput }, 'safety_hold');

  const hold: AdaptiveHold = {
    status: 'clarify', field: 'symptoms', applied: false, evidenceIds: [], question: 'Existing question', message: 'Existing message',
  };
  for (const [patch, stop] of [
    [{ baselineStep: { ...emptyResult('free'), stop: 'unsteady' } }, 'stopped'],
    [{ baselineStep: { ...emptyResult('free'), interrupted: true } }, 'interrupted'],
    [{ hold }, hold],
    [{ baseline: { ...baseline, warnings: null, steps: { 'sit-stand': { ...emptyResult('to-chair'), pain: 'new' } } } }, 'stopped'],
  ] as const) {
    const input = { ...safetyInput, attempt: undefined, ...patch } as unknown as typeof safetyInput;
    expect(engine.suggest(limit, trial, { ...context, safetyInput: input })).toMatchObject({ status: 'withheld', stop });
  }
});

test('filming evidence belongs to its review, capture, side and view at all three stages', () => {
  for (const patch of [
    { clipToken: Symbol() }, { clipToken: undefined }, { reviewToken: Symbol() }, { side: 'right' }, { view: 'front' },
  ] as const) {
    const borrow = <T extends Observation,>(item: GuidanceFinding<T>) =>
      ({ ...item, filming: { ...item.filming, ...patch } }) as GuidanceFinding<T>;
    expect(engine.consider([borrow(original)], considerContext).status).toBe('withheld');
    expect(engine.suggest(limit, borrow(trial), context).status).toBe('withheld');
    expect(engine.suggest(limit, trial, { ...context, review: { ...review, retest: { ...retest, result: borrow(retest.result) } } })
      .status).toBe('withheld');
  }
  const borrowed = { ...trial, filming: original.filming };
  expect(engine.suggest(limit, borrowed, context).status).toBe('withheld');
});

test('a damaged wrapper preserves an intact hold or explicit baseline step stop', () => {
  const hold: AdaptiveHold = { status: 'clarify', applied: false, field: 'symptoms', message: 'Existing message',
    evidenceIds: ['fixture'], question: 'Existing question' };
  const saved = { status: 'withheld', reason: 'safety_hold', confidence: 'low', stpo: hold } as const;
  for (const api of [engine, { consider, suggest }]) {
    expect(api.suggest(limit, saved, context)).toMatchObject({ stop: hold });
    expect(api.suggest(saved, trial, null!)).toMatchObject({ stop: hold });
    for (const [pain, stop, expected] of [
      ['new', 'pain', 'stopped'], ['familiar', 'pain', 'stopped'], ['none', 'unsteady', 'stopped'],
      ['none', 'interrupted', 'interrupted'],
    ] as const) {
      const step = { ...emptyResult('free'), pain, stop };
      const baseline = { ...emptyBaseline(), steps: { 'squat-side': step } };
      const current = { ...context, safetyInput: { ...safetyInput, baselineStepp: step } };
      const shared = { ...context, safetyInput: { ...safetyInput, baseline, baselineStep: step } };
      expect(api.consider([original], shared)).toMatchObject({ stop: expected });
      expect(api.consider([original], current)).toMatchObject({ stop: expected });
      expect(api.suggest(limit, trial, current)).toMatchObject({ stop: expected });
    }
  }
});

test('only indexed data can supply warnings and answers, regardless of input iterators', () => {
  let calls = 0;
  class Hidden<T> extends Array<T> {
    override [Symbol.iterator]() { calls++; return super.slice(1).values(); }
  }
  const warnings = new Hidden<Warning>('chest_pain_or_pressure');
  const input = { ...safetyInput, baseline: { ...emptyBaseline(), warnings } };
  const emergency = { status: 'withheld', stop: { route: 'emergency' } };
  expect(guidanceStop(context.safety, input)).toMatchObject(emergency);
  const first = checkIn('uncertain').turns[0]!;
  const facts = new Hidden(first.facts[0]!, { id: 'b', kind: 'symptoms', value: 'none' } as const);
  const masked = { ...safetyInput, checkIn: { ...checkIn(), turns: [{ ...first, facts }] } };
  for (const api of [engine, { consider, suggest }]) {
    expect(api.consider([original], { ...context, safetyInput: input })).toMatchObject(emergency);
    expect(api.suggest(limit, trial, { ...context, safetyInput: input })).toMatchObject(emergency);
    expect(api.consider([original], { ...context, safetyInput: masked }).status).toBe('withheld');
    expect(api.suggest(limit, trial, { ...context, safetyInput: masked }).status).toBe('withheld');
  }
  expect(calls).toBe(0);
});

test('accessors and inherited data never clear a decision or obscure a separate emergency', () => {
  let calls = 0;
  const broken = () => { calls++; throw new Error('unreadable'); };
  const emergency = engine.consider([original], { ...context,
    safetyInput: { ...safetyInput, checkIn: checkIn('chest_pain_or_pressure') } });
  const unsafe = Object.defineProperty({ ...eligibility }, 'other', { get: broken });
  const unreadable = Object.defineProperty({ ...trial }, 'other', { get: broken });
  const request = checkIn();
  Object.defineProperty(request.turns[0]!.facts[0]!, 'value', { get: () => ++calls === 1 ? 'uncertain' : 'none' });
  const inherited = Object.setPrototypeOf([], Object.create(Array.prototype, { route: { value: 'emergency' } }));
  let failures = 0;
  const bad = new Proxy({}, { ownKeys() { failures++; throw new Error('unreadable keys'); } });
  const current = { ...context, eligibility: unsafe };
  for (const api of [engine, { consider, suggest }]) {
    for (const input of [current, { ...context, eligibility: { ...eligibility, exclusions: inherited } },
      { ...context, safetyInput: { ...safetyInput, checkIn: request } }]) {
      expect(api.consider([original], input).status).toBe('withheld');
      expect(api.suggest(limit, trial, input).status).toBe('withheld');
    }
    expect(api.suggest(limit, unreadable, context).status).toBe('withheld');
    expect(api.suggest(emergency, unreadable, context)).toEqual(emergency);
    expect(api.suggest(limit, Object.create({ ...trial }), context).status).toBe('withheld');
    expect(api.consider([original], { ...current, safetyInput: { ...safetyInput,
      checkIn: checkIn('chest_pain_or_pressure') } })).toEqual(emergency);
    expect(api.suggest(emergency, trial, { ...context, eligibility: bad as typeof eligibility })).toEqual(emergency);
  }
  expect(strongestStop(unreadable, emergency)).toEqual(emergency);
  expect(failures).toBe(2);
  expect(calls).toBe(0);
});

test('equivalent evidence survives key reordering but changed values and clip identities do not', () => {
  const reverse = <T extends object,>(record: T) => Object.fromEntries(Object.entries(record).reverse()) as T;
  const observation = original.finding.observation;
  const copy = reverse({ ...original, finding: { ...original.finding, observation: reverse({
    ...observation, onsetDeg: reverse(observation.onsetDeg),
  }) } });
  const issued = engine.consider([original, copy], considerContext);
  expect(issued.status).toBe('possible');
  if (limit.status !== 'possible') throw new Error('Missing control');
  const reordered = { ...review, confirmation: reverse(confirmation), comparisons: [reverse(comparison)] };
  expect(engine.suggest(issued, trial, { ...context, review: reordered }).status).toBe('suggestion');
  expect(engine.suggest({ ...limit }, trial, context).status).toBe('withheld');
  expect(engine.suggest({ ...limit, observation: copy }, trial, { ...context, review: reordered }).status).toBe('withheld');
  expect(createMovementGuidance([rule]).suggest(issued, trial, context).status).toBe('withheld');
  expect(engine.suggest({ ...limit, observation: film(observation) }, trial, context).status).toBe('withheld');
  expect(engine.suggest(limit, trial, { ...context, review: { ...reordered, confirmation: { ...confirmation, confirmedAtMs: 106 } } })
    .status).toBe('withheld');
});

test('resolution needs an active, consistent user answer after valid corrections', () => {
  const a = { kind: 'symptoms', id: 'a', value: 'uncertain' } as const;
  const b = { kind: 'symptoms', id: 'b', value: 'none' } as const;
  const first = { ...checkIn().turns[0]!, facts: [a] };
  const second = { ...first, id: 'later', at: '2026-01-01T12:01:00.000Z', facts: [{ ...b, corrects: 'a' }] };
  const reviewWith = (turns: AdaptiveRequest['turns']) =>
    ({ ...context, safetyInput: { ...safetyInput, checkIn: { ...checkIn(), turns } } });
  for (const turns of [
    [{ ...first, facts: [a, b] }], [{ ...first, facts: [b, b] }], [second],
    [{ ...first, facts: [a, ...second.facts] }], [first, { ...second, id: first.id }],
    [first, { ...second, at: '2026-01-01T11:59:00.000Z' }],
    [{ ...first, facts: [b], at: '2026-02-31T00:00:00Z' }],
  ]) {
    expect(engine.consider([original], reviewWith(turns))).toMatchObject({ status: 'withheld', reason: 'safety_hold' });
    expect(engine.suggest(limit, trial, reviewWith(turns))).toMatchObject({ status: 'withheld', reason: 'safety_hold' });
  }
  expect(engine.consider([original], reviewWith([first, second])).status).toBe('possible');
});

test('incomplete decisions and scalar warnings cannot displace complete stops', () => {
  const low = engine.consider([original], { ...context, safetyInput: { ...safetyInput, checkIn: checkIn('new_or_unusual') } });
  for (const warning of warnings) {
    const input = { ...safetyInput, baseline: { ...emptyBaseline(), warnings: warning } } as unknown as typeof safetyInput;
    expect(engine.suggest(limit, trial, { ...context, safetyInput: input })).toStrictEqual(generic);
  }
  const emergency = { status: 'local', ...localStop(new Set(['chest_pain_or_pressure'])) } as const;
  for (const extra of [{ baseline_: { warnings: 'chest_pain_or_pressure' } }, { checkIn_: checkIn('chest_pain_or_pressure') }]) {
    const current = { ...context, safetyInput: { ...safetyInput, ...extra } };
    expect(engine.consider([original], current)).toStrictEqual(generic);
    expect(engine.suggest(low, trial, current)).toStrictEqual(low);
  }
  const incomplete = { status: 'withheld', stop: emergency } as unknown as typeof limit;
  expect(engine.suggest(incomplete, trial, null!)).toMatchObject({ stop: emergency });
  const high = { status: 'withheld', confidence: 'low', reason: 'safety_hold', stop: emergency } as const;
  const damaged = { ...high, stop: { ...emergency, message: '' } };
  const brokenHold = { status: 'interrupt', route: 'emergency' } as AdaptiveHold;
  expect(engine.suggest(low, high, { ...context, safetyInput: { ...safetyInput, hold: brokenHold } })).toEqual(high);
  expect(engine.suggest(damaged, high, context)).toEqual(high);
  expect(engine.suggest(high, damaged, context)).toEqual(high);
  const unknown = { ...high, stop: { ...emergency, route: 'other' } } as unknown as typeof high;
  expect(engine.suggest(limit, unknown, context)).toEqual({ status: 'withheld', reason: 'safety_hold', confidence: 'low' });
  expect(engine.suggest(limit, { status: 'withheld', confidence: 'low', reason: 'safety_hold' }, context))
    .toEqual({ status: 'withheld', reason: 'safety_hold', confidence: 'low' });
  const typo = { ...safetyInput, baselineStepp: { stop: 'unsteady' } };
  expect(engine.suggest(limit, trial, { ...context, safetyInput: typo })).toMatchObject({ status: 'withheld' });
});

test('matched pairs use three distinct clips across both sides and both signal protocols', () => {
  const reverse = <T extends object,>(value: T) => Object.fromEntries(Object.entries(value).reverse()) as T;
  for (const side of ['left', 'right'] as const) for (const exercise of ['squat', 'rdl'] as const) {
    const angle = exercise === 'rdl';
    const pattern = angle ? 'hinge' : 'squat';
    const candidate: GuidanceRule = angle ? {
      ...rule, exercise, pattern, signals: [{ key: 'trunkThighBendDeg', rows: ['Q2'] }],
      probe: { factor: 'range', result: 'angle', direction: 'down', settingDirection: 'down', signal: 'trunkThighBendDeg' },
    } : rule;
    const setting = (value: number) => ({ unit: 'cm', estimate: { value, low: value - 1, high: value + 1 } });
    const pair: typeof comparison = angle ? {
      ...comparison, factor: 'range', minimumChange: 5, rows: [...GUIDANCE_PREREQUISITES, 'Q2', 'G'],
      original: { ...comparison.original, changedFactorValue: setting(40) },
      trial: { ...comparison.trial, changedFactorValue: setting(25) },
    } : comparison;
    const adapt = <T extends Observation,>(item: GuidanceFinding<T>) => ({
      ...item, applicability: { ...item.applicability, exercise, side },
      finding: { ...item.finding, side }, filming: { ...item.filming, side },
    });
    const bend = (value: number, next: boolean) =>
      film({ kind: 'number', metric: 'trunkThighBendDeg', estimate: setting(value).estimate }, next);
    const start = adapt<Observation>(angle ? bend(50, false) : original);
    const next = adapt<Observation>(angle ? bend(30, true) : trial);
    const result = adapt(retest.result);
    const settings = { ...review, side, confirmation: { ...confirmation, exercise }, comparisons: [pair],
      recognition: { ...review.recognition, status: 'identified', confidence: 'high', patternConfidence: 'high', exercise, pattern } as const,
      retest: { ...retest, result } };
    const current = { ...context, exercise, review: settings };
    const logic = createMovementGuidance([candidate]);
    const issue = (input: typeof start) => logic.consider([input], { ...considerContext, exercise, review: settings });
    const proposed = issue(start);
    for (const confidence of ['high', 'medium'] as const) for (const rep of [null, 0]) {
      const changed = { ...start, finding: { ...start.finding, confidence, rep } };
      expect(logic.suggest(issue(changed), next, current).status).toBe('suggestion');
    }
    expect(logic.suggest(proposed, next, current).status).toBe('suggestion');
    for (const patch of [
      reverse(settings), { ...settings, recognition: reverse(settings.recognition) },
      { ...settings, confirmation: reverse(settings.confirmation) }, { ...settings, comparisons: [reverse(pair)] },
      { ...settings, followUp: reverse(settings.followUp!) }, { ...settings, retest: reverse(settings.retest) },
    ]) expect(logic.suggest(proposed, next, { ...current, review: patch }).status).toBe('suggestion');
    const sessionAsClip = { ...next, clipToken: reviewToken, filming: { ...next.filming, clipToken: reviewToken } };
    expect(logic.suggest(proposed, sessionAsClip, current).status).toBe('withheld');
    const sameClip = (from: GuidanceFinding) => ({ filming: from.filming, clipToken: from.clipToken });
    const priorToken = Symbol();
    const earlier = { ...start, observedAtMs: 95, clipToken: priorToken, filming: { ...start.filming, clipToken: priorToken } };
    for (const originals of [[earlier, start], [start, earlier]]) {
      const issued = logic.consider(originals, { ...considerContext, exercise, review: settings });
      expect(logic.suggest(issued, next, current).status).toBe('suggestion');
      expect(logic.suggest(issued, { ...next, ...sameClip(earlier) }, current).status).toBe('withheld');
      const reused = { ...settings.retest, result: { ...result, ...sameClip(earlier) } };
      expect(logic.suggest(issued, next, { ...current, review: { ...settings, retest: reused } }).status).toBe('withheld');
    }
    expect(logic.suggest(proposed, { ...next, ...sameClip(start) }, current).status).toBe('withheld');
    for (const from of [start, next]) {
      const reused = { ...settings.retest, result: { ...result, ...sameClip(from) } };
      expect(logic.suggest(proposed, next, { ...current, review: { ...settings, retest: reused } }).status).toBe('withheld');
    }
  }
});

type Edit = { path: string; value: unknown; emergency: boolean };
function* corrupt(value: unknown, path: string): Generator<Edit> {
  if (!value || typeof value !== 'object') return;
  const keys = Reflect.ownKeys(value).filter(key => key !== 'length');
  const copy = () => Array.isArray(value) ? [...value] : { ...value };
  const add = (key: PropertyKey, extra: unknown) => {
    const changed = copy();
    Reflect.set(changed, key, extra);
    return changed;
  };
  yield { path: path + '.extra', value: add('unexpected', true), emergency: false };
  const stop = { status: 'local', ...localStop(new Set(['chest_pain_or_pressure'])) };
  yield { path: path + '.stop', value: add('stop', stop), emergency: true };
  for (const key of keys) {
    const child = Reflect.get(value, key);
    const field = typeof key === 'symbol' ? '[link]' : key;
    const label = path + '.' + field;
    const deleted = copy();
    Reflect.deleteProperty(deleted, key);
    yield { path: label + ' deleted', value: deleted, emergency: false };
    const renamed = Array.isArray(deleted) ? [...deleted] : { ...deleted };
    Reflect.set(renamed, field + '_', child);
    yield { path: label + ' renamed', value: renamed, emergency: false };
    yield { path: label + ' duplicated', value: add(Array.isArray(value) ? String(value.length) : field + '_', child), emergency: false };
    yield { path: label + ' retyped', value: add(key, key === 'rep' ? 'missing' : child === null ? true : null), emergency: false };
    for (const change of corrupt(child, label)) yield { ...change, value: add(key, change.value) };
  }
}

test('mutating any decision record fails closed while an explicit emergency still wins', () => {
  const step = { ...emptyResult('to-chair'), pain: 'none' as const, stop: 'limit' as const };
  const input = { ...safetyInput, baseline: { ...emptyBaseline(), steps: { 'sit-stand': step } }, baselineStep: step };
  const current = { ...context, safetyInput: input };
  const issue = () => engine.consider([original], { ...considerContext, safetyInput: { ...input, checkedAtMs: 110 } });
  const issued = issue();
  expect(engine.suggest(issued, trial, current).status).toBe('suggestion');
  const failures: string[] = [];
  let count = 0;
  for (const [name, item] of Object.entries({ current, issued, trial })) {
    for (const change of corrupt(item, name)) {
      count++;
      // Keep the genuine object identity so a copy rejection cannot mask bad fields.
      const candidate = name === 'issued' ? issue() : issued;
      if (name === 'issued') {
        for (const key of Object.keys(candidate)) Reflect.deleteProperty(candidate, key);
        Object.assign(candidate, change.value);
      }
      const result = engine.suggest(candidate,
        name === 'trial' ? change.value as typeof trial : trial, name === 'current' ? change.value as typeof current : current);
      if (result.status !== 'withheld' || (change.emergency &&
          (!result.stop || typeof result.stop === 'string' || !('route' in result.stop) || result.stop.route !== 'emergency'))) {
        failures.push(change.path);
      }
    }
  }
  expect(count).toBe(1406);
  expect(Object.getOwnPropertySymbols(issued)).toHaveLength(0);
  expect(failures).toEqual([]);
});

test('an intact emergency survives damage to its wrapper in either position', () => {
  const low = engine.consider([original], { ...context, safetyInput: { ...safetyInput, checkIn: checkIn('new_or_unusual') } });
  if (low.status !== 'withheld') throw new Error('Missing stop control');
  const stop = { status: 'local', ...localStop(new Set(['chest_pain_or_pressure'])) };
  const emergency = { status: 'withheld', confidence: 'low', reason: 'safety_hold', stop };
  let cases = 0;
  for (const { value, emergency: inserted } of corrupt(emergency, 'decision')) {
    const record = value as Record<string, unknown>;
    const expected = inserted || Object.values(record).includes(stop) ? emergency : low;
    cases++;
    const damaged = value as typeof low;
    for (const current of [context, null!]) {
      for (const result of [engine.suggest(low, damaged, current), engine.suggest(damaged, low, current)]) {
        expect(result).toStrictEqual(expected);
      }
    }
  }
  expect(cases).toBe(32);
});

type Stage = 'original' | 'trial' | 'retest';
type FilmMetric = 'trunkThighBendDeg' | 'kneeInteriorDeg' | 'elbowInteriorDeg';

function generatedReadings(exercise: ExerciseKind, movement: Movement, metric: FilmMetric,
  at: Stage, reps: number, clipToken: symbol, keep: (t: number) => boolean, seed = at === 'retest' ? 37 : 17) {
  const isTrial = at === 'trial';
  const clip = generateClip(movement, { reps, seed });
  const frames = clip.frames.filter(f => keep(f.t));
  const input = { exercise, bar: clip.bar?.filter(p => keep(p.t)), protocol: { view: 'side', nominalFps: 15, mode: 'offline' },
    frames: frames.map(f => ({ ...f, joints: { ...f.joints, leftShoulder: { ...f.joints.rightShoulder!, confidence: 0.6 } } })),
  } as const;
  // Only the generator knows the full attempt interval. Neither segmentation nor the delivery list proves coverage.
  const truth = clip.truth.reps;
  const camera = { nearSide: 'right', rollDeg: 0, facing: null } as const;
  const read = readFilmSamples(input, camera, samples => {
    const seen = new Set(samples.frames.map(f => f.t));
    const whole = clip.frames.every(f => f.t < truth[0]!.startT || f.t > truth.at(-1)!.endT || seen.has(f.t));
    return whole ? { wholeSetSeen: 'yes', count: truth.length } : { wholeSetSeen: 'no', count: null };
  });
  if (!read?.countAssessment) throw Error('Expected the generated coverage decision');
  const { angles: reviewAngles, expectedReps, countAssessment } = read;
  const capture = {
    reviewToken, clipToken, expectedReps, countAssessment, camera, readerVersion: review.release.readerVersion, basis: review.release.basis,
    observedAtMs: at === 'retest' ? 130 : isTrial ? 120 : 100, expiresAtMs: 1000,
    applicability: {
      exercise, variantId: rule.variantId, setupId: isTrial ? 'trial' : 'original',
      view: 'side', side: 'right', purposeId: review.purposeId, reviewGeneration: review.generation,
    },
  } as const;
  const check = checkFilming({ ...input, frames: input.frames.slice(0, 15), bar: [],
    singleSubject: true, support: 'unknown', calibration: { calibrated: false } }, exercise, 'side', [metric]);
  return { input, raw: { filming: { ...check, capture }, angles: { ...reviewAngles, capture } } };
}

// Only the test supplies a hypothetical calibrated delivery.
function calibrated(raw: ReturnType<typeof generatedReadings>['raw'], metric: FilmMetric, estimate?: number) {
  const { capture, reps } = raw.angles;
  const deliveries = reps.map((rep, index) => {
    const valueDeg = estimate ?? Math.round(rep[metric].rawReviewDeg!);
    return issueFilmCalibration(rep[metric], capture, {
      status: 'observed', valueDeg, intervalDeg: { low: valueDeg - 2, high: valueDeg + 2 },
      confidence: 'medium', calibrationReason: null, metric, rep: index,
    });
  });
  return { ...raw, deliveries };
}

function generatedHinge(at: Stage = 'original', reps = 1, clipToken = Symbol(), keep = (_t: number) => true) {
  const isTrial = at === 'trial';
  const metric = 'trunkThighBendDeg';
  const movement = isTrial ? hingeMovement({ bottom: { s: 10, phi: 15, tau: 55 } }) : MOVEMENTS.hinge;
  const { input, raw } = generatedReadings('rdl', movement, metric, at, reps, clipToken, keep);
  return { input, complete: calibrated(raw, metric, isTrial ? 70 : 95) };
}

test('the real readers withhold even directly supported angles and continuous plate tracks', () => {
  const { raw } = generatedReadings('rdl', MOVEMENTS.hinge, 'trunkThighBendDeg', 'original', 1, Symbol(), () => true);
  const reading = raw.angles.reps[0]!.trunkThighBendDeg;
  expect(reading.directEvidence).toBe(true);
  expect(filmFindings(raw)).toEqual({ status: 'withheld', confidence: 'low', reason: 'not_calibrated' });
  const times = Array.from({ length: 10 }, (_, i) => i / 30);
  const bar = readRepBarEvidence({
    frameWidth: 720, frameHeight: 1280, framesAnalyzed: times.length, calibration: { detection: 'contour' },
    barPath: times.map(timestampSec => ({ timestampSec, x: 0.5, y: 0.8 - timestampSec, source: 'tracked', confidence: 1 })),
  }, { kind: 'automatic' }, times);
  expect(bar.coverage?.directShare).toBe(1);
  expect(bar.evidenceIssues).toEqual([]);
  const withheld = { status: 'withheld', confidence: 'low', reason: 'identity_uncertain' };
  expect(filmFindings({ bar })).toEqual(withheld);
  for (const marker of ['untrusted detail', { frames: [123] }]) {
    expect(filmFindings({ bar: Object.assign({}, bar, { withholdReason: marker }) })).toEqual(withheld);
    expect(filmFindings({ ...raw, angles: Object.assign({}, raw.angles, { abstained: marker }) }))
      .toEqual({ status: 'withheld', confidence: 'low', reason: 'invalid_input' });
    Object.assign(reading, { calibrationReason: marker, evidenceReason: marker });
    expect(filmFindings(raw)).toEqual({ status: 'withheld', confidence: 'low', reason: 'not_calibrated' });
  }
});

function generatedComparison(originalClip: symbol, trialClip: symbol, retestClip: symbol) {
  const first = filmFindings(generatedHinge('original', 1, originalClip).complete);
  const next = filmFindings(generatedHinge('trial', 1, trialClip).complete);
  const repeated = filmFindings(generatedHinge('retest', 1, retestClip).complete);
  if (first.status !== 'observed' || next.status !== 'observed' || repeated.status !== 'observed') {
    throw Error('Expected three individually complete generated readings');
  }
  const item = first.findings[0]!;
  const clips = [item, next.findings[0]!, repeated.findings[0]!];
  expect(clips.map(c => c.clipToken)).toEqual([originalClip, trialClip, retestClip]);
  for (const c of clips) expect(c.filming.clipToken).toBe(c.clipToken);
  expect(item.finding).toMatchObject({ rep: 0, side: 'right', view: 'side', confidence: 'medium',
    observation: { metric: 'trunkThighBendDeg', estimate: { value: 95, low: 93, high: 97 } } });
  const exercise = 'rdl';
  const numeric = createMovementGuidance([{
    ...rule, exercise, pattern: 'hinge', signals: [{ key: 'trunkThighBendDeg', rows: ['Q2'] }],
    probe: { factor: 'range', result: 'angle', settingDirection: 'down', signal: 'trunkThighBendDeg', direction: 'down' },
  }]);
  const registered: typeof comparison = {
    ...comparison, factor: 'range', rows: [...GUIDANCE_PREREQUISITES, 'Q2', 'G'], minimumChange: 10,
    original: { ...comparison.original, changedFactorValue: { unit: 'cm', estimate: { value: 40, low: 38, high: 42 } } },
    trial: { ...comparison.trial, changedFactorValue: { unit: 'cm', estimate: { value: 25, low: 23, high: 27 } } },
  };
  const result = repeated.findings[0]!;
  const current: MovementGuidanceReview = {
    ...review, side: 'right', recognition: { reviewToken, status: 'identified', exercise, pattern: 'hinge',
      confidence: 'high', patternConfidence: 'high' }, confirmation: { ...confirmation, exercise },
    comparisons: [registered], retest: { ...retest, result: { ...result,
      // The independent retest judgment is supplied by the fixture, never the adapter.
      finding: { ...result.finding, observation: { kind: 'retest', outcome: 'supports_comparison' } },
    } },
  };
  const before = { ...considerContext, exercise, review: { ...current, followUp: undefined, retest: undefined } } as const;
  const after = { ...context, exercise, review: current } as const;
  const originalLimit = numeric.consider(first.findings, before);
  expect(originalLimit.status).toBe('possible');
  return { numeric, originalLimit, first, next, before, after, current };
}

test('only a complete generated comparison reaches a suggestion with test-only permissions', () => {
  const { numeric, originalLimit, first, next, before, after, current } = generatedComparison(Symbol(), Symbol(), Symbol());
  expect(numeric.suggest(originalLimit, next.findings[0]!, after).status).toBe('suggestion');
  expect(consider(first.findings, before).status).toBe('withheld');
  for (const patch of [
    { movementRecognitionEnabled: false }, { movementGuidanceEnabled: false }, { safetyInput: undefined },
    { safetyInput: { ...safetyInput, checkIn: undefined } }, { eligibility: undefined },
    { review: { ...current, confirmation: { status: 'unknown' } } }, { review: { ...current, retest: undefined } },
    { review: { ...current, followUp: undefined } }, { review: { ...current, comparisons: [] } },
  ] as const) {
    expect(numeric.suggest(originalLimit, next.findings[0]!, { ...after, ...patch } as MovementGuidanceContext).status)
      .toBe('withheld');
  }
});

test.each(['original and trial', 'original and retest', 'trial and retest'])(
  'guidance withholds when the generated %s share a clip through the adapter', pair => {
    // Reuse the identity at the producer, so the outer and nested filming tokens still match.
    const originalClip = Symbol();
    const trialClip = pair === 'original and trial' ? originalClip : Symbol();
    const retestClip = pair === 'original and retest' ? originalClip : pair === 'trial and retest' ? trialClip : Symbol();
    const { numeric, originalLimit, next, after } = generatedComparison(originalClip, trialClip, retestClip);
    expect(numeric.suggest(originalLimit, next.findings[0]!, after))
      .toMatchObject({ status: 'withheld', reason: 'not_comparable' });
  },
);

const stages = ['original', 'trial', 'retest'] as const;

test.each(stages)('each required piece of the generated %s fails closed on its own', at => {
  const { complete } = generatedHinge(at);
  const { angles, filming } = complete;
  if (filming.status !== 'ready') throw Error('Expected generated side view');
  const { capture } = angles;
  const rep = angles.reps[0]!;
  const angle = rep.trunkThighBendDeg;
  const delivery = complete.deliveries[0]!;
  const { evidence, measurements } = filming;
  const window = evidence.window!;
  const target = measurements[0]!;
  const requirements: [object, string[]][] = [
    [complete, ['filming', 'angles', 'deliveries']],
    [capture, ['reviewToken', 'clipToken', 'applicability', 'readerVersion', 'basis', 'observedAtMs', 'expiresAtMs', 'expectedReps']],
    [capture, ['camera', 'countAssessment']], [capture.camera, ['nearSide', 'rollDeg', 'facing']],
    [capture.countAssessment, ['wholeSetSeen', 'count']],
    [capture.expectedReps[0]!, ['index', 'startT', 'endT', 'metric', 'frame', 'rawReviewDeg']],
    [capture.expectedReps[0]!.frame!, ['index', 't']],
    [capture.applicability, ['exercise', 'variantId', 'setupId', 'purposeId', 'side', 'view', 'reviewGeneration']],
    [angles, ['exercise', 'side', 'abstained', 'capture', 'reps']],
    [rep, ['index', 'startT', 'endT', 'trunkThighBendDeg']],
    [delivery, ['capture', 'rep', 'metric', 'status', 'confidence', 'valueDeg', 'intervalDeg', 'reading', 'calibrationReason']],
    [angle, ['rawReviewDeg',
      'directEvidence', 'calibrationReason', 'evidenceReason', 'frame', 'joints', 'side', 'confirmedSide',
      'sideAtFrame', 'measuredView', 'rollDeg']],
    [delivery.intervalDeg, ['low', 'high']], [angle.frame!, ['index', 't']],
    [filming, ['capture', 'status', 'confidence', 'measurements', 'evidence']],
    [evidence, ['singleSubject', 'subjectCoveredS', 'protocolView', 'window', 'targets']],
    [window, ['sampledS', 'sustainedChain', 'measuredView', 'side', 'spanS', 'joints', 'alignedS', 'chainS', 'simultaneousS']],
    [target, ['target', 'status', 'confidence']], [evidence.targets.trunkThighBendDeg!, ['directChain']],
    ...angle.joints.map((j): [object, string[]] => [j, ['joint', 'source']]),
  ];
  function reject(obj: object, key: string, value?: unknown) {
    const original = Object.getOwnPropertyDescriptor(obj, key)!;
    try {
      if (value === undefined) Reflect.deleteProperty(obj, key);
      else Reflect.set(obj, key, value);
      expect({ key, status: filmFindings(complete).status }).toEqual({ key, status: 'withheld' });
    } finally {
      Object.defineProperty(obj, key, original);
    }
  }
  expect(filmFindings(complete).status).toBe('observed');
  expect(requirements.reduce((count, [, keys]) => count + keys.length, 0)).toBe(97);
  for (const [object, keys] of requirements) for (const key of keys) reject(object, key);
  for (const [obj, key, value] of [
    [capture, 'clipToken', reviewToken], [capture, 'basis', 'unknown'], [capture, 'expiresAtMs', 100],
    [capture.applicability, 'exercise', 'squat'], [capture.applicability, 'side', 'both'],
    [capture.applicability, 'view', 'front'], [angles, 'abstained', 'setup'], [angles, 'reps', Array(1)],
    [delivery, 'valueDeg', null], [delivery, 'valueDeg', NaN], [delivery, 'intervalDeg', { low: 89, high: 99 }],
    [delivery, 'status', 'withheld'], [delivery, 'status', 'unknown'], [angle, 'evidenceReason', 'missing'],
    [delivery, 'calibrationReason', 'missing'], [angle, 'directEvidence', false], [angle, 'rollDeg', 1],
    [angle, 'confirmedSide', 'left'], [angle, 'sideAtFrame', 'left'], [angle, 'measuredView', 'unknown'],
    [angle, 'joints', []], [angle.joints[0]!, 'source', 'interpolated'], [angle.frame!, 't', rep.endT + 1],
    [filming, 'measurements', [target, target]], [filming, 'status', 'not_sure'], [target, 'status', 'unavailable'],
    [window, 'side', 'both'], [window, 'measuredView', 'front'], [evidence, 'singleSubject', null],
    [evidence.targets.trunkThighBendDeg!, 'directChain', false],
  ] as const) reject(obj, key, value);
  for (const obj of [delivery, target, filming]) reject(obj, 'confidence', 'low');
  expect(filmFindings(complete).status).toBe('observed');
});

test('a one-degree edit after calibration cannot turn a ten-degree gap into a suggestion', () => {
  const token = Symbol();
  const { numeric, originalLimit, after } = generatedComparison(Symbol(), token, Symbol());
  const metric = 'trunkThighBendDeg';
  const { raw } = generatedReadings('rdl', hingeMovement({ bottom: { s: 10, phi: 15, tau: 66 } }),
    metric, 'trial', 1, token, () => true, 17);
  const clip = calibrated(raw, metric);
  const delivery = clip.deliveries[0]!;
  expect(delivery).toMatchObject({ valueDeg: 81, intervalDeg: { low: 79, high: 83 } });
  const intact = filmFindings(clip);
  if (intact.status !== 'observed') throw Error(intact.reason);
  expect(numeric.suggest(originalLimit, intact.findings[0]!, after).status).toBe('withheld');
  for (const trial of [clip, calibrated(raw, metric)]) {
    trial.deliveries[0]!.intervalDeg.high = 82;
    const damaged = filmFindings(trial);
    if (damaged.status !== 'withheld') throw Error('Changed bound was accepted');
    expect(numeric.suggest(originalLimit, damaged, after).status).toBe('withheld');
  }
  expect(intact.findings[0]!.finding.observation).toMatchObject({ estimate: { high: 83 } });
  // An 82-degree bound supplied by the producer itself would still be plausible.
  // Only a reviewed calibration step can establish the correct initial bound.
});

test('unchanged motion cannot borrow the calibrated angle and limits of another trial', () => {
  const token = Symbol();
  const { numeric, originalLimit, after } = generatedComparison(Symbol(), token, Symbol());
  const metric = 'trunkThighBendDeg';
  const { raw } = generatedReadings('rdl', MOVEMENTS.hinge, metric, 'trial', 1, token, () => true, 18);
  const clip = calibrated(raw, metric);
  const intact = filmFindings(clip);
  if (intact.status !== 'observed') throw Error(intact.reason);
  expect(intact.findings[0]!.finding.observation).toMatchObject({ estimate: { value: 96, low: 94, high: 98 } });
  expect(numeric.suggest(originalLimit, intact.findings[0]!, after).status).toBe('withheld');
  const { valueDeg, intervalDeg } = generatedHinge('trial').complete.deliveries[0]!;
  expect({ valueDeg, intervalDeg }).toEqual({ valueDeg: 70, intervalDeg: { low: 68, high: 72 } });
  Object.assign(clip.deliveries[0]!, { valueDeg, intervalDeg });
  for (const trial of [clip, calibrated(raw, metric, valueDeg)]) {
    const damaged = filmFindings(trial);
    if (damaged.status !== 'withheld') throw Error('Unrelated calibration was accepted');
    expect(numeric.suggest(originalLimit, damaged, after).status).toBe('withheld');
  }
});

test('only the issued calibration with its original clip and intact values can pass', () => {
  const { complete } = generatedHinge();
  const delivery = complete.deliveries[0]!;
  const { reading, capture, ...result } = delivery;
  expect(filmFindings({ ...complete, deliveries: [{ ...delivery }] }).status).toBe('withheld');
  for (const [valueDeg, low, high] of [
    [95, 96, 94], [92, 93, 97], [98, 93, 97], [95, -1, 97], [95, 93, 181],
    [95, 89, 97], [95, 93, 101], [NaN, 93, 97], [95, NaN, 97], [95, 93, Infinity],
  ] as const) {
    const invalid = issueFilmCalibration(reading, capture, { ...result, valueDeg, intervalDeg: { low, high } });
    expect(filmFindings({ ...complete, deliveries: [invalid] }).status).toBe('withheld');
  }
  for (const [target, key, next] of [
    [capture, 'clipToken', Symbol()], [capture, 'reviewToken', Symbol()], [delivery, 'confidence', 'high'],
    [delivery, 'valueDeg', 96], [delivery.intervalDeg, 'low', 94],
  ] as const) {
    const initial = Reflect.get(target, key);
    Reflect.set(target, key, next);
    expect(filmFindings(complete).status).toBe('withheld');
    Reflect.set(target, key, initial);
  }
  expect(filmFindings(complete).status).toBe('observed');
});

test('a second clip or a missing rep cannot be hidden in a valid batch', () => {
  const { complete } = generatedHinge('original', 2);
  const { raw } = generatedReadings('rdl', MOVEMENTS.hinge, 'trunkThighBendDeg', 'original', 2, Symbol(), () => true);
  const { angles } = complete;
  const other = generatedHinge('original', 2).complete;
  const ok = filmFindings(complete);
  if (ok.status !== 'observed') throw Error(ok.reason);
  expect(ok.findings.map(f => f.finding.rep)).toEqual([0, 1]);
  expect(filmFindings({ ...complete, filming: other.filming }).status).toBe('withheld');
  for (const bad of [other.angles.reps[1]!, raw.angles.reps[1]!, angles.reps[0]!]) {
    const mixed = { ...angles, reps: [angles.reps[0]!, bad] };
    expect(filmFindings({ ...complete, angles: mixed }).status).toBe('withheld');
  }
});

test.each(stages)('rejects a ready %s with contradictory camera support', at => {
  const { complete } = generatedHinge(at);
  const { filming } = complete;
  if (filming.status !== 'ready') throw Error('Expected generated side view');
  const { evidence } = filming;
  const window = evidence.window!;
  const target = filming.measurements[0]!;
  expect(filmFindings(complete).status).toBe('observed');
  const changes = [
    { alignedS: 0 }, { chainS: 0 }, { simultaneousS: 0 }, { spanS: 0.01 },
    { spanS: 2 }, { spanS: NaN }, { alignedS: 2 }, { simultaneousS: 2 },
    { joints: [] }, { joints: ['leftShoulder', 'leftHip', 'leftKnee', 'leftAnkle'] },
  ];
  const broken = [
    ...changes.map(patch => ({ ...filming, evidence: { ...evidence, window: { ...window, ...patch } } })),
    { ...filming, fixes: [] }, { ...filming, measurements: [{ ...target, reason: 'camera_angle' }] },
  ];
  for (const camera of broken) {
    expect(filmFindings({ ...complete, filming: camera as typeof filming }).status).toBe('withheld');
  }
  const required = window.spanS * MIN_TRACKED_FRAME_SHARE;
  for (const simultaneousS of [required, required - 0.001]) {
    const camera = { ...filming, evidence: { ...evidence, window: { ...window, simultaneousS } } };
    expect(filmFindings({ ...complete, filming: camera }).status).toBe(simultaneousS === required ? 'observed' : 'withheld');
  }
  for (const reason of ['untrusted detail', { frames: [123] }]) {
    const invalid = { status: 'withheld', confidence: 'low', reason: 'invalid_input' };
    const uncertain = Object.assign({}, filming, { status: 'not_sure', reason });
    const unavailable = Object.assign({}, target, { status: 'unavailable', reason });
    expect(filmFindings({ ...complete, filming: uncertain })).toEqual(invalid);
    expect(filmFindings({ ...complete, filming: { ...filming, measurements: [unavailable] } })).toEqual(invalid);
  }
});

test.each(stages)('preserves explicit stops on the %s through guidance even with other invalid fields', at => {
  const emergency = guidanceStop('eligible_for_review', { ...safetyInput, checkIn: checkIn('chest_pain_or_pressure') });
  expect(emergency?.stop).toMatchObject({ route: 'emergency' });
  const { numeric, originalLimit, after } = generatedComparison(Symbol(), Symbol(), Symbol());
  const { complete } = generatedHinge(at);
  const { angles, filming } = complete;
  for (const entry of [complete, angles.capture, filming, angles, angles.reps[0]!.trunkThighBendDeg]) {
    Object.assign(entry, { stop: emergency!.stop });
    const blocked = filmFindings(complete);
    expect(blocked).toEqual(emergency);
    if (blocked.status !== 'withheld') throw Error('Emergency lost');
    expect(numeric.suggest(originalLimit, blocked, after)).toEqual(emergency);
    Reflect.deleteProperty(entry, 'stop');
  }
  Object.assign(complete, { stop: 'stopped' });
  Object.assign(filming, { stop: emergency!.stop, personId: 'other' });
  expect(filmFindings(complete)).toEqual(emergency);
});

test.each(stages)('does not discard unexpected fields on %s evidence', at => {
  const { complete } = generatedHinge(at);
  const { angles, filming } = complete;
  const rep = angles.reps[0]!;
  const angle = rep.trunkThighBendDeg;
  for (const entry of [complete, angles, angles.capture, angles.capture.applicability, angles.capture.expectedReps[0]!,
    angles.reps, rep, angle, angle.frame!, angle.joints[0]!, complete.deliveries[0]!.intervalDeg, rep.kneeInteriorDeg,
    filming, filming.evidence, filming.evidence.window!, filming.measurements[0]!, filming.evidence.targets.trunkThighBendDeg!]) {
    Object.assign(entry, { unexpected: true });
    expect(filmFindings(complete).status).toBe('withheld');
    Reflect.deleteProperty(entry, 'unexpected');
  }
  expect(filmFindings(complete).status).toBe('observed');
});

test.each(stages)('refuses duplicate, overlapping, reversed, inconsistent or truncated %s reps', at => {
  const { complete } = generatedHinge(at, 2);
  const { angles } = complete;
  const [first, last] = angles.reps;
  const begin = first!.trunkThighBendDeg;
  const end = last!.trunkThighBendDeg;
  const duplicate = { ...first!, index: 1, trunkThighBendDeg: { ...begin, rep: 1 } };
  const reversed = { ...last!, index: 0, trunkThighBendDeg: { ...end, rep: 0 } };
  const intact = filmFindings(complete);
  if (intact.status !== 'observed') throw Error(intact.reason);
  if (at === 'original') {
    const { numeric, before } = generatedComparison(Symbol(), Symbol(), Symbol());
    expect(numeric.consider(intact.findings, before)).toMatchObject({ status: 'withheld', reason: 'ambiguous' });
  }
  for (const reps of [
    [first!, duplicate], [first!, { ...last!, startT: first!.endT - 0.1 }], [reversed, duplicate],
    [first!, { ...last!, trunkThighBendDeg: { ...end, frame: { ...end.frame!, index: begin.frame!.index } } }],
    [first!, { ...last!, trunkThighBendDeg: { ...end, frame: { ...end.frame!, index: begin.frame!.index - 1 } } }],
    [first!],
  ]) {
    expect(filmFindings({ ...complete, angles: { ...angles, reps } }).status).toBe('withheld');
  }
  // Even if the reader also reports overlapping cycles, the chronology itself must be valid.
  const startT = first!.endT - 0.1;
  Object.assign(angles.capture.expectedReps[1]!, { startT });
  Object.assign(last!, { startT });
  expect(filmFindings(complete).status).toBe('withheld');
});

test.each(stages)('cuts before reading cannot make a partial %s set usable', at => {
  let cuts = 0;
  function cut(keep: (t: number) => boolean) {
    const { complete } = generatedHinge(at, 2, Symbol(), keep);
    const { capture, reps } = complete.angles;
    expect(capture.countAssessment.wholeSetSeen).toBe('no');
    expect(filmFindings(complete).status).toBe('withheld');
    cuts++;
    return reps.length;
  }
  // At the second turnaround both readers still return the same single completed cycle.
  for (let i = 4; i <= 40; i++) {
    const t = i / 5;
    const prefix = cut(x => x <= t);
    const suffix = cut(x => x >= t);
    if ([5.6, 6.8, 7.2, 7.6].includes(t)) expect(prefix).toBe(1);
    if (t === 2.8) expect(suffix).toBe(1);
    cut(x => Math.abs(x - t) > 0.15);
    if (i <= 20) cut(x => x >= t && x <= 8.8 - t);
  }
  expect(cuts).toBe(128);
});

test.each(stages)('requires an independent affirmative whole-set decision on the %s', at => {
  const { complete } = generatedHinge(at);
  const { capture } = complete.angles;
  expect(filmFindings(complete).status).toBe('observed');
  for (const answer of [null, { wholeSetSeen: 'not_sure', count: null }, { wholeSetSeen: 'no', count: 1 },
    { wholeSetSeen: 'not_sure', count: 1 }, { wholeSetSeen: 'yes', count: 2 }]) {
    Object.assign(capture, { countAssessment: answer });
    expect(filmFindings(complete).status).toBe('withheld');
  }
  const two = generatedHinge(at, 2).complete;
  two.angles.reps.pop();
  two.angles.capture.expectedReps.pop();
  expect(filmFindings(two).status).toBe('withheld');
});

test.each(stages)('matches each %s measurement to the reader-selected instant', at => {
  const { complete } = generatedHinge(at);
  const { capture, reps } = complete.angles;
  const reference = capture.expectedReps[0]!;
  const angle = reps[0]!.trunkThighBendDeg;
  expect(angle.frame).not.toBe(reference.frame);
  expect(filmFindings(complete).status).toBe('observed');
  for (const [obj, key, changed] of [
    [reference, 'frame', angle.frame],
    [angle.frame!, 'index', 0], [angle.frame!, 't', angle.frame!.t + 0.01],
    [reference.frame!, 'index', 0], [reference.frame!, 't', reference.frame!.t + 0.01],
    [reference, 'metric', 'kneeInteriorDeg'], [reference, 'rawReviewDeg', angle.rawReviewDeg! + 1],
    [angle, 'rawReviewDeg', angle.rawReviewDeg! + 1],
  ] as const) {
    const prior = Reflect.get(obj, key);
    Reflect.set(obj, key, changed);
    expect(filmFindings(complete).status).toBe('withheld');
    Reflect.set(obj, key, prior);
  }
  expect(filmFindings(complete).status).toBe('observed');
});

test.each(stages)('checks single and paired clip-wide camera swaps on the %s for agreement', at => {
  const { input, complete } = generatedHinge(at);
  const { angles } = complete;
  const rep = angles.reps[0]!;
  const otherCamera = { nearSide: 'left', rollDeg: 4, facing: -1 } as const;
  const other = analyzeAngleEvidence(input, otherCamera).reps[0]!;
  const fields: [object, string, unknown][] = [[rep.trunkLeanDeg, 'facing', other.trunkLeanDeg.facing]];
  for (const key of ['nearSide', 'rollDeg', 'facing'] as const) fields.push([angles.capture.camera, key, otherCamera[key]]);
  for (const metric of ['kneeInteriorDeg', 'trunkThighBendDeg', 'trunkLeanDeg', 'elbowInteriorDeg', 'thighAboveLevelDeg'] as const) {
    for (const key of ['confirmedSide', 'rollDeg'] as const) fields.push([rep[metric], key, other[metric][key]]);
  }
  function swap([obj, key, value]: typeof fields[number]) {
    const prior = Reflect.get(obj, key);
    expect(prior).not.toBe(value);
    Reflect.set(obj, key, value);
    return () => Reflect.set(obj, key, prior);
  }
  expect(fields).toHaveLength(14);
  let pairs = 0;
  for (const [i, field] of fields.entries()) {
    const restore = swap(field);
    expect(filmFindings(complete).status).toBe('withheld');
    for (const next of fields.slice(i + 1)) {
      const undo = swap(next);
      // Even consistent replacement of both facing fields changes issued evidence.
      expect(filmFindings(complete).status).toBe('withheld');
      pairs++;
      undo();
    }
    restore();
  }
  expect(pairs).toBe(91);
  const two = generatedHinge(at, 2).complete;
  Object.assign(two.angles.capture.camera, { facing: otherCamera.facing });
  Object.assign(two.angles.reps[0]!.trunkLeanDeg, { facing: other.trunkLeanDeg.facing });
  expect(filmFindings(two).status).toBe('withheld');
  expect(filmFindings(complete).status).toBe('observed');
  for (const camera of [{ nearSide: 'left', rollDeg: 0 }, { nearSide: 'right', rollDeg: 4 },
    { nearSide: null, rollDeg: null }] as const) {
    const alt = analyzeAngleEvidence(input, camera).reps[0]!;
    const mixed = { ...alt, trunkThighBendDeg: rep.trunkThighBendDeg };
    expect(filmFindings({ ...complete, angles: { ...angles, reps: [mixed] } }).status).toBe('withheld');
  }
});

// The producer's joint chains are private. Exercise each through both real readers so drift fails here.
test.each([
  ['squat', MOVEMENTS.squat, 'kneeInteriorDeg'], ['hack_squat', MOVEMENTS.hackSquat, 'kneeInteriorDeg'],
  ['rdl', MOVEMENTS.hinge, 'trunkThighBendDeg'], ['deadlift', MOVEMENTS.deadlift, 'trunkThighBendDeg'],
  ['bench_press', MOVEMENTS.bench, 'elbowInteriorDeg'], ['overhead_press', MOVEMENTS.overheadPress, 'elbowInteriorDeg'],
] satisfies [ExerciseKind, Movement, FilmMetric][])('accepts the filming and angle reader joint chains for %s', (exercise, movement, metric) => {
  const { raw } = generatedReadings(exercise, movement, metric, 'original', 1, Symbol(), () => true);
  expect(filmFindings(raw).status).toBe('withheld');
  expect(filmFindings(calibrated(raw, metric)).status).toBe('observed');
});

test('a lost turnaround cannot make unchanged motion look like an improvement', () => {
  const tokens = { original: Symbol(), trial: Symbol(), retest: Symbol() };
  const { numeric, before, after } = generatedComparison(tokens.original, tokens.trial, tokens.retest);
  function read(at: Stage, gap = false) {
    const { raw, input } = generatedReadings('rdl', MOVEMENTS.hinge, 'trunkThighBendDeg', at, 1, tokens[at],
      t => !gap || Math.abs(t - 2.8) > 0.70, { original: 17, trial: 18, retest: 37 }[at]);
    const { capture, reps } = raw.angles;
    expect(input.frames).toHaveLength(gap ? 52 : 73);
    expect(input.bar).toHaveLength(gap ? 52 : 73);
    expect(capture.countAssessment.wholeSetSeen).toBe(gap ? 'no' : 'yes');
    expect(reps).toHaveLength(1);
    expect(filmFindings(raw).status).toBe('withheld');
    const angle = reps[0]!.trunkThighBendDeg;
    expect(angle.directEvidence).toBe(true);
    const valueDeg = Math.round(angle.rawReviewDeg!);
    expect(valueDeg).toBe(gap ? 80 : at === 'original' ? 95 : 96);
    return calibrated(raw, 'trunkThighBendDeg', valueDeg);
  }
  const first = filmFindings(read('original'));
  const repeated = filmFindings(read('retest'));
  if (first.status !== 'observed' || repeated.status !== 'observed') throw Error('Expected complete controls');
  const limit = numeric.consider(first.findings, before);
  expect(limit.status).toBe('possible');
  const result = repeated.findings[0]!;
  const repeat = after.review.retest!;
  const context = { ...after, review: { ...after.review, retest: { ...repeat, result: { ...result,
    finding: { ...result.finding, observation: repeat.result.finding.observation },
  } } } };
  const intact = read('trial');
  const trial = filmFindings(intact);
  if (trial.status !== 'observed') throw Error(trial.reason);
  expect(numeric.suggest(limit, trial.findings[0]!, context)).toMatchObject({ status: 'withheld', reason: 'insufficient_evidence' });
  const damaged = read('trial', true);
  for (const source of [damaged, intact]) {
    Object.assign(damaged.angles.capture, { countAssessment: source.angles.capture.countAssessment });
    const stopped = filmFindings(damaged);
    if (stopped.status !== 'withheld') throw Error('A partial trial supplied a finding');
    expect(numeric.suggest(limit, stopped, context).status).toBe('withheld');
  }
  // Overwrite both intact objects and the surrounding cycle in place, keeping the old identities.
  const target = intact.angles.reps[0]!;
  const partial = damaged.angles.reps[0]!;
  Object.assign(intact.angles.capture.expectedReps[0]!, damaged.angles.capture.expectedReps[0]!);
  Object.assign(target.trunkThighBendDeg, partial.trunkThighBendDeg);
  Object.assign(target, { startT: partial.startT, endT: partial.endT });
  const edited = filmFindings(calibrated(intact, 'trunkThighBendDeg', 80));
  if (edited.status !== 'withheld') throw Error('An in-place refresh hid a gap');
  expect(numeric.suggest(limit, edited, context).status).toBe('withheld');
});

test.each(stages)('rejects intact coverage after dropping blocks from the %s before both readers', at => {
  const token = Symbol();
  const { input, complete } = generatedHinge(at, 1, token);
  const { countAssessment } = complete.angles.capture;
  expect(filmFindings(complete).status).toBe('observed');
  let attempts = 0;
  let singleCycles = 0;
  for (const size of [1, 7, 21]) {
    for (let start = 0; start + size <= input.frames.length; start++) {
      const end = start + size - 1;
      const cut = generatedHinge(at, 1, token, t => t < input.frames[start]!.t || t > input.frames[end]!.t);
      expect(cut.input.frames).toHaveLength(input.frames.length - size);
      const { angles } = cut.complete;
      Object.assign(angles.capture, { countAssessment });
      expect(filmFindings(cut.complete).status).toBe('withheld');
      attempts++;
      if (angles.reps.length === 1) singleCycles++;
    }
  }
  expect(attempts).toBe(193);
  expect(singleCycles).toBeGreaterThan(0);
});

test('the sample binding is exact, private and lost on copies of any decision', () => {
  const { input, complete } = generatedHinge();
  const { angles } = complete;
  const { capture, reps } = angles;
  const reference = capture.expectedReps[0]!;
  const rep = reps[0]!;
  const delivery = rep.trunkThighBendDeg;
  const original = capture.countAssessment;
  const unassessed = readFilmSamples(input, capture.camera)!;
  expect(unassessed.countAssessment).toBeNull();
  expect(unassessed.angles).toEqual(analyzeAngleEvidence(input, capture.camera));
  expect(Object.keys(original).sort()).toEqual(['count', 'wholeSetSeen']);
  expect(Object.getOwnPropertySymbols(original)).toHaveLength(0);
  Object.assign(capture, { countAssessment: { ...original } });
  expect(filmFindings(complete).status).toBe('withheld');
  Object.assign(capture, { countAssessment: original });
  capture.expectedReps[0] = { ...reference };
  expect(filmFindings(complete).status).toBe('withheld');
  capture.expectedReps[0] = reference;
  Object.assign(rep, { trunkThighBendDeg: { ...delivery } });
  expect(filmFindings(complete).status).toBe('withheld');
  Object.assign(rep, { trunkThighBendDeg: delivery });
  expect(filmFindings(complete).status).toBe('observed');

  const frames = input.frames.map(f => ({ ...f, joints: { ...f.joints } }));
  const bar = input.bar!.map(p => ({ ...p }));
  const altered = { ...input, frames, bar };
  const answer = () => readFilmSamples(altered, capture.camera, () => ({ wholeSetSeen: 'yes', count: 1 }))!.countAssessment;
  const identical = answer();
  Object.assign(capture, { countAssessment: identical });
  expect(filmFindings(complete).status).toBe('observed');
  const frame = frames[25]!;
  const shoulder = { ...frame.joints.rightShoulder! };
  frame.joints.rightShoulder = shoulder;
  const point = bar[25]!;
  for (const [obj, key] of [[frame, 't'], [frame, 'aspectRatio'], [shoulder, 'x'], [shoulder, 'y'],
    [shoulder, 'confidence'], [point, 't'], [point, 'x'], [point, 'y'], [point, 'confidence']] as const) {
    const value = Reflect.get(obj, key);
    Reflect.set(obj, key, value + 1e-12);
    const changed = answer();
    Reflect.set(obj, key, value);
    Object.assign(capture, { countAssessment: changed });
    expect(filmFindings(complete).status).toBe('withheld');
  }
  function changeLength<P extends { t: number }>(samples: P[]) {
    const [removed] = samples.splice(25, 1);
    Object.assign(capture, { countAssessment: answer() });
    expect(filmFindings(complete).status).toBe('withheld');
    samples.splice(25, 0, removed!);
    samples.splice(26, 0, { ...removed!, t: removed!.t + 0.01 });
    Object.assign(capture, { countAssessment: answer() });
    expect(filmFindings(complete).status).toBe('withheld');
    samples.splice(26, 1);
  }
  changeLength(frames);
  changeLength(bar);
  Object.assign(capture, { countAssessment: identical });
  expect(filmFindings(complete).status).toBe('observed');
});

test('each reader must independently agree with the final samples even when the selected angle is unchanged', () => {
  const { input, complete } = generatedHinge();
  const { capture, reps } = complete.angles;
  const rep = reps[0]!;
  const delivery = rep.trunkThighBendDeg;
  const reference = capture.expectedReps[0]!;
  const original = capture.countAssessment;
  // An unrelated landmark away from the selected frame changes. The prior answer
  // must retain its first binding even if the assessor returns it from a cache.
  const frames = input.frames.map((f, i) => i !== 3 ? f : { ...f, joints: { ...f.joints,
    leftShoulder: { ...f.joints.leftShoulder!, x: f.joints.leftShoulder!.x + 1e-12 },
  } });
  const other = readFilmSamples({ ...input, frames }, capture.camera, () => original)!;
  expect(other.expectedReps[0]).toEqual(reference);
  const otherAngle = other.angles.reps[0]!.trunkThighBendDeg;
  expect(otherAngle.rawReviewDeg).toBe(delivery.rawReviewDeg);
  expect(otherAngle.directEvidence).toBe(true);
  expect(filmFindings(complete).status).toBe('observed');
  capture.expectedReps[0] = other.expectedReps[0]!;
  expect(filmFindings(complete).status).toBe('withheld');
  Object.assign(rep, { trunkThighBendDeg: otherAngle });
  Object.assign(complete.deliveries[0]!, { reading: otherAngle });
  expect(filmFindings(complete).status).toBe('withheld');
  capture.expectedReps[0] = reference;
  expect(filmFindings(complete).status).toBe('withheld');
  Object.assign(complete.deliveries[0]!, { reading: delivery });
  Object.assign(rep, { trunkThighBendDeg: delivery });
  expect(filmFindings(complete).status).toBe('observed');
});

test('rejects damaged body, bar, camera and assessment shapes before binding results', () => {
  const { input, complete } = generatedHinge();
  const { camera } = complete.angles.capture;
  const bad = [null, undefined, [], 'wrong', 42, true, {}];
  let calls = 0;
  const assess = () => { calls++; return { wholeSetSeen: 'yes' as const, count: 1 }; };
  function invalid(data: unknown, settings: unknown) {
    expect(readFilmSamples(data as typeof input, settings as typeof camera, assess)).toBeNull();
  }
  const frames = input.frames.slice(0, 3);
  const bar = input.bar!.slice(0, 3);
  const short = { ...input, frames, bar };
  invalid({ ...input, frames: input.bar, bar: input.frames }, camera);
  for (const value of bad) {
    invalid(value, camera);
    invalid(short, value);
    invalid({ ...short, frames: value }, camera);
    if (value != null) invalid({ ...short, bar: value }, camera);
    for (const i of [0, 1, 2]) {
      const changed = (row: unknown) => frames.map((f, j) => i === j ? row : f);
      invalid({ ...short, frames: changed(value) }, camera);
      invalid({ ...short, bar: bar.map((p, j) => i === j ? value : p) }, camera);
      invalid({ ...short, frames: changed({ ...frames[i], joints: { ...frames[i]!.joints, rightAnkle: value } }) }, camera);
    }
  }
  for (const i of [0, 1, 2]) {
    invalid({ ...short, frames: frames.map((f, j) => i === j ? bar[j] : f),
      bar: bar.map((b, j) => i === j ? frames[j] : b) }, camera);
    for (const patch of [{ joints: null }, { joints: [] }, { t: NaN }, { aspectRatio: 0 },
      { joints: { rightAnkle: { x: null, y: 0, confidence: 1 } } }]) {
      invalid({ ...short, frames: frames.map((f, j) => i === j ? { ...f, ...patch } : f) }, camera);
    }
    for (const patch of [{ x: null }, { y: undefined }, { confidence: NaN }, { t: Infinity }]) {
      invalid({ ...short, bar: bar.map((p, j) => i === j ? { ...p, ...patch } : p) }, camera);
    }
  }
  expect(calls).toBe(0);
  for (const answer of [...bad, { wholeSetSeen: 'yes', count: -1 }, { wholeSetSeen: 'no', count: 1 }]) {
    expect(readFilmSamples(input, camera, () => answer as never)?.countAssessment ?? null).toBeNull();
  }
  expect(readFilmSamples(input, camera, () => { throw Error('Failed assessment'); })).toBeNull();
});

test('damaged clip arguments and array entries withhold without losing an emergency', () => {
  const { input, complete } = generatedHinge('trial', 3);
  const emergency = guidanceStop('eligible_for_review', { ...safetyInput, checkIn: checkIn('chest_pain_or_pressure') });
  expect(emergency?.stop).toMatchObject({ route: 'emergency' });
  const { angles, deliveries, filming } = complete;
  const { capture } = angles;
  expect(filmFindings(complete).status).toBe('observed');
  function check(candidate: unknown) {
    expect(filmFindings(candidate as never).status).toBe('withheld');
    expect(filmFindings(Object.assign({}, candidate, { stop: emergency!.stop }) as never)).toEqual(emergency);
  }
  function corrupt(obj: object, key: PropertyKey, value: unknown) {
    const previous = Reflect.get(obj, key);
    Reflect.set(obj, key, value);
    try { check(complete); } finally { Reflect.set(obj, key, previous); }
  }
  for (const value of [null, undefined, [], 42, true, 'wrong', {}, input.frames, input.bar]) {
    check(value);
    check({ bar: value });
    for (const key of ['angles', 'filming', 'deliveries']) corrupt(complete, key, value);
    for (const key of ['countAssessment', 'expectedReps', 'camera', 'applicability']) corrupt(capture, key, value);
    for (const key of ['reps', 'capture']) corrupt(angles, key, value);
    for (const key of ['measurements', 'evidence', 'capture']) corrupt(filming, key, value);
    for (const array of [angles.reps, deliveries, capture.expectedReps, angles.reps[0]!.trunkThighBendDeg.joints,
      filming.evidence.window!.joints]) {
      for (const i of [0, Math.floor(array.length / 2), array.length - 1]) corrupt(array, i, value);
    }
  }
  expect(filmFindings(complete).status).toBe('observed');
});


test('a direct ankle reading cannot replace an inferred ankle in place', () => {
  const token = Symbol();
  const { numeric, originalLimit, after } = generatedComparison(Symbol(), token, Symbol());
  const { input, complete } = generatedHinge('trial', 1, token);
  const direct = complete.angles.reps[0]!.trunkThighBendDeg;
  const { camera } = complete.angles.capture;
  const ankle = input.frames[direct.frame!.index]!.joints.rightAnkle!;
  Object.assign(ankle, { source: 'inferred' });
  const read = readFilmSamples(input, camera, () => ({ wholeSetSeen: 'yes', count: 1 }))!;
  const capture = { ...complete.angles.capture, expectedReps: read.expectedReps, countAssessment: read.countAssessment! };
  const clip = calibrated({ filming: { ...complete.filming, capture }, angles: { ...read.angles, capture } },
    'trunkThighBendDeg', 70);
  const selected = read.angles.reps[0]!.trunkThighBendDeg;
  expect(selected.directEvidence).toBe(false);
  expect(direct.directEvidence).toBe(true);
  expect(selected.frame).toEqual(direct.frame);
  expect(selected.rawReviewDeg).toBe(direct.rawReviewDeg);
  expect(filmFindings(clip).status).toBe('withheld');
  Object.assign(selected, direct);
  const blocked = filmFindings(clip);
  if (blocked.status !== 'withheld') throw Error('An inferred ankle was upgraded');
  expect(numeric.suggest(originalLimit, blocked, after).status).toBe('withheld');
});

test('no in-place edit of any reader field or assessment can reach a suggestion', () => {
  const token = Symbol();
  const { numeric, originalLimit, after } = generatedComparison(Symbol(), token, Symbol());
  const { complete } = generatedHinge('trial', 1, token);
  const { angles } = complete;
  const { capture } = angles;
  const control = filmFindings(complete);
  if (control.status !== 'observed') throw Error(control.reason);
  expect(numeric.suggest(originalLimit, control.findings[0]!, after).status).toBe('suggestion');
  let checked = 0;
  function visit(record: object) {
    for (const [key, value] of Object.entries(record)) {
      if (key === 'capture') continue;
      if (value && typeof value === 'object') visit(value);
      const replacement = typeof value === 'boolean' ? !value : typeof value === 'number' ? value + 0.01 :
        value === null ? 'changed' : null;
      Reflect.set(record, key, replacement);
      try {
        const result = filmFindings(complete);
        if (result.status !== 'withheld') throw Error('Changed reader field accepted: ' + key);
        expect(numeric.suggest(originalLimit, result, after).status).toBe('withheld');
        checked++;
      } finally {
        Reflect.set(record, key, value);
      }
    }
  }
  visit(angles);
  visit(capture.expectedReps);
  visit(capture.countAssessment);
  expect(checked).toBeGreaterThan(100);
  expect(filmFindings(complete).status).toBe('observed');
});
