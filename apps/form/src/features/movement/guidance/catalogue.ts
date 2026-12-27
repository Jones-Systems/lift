import type { Check, Metric, Option, Pattern } from '../../../pose/movementAssessment';
import type { ExerciseKind } from '../../../pose/types';

export const GUIDANCE_RULE_VERSION = 'movement-guidance/v2';

export const GUIDANCE_PREREQUISITES = ['F', 'U', 'M', 'P', 'R', 'L'] as const;
export type GuidanceRow = typeof GUIDANCE_PREREQUISITES[number] | 'G' | 'D' | 'H+' | 'H−'
  | 'Q1' | 'Q2' | 'Q6' | 'Q7';
type SourceId = `doi:10.${string}` | `pmid:${number}`;
type Angle = Extract<Metric, 'kneeInteriorDeg' | 'trunkThighBendDeg' | 'elbowInteriorDeg' | 'armElevationDeg'>;
export type Signal = 'heel' | Angle;
type Probe =
  | { factor: 'raised_heels'; result: 'depth'; from: 'flat'; to: 'raised' }
  | { factor: 'holding_on'; result: 'depth'; from: 'unsupported'; to: 'supported' }
  | { factor: 'range' | 'step_length' | 'hand_height' | 'assistance' | 'torso_position';
      result: 'angle'; settingDirection: 'up' | 'down'; signal: Angle; direction: 'up' | 'down' };

export type Practice = Omit<Option, 'doseId'> & { equipment: readonly string[] };
export type GuidanceRule = {
  // Null marks a candidate whose exercise or protocol cannot be confirmed by the current recognizer.
  exercise: ExerciseKind | null;
  variantId: string;
  pattern: Pattern;
  status: 'inactive' | 'reviewed';
  evidenceIds: readonly [SourceId, ...SourceId[]];
  signals: readonly { key: Signal; rows: readonly GuidanceRow[] }[];
  probe: Probe;
  question: string;
  alternatives: readonly [string, string, ...string[]];
  check: Check;
  practice: Practice;
  easier: Practice & { setupId: string; demand: 'lower' | 'needs_clinician_decision' };
};

const existingStop = 'existing-movement-stop';
function check(
  protocolId: string, instructions: string, keepConstant: Check['keepConstant'],
  supports: string, weakens: string,
): Check {
  return { protocolId, instructions, keepConstant, supports, weakens, stopRuleId: existingStop };
}

