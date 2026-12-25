// What VoiceOver hears during a Form Check, and that its buttons stay reachable on any screen and text size.
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { MC } from '../../../src/features/movement/copy';
import { FormCheckEntry } from '../../../src/features/movement/FormCheckEntry';
import { FormCheck } from '../../../src/features/movement/MovementCaptureFlow';
import type { FormCheckTarget } from '../../../src/features/movement/ports';
import { reviewFromInput, sampleInput } from '../../../src/features/movement/review';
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

test('with several movements on one screen, each form check button names its movement', async () => {
  const saved = fakeStore();
  const review = reviewFromInput(sampleInput('squat', 450, null), { captureMode: 'post_clip', exerciseLabel: 'Back squat' });
  const record = await saved.store.saveMovementAssessment(review.saveInput!, 'key');
  const assessments = { status: 'ready', bySet: new Map([['set-1', record]]), byOccurrence: new Map(), reload() {}, added() {}, removed() {} };
  await render(<FormCheckEntry ports={ports()} target={target} assessments={assessments as never} sets={[{ id: 'set-1', setNumber: 1 }]} />);
  expect(screen.getByTestId('form-check-start').props.accessibilityLabel).toBe(`${MC.entry}, Back squat`);
  expect(screen.getByTestId(`form-check-badge-${record.id}`).props.accessibilityLabel).toMatch(/^Form check, Back squat: Set 1 · /);
});
