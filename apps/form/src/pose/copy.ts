// Pose copy. Pure strings so tests can check claims without rendering.
// Rules: describe only what is visible in these photos or this clip; every number is an estimate with a
// confidence; low confidence says "can't tell" and gives no number or cue. Photos and video stay on this
// device. No health claims of any kind; the banned term list is PROHIBITED_CLAIM_TERMS and the claims test.
import { RULES } from './thresholds';
import type {
  CheckId, ConfidenceLevel, LowConfidenceReason, RatioEstimate, RatioId, ReviewLift, SetupIssue, WithheldReason,
} from './types';

export const POSE_COPY = {
  privacy: 'Photos and video stay on this device. Form keeps only the numbers you choose to save.',
  estimate: 'Estimated',
  confidence: { high: 'High confidence', medium: 'Medium confidence', low: 'Can’t tell' } satisfies Record<ConfidenceLevel, string>,
  scan: {
    scope: 'These are estimates from what’s visible in your photos. They aren’t a health check, and they don’t change your plan.',
    doesNot: 'Form can’t see bone lengths or how your joints are built, so it doesn’t try to.',
    clothing: 'Wear fitted clothing and stand on a plain background.',
    front: 'Face the camera with your arms straight out to the sides at shoulder height.',
    side: 'Turn so the camera sees your side, arms relaxed.',
    lowConfidence: 'Can’t tell from these photos.',
    retake: 'Retake the photo or enter measurements instead.',
  },
  ratios: {
    torsoToLeg: { label: 'Torso to legs', basis: 'Shoulder midpoint to hip midpoint, compared with hip to knee to ankle, from both photos.' },
    armSpanToHeight: { label: 'Arm span to height', basis: 'Wrist to wrist in the front photo plus an allowance for hands, compared with your height in the photo.' },
    upperArmToForearm: { label: 'Upper arm to forearm', basis: 'Shoulder to elbow, compared with elbow to wrist, in the front photo.' },
    shoulderToHip: { label: 'Shoulders to hips', basis: 'Distance between the shoulder points, compared with the distance between the hip points, in the front photo.' },
  } satisfies Record<RatioId, { label: string; basis: string }>,
  lowReason: {
    joints_not_seen: 'Some of the points this needs weren’t clear enough.',
    setup: 'The photo setup made this hard to see.',
    height_out_of_range: 'Check the height you entered.',
  } satisfies Record<LowConfidenceReason, string>,
  setup: {
    body_cut_off: 'Step back so your whole body, head to feet, is in the frame.',
    too_far: 'Move the camera closer so you fill more of the frame.',
    hard_to_see: 'Add light, or move somewhere with a plainer background.',
    not_facing_camera: 'Face the camera straight on.',
    not_side_on: 'Turn so the camera sees your side.',
    arms_not_out: 'Hold your arms straight out to the sides at shoulder height.',
    frame_shape_unknown: 'Form couldn’t read the shape of this picture. Try another one.',
    too_short: 'Record at least one full rep.',
  } satisfies Record<SetupIssue, string>,
  review: {
    scope: 'Form looks at a side view only. It doesn’t check how your back rounds, where the weight travels, or your knees from the front.',
    lowConfidence: 'Couldn’t see this clearly',
    looksLike: 'Looks like',
    lifts: { squat: 'Squat', rdl: 'Romanian deadlift', deadlift: 'Deadlift' } satisfies Record<ReviewLift, string>,
  },
  withheld: {
    joints_not_seen: 'Couldn’t see the points this needs in enough of each rep.',
    no_reps: 'Couldn’t find a full rep in this clip.',
    setup: 'The camera setup made this hard to see.',
  } satisfies Record<WithheldReason, string>,
  checks: {
    depth: {
      label: 'Depth',
      ok: 'your hips reached about knee height at the bottom',
      try: 'your hips stayed above your knees at the bottom',
      cue: 'If it feels comfortable, sit a little lower, until your hips are level with your knees.',
    },
    hipsFirst: {
      label: 'Standing up',
      ok: 'your chest and hips rose together',
      try: 'your hips rose before your chest on the way up',
      cue: 'Lead with your chest as you stand, so your shoulders and hips rise together.',
    },
    hingeKnees: {
      label: 'Hips back',
      ok: 'your hips did most of the bending',
      try: 'your knees bent a lot compared with your hips',
      cue: 'Push your hips back further and keep a soft bend in your knees.',
    },
  } satisfies Record<CheckId, { label: string; ok: string; try: string; cue: string }>,
  suggestions: {
    heading: 'May suit you',
    note: 'Suggestions don’t change your plan. Try one and keep what feels better.',
    longLegsSquat: {
      title: 'Heels-raised goblet squat',
      why: 'Your legs look long relative to your torso in these photos, which can make deep squats feel cramped.',
      tryThis: 'Try a slightly wider stance, or your heels on a small plate.',
    },
    longTorsoSquat: {
      title: 'Upright goblet squat',
      why: 'Your torso looks long relative to your legs in these photos, which often makes staying upright feel natural.',
      tryThis: 'Try a narrower stance and a slow lowering.',
    },
    longArmsHinge: {
      title: 'Dumbbell Romanian deadlift',
      why: 'Your arms look long relative to your height in these photos, so the weights start closer to your hands.',
      tryThis: 'Try a hip-width stance and keep the weights close to your legs.',
    },
    shortArmsHinge: {
      title: 'Raised-start hinge',
      why: 'Your arms look short relative to your height in these photos, so reaching the floor can take extra bending.',
      tryThis: 'Try starting from a raised surface, or a wider stance with hands inside the knees.',
    },
    longUpperArmPress: {
      title: 'Dumbbell floor press',
      why: 'Your upper arms look long relative to your forearms in these photos.',
      tryThis: 'Try dumbbells instead of a bar so your elbows can find their own path.',
    },
    broadShouldersRow: {
      title: 'One-arm dumbbell row',
      why: 'Your shoulders look broad relative to your hips in these photos.',
      tryThis: 'Try rowing one arm at a time so your shoulder can move freely.',
    },
  },
} as const;