// Citations support task comparisons, with review of the filmed decision and each option still pending.
export const GUIDANCE_RULES: readonly GuidanceRule[] = [
  {
    exercise: 'squat', variantId: 'back-squat', pattern: 'squat', status: 'inactive',
    evidenceIds: ['pmid:41612762'],
    signals: [{ key: 'heel', rows: ['H+', 'H−'] }],
    probe: { factor: 'raised_heels', result: 'depth', from: 'flat', to: 'raised' },
    question: 'Does a heel wedge change where your squat bottoms out?',
    alternatives: ['The foot angle may change how you move.', 'Your balance or choice of depth may change.', 'Depth can vary between attempts.'],
    check: check('squat-heel-wedge/v1', 'Compare the squat with a firm heel wedge.',
      ['stance', 'shoes', 'load', 'depth intention', 'other support', 'effort', 'view', 'side'],
      'More depth gives you a setup to compare.', 'If depth looks the same, leave this option open.'),
    practice: {
      exerciseId: 'back-squat', setup: 'Firm heel wedge', cue: 'Use the wedge from the comparison.',
      equipment: ['barbell', 'heel-wedge'],
    },
    easier: {
      exerciseId: 'back-squat', setupId: 'squat-wedge-shorter-range', setup: 'Shorter range with the wedge',
      demand: 'needs_clinician_decision',
      cue: 'Keep the wedge and use your permitted shorter range.', equipment: ['barbell', 'heel-wedge'],
    },
  },
  {
    exercise: 'rdl', variantId: 'romanian-deadlift', pattern: 'hinge', status: 'inactive',
    evidenceIds: ['pmid:30662500'],
    signals: [{ key: 'trunkThighBendDeg', rows: ['Q2'] }],
    probe: { factor: 'range', result: 'angle', settingDirection: 'down', signal: 'trunkThighBendDeg', direction: 'down' },
    question: 'Would an earlier turnaround change the bend in your Romanian deadlift?',
    alternatives: ['You may have chosen the end point.', 'This version of the lift may ask for a different bend.'],
    check: check('rdl-turnaround/v1', 'Compare the same lift with an earlier turnaround.',
      ['start height', 'load', 'stance', 'grip', 'effort', 'view', 'side'],
      'A smaller bend shows a different way to set the range.', 'If the bend stays similar, the comparison is inconclusive.'),
    practice: {
      exerciseId: 'romanian-deadlift', setup: 'Earlier turnaround', cue: 'Use the end point you tried.',
      equipment: ['barbell'],
    },
    easier: {
      exerciseId: 'romanian-deadlift', setupId: 'rdl-lighter', setup: 'Lighter implement',
      demand: 'needs_clinician_decision',
      cue: 'Use the lighter option already available for this lift.', equipment: ['barbell'],
    },
  },
  {
    exercise: null, variantId: 'split-squat', pattern: 'lunge_single_leg', status: 'inactive',
    evidenceIds: ['doi:10.3389/fbioe.2023.1277493'],
    signals: [{ key: 'kneeInteriorDeg', rows: ['Q1'] }],
    probe: { factor: 'step_length', result: 'angle', settingDirection: 'up', signal: 'kneeInteriorDeg', direction: 'up' },
    question: 'Does a longer split stance change the bend of your front knee?',
    alternatives: ['Your step length may change how you distribute effort.', 'You may have shifted how much weight each leg carries.'],
    check: check('split-squat-step/v1', 'Compare with a longer step and the same depth target.',
      ['step width', 'load', 'depth target', 'effort', 'view', 'lead leg'],
      'A smaller bend gives you a reason to compare the longer step again.', 'A similar bend leaves the step length open.'),
    practice: { exerciseId: 'split-squat', setup: 'Longer step', cue: 'Use the step you compared.', equipment: [] },
    easier: {
      exerciseId: 'split-squat', setupId: 'split-squat-shorter-range', setup: 'Shorter range',
      demand: 'needs_clinician_decision',
      cue: 'Use your permitted shorter range.', equipment: [],
    },
  },
  {
    exercise: null, variantId: 'push-up', pattern: 'push', status: 'inactive',
    evidenceIds: ['pmid:21873902'],
    signals: [{ key: 'elbowInteriorDeg', rows: ['Q7'] }],
    probe: { factor: 'hand_height', result: 'angle', settingDirection: 'up', signal: 'elbowInteriorDeg', direction: 'down' },
    question: 'Does a higher hand position change your push-up range?',
    alternatives: ['The floor version may ask for more effort.', 'Pace or your intended depth may have differed.'],
    check: check('push-up-hand-height/v1', 'Compare with hands on a higher, steady support.',
      ['grip', 'feet', 'pace', 'depth intention', 'effort', 'view', 'side'],
      'More bend gives you a raised setup to practise.', 'Similar bend gives little reason to choose the raised setup.'),
    practice: {
      exerciseId: 'push-up', setup: 'Hands on a raised support', cue: 'Use the support you compared.',
      equipment: ['push-up-support'],
    },
    easier: {
      exerciseId: 'push-up', setupId: 'push-up-higher-support', setup: 'Hands on a higher support',
      demand: 'needs_clinician_decision',
      cue: 'Use the permitted higher support.', equipment: ['higher-push-up-support'],
    },
  },
  {
    exercise: null, variantId: 'pull-up', pattern: 'pull', status: 'inactive',
    evidenceIds: ['doi:10.1002/ejsc.12243'],
    // The press elbow-angle protocol does not qualify a pull-up measurement.
    signals: [],
    probe: { factor: 'assistance', result: 'angle', settingDirection: 'up', signal: 'elbowInteriorDeg', direction: 'down' },
    question: 'Does added assistance change your pull-up range?',
    alternatives: ['The load may change the range you use.', 'Grip or timing may change where you finish.'],
    check: check('pull-up-assistance/v1', 'Compare with the permitted assistance.',
      ['start', 'grip', 'end point intention', 'pace', 'effort', 'view', 'side'],
      'More bend gives you a reason to compare the assisted setup again.', 'A similar finish leaves the choice open.'),
    practice: {
      exerciseId: 'pull-up', setup: 'Assisted pull-up', cue: 'Use the assistance you compared.',
      equipment: ['pull-up-assistance'],
    },
    easier: {
      exerciseId: 'lat-pulldown', setupId: 'pulldown-lighter', setup: 'Lighter pulldown',
      demand: 'needs_clinician_decision',
      cue: 'Use the permitted lower load.', equipment: ['pulldown-station'],
    },
  },
  {
    exercise: null, variantId: 'unloaded-overhead-reach', pattern: 'overhead', status: 'inactive',
    evidenceIds: ['pmid:27475532'],
    signals: [{ key: 'armElevationDeg', rows: ['Q6'] }],
    // The torso setting measures inclination from vertical.
    probe: { factor: 'torso_position', result: 'angle', settingDirection: 'down', signal: 'armElevationDeg', direction: 'up' },
    question: 'Does your arm reach farther when you stand more upright?',
    alternatives: ['Torso position may change the reach.', 'The direction you reach or the effort you use may differ.'],
    check: check('unloaded-reach-torso/v1', 'Compare the same unloaded reach while standing more upright.',
      ['direction of reach', 'stance', 'effort', 'view', 'side'],
      'More reach shows a difference between the two setups.', 'Similar reach leaves the setup choice open.'),
    practice: {
      exerciseId: 'unloaded-overhead-reach', setup: 'Upright reach', cue: 'Use the torso position you compared.', equipment: [],
    },
    easier: {
      exerciseId: 'unloaded-overhead-reach', setupId: 'overhead-reach-shorter-range', setup: 'Shorter reach',
      demand: 'needs_clinician_decision',
      cue: 'Use your permitted shorter reach.', equipment: [],
    },
  },
];

export const GUIDANCE_RETEST = check(
  'repeat-original-setup/v1', 'After resting, compare with the original setup if it is still available to you.',
  ['exercise', 'variant', 'load', 'equipment', 'stance', 'range intention', 'effort', 'view', 'side'],
  'A repeatable change gives you another comparison.', 'An unclear result leaves the original choice open.',
);
