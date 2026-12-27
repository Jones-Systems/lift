// What VoiceOver hears during a Form Check, and that its buttons stay reachable on any screen and text size.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { MC } from '../../../src/features/movement/copy';
import { FormCheckEntry } from '../../../src/features/movement/FormCheckEntry';
import { FormCheck } from '../../../src/features/movement/MovementCaptureFlow';
import { MovementReviewView } from '../../../src/features/movement/MovementReviewView';
import type { FormCheckTarget } from '../../../src/features/movement/ports';
import { reviewFromInput, sampleInput } from '../../../src/features/movement/review';
import { useSessionAssessments } from '../../../src/features/movement/useSessionAssessments';
import { CLIP, calibrationFor, clipResult, emptySummary, fakeCamera, fakeNative, fakeStore, liveRep, ports, REPLAY_CLIP } from './harness';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const target: FormCheckTarget = { exerciseKind: 'squat', exerciseLabel: 'Back squat', workoutSessionId: 'session-1' };
let said: string[] = [];
beforeEach(() => {
  said = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); });
  jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(text => { said.push(text); });
});
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });
const press = (id: string, event?: Parameters<typeof fireEvent.press>[1]) => fireEvent.press(screen.getByTestId(id), event);

const nativeTotal = 37;
const nativeReps = Array.from({ length: nativeTotal }, (_, index) => liveRep(index));

function expectNativeCountHidden() {
  const value = new RegExp(`(?<![0-9])${nativeTotal}(?![0-9])`);
  const text = screen.queryAllByText(value).map(node => node.props.children);
  const accessibility: string[] = [];
  function walk(node: unknown) {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!node || typeof node !== 'object') return;
    const { props = {}, children } = node as { props?: Record<string, unknown>; children?: unknown };
    for (const [key, prop] of Object.entries(props)) {
      if (key.startsWith('accessibility') || key.startsWith('aria-') || ['value', 'defaultValue', 'placeholder'].includes(key)) {
        const rendered = JSON.stringify(prop);
        if (rendered && value.test(rendered)) accessibility.push(`${key}: ${rendered}`);
      }
    }
    walk(children);
  }
  walk(screen.toJSON());
  expect({ text, accessibility, speech: said.filter(line => value.test(line)) }).toEqual({ text: [], accessibility: [], speech: [] });
}

async function openLive(onLiveCountReview?: jest.Mock) {
  const fake = fakeNative({ live: true }), camera = fakeCamera();
  await render(<FormCheck target={target} ports={ports({ fake, cameraView: camera.Camera, assessments: fakeStore().store })} onClose={() => {}}
    onLiveCountReview={onLiveCountReview} />);
  if (!onLiveCountReview) { await press('movement-mode-live'); await press('movement-open-live'); }
  return { fake, camera };
}

test('a video check says when the plate is marked, when analysis starts and when the review is ready', async () => {
  const fake = fakeNative();
  await render(<FormCheck target={target} ports={ports({ fake, assessments: fakeStore().store })} onClose={() => {}} />);
  await press('movement-choose-video');
  expectNativeCountHidden();
  expect(said).toEqual([]);
  await press('movement-anchor-target', { nativeEvent: { locationX: 108, locationY: 192 } });
  await press('movement-anchor-target', { nativeEvent: { locationX: 100, locationY: 200 } });
  expect(said).toEqual([MC.anchorSet, MC.anchorSet]);
  await press('movement-analyze');
  expect(said.at(-1)).toBe(MC.analyzing);
  expect(screen.getByTestId('movement-progress').props.accessibilityLabel).toBe(MC.analyzing);
  // Progress is read on the bar itself, not spoken over and over.
  await act(async () => { fake.emit('onAnalysisProgress', { clipId: CLIP, progress: 0.5, framesAnalyzed: 150 }); });
  expect(said).toHaveLength(3);
  const clip = clipResult(CLIP, 'squat', true);
  await act(async () => { fake.analysis.pending!.resolve({ ...clip, summary: emptySummary('squat', clip.calibration, nativeReps) }); });
  expectNativeCountHidden();
  expect(said.slice(3)).toEqual([MC.reviewReps]);
  expect(screen.getByTestId('movement-scroll').props.keyboardShouldPersistTaps).toBe('handled');
});

