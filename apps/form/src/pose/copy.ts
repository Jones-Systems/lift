// Pose copy. Pure strings so tests can check claims without rendering.
// Rules: describe only what is visible in these photos or this clip; every number is an estimate with a
// confidence; low confidence says "can't tell" and gives no number or cue. Photos and video stay on this
// device. No health claims of any kind; the banned term list is PROHIBITED_CLAIM_TERMS and the claims test.
import { RULES } from './thresholds';
import type {
  CheckId, ConfidenceLevel, CritiqueSeverity, ExerciseKind, LowConfidenceReason, PreSetIssue, PreSetUncertainty, RatioEstimate, RatioId, SetupIssue, WithheldReason,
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
  preSet: {
    ready: 'The main points for this lift are in view.',
    not_ready: 'Adjust your camera setup.',
    cant_tell: 'Can’t tell if everything is in view yet.',
    too_close: 'Move the camera back to leave room for the lift.',
    too_far: 'Move the camera closer so Form can see you clearly.',
    bar_not_seen: 'Move the camera so it can see the bar or weight plate.',
    bar_cut_off: 'Bring the bar or weight plate inside the frame.',
    bar_unavailable: 'Form has no bar view to check yet.',
    bar_uncertain: 'Form can’t see the bar clearly yet.',
    angle_uncertain: 'Form can’t confirm the camera angle yet.',
    side_unresolved: 'Form can’t tell which side is closer to the camera.',
    window_too_short: 'Give Form a moment to check the view.',
    frame_shape_unknown: 'Form can’t read the camera frame yet.',
    visibility_changes: 'Form can’t see all the points together yet.',
    wrong_angle: {
      side: 'Move the camera so it sees you from the side.',
      front: 'Move the camera so it faces you straight on.',
      oblique: 'Move the camera partway between the front and side.',
    },
    joint_not_seen: (part: string) => `Move the camera so it can see your ${part}.`,
    joint_uncertain: (part: string) => `Form can’t see your ${part} clearly yet.`,
    body_cut_off: (part: string) => `Bring your ${part} inside the frame.`,
  },
  review: {
    lowConfidence: 'Couldn’t see this clearly',
    looksLike: 'Looks like',
    tooClose: 'Too close to call from this film.',
    lifts: {
      squat: 'Barbell squat', hack_squat: 'Hack squat', rdl: 'Romanian deadlift', deadlift: 'Deadlift',
      bench_press: 'Bench press', overhead_press: 'Overhead press',
    } satisfies Record<ExerciseKind, string>,
    scope: {
      squat: 'Form looks at a side view only. It doesn’t check how your back rounds or your knees from the front.',
      hinge: 'Form looks at a side view only. It follows the line from hips to shoulders, not how your back rounds.',
      press: 'Form looks at a side view only. It doesn’t check your elbows or grip from the front.',
    },
    wentWellHeading: 'What went well',
    issuesHeading: 'Form issues and cues',
    proportionsNote: 'Torso lean expectations use your saved body proportions.',
    speedWithheld: 'Bar speed isn’t shown: confirm a plate size (for example 450 mm) to see metres per second.',
    proxyBar: 'Bar path follows your hands or shoulders because no bar tracking was available.',
  },
  withheld: {
    joints_not_seen: 'Couldn’t see the points this needs in enough of each rep.',
    no_reps: 'Couldn’t find a full rep in this clip.',
    setup: 'The camera setup made this hard to see.',
    camera_angle: 'Film from the side, level with your hips, to review this.',
    bar_not_seen: 'Couldn’t follow the bar in enough of each rep.',
    foot_not_seen: 'Couldn’t see your heel and toes, so this isn’t judged.',
    not_calibrated: 'Speeds need a plate size you’ve confirmed, so none are shown.',
    too_few_reps: 'Needs at least three reps to compare.',
  } satisfies Record<WithheldReason, string>,
  labels: {
    depth: 'Depth', eccentricTempo: 'Lowering', torsoLean: 'Torso lean', hipsFirst: 'Hips and chest', heelLift: 'Heels',
    lockout: 'Lockout', barOverMidfoot: 'Bar over mid-foot', hingeKnees: 'Hips back', pressDepth: 'Range', barPath: 'Bar path',
    tempoConsistency: 'Rhythm', velocityLoss: 'Bar speed',
  } satisfies Record<CheckId, string>,
  cues: {
    depth: 'Sit a little lower, until your hip crease is level with or just below your knees.',
    eccentricTempo: 'Control the lowering phase.',
    torsoLean: 'Brace and keep your chest up out of the bottom, so the bar stays over mid-foot.',
    hipsFirst: 'Drive your chest and hips up together out of the bottom.',
    hipsFirstPull: 'Push the floor away with your legs and hold your chest angle as the bar leaves the floor.',
    heelLift: 'Keep your whole foot planted and your weight over mid-foot.',
    lockout: 'Stand all the way up and finish tall at the top of each rep.',
    lockoutPress: 'Press to full arm extension at the top of each rep.',
    barOverMidfoot: 'Keep the bar balanced over mid-foot through the whole rep.',
    barOverMidfootPull: 'Keep the bar close to your legs from the floor to the top.',
    hingeKnees: 'Push your hips back further and keep a soft, steady bend in your knees.',
    pressDepthBench: 'Lower the bar until it lightly touches your chest.',
    pressDepthOverhead: 'Lower the bar to about chin height on each rep.',
    barPathBench: 'Press back towards your shoulders so the bar finishes over them.',
    barPathOverhead: 'Bring your head through once the bar passes your forehead, so it finishes over mid-foot.',
    tempoConsistency: 'Pick a count for the lowering phase and keep it the same on every rep.',
    velocityLoss: 'When bar speed drops this much, think about ending the set a rep or two earlier.',
  },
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

/** A finding as shown: medium confidence starts "Looks like"; high confidence is stated plainly. */
export function withConfidence(body: string, confidence: 'high' | 'medium'): string {
  const text = body.replace(/\.$/, '');
  if (confidence === 'medium') return `${POSE_COPY.review.looksLike} ${text.charAt(0).toLowerCase()}${text.slice(1)}.`;
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

/** What a withheld check says: the reason, never a cue. */
export function withheldSentence(reason: WithheldReason): string {
  return `${POSE_COPY.review.lowConfidence}. ${POSE_COPY.withheld[reason]}`;
}

export function preSetIssueText(issue: PreSetIssue | PreSetUncertainty): string {
  if (issue.code === 'joint_not_seen' || issue.code === 'body_cut_off' || issue.code === 'joint_uncertain') {
    return POSE_COPY.preSet[issue.code](`${issue.side} ${issue.part}`);
  }
  if (issue.code === 'wrong_angle') return POSE_COPY.preSet.wrong_angle[issue.view];
  return POSE_COPY.preSet[issue.code];
}

// Lift critique wording ---------------------------------------------------------------------------

const minus = '−';
const dash = '–';

/** "62°" style. */
export function degText(value: number): string {
  return `${Math.round(value)}°`;
}

/** "+4°" / "−10°": thigh angle against level. */
export function signedDegText(value: number): string {
  const r = Math.round(value);
  return `${r > 0 ? '+' : r < 0 ? minus : ''}${Math.abs(r)}°`;
}

/** The lean expected, quoted only when every flagged rep went past it: each rep is graded against its own depth. */
export function expectedLeanText(range: readonly [number, number] | null, maxDeg: number | undefined): string | null {
  return range && maxDeg !== undefined && Math.round(range[0]) > Math.round(maxDeg) ? degText(maxDeg) : null;
}

export function secondsText(value: number): string {
  return `${value.toFixed(1)} s`;
}

/** A range of numbers with one unit: "1.2–1.3 s", or one value when they round the same. */
export function rangeText(min: number, max: number, decimals: number, unit: string, unitOnEach = false): string {
  const a = min.toFixed(decimals); const b = max.toFixed(decimals);
  if (a === b) return `${a}${unit}`;
  return unitOnEach ? `${a}${unit}${dash}${b}${unit}` : `${a}${dash}${b}${unit}`;
}

/** Signed thigh angles: "+2° to +7°", or one value when they round the same. */
export function signedRangeText(min: number, max: number): string {
  const lo = Math.round(min); const hi = Math.round(max);
  return lo === hi ? signedDegText(lo) : `${signedDegText(lo)} to ${signedDegText(hi)}`;
}

/** Thigh angles for depth that was reached: "10°–14° below parallel", "at parallel", or signed. */
export function thighRangeText(min: number, max: number): string {
  const lo = Math.round(min); const hi = Math.round(max);
  if (hi < 0) return `${rangeText(-hi, -lo, 0, '°', true)} below parallel`;
  if (lo === 0 && hi === 0) return 'at parallel';
  return signedRangeText(lo, hi);
}

/** One-based rep numbers as words: "all 6 reps", "rep 3", "reps 4–5", "reps 1, 3 and 5". */
export function repsText(oneBased: readonly number[], total: number): string {
  const reps = [...new Set(oneBased)].sort((x, y) => x - y);
  if (reps.length === total && total > 1) return `all ${total} reps`;
  if (reps.length === 1) return `rep ${reps[0]}`;
  const groups: string[] = [];
  for (let i = 0; i < reps.length;) {
    let j = i;
    while (j + 1 < reps.length && reps[j + 1] === reps[j]! + 1) j += 1;
    groups.push(j > i ? `${reps[i]}${dash}${reps[j]}` : `${reps[i]}`);
    i = j + 1;
  }
  const list = groups.length > 1 ? `${groups.slice(0, -1).join(', ')} and ${groups[groups.length - 1]}` : groups[0]!;
  return `reps ${list}`;
}

const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Facts a sentence may use. Ranges are [min, max]; reps are one-based. */
export type FindingFacts = {
  exercise: ExerciseKind;
  total: number;
  reps: number[];
  range: [number, number] | null;
  knee?: [number, number] | null;
  extra?: string | null;
  tempo?: { min: number; max: number } | null;
  lossPct?: number | null;
  calibrated?: boolean;
  adapted?: boolean;
  /** Flagged reps whose size the camera missed. */
  unsized?: number[];
};

/** Which side of mid-foot the bar was on, from signed offsets (positive is in front). */
function barSide(range: FindingFacts['range'], front: string): string {
  if (!range || range[0] >= 0) return front;
  return range[1] <= 0 ? 'behind' : 'away from';
}

const isPull = (exercise: ExerciseKind) => exercise === 'deadlift';
const isPress = (exercise: ExerciseKind) => exercise === 'bench_press' || exercise === 'overhead_press';

/** "What went well" bullet for a check that passed. */
export function passSentence(id: CheckId, f: FindingFacts): string {
  const every = f.total > 1 ? `All ${f.total} reps` : 'The rep';
  const r = f.range;
  switch (id) {
    case 'depth': {
      const knee = f.knee ? `; knee angle ${rangeText(f.knee[0], f.knee[1], 0, '°', true)}` : '';
      return `${every} hit full depth (thighs ${r ? thighRangeText(r[0], r[1]) : 'at or below parallel'}${knee}).`;
    }
    case 'eccentricTempo': return `Controlled lowering on ${f.total > 1 ? 'every rep' : 'the rep'}${r ? ` (${rangeText(r[0], r[1], 1, ' s')})` : ''}.`;
    case 'torsoLean': return f.adapted
      ? `Torso lean at the bottom${r ? ` (${rangeText(r[0], r[1], 0, '°', true)})` : ''} fits your saved body proportions: longer thighs need more forward lean to keep the bar over mid-foot.`
      : `Torso lean at the bottom stayed within the expected range${r ? ` (${rangeText(r[0], r[1], 0, '°', true)})` : ''}.`;
    case 'hipsFirst': return isPull(f.exercise) ? 'Hips and shoulders rose together off the floor.' : 'Chest and hips rose together out of the bottom.';
    case 'heelLift': return 'Heels stayed planted.';
    case 'barOverMidfoot': return isPull(f.exercise) || f.exercise === 'rdl' ? 'Bar stayed close, over mid-foot, through the pull.' : 'Bar stayed tightly over mid-foot.';
    case 'lockout': return isPress(f.exercise) ? 'Arms reached full lockout at the top of every rep.' : 'Full lockout at the top of every rep.';
    case 'hingeKnees': return 'Hips did most of the bending while the knees stayed soft and steady.';
    case 'pressDepth': return f.exercise === 'bench_press'
      ? `Full range: the bar came all the way down on ${f.total > 1 ? 'every rep' : 'the rep'}${r ? ` (elbow angle ${rangeText(r[0], r[1], 0, '°', true)})` : ''}.`
      : `${every} started from the shoulders.`;
    case 'barPath': return f.exercise === 'bench_press' ? 'Bar path curved back over the shoulders on the way up.' : 'Bar finished over mid-foot.';
    case 'tempoConsistency': return 'Steady rhythm: lowering times stayed consistent across the set.';
    case 'velocityLoss': return `Bar speed held up to the last rep${f.lossPct != null ? ` (${Math.round(f.lossPct)}% slower than the fastest rep)` : ''}.`;
  }
}

/** What was seen for a check that was flagged (without the confidence prefix). */
export function issueSentence(id: CheckId, severity: CritiqueSeverity, f: FindingFacts): string {
  const who = repsText(f.reps, f.total);
  const r = f.range;
  const on = `on ${who}`;
  switch (id) {
    case 'depth': {
      const unsized = f.unsized ?? []; const sized = f.reps.filter(rep => !unsized.includes(rep));
      const parts = [
        ...(sized.length ? [`${repsText(sized, f.total)} stopped ${severity === 'issue' ? 'well' : 'just'} above parallel${r ? ` (${signedRangeText(r[0], r[1])} thigh angle)` : ''}`] : []),
        ...(unsized.length ? [`${repsText(unsized, f.total)} stopped above parallel, but the camera missed the lowest point, so how far isn’t shown`] : []),
      ];
      return capital(parts.join('; '));
    }
    case 'eccentricTempo': return `Fast descent${r ? ` (${rangeText(r[0], r[1], 1, ' s')})` : ''} ${on}`;
    case 'torsoLean': return `Torso leaned further forward than expected at the bottom${r ? ` (${rangeText(r[0], r[1], 0, '°', true)}${f.extra ? `; up to ${f.extra} expected` : ''})` : ''} ${on}`;
    case 'hipsFirst': return isPull(f.exercise) ? `Hips rose before the bar left the floor ${on}` : `Hips rose faster than chest out of the bottom ${on}`;
    case 'heelLift': return `Heels came up ${on}`;
    case 'barOverMidfoot': return `Bar drifted ${barSide(r, 'forward of')} mid-foot${f.extra ? ` (up to ${f.extra})` : ''} ${on}`;
    case 'lockout': return `Didn’t fully finish the top of ${who}`;
    case 'hingeKnees': return `Knees bent a lot compared with the hips ${on}`;
    case 'pressDepth': return f.exercise === 'bench_press'
      ? `Bar stopped short of the chest ${on}${r ? ` (elbow angle ${rangeText(r[0], r[1], 0, '°', true)})` : ''}`
      : `Reps started above the shoulders ${on}`;
    case 'barPath': return f.exercise === 'bench_press' ? `Bar drifted towards your feet on the way up ${on}` : `Bar finished ${barSide(r, 'in front of')} mid-foot${f.extra ? ` (${f.extra})` : ''} ${on}`;
    case 'tempoConsistency': return 'Lowering speed varied a lot across the set';
    case 'velocityLoss': return `Bar speed dropped ${f.lossPct != null ? `${Math.round(f.lossPct)}% ` : ''}by the end of the set`;
  }
}

/** The cue for a flagged check. */
export function cueFor(id: CheckId, f: FindingFacts): string {
  const c = POSE_COPY.cues;
  switch (id) {
    case 'eccentricTempo': return f.tempo
      ? `Control the lowering phase towards ${f.tempo.min}${dash}${f.tempo.max} s.` : c.eccentricTempo;
    case 'hipsFirst': return isPull(f.exercise) ? c.hipsFirstPull : c.hipsFirst;
    case 'lockout': return isPress(f.exercise) ? c.lockoutPress : c.lockout;
    case 'barOverMidfoot': return isPull(f.exercise) || f.exercise === 'rdl' ? c.barOverMidfootPull : c.barOverMidfoot;
    case 'pressDepth': return f.exercise === 'bench_press' ? c.pressDepthBench : c.pressDepthOverhead;
    // Bringing the head through moves a bar that is in front; one behind mid-foot gets the general cue.
    case 'barPath': return f.exercise === 'bench_press' ? c.barPathBench : f.range && f.range[0] < 0 ? c.barOverMidfoot : c.barPathOverhead;
    default: return c[id];
  }
}

/** Note on a lean finding that already allows for saved body proportions. */
export function leanAdaptedNote(): string {
  return 'This already allows for your saved body proportions.';
}

/** Summary line for a reviewed set. */
export function summaryText(exercise: ExerciseKind, reps: number, issues: number, wentWell: number, unseen = 0): string {
  const lift = POSE_COPY.review.lifts[exercise];
  const found = `${lift}: ${reps} ${reps === 1 ? 'rep' : 'reps'} reviewed.`;
  // With a check the camera couldn't follow, "nothing to work on" would be a guess.
  const todo = issues ? ` ${issues} ${issues === 1 ? 'thing' : 'things'} to work on,` : unseen ? '' : ' Nothing to work on,';
  return `${found}${todo} ${wentWell} went well.`;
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
