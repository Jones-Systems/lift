import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { ApiError } from '../../../src/api/transport';
import { MC } from '../../../src/features/movement/copy';
import { MovementReviewView } from '../../../src/features/movement/MovementReviewView';
import { badgeText, reviewFromInput, reviewFromLiveSummary, reviewFromRecord, sampleInput } from '../../../src/features/movement/review';
import { parseClipResult, toLiftSetInput, type MovementSetSummary } from '../../../src/native/movementVision';
import { analyzeLiftSet, computeMovementCapability, EXERCISE_KINDS, findProhibitedClaims, type ExerciseKind } from '../../../src/pose';
import { movementClaimApproved } from '../../../src/pose/approvedClaims';
import { collectStrings } from '../../../src/pose/copy';
import { generateClip, MOVEMENTS, squatMovement } from '../../../src/pose/fixtures';
import { CLIP, calibrationFor, clipResult, emptySummary, fakeStore, legacyInput, liveRep, record } from './harness';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));
afterEach(async () => { await cleanup(); });

const live = (exercise: ExerciseKind, reps: unknown[]) =>
  emptySummary(exercise, calibrationFor(null, false), reps) as unknown as MovementSetSummary;
const options = { captureMode: 'post_clip' } as const;
const restricted: { ruling: string; exercise: ExerciseKind; text: RegExp }[] = [
  { ruling: 'squat depth and target zone', exercise: 'hack_squat', text: /parallel|target zone|knee angle|thigh angle|74°|^Depth$/i },
  { ruling: 'torso lean and Body Scan', exercise: 'squat', text: /torso|body scan|leaned|degrees|42°/i },
  { ruling: 'hips first', exercise: 'deadlift', text: /hips first|hips rose|rose together|chest up/i },
  { ruling: 'heel lift and planted praise', exercise: 'squat', text: /heels stayed|heels rose|heels planted|heel rise/i },
  { ruling: 'hinge knee bend', exercise: 'rdl', text: /soft knees|too much knee|knee bend|74°/i },
  { ruling: 'mid-foot and overhead finish', exercise: 'overhead_press', text: /mid.foot|centered|centred|forward drift|finish guide/i },
  { ruling: 'lockout and finish zones', exercise: 'deadlift', text: /lockout|full extension|short finish|finish zone/i },
  { ruling: 'press depth and elbow range', exercise: 'bench_press', text: /chest.touch|full range|short rep|shoulder.start|elbow angle|69°/i },
  { ruling: 'bar path, drift and bench curve', exercise: 'bench_press', text: /bar path|drift|8\.5 cm|7%|press curve/i },
  { ruling: 'bar speed', exercise: 'deadlift', text: /bar speed|m\/s|0\.62|^Speed$/i },
  { ruling: 'loss and stop-earlier guidance', exercise: 'squat', text: /velocity loss|13%|stop earlier|end the set/i },
  { ruling: 'exact times, phase and pause', exercise: 'rdl', text: /2\.4 s|1\.7 s|0\.3 s|pause|approximate phase/i },
  { ruling: 'tempo and consistency', exercise: 'squat', text: /tempo|controlled|consistent rhythm|too fast/i },
  { ruling: 'rep grades, praise, cues and fault counts', exercise: 'bench_press', text: /^Pass$|^Watch$|^Issue$|old coaching|nothing to flag|what went well/i },
  { ruling: 'all five scores', exercise: 'overhead_press', text: /^(79|70|71|72|73|overall|ROM)$|out of 100|capability snapshot/i },
  { ruling: 'trends and resolution', exercise: 'squat', text: /vs baseline|recurring|resolved|improved|declined/i },
];

