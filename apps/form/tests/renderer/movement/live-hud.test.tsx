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

test('the starting check can only count the requested live squat and never records a clip or opens a score', async () => {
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
  expect(onCount).toHaveBeenCalledWith(expect.objectContaining({ exercise: 'squat', captureMode: 'live', source: 'live_summary', status: 'reviewed' }));
  expect(screen.queryByTestId('movement-review')).toBeNull();
  expect(fake.named('analyzeClip')).toHaveLength(0);
});

test('live HUD: the camera view anchors on tap, telemetry updates the banner, and Stop without a replay saves the live count directly', async () => {
  const { fake, camera, store } = await openLive(false);
  expect(camera.last()).toMatchObject({ anchorOnTap: true, plateDiameterMm: 450, plateDiameterConfirmed: true });
  await press('movement-live-start');
  expect(fake.named('startLiveSession')[0]!.args[0]).toMatchObject({
    exerciseKind: 'squat', record: false, summaryHz: 5, proportions: { torsoToLeg: 0.55, femurToTibia: 1.15 },
  });
  expect(screen.getByTestId('movement-live-stop')).toBeTruthy();

  await act(async () => { camera.last().onPlateAnchored!({ nativeEvent: { x: 0.31, y: 0.62, diameterConfirmed: true } }); });
  expect(text('movement-live-anchor')).toBe(MC.anchorSet);

  await act(async () => { fake.emit('onLiveFrameSummary', frame()); });
  expect(text('movement-hud-phase')).toBe(MC.hud.phases.eccentric);
  expect(text('movement-hud-depth')).toBe(`${MC.hud.notInZone} · 120°`);
  expect(text('movement-hud-fps')).toBe('59');
  expect(text('movement-hud-thermal')).toBe('nominal');
  // Another session's frame never reaches this HUD.
  await act(async () => { fake.emit('onLiveFrameSummary', frame({ sessionId: 'other', phase: 'concentric' })); });
  expect(text('movement-hud-phase')).toBe(MC.hud.phases.eccentric);

  await act(async () => { fake.emit('onLiveFrameSummary', frame({ phase: 'concentric', inTargetZone: true, kneeDeg: 74, repCount: 1, timestampSec: 2 })); });
  await act(async () => { fake.emit('onLiveRepCompleted', { ...liveRep(0), sessionId: 'live-1' }); });
  expect(text('movement-hud-depth')).toBe(`${MC.hud.inZone} · 74°`);
  expect(text('movement-hud-reps')).toBe('1');
  expect(text('movement-hud-tempo')).toBe('2.5 / 1.3 s');

  await press('movement-live-stop');
  expect(fake.named('stopLiveSession')[0]!.args).toEqual(['live-1']);
  const summary = emptySummary('squat', calibrationFor(null, false), [liveRep(0), liveRep(1, { reachedTargetZone: false, minThighDeg: 12 })]);
  await act(async () => { fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', summary, recordedClip: null }); });

  expect(screen.getByTestId('movement-review')).toBeTruthy();
  expect(screen.getByText(MC.liveBadge)).toBeTruthy();
  expect(screen.getByText(MC.liveSummaryOnly)).toBeTruthy();
  expect(text('movement-row-1-speed')).toBe(MC.uncalibrated);
  // No replay was recorded, so there is nothing to analyse or delete, and the live count itself can be saved.
  expect(fake.named('analyzeClip')).toHaveLength(0);
  expect(fake.named('disposeClip')).toHaveLength(0);
  expect(screen.queryByTestId('movement-save-blocked')).toBeNull();
  await press('movement-save');
  expect(store.saveMovementAssessment).toHaveBeenCalledTimes(1);
  const saved = store.saveMovementAssessment.mock.calls[0]![0];
  expect(saved).toMatchObject({ captureMode: 'live', exerciseKind: 'squat', workoutSessionId: 'session-1', bodyScanId: 'scan-1',
    summary: { repCount: 2, maxHorizontalDriftCm: null, meanConcentricVelocityMs: null }, barPathSummary: [] });
  expect(saved.captureProtocol.plateCalibrated).toBe(false);
  expect(JSON.stringify(saved)).not.toMatch(/video|clip|uri|file:|landmark|joint|poseFrames/i);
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

test('live HUD: an uncalibrated live set saves with centimetres and speed withheld, even if the tracker sent numbers', async () => {
  const summary = emptySummary('squat', calibrationFor(null, false), [liveRep(0, { barDriftMaxM: 0.05, meanConcentricVelocityMps: 0.5 })]);
  const { store } = await stopWith(summary);
  expect(text('movement-row-1-speed')).toBe(MC.uncalibrated);
  await press('movement-save');
  const saved = store.saveMovementAssessment.mock.calls[0]![0];
  expect(saved.captureProtocol).toMatchObject({ plateCalibrated: false, plateDiameterMm: null });
  expect(saved.summary).toMatchObject({ maxHorizontalDriftCm: null, meanConcentricVelocityMs: null, velocityLossPct: null });
  expect(saved.reps.every(r => r.horizontalDriftCm === null && r.meanVelocityMs === null)).toBe(true);
});

test('live HUD: a live set with no completed reps abstains honestly and offers nothing to save', async () => {
  const { store } = await stopWith(emptySummary('squat', calibrationFor(null, false), []));
  expect(screen.getByTestId('movement-abstained')).toBeTruthy();
  expect(text('movement-save-blocked')).toBe(MC.saveAbstained);
  expect(screen.queryByTestId('movement-save')).toBeNull();
  expect(store.saveMovementAssessment).not.toHaveBeenCalled();
});

test('live HUD: Stop with a local replay analyses the recording, reviews it as Live HUD, saves it and deletes the replay', async () => {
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
  expect(screen.getByText(MC.liveBadge)).toBeTruthy();
  expect(screen.getByTestId('movement-overlay-path-r1-eccentric')).toBeTruthy();
  await press('movement-save');
  expect(store.saveMovementAssessment.mock.calls[0]![0]).toMatchObject({ captureMode: 'live', workoutSessionId: 'session-1' });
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

test.each(['reject first', 'event first'])('closing during an interrupted stop discards without waiting for callbacks (%s)', async order => {
  const { fake } = await openLive(true);
  await press('movement-live-start');
  await press('movement-live-stop');
  const pending = fake.stop.pending!;
  await cleanup();
  expect(fake.named('stopLiveSession')).toHaveLength(1);
  expect(fake.named('discardLiveRecording').map(call => call.args)).toEqual([['live-1']]);
  const reject = () => act(async () => { pending.reject(Object.assign(new Error('Already stopped'), { code: 'session_not_found' })); });
  const finish = () => act(async () => {
    fake.emit('onLiveSessionFinished', { sessionId: 'live-1', reason: 'interrupted',
      summary: emptySummary('squat', calibrationFor(null, false), [liveRep(0)]),
      recordedClip: { clipId: REPLAY_CLIP, uri: 'file:///synthetic/replay.mov', truncated: false } });
  });
  if (order === 'reject first') {
    await reject();
    expect(fake.listeners.get('onLiveSessionFinished')?.size).toBe(0);
    await finish();
  } else {
    await finish();
    await reject();
  }
  expect(fake.named('discardLiveRecording')).toHaveLength(1);
  expect(fake.named('analyzeClip')).toHaveLength(0);
});

test('an old stop cannot discard the next recording when the screen reopens', async () => {
  const { fake, camera } = await openLive(true);
  await press('movement-live-start');
  await cleanup();
  const pending = fake.stop.pending!;
  fake.native.startLiveSession = async () => ({ sessionId: 'live-2' });
  await render(<FormCheck target={{ exerciseKind: 'squat' }} ports={ports({ fake, cameraView: camera.Camera })} onClose={() => {}} />);
  await press('movement-mode-live');
  await press('movement-open-live');
  await press('movement-live-start');
  const summary = emptySummary('squat', calibrationFor(null, false), [liveRep(0)]);
  await act(async () => { pending.resolve({ sessionId: 'live-1', reason: 'backgrounded', summary, recordedClip: null }); });
  expect(screen.getByTestId('movement-live-stop')).toBeTruthy();
  await act(async () => {
    fake.emit('onLiveSessionFinished', { sessionId: 'live-2', reason: 'stopped', summary,
      recordedClip: { clipId: REPLAY_CLIP, uri: 'file:///synthetic/new.mov', truncated: false } });
  });
  expect(fake.named('discardLiveRecording').map(call => call.args)).toEqual([['live-1']]);
  expect(fake.named('disposeClip')).toHaveLength(0);
  expect(fake.named('analyzeClip').map(call => call.args[0])).toEqual([REPLAY_CLIP]);
});

test('closing still stops the camera if the native discard call throws', async () => {
  const { fake } = await openLive(true);
  fake.native.discardLiveRecording = () => { throw new Error('Discard unavailable'); };
  await press('movement-live-start');
  await cleanup();
  expect(fake.named('stopLiveSession').map(call => call.args)).toEqual([['live-1']]);
  await act(async () => { fake.stop.pending!.reject(new Error('Session ended')); });
  expect(fake.listeners.get('onLiveSessionFinished')?.size).toBe(0);
});