test.each(['summary', 'replay', 'starting check'] as const)('the native count never reaches live %s text, accessibility or speech', async mode => {
  const handBack = mode === 'starting check' ? jest.fn() : undefined;
  const { fake, camera } = await openLive(handBack);
  expectNativeCountHidden();
  if (!handBack) {
    await act(async () => { camera.last().onPlateAnchored!({ nativeEvent: { x: 0.31, y: 0.62, diameterConfirmed: true } }); });
    expect(said).toEqual([MC.anchorSet]);
  }
  await press('movement-live-start');
  await act(async () => {
    fake.emit('onLiveFrameSummary', { phase: 'eccentric', sessionId: 'live-1', timestampSec: 1, repCount: nativeTotal, inTargetZone: true,
      kneeDeg: 74, barDriftNorm: null, thermalState: 'nominal', processingFps: 59 });
    fake.emit('onLiveRepCompleted', { ...liveRep(nativeTotal - 1), sessionId: 'live-1' });
  });
  expect(screen.getByTestId('movement-hud-fps').props.children).toBe('59');
  expectNativeCountHidden();
  expect(said).toEqual(handBack ? [] : [MC.anchorSet]);
  await press('movement-live-stop');
  const recordedClip = mode === 'replay' ? { clipId: REPLAY_CLIP, uri: 'file:///synthetic.mov', truncated: false } : null;
  await act(async () => { fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', recordedClip,
    summary: emptySummary('squat', calibrationFor(null, false), nativeReps) }); });
  expectNativeCountHidden();
  if (recordedClip) {
    expect(screen.getByTestId('movement-analyzing')).toBeTruthy();
    const clip = clipResult(REPLAY_CLIP, 'squat', true);
    await act(async () => { fake.analysis.pending!.resolve({ ...clip, summary: emptySummary('squat', clip.calibration, nativeReps) }); });
    expect(screen.getByText(MC.estimatedReps(5))).toBeTruthy();
    expectNativeCountHidden();
  } else if (handBack) {
    expect(handBack).toHaveBeenCalledWith(expect.objectContaining({ estimatedRepCount: null }));
  } else {
    expect(screen.getByLabelText(MC.countPrompt).props.value).toBe('');
  }
});

test('an unreadable live set uses the same visibility fallback in speech and text', async () => {
  const { fake } = await openLive();
  expect(screen.getByText(MC.viewUnknown)).toBeTruthy();
  await press('movement-live-start');
  await press('movement-live-stop');
  await act(async () => { fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', recordedClip: null,
    summary: { ...emptySummary('squat', calibrationFor(null, false)), framesWithPose: 0 } }); });
  expect(said).toEqual(['I couldn’t check the view.']);
  expect(screen.getAllByText('I couldn’t check the view.')).toHaveLength(1);
  expect(screen.queryByText(MC.viewUnknown)).toBeNull();
  expect(screen.getByLabelText(MC.countPrompt).props.value).toBe('');
});

test('opening a built-in sample never speaks the rep-review instruction', async () => {
  await render(<FormCheck target={target} ports={ports()} onClose={() => {}} />);
  await press('movement-sample');
  expect(screen.getByText(MC.sampleNote)).toBeTruthy();
  expect(said).toEqual([]);
});

test('the live page scrolls, so Start, Stop and Cancel below the camera can be reached', async () => {
  await openLive();
  const scroll = screen.getByTestId('movement-scroll');
  expect(scroll.props.scrollEnabled).not.toBe(false);
});

test('the rep editor and unscored fallback expose the same names to VoiceOver', async () => {
  const review = reviewFromInput(sampleInput('squat', 450, null), { captureMode: 'post_clip', exerciseLabel: 'Back squat' });
  await render(<MovementReviewView review={review} store={null} />);
  expect(screen.getByText(MC.estimatedReps(5))).toBeTruthy();
  expect(screen.getByRole('button', { name: MC.confirmReps })).toBeTruthy();
  expect(screen.getByLabelText('Reps').props.value).toBe('');
  await fireEvent.press(screen.getByRole('button', { name: MC.confirmReps }));
  expect(screen.getByText(MC.confirmedReps(5))).toBeTruthy();
  expect(screen.queryByLabelText(/drift|speed|pass|depth|m\/s/i)).toBeNull();
});

