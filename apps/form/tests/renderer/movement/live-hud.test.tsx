import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { MC } from '../../../src/features/movement/copy';
import { FormCheck } from '../../../src/features/movement/MovementCaptureFlow';
import {
  REPLAY_CLIP, SAVED_PROPORTIONS, bodyScans, calibrationFor, clipResult, deferred, emptySummary, fakeCamera, fakeNative, fakeStore, liveRep, ports,
} from './harness';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

afterEach(async () => { await cleanup(); });

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const text = (id: string) => screen.getByTestId(id).props.children;
const frame = (overrides: Record<string, unknown> = {}) => ({
  sessionId: 'live-1', timestampSec: 1, phase: 'eccentric', repCount: 0, inTargetZone: false, kneeDeg: 120, hipDeg: 100, thighDeg: 30,
  torsoLeanDeg: 30, elbowDeg: null, side: 'left', poseConfidence: 0.9, barSource: 'tracked', barDriftNorm: 0.01, barDriftM: 0.02,
  thermalState: 'nominal', targetFps: 60, processingFps: 58.6, calibrated: false, ...overrides,
});

async function openLive(record: boolean, permission = 'granted') {
  const fake = fakeNative({ live: true, permission });
  const camera = fakeCamera();
  const { store } = fakeStore();
  await render(<FormCheck target={{ exerciseKind: 'squat', exerciseLabel: 'Back squat', workoutSessionId: 'session-1' }}
    ports={ports({ fake, cameraView: camera.Camera, assessments: store, bodyScans: bodyScans(SAVED_PROPORTIONS) })} onClose={() => {}} />);
  await press('movement-mode-live');
  expect(screen.getByText(MC.modeHelp.live)).toBeTruthy();
  await press('movement-open-live');
  expect(screen.getByTestId('movement-live')).toBeTruthy();
  if (!record) await fireEvent(screen.getByTestId('movement-live-record'), 'valueChange', false);
  return { fake, camera, store };
}

test('the starting check uses only the requested live squat and receives no automatic count', async () => {
  const fake = fakeNative({ live: true, permission: 'granted' });
  const onCount = jest.fn();
  await render(<FormCheck target={{ exerciseKind: 'squat' }} onLiveCountReview={onCount}
    ports={ports({ fake, cameraView: fakeCamera().Camera })} onClose={() => {}} />);
  for (const id of ['movement-choose-video', 'movement-mode', 'movement-sample', 'movement-live-record', 'movement-exercise-deadlift'])
    expect(screen.queryByTestId(id)).toBeNull();
  await press('movement-live-start');
  expect(fake.named('startLiveSession')[0]!.args[0]).toMatchObject({ exerciseKind: 'squat', record: false });
  await press('movement-live-stop');
  const summary = emptySummary('squat', calibrationFor(null, false), [liveRep(0)]);
  await act(async () => { fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', summary, recordedClip: null }); });
  expect(onCount).toHaveBeenCalledWith(expect.objectContaining({ exercise: 'squat', captureMode: 'live', source: 'live_summary', estimatedRepCount: null }));
  expect(screen.queryByTestId('movement-review')).toBeNull();
  expect(fake.named('analyzeClip')).toHaveLength(0);
});

test('the live HUD retains only camera state and telemetry and the native count stays internal', async () => {
  const { fake, camera, store } = await openLive(false);
  expect(camera.last()).toMatchObject({ anchorOnTap: true, showSkeleton: false, showGuides: false,
    showTargetZone: false, showBarPath: false });
  await act(async () => { camera.last().onPlateAnchored!({ nativeEvent: { x: 0.31, y: 0.62, diameterConfirmed: true } }); });
  expect(screen.getByText(MC.anchorSet)).toBeTruthy();
  await press('movement-live-start');
  for (const inTargetZone of [true, false]) {
    await act(async () => { fake.emit('onLiveFrameSummary', frame({ phase: 'eccentric', inTargetZone, kneeDeg: 74, repCount: 2,
      processingFps: 59 })); });
    await act(async () => { fake.emit('onLiveRepCompleted', { ...liveRep(0), sessionId: 'live-1' }); });
    expect(text('movement-hud-phase')).toBe(MC.hud.recording);
    expect(text('movement-hud-fps')).toBe('59');
    expect(text('movement-hud-thermal')).toBe('nominal');
    for (const id of ['movement-hud-depth', 'movement-hud-reps', 'movement-hud-tempo']) expect(screen.queryByTestId(id)).toBeNull();
  }
  await act(async () => { fake.emit('onLiveFrameSummary', frame({ sessionId: 'other', processingFps: 12 })); });
  expect(text('movement-hud-fps')).toBe('59');
  await press('movement-live-stop');
  expect(fake.named('stopLiveSession')[0]!.args).toEqual(['live-1']);
  await act(async () => { fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', recordedClip: null,
    summary: emptySummary('squat', calibrationFor(null, false), [liveRep(0), liveRep(1, { reachedTargetZone: false })]) }); });
  expect(fake.named('analyzeClip')).toHaveLength(0);
  expect(fake.named('disposeClip')).toHaveLength(0);
  expect(screen.getByLabelText(MC.countPrompt).props.value).toBe('');
  expect(screen.queryByTestId('movement-estimated-reps')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText(MC.countPrompt), '3');
  await press('movement-save');
  expect(store.saveMovementAssessment.mock.calls[0]![0]).toEqual({ schemaVersion: 2, kind: 'unscored',
    exerciseKind: 'squat', captureMode: 'live', workoutSessionId: 'session-1', confirmedRepCount: 3 });
  expect(screen.getByText(MC.saved)).toBeTruthy();
});