test.each(restricted)('withholds $ruling in a fresh clip, positive and negative live results, missing evidence and stored v1 reviews', async ({ exercise, text }) => {
  const outcomes = [
    reviewFromInput(sampleInput(exercise, 450), options),
    reviewFromLiveSummary(live(exercise, [liveRep(0, { meanConcentricVelocityMps: 0.62, barDriftMaxM: 0.085 })]), { exercise }),
    reviewFromLiveSummary(live(exercise, [liveRep(0, { reachedTargetZone: false, maxHipDeg: 137, maxElbowDeg: 121,
      minKneeDeg: 40, maxTorsoLeanDeg: 72, eccentricSec: 0.3, meanConcentricVelocityMps: 0.13 })]), { exercise }),
    reviewFromInput({ exercise, frames: [] }, options),
    reviewFromRecord(record('legacy', legacyInput(exercise))),
  ];
  for (const review of outcomes) {
    const view = await render(<MovementReviewView review={review} store={null} />);
    expect(screen.getByTestId('movement-review-title')).toHaveTextContent(review.exerciseLabel);
    expect(screen.queryByText(text)).toBeNull();
    expect(screen.queryByLabelText(text)).toBeNull();
    for (const id of ['movement-replay', 'movement-readout', 'movement-table', 'movement-critique', 'movement-scores']) {
      expect(screen.queryByTestId(id)).toBeNull();
    }
    expect(screen.getAllByText(MC.timingUnavailable)).toHaveLength(1);
    if (exercise === 'squat' || exercise === 'hack_squat') expect(screen.getAllByText(MC.heelUnavailable)).toHaveLength(1);
    if (review.source === 'saved') {
      expect(screen.getByText(MC.savedCheck)).toBeTruthy();
      expect(screen.queryByTestId('movement-confirmed-reps')).toBeNull();
      expect(screen.queryByTestId('movement-save')).toBeNull();
    } else {
      expect(screen.getByText(MC.unscored)).toBeTruthy();
      expect(review.saveInput).toEqual({ schemaVersion: 2, kind: 'unscored', exerciseKind: exercise, captureMode: review.captureMode,
        confirmedRepCount: null });
    }
    await view.unmount();
  }
});

test('the policy gates every legacy grade before the fresh review, including the ankle-based mid-foot estimate', () => {
  const input = sampleInput('squat', 450);
  const ankleOnly = { ...input, frames: input.frames.map(frame => {
    const { leftHeel, leftToe, rightHeel, rightToe, ...joints } = frame.joints;
    return { ...frame, joints };
  }) };
  expect(analyzeLiftSet(ankleOnly).checks.find(c => c.id === 'barOverMidfoot')?.status).not.toBe('withheld');
  expect(analyzeLiftSet(ankleOnly, ['barOverMidfoot']).checks.find(c => c.id === 'barOverMidfoot')).toMatchObject({ status: 'withheld' });
  expect(analyzeLiftSet(input, []).checks).toEqual([]);
  expect(analyzeLiftSet(input, []).reps.every(rep => rep.checks.length === 0)).toBe(true);
  for (const id of ['depth', 'torsoLean', 'hipsFirst', 'heelLift', 'hingeKnees', 'barOverMidfoot', 'lockout',
    'pressDepth', 'barPath', 'velocityLoss', 'eccentricTempo', 'tempoConsistency', 'trends@1']) expect(movementClaimApproved(id)).toBe(false);
});

test.each([
  { exercise: 'squat', movement: MOVEMENTS.squat, result: 'pass', captureMode: 'post_clip' },
  { exercise: 'squat', movement: squatMovement({ thighAboveLevel: -10, bottomLean: 40, heelRise: 0.04 }), result: 'issue', captureMode: 'live' },
  { exercise: 'hack_squat', movement: MOVEMENTS.hackSquat, result: 'pass', captureMode: 'post_clip' },
] as const)('the engine requires observed heels for $exercise ($result), and the review withholds its grade either way', async ({ exercise, movement, result, captureMode }) => {
  const clip = generateClip(movement, { fps: 30 });
  const input = toLiftSetInput(parseClipResult(clipResult(CLIP, exercise, false, clip), CLIP));
  const unseen = analyzeLiftSet(input);
  expect(unseen.abstained).toBeNull();
  expect(unseen.checks.find(check => check.id === 'heelLift')).toMatchObject({ status: 'withheld', reason: 'joints_not_seen', min: null, max: null });
  expect(unseen.reps.every(rep => rep.measures.heelRiseShareOfShin === null)).toBe(true);
  expect(computeMovementCapability(unseen).faultCounts).not.toHaveProperty('heelLift');

  const withHeels = { ...input, frames: input.frames.map((frame, i) => {
    const { leftHeel, rightHeel } = clip.frames[i]!.joints;
    return { ...frame, joints: { ...frame.joints, leftHeel, rightHeel } };
  }) };
  expect(analyzeLiftSet(withHeels).checks.find(check => check.id === 'heelLift')).toMatchObject({ status: result });
  for (const source of [input, withHeels]) {
    const review = reviewFromInput(source, { captureMode });
    const view = await render(<MovementReviewView review={review} store={null} />);
    expect(screen.getAllByText('Heel lift wasn’t measured.')).toHaveLength(1);
    expect(screen.queryByText(/heels stayed|heels rose|heel rise/i)).toBeNull();
    expect(screen.queryByLabelText(/heels stayed|heels rose|heel rise/i)).toBeNull();
    expect(review.saveInput).toEqual({ schemaVersion: 2, kind: 'unscored', exerciseKind: exercise, captureMode, confirmedRepCount: null });
    await view.unmount();
  }
});