test('with several movements on one screen, each form check button names its movement', async () => {
  const saved = fakeStore();
  const review = reviewFromInput(sampleInput('squat', 450, null), { captureMode: 'post_clip', exerciseLabel: 'Back squat' });
  const record = await saved.store.saveMovementAssessment(review.saveInput!, 'key');
  const assessments = { status: 'ready', newer: [], bySet: new Map([['set-1', record]]), byOccurrence: new Map(), reload() {}, added() {}, removed() {} };
  await render(<FormCheckEntry ports={ports()} target={target} assessments={assessments as never} sets={[{ id: 'set-1', setNumber: 1 }]} />);
  expect(screen.getByTestId('form-check-start').props.accessibilityLabel).toBe(`${MC.entry}, Back squat`);
  expect(screen.getByTestId(`form-check-badge-${record.id}`).props.accessibilityLabel).toBe('Form check, Back squat: Set 1 · Saved check');
});

test('deleting a saved form check asks aloud first, then says it is working and what happened', async () => {
  const saved = fakeStore();
  let answer = () => {};
  const slowly = <T,>(work: () => Promise<T>) => new Promise<T>(resolve => { answer = () => resolve(work()); });
  const store = { ...saved.store, saveMovementAssessment: (...args: Parameters<typeof saved.store.saveMovementAssessment>) => slowly(() => saved.store.saveMovementAssessment(...args)),
    deleteMovementAssessment: (...args: Parameters<typeof saved.store.deleteMovementAssessment>) => slowly(() => saved.store.deleteMovementAssessment(...args)) };
  const review = reviewFromInput(sampleInput('squat', 450, null), { captureMode: 'post_clip', exerciseLabel: 'Back squat' });
  await render(<MovementReviewView review={review} store={store} />);
  await press('movement-save');
  expect(said).toEqual([MC.saving]);
  await act(async () => { answer(); });
  await press('movement-delete');
  expect(said.slice(1)).toEqual([MC.saved, MC.deleteConfirm]);
  await press('movement-delete-confirm-action');
  expect(said.slice(3)).toEqual([MC.deleting]);
  await act(async () => { answer(); });
  expect(said.slice(4)).toEqual([MC.deleted]);
});

test('saved form checks that fail to load are said once, however many movements the workout has', async () => {
  const store = { ...fakeStore().store, listMovementAssessments: async () => { throw new Error('Synthetic failure'); } };
  function Workout() {
    const assessments = useSessionAssessments(store, '11111111-1111-4111-8111-111111111111');
    return <>{['Back squat', 'Deadlift'].map(exerciseLabel => <FormCheckEntry key={exerciseLabel} testID={exerciseLabel} ports={ports()}
      target={{ ...target, exerciseLabel }} assessments={assessments} sets={[]} />)}</>;
  }
  await render(<Workout />);
  await act(async () => {});
  expect(screen.getAllByText(MC.sessionAssessmentsFailed)).toHaveLength(2);
  expect(said).toEqual([MC.sessionAssessmentsFailed]);
});

test('each step of a check replaces the page, so VoiceOver goes to its heading', async () => {
  jest.useFakeTimers();
  try {
    const moves: string[] = [];
    jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation((node, type) => {
      moves.push(`${type} ${(node as unknown as { props: { children: string } }).props.children}`);
    });
    const wait = () => act(async () => { jest.advanceTimersByTime(2000); });
    const fake = fakeNative({ live: true });
    await render(<FormCheck target={target} ports={ports({ fake, cameraView: fakeCamera().Camera, assessments: fakeStore().store })} onClose={() => {}} />);
    await wait();
    // The sheet has just opened, and iPhone moves VoiceOver into it by itself.
    expect(moves).toEqual([]);
    await press('movement-choose-video'); await wait();
    expect(moves).toEqual([`focus ${MC.anchorTitle}`]);
    await press('movement-plate-small'); await wait();
    expect(moves).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: MC.cancel })); await wait();
    expect(moves.slice(1)).toEqual([`focus ${MC.title} · Back squat`]);
    await press('movement-mode-live'); await press('movement-open-live'); await wait();
    expect(moves.slice(2)).toEqual([`focus ${MC.liveAnchor}`]);
  } finally { jest.useRealTimers(); }
});