test('tapping Start twice while the camera starts opens one live session and never says tracking stopped', async () => {
  const { fake } = await openLive(false);
  // The camera takes a moment to start, and the native module refuses a second session while one is running.
  const starting = deferred<{ sessionId: string }>();
  let sessions = 0;
  jest.spyOn(fake.native, 'startLiveSession').mockImplementation(async () => {
    sessions += 1;
    if (sessions > 1) throw Object.assign(new Error('A live session is already running.'), { code: 'busy' });
    return starting.promise;
  });
  await press('movement-live-start');
  await press('movement-live-start');
  await act(async () => { starting.resolve({ sessionId: 'live-1' }); });
  expect(screen.getByTestId('movement-live-stop')).toBeTruthy();
  expect(screen.queryByText(MC.liveFailed)).toBeNull();
  expect(sessions).toBe(1);
});

async function stopWith(summary: unknown, record = false) {
  const opened = await openLive(record);
  await press('movement-live-start');
  await press('movement-live-stop');
  await act(async () => { opened.fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', summary, recordedClip: null }); });
  return opened;
}

test.each([true, false])('the live set saves without count or measurements when calibration is %s', async calibrated => {
  const summary = emptySummary('squat', {
    ...calibrationFor(null, false), ...(calibrated ? { calibrated: true, confirmedDiameterMm: 450, pixelsPerMeter: 350, detection: 'contour' } : {}),
  }, [liveRep(0, { barDriftMaxM: 0.05, meanConcentricVelocityMps: 0.5 })]);
  const { store } = await stopWith(summary);
  expect(screen.getByLabelText(MC.countPrompt).props.value).toBe('');
  expect(screen.queryByTestId('movement-estimated-reps')).toBeNull();
  await press('movement-save');
  expect(store.saveMovementAssessment.mock.calls[0]![0]).toEqual({ schemaVersion: 2, kind: 'unscored',
    exerciseKind: 'squat', captureMode: 'live', workoutSessionId: 'session-1', confirmedRepCount: null });
});

test('a stopped live set with no readable counts can be kept as an unscored check', async () => {
  const { store } = await stopWith(emptySummary('squat', calibrationFor(null, false), []));
  expect(screen.getByLabelText(MC.countPrompt).props.value).toBe('');
  await press('movement-save');
  expect(store.saveMovementAssessment.mock.calls[0]![0]).toMatchObject({ confirmedRepCount: null });
});

test.each(['stopped', 'interrupted'] as const)('a truncated recording when capture is %s never reaches the clip counter', async reason => {
  const { fake, store } = await openLive(true);
  await press('movement-live-start');
  await press('movement-live-stop');
  await act(async () => { fake.stop.pending!.resolve({ sessionId: 'live-1', reason,
    summary: emptySummary('squat', calibrationFor(null, false), [liveRep(0)]),
    recordedClip: { clipId: REPLAY_CLIP, uri: 'file:///synthetic.mov', truncated: true } }); });
  expect(fake.named('disposeClip').map(call => call.args[0])).toEqual([REPLAY_CLIP]);
  expect(fake.named('analyzeClip')).toHaveLength(0);
  expect(screen.queryByTestId('movement-estimated-reps')).toBeNull();
  expect(store.saveMovementAssessment).not.toHaveBeenCalled();
  if (reason === 'stopped') expect(screen.getByLabelText(MC.countPrompt).props.value).toBe('');
  else {
    expect(screen.getByText(MC.liveFailed)).toBeTruthy();
    expect(screen.queryByText(MC.viewUnknown)).toBeNull();
    expect(screen.queryByTestId('movement-save')).toBeNull();
  }
});

test('live HUD: Stop with a local replay analyses the recording, uses the clip counter, saves it and deletes the replay', async () => {
  const { fake, camera, store } = await openLive(true);
  await press('movement-live-start');
  expect(fake.named('startLiveSession')[0]!.args[0]).toMatchObject({ record: true });
  await act(async () => { camera.last().onPlateAnchored!({ nativeEvent: { x: 0.4, y: 0.7, diameterConfirmed: true } }); });
  await press('movement-live-stop');
  const summary = emptySummary('squat', calibrationFor(null, false), [liveRep(0)]);
  await act(async () => {
    fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', summary,
      recordedClip: { clipId: REPLAY_CLIP, uri: `file:///synthetic/${REPLAY_CLIP}.mov`, truncated: false } });
  });
  expect(screen.getByTestId('movement-analyzing')).toBeTruthy();
  const [clipId, options] = fake.named('analyzeClip')[0]!.args as [string, Record<string, unknown>];
  expect(clipId).toBe(REPLAY_CLIP);
  expect(options.plateAnchor).toEqual({ x: 0.4, y: 0.7, diameterMm: 450, diameterConfirmed: true });

  await act(async () => { fake.analysis.pending!.resolve(clipResult(REPLAY_CLIP, 'squat', true)); });
  expect(fake.named('disposeClip').map(c => c.args[0])).toEqual([REPLAY_CLIP]);
  expect(screen.getByText(MC.estimatedReps(5))).toBeTruthy();
  expect(screen.queryByTestId('movement-overlay-path-r1-eccentric')).toBeNull();
  await press('movement-save');
  expect(store.saveMovementAssessment.mock.calls[0]![0]).toMatchObject({ captureMode: 'live', workoutSessionId: 'session-1', confirmedRepCount: null });
});

