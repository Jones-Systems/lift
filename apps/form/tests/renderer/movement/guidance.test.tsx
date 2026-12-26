import { expect, test } from '@jest/globals';
import type { AdaptiveHold, AdaptiveRequest, Symptom } from '../../../../../services/api/src/planning/adaptive/contracts';
import { localStop, type Warning } from '../../../src/features/adaptive/safety';
import { emptyBaseline, emptyResult } from '../../../src/features/baseline/model';
import {
  GUIDANCE_PREREQUISITES, GUIDANCE_RETEST, GUIDANCE_RULES, GUIDANCE_RULE_VERSION, type GuidanceRule,
} from '../../../src/features/movement/guidance/catalogue';
import {
  consider, createMovementGuidance, suggest, type MovementGuidanceContext, type MovementGuidanceReview,
} from '../../../src/features/movement/guidance/guidance';
import { MovementVisionBridge } from '../../../src/native/movementVision';
import { collectStrings, findProhibitedClaims } from '../../../src/pose/copy';
import { checkFilming } from '../../../src/pose/filming';
import { generateClip, MOVEMENTS } from '../../../src/pose/fixtures';
import type { Film, FilmFinding, Observation, PreviewPoseEvent } from '../../../src/pose/movementAssessment';
import { movementRecognitionEnabled, recognize } from '../../../src/pose/recognition';
import { CLIP, fakeNative } from './harness';

// Invented reviewed rule. No production rule is made eligible by these fixtures.
const rule: GuidanceRule = {
  exercise: 'squat', pattern: 'squat', variantId: 'fixture-squat', status: 'reviewed',
  signals: [{ key: 'heel', rows: ['H+', 'H−'] }], probe: { factor: 'raised_heels', result: 'depth' },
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
  },
};

const checkIn = (value: Symptom = 'none'): AdaptiveRequest => ({
  planId: 'fixture-plan', expectedRevision: 1,
  turns: [
    { id: 'turn', at: '2026-01-01T12:00:00.000Z', source: 'user', facts: [{ id: 'answer', kind: 'symptoms', value }] },
  ],
});

const comparison: MovementGuidanceReview['comparisons'][number] = {
  protocolId: rule.check.protocolId, factor: 'raised_heels', registeredAtMs: 110,
  original: { id: 'original', fixedConditionsId: 'fixed', changedFactorValue: 'flat' },
  trial: { id: 'trial', fixedConditionsId: 'fixed', changedFactorValue: 'raised' },
  rows: [...GUIDANCE_PREREQUISITES, 'H+', 'H−', 'D', 'G'],
};
const review: MovementGuidanceReview = {
  generation: 1, openedAtMs: 10, purposeId: 'fixture-purpose', variantId: rule.variantId,
  side: 'left', view: 'side', confirmedHeelAtMs: 100,
  recognition: { status: 'identified', exercise: 'squat', pattern: 'squat', confidence: 'high', patternConfidence: 'high' },
  release: {
    ruleVersion: GUIDANCE_RULE_VERSION, expiresAtMs: 2_000_000, readerVersion: 'fixture-reader', basis: 'fixture-reference',
    fitVersion: 'fixture-fit', retestProtocolIds: [GUIDANCE_RETEST.protocolId],
  },
  comparisons: [comparison],
  followUp: {
    protocolId: rule.check.protocolId, originalAtMs: 100, trialAtMs: 120, rested: true, independentlyReviewedDepth: true,
  },
  permitted: [
    { exerciseId: rule.variantId, setupId: 'original', goalId: 'goal', equipmentIds: ['bar'] },
    { exerciseId: rule.variantId, setupId: 'trial', goalId: 'goal', equipmentIds: ['bar', 'wedge'] },
    { exerciseId: rule.easier.exerciseId, setupId: 'easier', goalId: 'goal', equipmentIds: ['bench'], easierThanSetupId: 'trial' },
  ],
};
const safetyInput: NonNullable<MovementGuidanceContext['safetyInput']> = {
  help: 'clear', attempt: 'complete', hold: null, checkIn: checkIn(), changedAtMs: 20,
};
const context: MovementGuidanceContext = {
  exercise: 'squat', variantId: rule.variantId, setupId: 'original', nowMs: 125, reviewGeneration: 1,
  goalId: 'goal', equipmentIds: ['bar', 'wedge', 'bench'], exclusions: [], ruleVersion: GUIDANCE_RULE_VERSION, demand: null,
  safety: 'eligible_for_review', safetyInput, review, movementRecognitionEnabled: true, movementGuidanceEnabled: true,
};