test('view guidance names only an observed missing required joint, requests a side view, or admits it cannot check', async () => {
  const input = sampleInput('squat');
  const missing = { ...input, frames: input.frames.map(frame => {
    const { leftKnee, rightKnee, ...joints } = frame.joints;
    return { ...frame, joints };
  }) };
  expect(reviewFromInput(input, options).visibility).toBeNull();
  expect(reviewFromInput(missing, options).visibility).toBe('I couldn’t see your knee. Keep it in view or enter reps yourself.');
  expect(reviewFromInput({ ...input, protocol: { mode: 'offline', view: 'oblique', nominalFps: 30 } }, options).visibility).toBe('Film from the side.');
  expect(reviewFromInput({ ...input, frames: [] }, options).visibility).toBe('I couldn’t check the view.');
  expect(reviewFromInput({ ...input, frames: input.frames.map((frame, index) => index === 1 ? { ...frame, t: NaN } : frame) }, options))
    .toMatchObject({ estimatedRepCount: null, visibility: MC.reviewViewUnknown });
  expect(reviewFromRecord(record('old', legacyInput())).visibility).toBeNull();
});

test.each(['confirmed', 'retyped estimate', 'corrected', 'unconfirmed', 'unavailable'] as const)('a %s count saves only the person’s positive integer or null', async kind => {
  const { store } = fakeStore();
  const review = kind === 'unavailable' ? reviewFromLiveSummary(live('squat', [liveRep(0), liveRep(1)]), { exercise: 'squat' })
    : reviewFromInput(sampleInput('squat'), options);
  await render(<MovementReviewView review={review} store={store} />);
  if (kind === 'unavailable') {
    expect(screen.getByLabelText(MC.countPrompt).props.value).toBe('');
    expect(screen.queryByTestId('movement-estimated-reps')).toBeNull();
  } else {
    expect(screen.getByText('Estimated reps — 5. Check or edit before saving.')).toBeTruthy();
    expect(screen.queryByTestId('movement-confirmed-reps')).toBeNull();
  }
  expect(screen.queryByTestId('movement-rep-list')).toBeNull();
  if (kind === 'corrected' || kind === 'retyped estimate') {
    const field = screen.getByTestId('movement-rep-count-input');
    await fireEvent.changeText(field, '2.5');
    expect(screen.getByText(MC.wholeReps)).toBeTruthy();
    expect(screen.getByTestId('movement-save').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(field, kind === 'corrected' ? '4' : '5');
  }
  if (kind === 'confirmed') await fireEvent.press(screen.getByTestId('movement-confirm-reps'));
  const count = kind === 'confirmed' || kind === 'retyped estimate' ? 5 : kind === 'corrected' ? 4 : null;
  if (kind === 'confirmed') {
    const list = within(screen.getByTestId('movement-rep-list'));
    expect(list.getAllByText(/^Rep \d+$/).map(row => row.props.children)).toEqual(['Rep 1', 'Rep 2', 'Rep 3', 'Rep 4', 'Rep 5']);
    expect(list.queryByText(/speed|timing|unavailable|—/i)).toBeNull();
  } else expect(screen.queryByTestId('movement-rep-list')).toBeNull();
  expect(screen.getByText('Save this check without a score? Form won’t save a video with it.')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('movement-save'));
  expect(store.saveMovementAssessment.mock.calls[0]?.[0]).toEqual({ ...review.saveInput, confirmedRepCount: count });
  expect(screen.getByText('Saved without a score.')).toBeTruthy();
  if (count !== null) expect(screen.getByText(MC.confirmedReps(count))).toBeTruthy();
});

test('an unsupported server explains the unsaved check and leaves ordinary workout logging available', async () => {
  const { store } = fakeStore();
  store.saveMovementAssessment.mockRejectedValueOnce(new ApiError(501, 'unscored_review_unavailable', 'Unavailable'));
  const review = reviewFromInput(sampleInput('squat'), options);
  await render(<MovementReviewView review={review} store={store} />);
  await fireEvent.press(screen.getByTestId('movement-save'));
  expect(screen.getByText('This check couldn’t be saved without a score.')).toBeTruthy();
  expect(screen.getByText('You can still log your workout.')).toBeTruthy();
  expect(screen.queryByTestId('movement-saved')).toBeNull();
});

test('an uncertain save retries the same payload and key without accepting a count edit in between', async () => {
  const { store } = fakeStore();
  store.saveMovementAssessment.mockRejectedValueOnce(new ApiError(502, 'unsure', 'Reply lost', true));
  await render(<MovementReviewView review={reviewFromInput(sampleInput('squat'), options)} store={store} />);
  await fireEvent.press(screen.getByTestId('movement-save'));
  expect(screen.getByTestId('movement-save-unknown')).toBeTruthy();
  expect(screen.queryByTestId('movement-rep-count-input')).toBeNull();
  expect(screen.queryByTestId('movement-estimated-reps')).toBeNull();
  await fireEvent.press(screen.getByTestId('movement-save'));
  expect(store.saveMovementAssessment.mock.calls[1]).toEqual(store.saveMovementAssessment.mock.calls[0]);
  expect(screen.getByText(MC.saved)).toBeTruthy();
});

test('history retains the date, delete and confirmed count only on its versioned record', async () => {
  const old = record('old', legacyInput('squat', { exerciseLabel: 'Old coaching praise' }));
  const saved = record('new', { schemaVersion: 2, kind: 'unscored', exerciseKind: 'squat', captureMode: 'live', confirmedRepCount: 7 });
  const { store } = fakeStore([old, saved]);
  store.identities.observe({ items: [old, saved] });
  expect(badgeText()).toBe('Saved check');
  for (const item of [old, saved]) {
    const view = await render(<MovementReviewView review={reviewFromRecord(item)} store={store} />);
    expect(screen.getByText(MC.savedCheck)).toBeTruthy();
    expect(screen.getByText(/Dec 15/)).toBeTruthy();
    expect(screen.queryByText('Old coaching praise')).toBeNull();
    expect(screen.queryByTestId('movement-rep-list')).toBeNull();
    expect(screen.getByTestId('movement-delete')).toBeTruthy();
    if (item.schemaVersion === 2) expect(screen.getByText('Confirmed reps — 7')).toBeTruthy();
    else expect(screen.queryByTestId('movement-confirmed-reps')).toBeNull();
    await view.unmount();
  }
});

test('Form Check copy and rendered reviews make no prohibited claims', async () => {
  const copy = [...collectStrings(MC), MC.jointMissing('knee'), MC.estimatedReps(3), MC.confirmedReps(3), MC.checksCount(1), MC.checksCount(3)];
  for (const line of copy) expect([line, findProhibitedClaims(line)]).toEqual([line, []]);
  for (const exercise of EXERCISE_KINDS) {
    const input = sampleInput(exercise, 450);
    const rendered = [reviewFromInput(input, options), reviewFromInput(input, { ...options, sample: true }),
      reviewFromLiveSummary(live(exercise, [liveRep(0)]), { exercise }), reviewFromRecord(record('legacy', legacyInput(exercise)))];
    for (const review of rendered) {
      const view = await render(<MovementReviewView review={review} store={null} />);
      const visible = JSON.stringify(screen.toJSON(), (key, value) => key === 'style' || key === 'testID' ? undefined : value);
      expect(findProhibitedClaims(visible)).toEqual([]);
      await view.unmount();
    }
  }
});

test('cuts, hidden intervals and extra bar cycles never suggest the provisional total', async () => {
  const input = sampleInput('squat');
  const bar = input.bar!;
  const visible = (_: unknown, i: number) => i < 132 || i > 248;
  const cases = [
    { ...input, frames: input.frames.slice(0, 201), bar: bar.slice(0, 201) },
    { ...input, frames: input.frames.filter(visible), bar: bar.filter(visible) },
    { ...input, bar: bar.map((p, i) => ({ ...bar[2 * i % bar.length]!, t: p.t })) },
  ];
  expect(cases.map(c => analyzeLiftSet(c, []).reps.length)).toEqual([1, 4, 10]);
  for (const clip of cases) expect(reviewFromInput(clip, options).estimatedRepCount).toBeNull();
  const { store } = fakeStore();
  await render(<MovementReviewView review={reviewFromInput(cases[1]!, options)} store={store} />);
  expect(screen.queryByTestId('movement-estimated-reps')).toBeNull();
  expect(screen.queryByTestId('movement-confirm-reps')).toBeNull();
  const field = screen.getByLabelText(MC.countPrompt);
  expect(field.props.value).toBe('');
  await fireEvent.changeText(field, '5');
  expect(screen.queryByTestId('movement-rep-list')).toBeNull();
  await fireEvent.press(screen.getByTestId('movement-save'));
  expect(store.saveMovementAssessment.mock.calls[0]?.[0]).toMatchObject({ confirmedRepCount: 5 });
});

test('a complete body count without corresponding bar rows can be confirmed without making up a list', async () => {
  const input = sampleInput('squat');
  const clip = { ...input, bar: input.bar!.map(({ t }) => ({ ...input.bar![0]!, t })) };
  expect(analyzeLiftSet(clip, []).reps).toHaveLength(0);
  const review = reviewFromInput(clip, options);
  expect(review.estimatedRepCount).toBe(5);
  await render(<MovementReviewView review={review} store={null} />);
  await fireEvent.press(screen.getByTestId('movement-confirm-reps'));
  expect(screen.getByText(MC.confirmedReps(5))).toBeTruthy();
  expect(screen.queryByTestId('movement-rep-list')).toBeNull();
});

test('native whole-set decisions survive conversion and either counter can withhold a clip estimate', () => {
  const clip = clipResult(CLIP, 'squat', false);
  const accepted = { count: 5, wholeSetSeen: 'yes', confidence: 'medium', source: 'body', reason: 'body_only',
    turnaroundsSec: [1, 4, 7, 10, 13] } as const;
  const withheld = { count: null, wholeSetSeen: 'no', confidence: 'low', source: null, reason: 'end_cut', turnaroundsSec: [] } as const;
  const estimate = (countAssessment: MovementSetSummary['countAssessment']) => {
    const result = parseClipResult({ ...clip, summary: { ...clip.summary, countAssessment } }, CLIP);
    return reviewFromInput(toLiftSetInput(result), options).estimatedRepCount;
  };
  expect(estimate(undefined)).toBe(5);
  expect(estimate(accepted)).toBe(5);
  expect(estimate({ ...accepted, count: 1, turnaroundsSec: [1] })).toBeNull();
  expect(estimate(withheld)).toBeNull();
  const summary = { ...live('squat', [liveRep(0)]), countAssessment: accepted };
  expect(reviewFromLiveSummary(summary, { exercise: 'squat' }).estimatedRepCount).toBeNull();
  expect(reviewFromLiveSummary(summary, { exercise: 'deadlift' }).estimatedRepCount).toBeNull();
  expect(reviewFromLiveSummary({ ...summary, framesWithPose: 0 }, { exercise: 'squat' }).estimatedRepCount).toBeNull();
  expect(reviewFromLiveSummary({ ...summary, countAssessment: withheld }, { exercise: 'squat' }).estimatedRepCount).toBeNull();
});

test('two presses separated by an unseen return stay manual even with a legacy native estimate', async () => {
  const frames = [];
  const bar = [];
  const joint = (y: number) => ({ x: 0.5, y, confidence: 1 });
  for (let i = 0; i < 104; i += 1) {
    // Two 30-frame cycles after a 21-frame lead-in, then a final rest.
    const step = i < 21 || i >= 81 ? 0 : (i - 21) % 30 + 1;
    const phase = Math.min(step, 12, 30 - step) / 12;
    const wrist = joint(0.25 + 0.16 * (1 - Math.cos(Math.PI * phase)));
    const t = i / 30;
    frames.push({ t, aspectRatio: 1, joints: { leftWrist: wrist, leftHip: joint(0.4),
      leftElbow: joint(0.4), leftShoulder: joint(0.2), leftKnee: joint(0.65) } });
    bar.push({ t, ...wrist });
  }
  const input = { exercise: 'bench_press' as const, frames, bar };
  const clear = reviewFromInput(input, options);
  expect(clear.estimatedRepCount).toBe(2);
  const { store } = fakeStore();
  const view = await render(<MovementReviewView review={clear} store={store} />);
  expect(screen.getByText(MC.estimatedReps(2))).toBeTruthy();
  expect(screen.queryByText(/(?:full|good|complete|successful) reps/i)).toBeNull();
  await view.unmount();

  const keep = (_: unknown, i: number) => i < 47 || i > 53;
  const masked = { ...input, frames: frames.filter(keep), bar: bar.filter(keep) };
  expect(analyzeLiftSet(masked).countAssessment).toMatchObject({ count: null, reason: 'hidden_interval' });
  const review = reviewFromInput({ ...masked, nativeCountAssessment: {
    count: 1, source: 'bar', confidence: 'high', reason: 'agreement', wholeSetSeen: 'yes', turnaroundsSec: [1.1],
  } }, options);
  await render(<MovementReviewView review={review} store={store} />);
  for (const id of ['movement-estimated-reps', 'movement-confirm-reps', 'movement-rep-list', 'movement-scores']) {
    expect(screen.queryByTestId(id)).toBeNull();
  }
  expect(screen.getByLabelText(MC.countPrompt).props.value).toBe('');
  await fireEvent.changeText(screen.getByTestId('movement-rep-count-input'), '2');
  expect(screen.getByText(MC.confirmedReps(2))).toBeTruthy();
  expect(screen.queryByTestId('movement-rep-list')).toBeNull();
});