test.each([0, 1])('a failed replay with native total %s removes the copy and still offers manual Save', async total => {
  const warning = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  try {
    const { fake, store } = await openLive(true);
    await press('movement-live-start'); await press('movement-live-stop');
    const summary = emptySummary('squat', calibrationFor(null, false), total === 1 ? [liveRep(0)] : []);
    await act(async () => { fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', summary,
      recordedClip: { clipId: REPLAY_CLIP, uri: 'file:///synthetic.mov', truncated: false } }); });
    expect(screen.getByTestId('movement-analyzing')).toBeTruthy();
    await act(async () => { fake.analysis.pending!.reject(new Error('Synthetic replay failure')); });
    expect(fake.named('disposeClip').map(call => call.args[0])).toEqual([REPLAY_CLIP]);
    expect(screen.getByLabelText(MC.countPrompt).props.value).toBe('');
    expect(screen.queryByTestId('movement-estimated-reps')).toBeNull();
    expect(screen.queryByTestId('movement-confirmed-reps')).toBeNull();
    expect(screen.queryByTestId('movement-rep-list')).toBeNull();
    if (total === 1) await fireEvent.changeText(screen.getByLabelText(MC.countPrompt), '3');
    await press('movement-save');
    expect(store.saveMovementAssessment.mock.calls[0]![0]).toMatchObject({ captureMode: 'live', confirmedRepCount: total === 1 ? 3 : null });
  } finally { warning.mockRestore(); }
});

test('live HUD: denied camera access explains itself and never opens the camera', async () => {
  const fake = fakeNative({ live: true, permission: 'undetermined' });
  fake.native.requestCameraPermission = async () => 'denied';
  const camera = fakeCamera();
  await render(<FormCheck target={{ exerciseKind: 'squat' }} ports={ports({ fake, cameraView: camera.Camera })} onClose={() => {}} />);
  await press('movement-mode-live');
  await press('movement-open-live');
  expect(screen.getByText(MC.livePermission)).toBeTruthy();
  expect(screen.queryByTestId('movement-live')).toBeNull();
  expect(camera.rendered).toHaveLength(0);
});

test('live HUD: closing while tracking stops the session, and a late replay is deleted', async () => {
  const { fake } = await openLive(true);
  await press('movement-live-start');
  await cleanup();
  expect(fake.named('stopLiveSession')).toHaveLength(1);
  const summary = emptySummary('squat', calibrationFor(null, false), [liveRep(0)]);
  await act(async () => {
    fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'destroyed', summary,
      recordedClip: { clipId: REPLAY_CLIP, uri: `file:///synthetic/${REPLAY_CLIP}.mov`, truncated: false } });
  });
  expect(fake.named('disposeClip').map(c => c.args[0])).toEqual([REPLAY_CLIP]);
  expect(fake.named('analyzeClip')).toHaveLength(0);
});

test('live mode on hardware without live tracking says so and keeps post-clip available', async () => {
  const fake = fakeNative({ live: false });
  await render(<FormCheck target={{ exerciseKind: 'squat' }} ports={ports({ fake })} onClose={() => {}} />);
  await press('movement-mode-live');
  expect(screen.getByText(MC.unavailable.live)).toBeTruthy();
  expect(screen.queryByTestId('movement-open-live')).toBeNull();
  await press('movement-mode-post_clip');
  expect(screen.getByTestId('movement-choose-video')).toBeTruthy();
});