function film(observation: Observation, isTrial = false): FilmFinding {
  return {
    kind: 'film_finding', version: 1, readerVersion: 'fixture-reader', observedAtMs: isTrial ? 120 : 100, expiresAtMs: 1000,
    applicability: {
      exercise: 'squat', variantId: rule.variantId, view: 'side', side: 'left', purposeId: review.purposeId,
      reviewGeneration: 1, setupId: isTrial ? 'trial' : 'original',
    },
    finding: { status: 'observed', observation, rep: 0, basis: 'fixture-reference', confidence: 'high', view: 'side', side: 'left' },
  };
}

const original = film({ kind: 'heel', lifted: true, onsetDeg: { low: 19, value: 20, high: 21 } });
const trial = film({ kind: 'comparison', change: 'raised_heels', deeper: true }, true);
const engine = createMovementGuidance([rule]);
const limit = engine.consider([original], context);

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
    ...unknown, measurements: [{ target: 'reps', status: 'not_sure', reason: 'unknown_view' }],
  });
  const recognition = recognize(input);
  expect(recognition).toEqual(unknown);
  expect(consider([], { ...context, review: { ...review, recognition },
    movementRecognitionEnabled, movementGuidanceEnabled: false,
  })).toEqual({ status: 'withheld', confidence: 'low', reason: 'disabled' });
});

function expectBothWithheld(contextPatch: Partial<MovementGuidanceContext>, reason?: string) {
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
  expectBothWithheld({ movementGuidanceEnabled: 'true' } as unknown as Partial<MovementGuidanceContext>, 'disabled');
});

test('every real candidate stays inactive and carries only public source IDs and limited wording', () => {
  expect(GUIDANCE_RULES).toHaveLength(6);
  for (const candidate of GUIDANCE_RULES) {
    expect(candidate.status).toBe('inactive');
    expect(candidate.evidenceIds).toEqual(candidate.evidenceIds.filter(id => /^(doi:10\.\d+\/\S+|pmid:\d+)$/.test(id)));
    expect(candidate.evidenceIds.length).toBeGreaterThan(0);
    expect(new Set(candidate.alternatives).size).toBeGreaterThanOrEqual(2);
  }
  expect(consider([original], context)).toMatchObject({ status: 'withheld' });
  expect(suggest(limit, trial, context)).toMatchObject({ status: 'withheld' });
  const wording = collectStrings([GUIDANCE_RULES, engine.suggest(limit, trial, context)]);
  expect(wording.flatMap(findProhibitedClaims)).toEqual([]);
  expect(wording.filter(line => /\bpain\b|\bweakness\b/i.test(line))).toEqual([]);
});

test('missing, expired, overlong, future or unproven findings do not become observations', () => {
  expect(engine.consider([], context)).toMatchObject({ status: 'withheld', reason: 'insufficient_evidence' });
  for (const patched of [
    { expiresAtMs: context.nowMs }, { expiresAtMs: original.observedAtMs + 1_800_001 },
    { observedAtMs: context.nowMs + 1 }, { observedAtMs: NaN }, { readerVersion: 'other' },
    { finding: { ...original.finding, basis: 'unknown' } },
  ]) expect(engine.consider([{ ...original, ...patched }], context).status).toBe('withheld');
  expectBothWithheld({ nowMs: original.expiresAtMs });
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
  expectBothWithheld({ equipmentIds: ['wedge', 'bench'] });
  expectBothWithheld({ equipmentIds: ['bar', 'bench'] });
  expectBothWithheld({ exclusions: ['trial'] });
  expectBothWithheld({ exclusions: [rule.variantId] });
  expectBothWithheld({ goalId: 'a-different-goal' });
  for (const patch of [{ equipmentIds: ['bar', 'wedge'] }, { exclusions: [rule.easier.exerciseId] },
    { exclusions: [rule.easier.setupId] }, { review: { ...review, permitted: review.permitted.slice(0, 2) } },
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
    probe: { factor: 'range', result: 'angle', signal: 'trunkThighBendDeg', direction: 'down' },
  };
  const numericContext: MovementGuidanceContext = { ...context, review: { ...review, comparisons: [{
    ...comparison, factor: 'range', rows: [...GUIDANCE_PREREQUISITES, 'Q2', 'G'], minimumChange: 10,
  }] } };
  const numeric = createMovementGuidance([numericRule]);
  const bend = (value: number, isTrial: boolean) => film({
    kind: 'number', metric: 'trunkThighBendDeg', estimate: { low: value - 2, value, high: value + 2 },
  }, isTrial);
  const numericLimit = numeric.consider([bend(50, false)], numericContext);
  expect(numeric.suggest(numericLimit, bend(35, true), numericContext).status).toBe('suggestion');
  for (const value of [36, 49, 70, NaN]) {
    expect(numeric.suggest(numericLimit, bend(value, true), numericContext).status).toBe('withheld');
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
  expect(result.status === 'withheld' && result.stop).toBe(hold);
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
