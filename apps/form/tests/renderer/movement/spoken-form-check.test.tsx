// What VoiceOver hears during a Form Check, and that its buttons stay reachable on any screen and text size.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { MC } from '../../../src/features/movement/copy';
import { FormCheckEntry } from '../../../src/features/movement/FormCheckEntry';
import { FormCheck } from '../../../src/features/movement/MovementCaptureFlow';
import { driftText, MovementReviewView } from '../../../src/features/movement/MovementReviewView';
import type { FormCheckTarget } from '../../../src/features/movement/ports';
import { reviewFromInput, sampleInput } from '../../../src/features/movement/review';
import { useSessionAssessments } from '../../../src/features/movement/useSessionAssessments';
import { CLIP, calibrationFor, clipResult, emptySummary, fakeCamera, fakeNative, fakeStore, liveRep, ports } from './harness';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const target: FormCheckTarget = { exerciseKind: 'squat', exerciseLabel: 'Back squat', workoutSessionId: 'session-1' };
let said: string[] = [];
beforeEach(() => {
  said = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); });
});
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });
const press = (id: string, event?: Parameters<typeof fireEvent.press>[1]) => fireEvent.press(screen.getByTestId(id), event);

async function openLive() {
  const fake = fakeNative({ live: true }), camera = fakeCamera();
  await render(<FormCheck target={target} ports={ports({ fake, cameraView: camera.Camera, assessments: fakeStore().store })} onClose={() => {}} />);
  await press('movement-mode-live');
  await press('movement-open-live');
  return { fake, camera };
}

test('a video check says when the plate is marked, when analysis starts and when the review is ready', async () => {
  const fake = fakeNative();
  await render(<FormCheck target={target} ports={ports({ fake, assessments: fakeStore().store })} onClose={() => {}} />);
  await press('movement-choose-video');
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
  await act(async () => { fake.analysis.pending!.resolve(clipResult(CLIP, 'squat', true)); });
  expect(said.slice(3)).toEqual([MC.reviewReady]);
});

test('a live check says the marked plate and each counted rep, once', async () => {
  const { fake, camera } = await openLive();
  await act(async () => { camera.last().onPlateAnchored!({ nativeEvent: { x: 0.31, y: 0.62, diameterConfirmed: true } }); });
  expect(said).toEqual([MC.anchorSet]);
  await press('movement-live-start');
  await act(async () => { fake.emit('onLiveRepCompleted', { ...liveRep(0), sessionId: 'live-1' }); });
  await act(async () => { fake.emit('onLiveRepCompleted', { ...liveRep(1), sessionId: 'live-1' }); });
  expect(said).toEqual([MC.anchorSet, MC.rep(1), MC.rep(2)]);
});

test('a set Form could not review says why instead of saying the review is ready', async () => {
  const { fake } = await openLive();
  await press('movement-live-start');
  await press('movement-live-stop');
  await act(async () => { fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', recordedClip: null,
    summary: emptySummary('squat', calibrationFor(null, false)) }); });
  expect(screen.getByTestId('movement-abstained')).toBeTruthy();
  expect(said).toHaveLength(1);
  expect(said[0]).not.toBe(MC.reviewReady);
  expect(screen.getAllByText(said[0]!).length).toBeGreaterThan(0);
});

test('the live page scrolls, so Start, Stop and Cancel below the camera can be reached', async () => {
  await openLive();
  const scroll = screen.getByTestId('movement-scroll');
  expect(scroll.props.scrollEnabled).not.toBe(false);
});

test('a rep is read with every number shown for it', async () => {
  const review = reviewFromInput(sampleInput('squat', 450, null), { captureMode: 'post_clip', exerciseLabel: 'Back squat' });
  await render(<MovementReviewView review={review} store={null} />);
  const shown = (id: string) => String(screen.getByTestId(id).props.children);
  const readout = String(screen.getByTestId('movement-readout').props.accessibilityLabel);
  expect(readout).toContain(shown('movement-readout-drift')); expect(readout).toContain(shown('movement-readout-speed'));
  const row = String(screen.getByTestId('movement-row-1').props.accessibilityLabel);
  for (const part of [driftText(review.reps[0]!, true), 'down', 'up', shown('movement-row-1-speed')]) expect(row).toContain(part);
});

test('with several movements on one screen, each form check button names its movement', async () => {
  const saved = fakeStore();
  const review = reviewFromInput(sampleInput('squat', 450, null), { captureMode: 'post_clip', exerciseLabel: 'Back squat' });
  const record = await saved.store.saveMovementAssessment(review.saveInput!, 'key');
  const assessments = { status: 'ready', newer: [], bySet: new Map([['set-1', record]]), byOccurrence: new Map(), reload() {}, added() {}, removed() {} };
  await render(<FormCheckEntry ports={ports()} target={target} assessments={assessments as never} sets={[{ id: 'set-1', setNumber: 1 }]} />);
  expect(screen.getByTestId('form-check-start').props.accessibilityLabel).toBe(`${MC.entry}, Back squat`);
  expect(screen.getByTestId(`form-check-badge-${record.id}`).props.accessibilityLabel).toMatch(/^Form check, Back squat: Set 1 · /);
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