export type SuggestionCopyId = Exclude<keyof typeof POSE_COPY.suggestions, 'heading' | 'note'>;

/** What the photos show for one ratio, in plain words. Low confidence never states a number or a direction. */
export function describeRatio(estimate: RatioEstimate): string {
  if (estimate.confidence === 'low') return POSE_COPY.scan.lowConfidence;
  const v = estimate.value;
  switch (estimate.id) {
    case 'torsoToLeg':
      return v < RULES.longLegsTorsoToLegBelow ? 'Your legs look long relative to your torso.'
        : v > RULES.longTorsoTorsoToLegAbove ? 'Your torso looks long relative to your legs.'
          : 'Nothing stands out about your torso and leg lengths.';
    case 'armSpanToHeight':
      return v > RULES.longArmsSpanAbove ? 'Your arm span looks longer than your height.'
        : v < RULES.shortArmsSpanBelow ? 'Your arm span looks shorter than your height.'
          : 'Your arm span looks about the same as your height.';
    case 'upperArmToForearm':
      return v > RULES.longUpperArmAbove ? 'Your upper arms look long relative to your forearms.'
        : 'Nothing stands out about your upper arm and forearm lengths.';
    case 'shoulderToHip':
      return v > RULES.broadShouldersAbove ? 'Your shoulders look broad relative to your hips.'
        : 'Nothing stands out about your shoulder and hip widths.';
  }
}

/** Card sentence for a check. Medium confidence starts "Looks like"; withheld gives the reason, never a cue. */
export function checkSentence(check: { id: CheckId; status: 'ok' | 'try' | 'withheld'; confidence: ConfidenceLevel; reason: WithheldReason | null }): string {
  if (check.status === 'withheld') return `${POSE_COPY.review.lowConfidence}. ${POSE_COPY.withheld[check.reason ?? 'joints_not_seen']}`;
  const body = POSE_COPY.checks[check.id][check.status];
  if (check.confidence === 'medium') return `${POSE_COPY.review.looksLike} ${body}.`;
  return `${body.charAt(0).toUpperCase()}${body.slice(1)}.`;
}

/** Terms no pose, scan or review string may contain (case-insensitive substring). */
export const PROHIBITED_CLAIM_TERMS: readonly string[] = Object.freeze([
  'diagnose', 'diagnosis', 'injury', 'injured', 'risk', 'safe', 'unsafe', 'posture', 'alignment', 'imbalance',
  'femur', 'pelvic', 'medical', 'clinical', 'treat', 'correct form', 'perfect',
]);

export function findProhibitedClaims(text: string): string[] {
  const lower = text.toLowerCase();
  return PROHIBITED_CLAIM_TERMS.filter(term => lower.includes(term));
}

/** Every string reachable from a value, for claim scanning. */
export function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach(item => collectStrings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach(item => collectStrings(item, out));
  return out;
}
