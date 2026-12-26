const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');

// Compile only this bridge in memory and replace Expo, React Native and the runtime at their boundary.
// This tests argument and payload guards and session bookkeeping, not Apple Vision or native behavior.
const filename = join(__dirname, '../movementVision.ts');
const compiled = transpileCached(ts, filename, readFileSync(filename, 'utf8'), {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
});
class FormNativeError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const env = { os: 'ios', expoGo: false, module: null, probeThrows: false, viewRequests: 0 };
const moduleUnderTest = { exports: {} };
new Function('require', 'module', 'exports', compiled)(name => {
  if (name === './runtime') return { FormNativeError };
  // The pose core owns the plate range; load the real constants so the bridge cannot drift from them.
  if (name === '../pose/thresholds') return require('../../pose/thresholds.ts');
  if (name === 'react-native') return { Platform: { get OS() { return env.os; } } };
  if (name === 'expo') {
    return {
      isRunningInExpoGo: () => env.expoGo,
      requireOptionalNativeModule: requested => {
        assert.equal(requested, 'FormMovementVision');
        if (env.probeThrows) throw new Error('synthetic probe failure');
        return env.module;
      },
      requireNativeView: requested => { assert.equal(requested, 'FormMovementVision'); env.viewRequests += 1; return function NativeView() {}; },
    };
  }
  throw new Error(`unexpected import ${name}`);
}, moduleUnderTest, moduleUnderTest.exports);
const bridge = moduleUnderTest.exports;

const CLIP = '0f8fad5b-d9cb-469f-a165-70867728950e';
const uncalibrated = { calibrated: false, confirmedDiameterMm: null, pixelsPerMeter: null, detection: 'roi_fallback',
  initialBox: null, referenceWidth: 720, referenceHeight: 1280 };
const calibrated = { ...uncalibrated, calibrated: true, confirmedDiameterMm: 450, pixelsPerMeter: 410.5, detection: 'contour' };
const rep = { index: 1, startSec: 0, turnaroundSec: 1.9, endSec: 3.3, eccentricSec: 1.9, concentricSec: 1.4, reachedTargetZone: true,
  minKneeDeg: 70, minHipDeg: 60, maxHipDeg: 170, minThighDeg: -8, maxTorsoLeanDeg: 40, expectedMaxTorsoLeanDeg: 45,
  minElbowDeg: null, maxElbowDeg: null, rangeOfMotionScaled: 0.6, rangeOfMotionM: 0.55, barDriftMaxNorm: 0.02,
  barDriftMaxM: 0.03, meanConcentricVelocityMps: 0.4, meanPoseConfidence: 0.9 };
const summary = calibration => ({ exerciseKind: 'squat', repCount: 1, reps: [rep], repsInTargetZone: 1, meanEccentricSec: 1.9,
  meanConcentricSec: 1.4, concentricSecStdDev: null, maxBarDriftNorm: 0.02, maxBarDriftM: 0.03, meanConcentricVelocityMps: 0.4,
  velocityLossFraction: null, expectedMaxTorsoLeanDeg: 45, durationSec: 4, framesEvaluated: 120, framesWithPose: 118, calibration });

function fakeNative(overrides = {}) {
  const handlers = new Map();
  const calls = [];
  const removed = [];
  const native = {
    getCapabilities: () => ({ clipAnalysis: true, videoPicker: true, liveTracking: false, liveUnavailableReason: 'simulator',
      simulator: true, cameraPermission: 'undetermined', thermalState: 'nominal', exerciseKinds: ['squat', 'deadlift', 'curl'],
      maxClipDurationSec: 180 }),
    requestCameraPermission: async () => 'granted',
    pickVideoFromLibrary: async () => ({ status: 'picked', clipId: CLIP, uri: `file:///tmp/FormMovementVision/${CLIP}/clip.mov`,
      durationSec: 12, width: 1080, height: 1920, nominalFps: 30, rotationDeg: 90 }),
    extractClipPreviewFrame: async (clipId, timeSec) => ({ uri: `file:///tmp/FormMovementVision/${clipId}/preview.jpg`, width: 720, height: 1280, timeSec }),
    analyzeClip: async (clipId, options) => {
      calls.push(['analyzeClip', clipId, options]);
      handlers.get('onAnalysisProgress')?.({ clipId: 'ffffffff-ffff-4fff-bfff-ffffffffffff', progress: 0.9, framesAnalyzed: 9 });
      handlers.get('onAnalysisProgress')?.({ clipId, progress: 0.5, framesAnalyzed: 5 });
      return { clipId, exerciseKind: 'squat', durationSec: 4, sampleFps: 30, framesAnalyzed: 120, frameWidth: 720, frameHeight: 1280,
        rotationDeg: 90, visionRevision: 1, calibration: uncalibrated, loadSignal: 'bar', poseFrames: null,
        barPath: [{ timestampSec: 0, x: 0.5, y: 0.4, confidence: 1, source: 'tracked' },
          { timestampSec: 0.03, x: null, y: null, confidence: 0, source: 'occluded' }],
        summary: summary(uncalibrated) };
    },
    cancelClipAnalysis: clipId => { calls.push(['cancel', clipId]); return true; },
    disposeClip: clipId => { calls.push(['dispose', clipId]); return true; },
    startLiveSession: async options => { calls.push(['start', options]); return { sessionId: 'live-1', recording: false }; },
    stopLiveSession: async sessionId => {
      calls.push(['stop', sessionId]);
      const payload = { sessionId, reason: 'stopped', summary: summary(uncalibrated), recordedClip: null };
      handlers.get('onLiveSessionFinished')?.(payload);
      return payload;
    },
    setLivePlateAnchor: (sessionId, anchor) => calls.push(['anchor', sessionId, anchor]),
    addListener: (name, listener) => {
      handlers.set(name, listener);
      return { remove: () => { removed.push(name); handlers.delete(name); } };
    },
    ...overrides,
  };
  return { native, handlers, calls, removed, api: new bridge.MovementVisionBridge({ module: native }) };
}

test('fallback binding reports a distinct reason off iOS, in Expo Go, without the module, and on probe failure', () => {
  const cases = [
    [{ os: 'web' }, 'platform_unsupported'],
    [{ os: 'android' }, 'platform_unsupported'],
    [{ expoGo: true }, 'expo_go'],
    [{ module: null }, 'native_module_missing'],
    [{ probeThrows: true }, 'native_probe_failed'],
  ];
  for (const [overrides, reason] of cases) {
    Object.assign(env, { os: 'ios', expoGo: false, module: null, probeThrows: false }, overrides);
    const binding = bridge.bindMovementVision();
    assert.equal(binding.module, null);
    assert.equal(binding.reason, reason);
    const capabilities = new bridge.MovementVisionBridge(binding).getCapabilities();
    assert.equal(capabilities.available, false);
    assert.equal(capabilities.reason, reason);
    assert.equal(capabilities.liveTracking, false);
    assert.equal(capabilities.clipAnalysis, false);
  }
  Object.assign(env, { os: 'ios', expoGo: false, module: null, probeThrows: false });
});

test('unavailable bridge rejects work with the binding reason, but disposal and cancel stay safe no-ops', async () => {
  const api = new bridge.MovementVisionBridge({ module: null, reason: 'expo_go' });
  await assert.rejects(api.pickVideoFromLibrary(), { code: 'expo_go' });
  await assert.rejects(api.analyzeClip(CLIP, { exerciseKind: 'squat' }), { code: 'expo_go' });
  await assert.rejects(api.startLiveSession({ exerciseKind: 'squat' }), { code: 'expo_go' });
  assert.equal(api.disposeClip(CLIP), false);
  assert.equal(api.cancelClipAnalysis(CLIP), false);
  assert.equal(bridge.getLiveMovementCameraView({ module: null, reason: 'expo_go' }), null);
  assert.equal(env.viewRequests, 0);
});

test('bound module reports capabilities, filters unknown exercise kinds and resolves the camera view once', () => {
  const s = fakeNative();
  env.module = s.native;
  const binding = bridge.bindMovementVision();
  assert.equal(binding.module, s.native);
  const capabilities = new bridge.MovementVisionBridge(binding).getCapabilities();
  assert.equal(capabilities.available, true);
  assert.equal(capabilities.reason, 'available');
  assert.equal(capabilities.liveUnavailableReason, 'simulator');
  assert.deepEqual(capabilities.exerciseKinds, ['squat', 'deadlift']);
  const view = bridge.getLiveMovementCameraView(binding);
  assert.equal(typeof view, 'function');
  assert.equal(bridge.getLiveMovementCameraView(binding), view);
  assert.equal(env.viewRequests, 1);
  const throwing = fakeNative({ getCapabilities: () => { throw new Error('native crash'); } });
  assert.equal(throwing.api.getCapabilities().reason, 'native_probe_failed');
  env.module = null;
});

test('plate anchors forward a diameter only with explicit confirmation and reject out-of-range input', () => {
  assert.deepEqual(bridge.normalizePlateAnchor({ x: 0.4, y: 0.7, diameterMm: 450 }), { x: 0.4, y: 0.7, diameterConfirmed: false });
  assert.deepEqual(bridge.normalizePlateAnchor({ x: 0, y: 1, diameterMm: 450, diameterConfirmed: true, frameTimeSec: 1.5 }),
    { x: 0, y: 1, diameterConfirmed: true, diameterMm: 450, frameTimeSec: 1.5 });
  for (const bad of [{ x: -0.01, y: 0.5 }, { x: 0.5, y: 1.01 }, { x: Number.NaN, y: 0.5 }, { x: '0.5', y: 0.5 },
    { x: 0.5, y: 0.5, diameterMm: 20, diameterConfirmed: true }, { x: 0.5, y: 0.5, diameterMm: 900 },
    { x: 0.5, y: 0.5, diameterMm: 149, diameterConfirmed: true }, { x: 0.5, y: 0.5, diameterMm: 501, diameterConfirmed: true },
    { x: 0.5, y: 0.5, diameterConfirmed: 'yes' }, { x: 0.5, y: 0.5, frameTimeSec: -1 }, null]) {
    assert.throws(() => bridge.normalizePlateAnchor(bad), { code: 'invalid_argument' }, JSON.stringify(bad));
  }
});

test('Body Scan proportions are range checked and empty hints collapse to null', () => {
  assert.equal(bridge.normalizeProportions(undefined), null);
  assert.equal(bridge.normalizeProportions({}), null);
  assert.deepEqual(bridge.normalizeProportions({ torsoToLeg: 0.55, femurToTibia: null }), { torsoToLeg: 0.55 });
  assert.throws(() => bridge.normalizeProportions({ femurToTibia: 2.4 }), { code: 'invalid_argument' });
  assert.throws(() => bridge.normalizeProportions({ torsoToLeg: Number.POSITIVE_INFINITY }), { code: 'invalid_argument' });
});

test('clip analysis validates before crossing the bridge, filters progress and strips uncalibrated metrics', async () => {
  const s = fakeNative();
  await assert.rejects(s.api.analyzeClip('../../etc/passwd', { exerciseKind: 'squat' }), { code: 'invalid_argument' });
  await assert.rejects(s.api.analyzeClip(CLIP, { exerciseKind: 'curl' }), { code: 'invalid_argument' });
  await assert.rejects(s.api.analyzeClip(CLIP, { exerciseKind: 'squat', sampleFps: 120 }), { code: 'invalid_argument' });
  assert.equal(s.calls.length, 0);

  const progress = [];
  const result = await s.api.analyzeClip(CLIP, {
    exerciseKind: 'squat', plateAnchor: { x: 0.3, y: 0.6, diameterMm: 450 }, proportions: { femurToTibia: 1.2 },
  }, event => progress.push(event));
  assert.deepEqual(s.calls[0], ['analyzeClip', CLIP, { exerciseKind: 'squat', sampleFps: 30,
    plateAnchor: { x: 0.3, y: 0.6, diameterConfirmed: false }, proportions: { femurToTibia: 1.2 }, includePoseFrames: true }]);
  assert.deepEqual(progress, [{ clipId: CLIP, progress: 0.5, framesAnalyzed: 5 }]);
  assert.deepEqual(s.removed, ['onAnalysisProgress']);
  // The fake reports metric values with an uncalibrated plate; the bridge must not pass them on.
  assert.equal(result.summary.maxBarDriftM, null);
  assert.equal(result.summary.meanConcentricVelocityMps, null);
  assert.equal(result.summary.reps[0].rangeOfMotionM, null);
  assert.equal(result.summary.reps[0].barDriftMaxM, null);
  assert.equal(result.summary.reps[0].barDriftMaxNorm, 0.02);
});

test('calibrated results keep metric values and malformed results are protocol violations', async () => {
  const good = fakeNative({ analyzeClip: async clipId => ({ ...(await fakeNative().native.analyzeClip(clipId, {})),
    calibration: calibrated, summary: summary(calibrated) }) });
  const result = await good.api.analyzeClip(CLIP, { exerciseKind: 'squat' });
  assert.equal(result.summary.reps[0].rangeOfMotionM, 0.55);
  assert.equal(result.summary.maxBarDriftM, 0.03);

  const malformed = [
    value => ({ ...value, clipId: 'ffffffff-ffff-4fff-bfff-ffffffffffff' }),
    value => ({ ...value, barPath: [{ timestampSec: 0, x: 0.2, y: 0.3, confidence: 0, source: 'occluded' }] }),
    value => ({ ...value, barPath: [{ timestampSec: 0, x: 1.4, y: 0.3, confidence: 1, source: 'tracked' }] }),
    value => ({ ...value, summary: { ...value.summary, repCount: 3 } }),
    () => null,
  ];
  for (const mutate of malformed) {
    const s = fakeNative({ analyzeClip: async clipId => mutate(await fakeNative().native.analyzeClip(clipId, {})) });
    await assert.rejects(s.api.analyzeClip(CLIP, { exerciseKind: 'squat' }), { code: 'protocol_violation' });
    assert.deepEqual(s.removed, []);
  }
});

test('isCalibrated requires the explicit flag, a positive scale and a confirmed in-range diameter', () => {
  assert.equal(bridge.isCalibrated(calibrated), true);
  assert.equal(bridge.isCalibrated(uncalibrated), false);
  assert.equal(bridge.isCalibrated({ ...calibrated, pixelsPerMeter: 0 }), false);
  assert.equal(bridge.isCalibrated({ ...calibrated, confirmedDiameterMm: null }), false);
  assert.equal(bridge.isCalibrated({ ...calibrated, confirmedDiameterMm: 5000 }), false);
  assert.equal(bridge.isCalibrated({ ...calibrated, calibrated: 'true' }), false);
});

test('picker, preview and disposal validate payloads and clip ids', async () => {
  const s = fakeNative();
  const picked = await s.api.pickVideoFromLibrary();
  assert.equal(picked.status, 'picked');
  assert.equal(picked.clipId, CLIP);
  const preview = await s.api.extractClipPreviewFrame(CLIP, 1.25);
  assert.equal(preview.timeSec, 1.25);
  await assert.rejects(s.api.extractClipPreviewFrame(CLIP, -1), { code: 'invalid_argument' });
  assert.equal(s.api.disposeClip(CLIP), true);
  assert.throws(() => s.api.disposeClip('not-a-clip'), { code: 'invalid_argument' });
  const cancelled = fakeNative({ pickVideoFromLibrary: async () => ({ status: 'cancelled' }) });
  assert.deepEqual(await cancelled.api.pickVideoFromLibrary(), { status: 'cancelled' });
  const remote = fakeNative({ extractClipPreviewFrame: async () => ({ uri: 'https://example.invalid/frame.jpg', width: 1, height: 1, timeSec: 0 }) });
  await assert.rejects(remote.api.extractClipPreviewFrame(CLIP), { code: 'protocol_violation' });
  const badPick = fakeNative({ pickVideoFromLibrary: async () => ({ status: 'picked', clipId: 'x' }) });
  await assert.rejects(badPick.api.pickVideoFromLibrary(), { code: 'protocol_violation' });
});

test('live sessions only see their own events, drop uncalibrated metric drift and finish exactly once', async () => {
  const s = fakeNative();
  await assert.rejects(s.api.startLiveSession({ exerciseKind: 'squat', summaryHz: 60 }), { code: 'invalid_argument' });
  const frames = [], reps = [], finished = [];
  const session = await s.api.startLiveSession({ exerciseKind: 'squat', record: true, plateAnchor: { x: 0.5, y: 0.5 } },
    { onFrame: frame => frames.push(frame), onRep: event => reps.push(event), onFinished: event => finished.push(event) });
  assert.deepEqual(s.calls[0], ['start', { exerciseKind: 'squat', summaryHz: 5, record: true,
    plateAnchor: { x: 0.5, y: 0.5, diameterConfirmed: false }, proportions: null }]);
  const frame = { sessionId: 'live-1', timestampSec: 1, phase: 'eccentric', repCount: 0, inTargetZone: false, kneeDeg: 120,
    hipDeg: 110, thighDeg: 20, torsoLeanDeg: 30, elbowDeg: null, side: 'left', poseConfidence: 0.8, barSource: 'tracked',
    barDriftNorm: 0.01, barDriftM: 0.02, thermalState: 'nominal', targetFps: 30, processingFps: 29.5, calibrated: false };
  s.handlers.get('onLiveFrameSummary')(frame);
  s.handlers.get('onLiveFrameSummary')({ ...frame, sessionId: 'other' });
  s.handlers.get('onLiveFrameSummary')({ ...frame, phase: 'teleport' });
  s.handlers.get('onLiveFrameSummary')({ ...frame, calibrated: true, barDriftM: 0.05 });
  s.handlers.get('onLiveRepCompleted')({ ...rep, sessionId: 'other' });
  s.handlers.get('onLiveRepCompleted')({ ...rep, sessionId: 'live-1' });
  assert.equal(frames.length, 2);
  assert.equal(frames[0].barDriftM, null);
  assert.equal(frames[1].barDriftM, 0.05);
  assert.equal(reps.length, 1);

  session.setPlateAnchor({ x: 0.2, y: 0.8, diameterMm: 450, diameterConfirmed: true });
  session.setPlateAnchor(null);
  assert.deepEqual(s.calls.slice(1), [['anchor', 'live-1', { x: 0.2, y: 0.8, diameterConfirmed: true, diameterMm: 450 }],
    ['anchor', 'live-1', null]]);
  assert.throws(() => session.setPlateAnchor({ x: 2, y: 0 }), { code: 'invalid_argument' });

  const [first, second] = await Promise.all([session.stop(), session.stop()]);
  assert.equal(first, second);
  assert.equal(s.calls.filter(call => call[0] === 'stop').length, 1);
  assert.equal(finished.length, 1);
  assert.equal(finished[0].summary.reps[0].rangeOfMotionM, null);
  assert.equal(session.active, false);
  assert.deepEqual(s.removed.sort(), ['onLiveFrameSummary', 'onLivePlateAnchored', 'onLiveRepCompleted', 'onLiveSessionFinished']);
  assert.throws(() => session.setPlateAnchor({ x: 0.5, y: 0.5 }), { code: 'session_ended' });
});

test('a native-initiated finish (backgrounding) ends the session without a stop call', async () => {
  const s = fakeNative();
  const finished = [];
  const session = await s.api.startLiveSession({ exerciseKind: 'deadlift' }, { onFinished: event => finished.push(event) });
  s.handlers.get('onLiveSessionFinished')({ sessionId: 'other', reason: 'backgrounded', summary: summary(uncalibrated), recordedClip: null });
  assert.equal(finished.length, 0);
  s.handlers.get('onLiveSessionFinished')({ sessionId: 'live-1', reason: 'backgrounded', summary: summary(uncalibrated), recordedClip: null });
  assert.equal(finished.length, 1);
  assert.equal(finished[0].reason, 'backgrounded');
  assert.equal(session.active, false);
  assert.equal(s.removed.length, 4);
});

test('clip results map to the pose core input with calibration as a share of frame height', async () => {
  const s = fakeNative({ analyzeClip: async clipId => ({ ...(await fakeNative().native.analyzeClip(clipId, {})),
    calibration: calibrated, summary: summary(calibrated), poseFrames: [
      { timestampSec: 0, confidence: 0.9, joints: { leftHip: { x: 0.4, y: 0.5, confidence: 0.9 },
        leftEye: { x: 0.45, y: 0.2, confidence: 0.8 } } },
      { timestampSec: 0.033, confidence: 0, joints: {} },
    ] }) });
  const result = await s.api.analyzeClip(CLIP, { exerciseKind: 'squat' });
  const proportions = { torsoToLeg: 0.6, femurToTibia: 1.2, upperArmToForearm: null, confidence: 'medium' };
  const input = bridge.toLiftSetInput(result, proportions);
  assert.equal(input.exercise, 'squat');
  assert.deepEqual(input.protocol, { mode: 'offline', nominalFps: 30 });
  assert.equal(input.proportions, proportions);
  assert.deepEqual(input.frames[0], { t: 0, aspectRatio: 720 / 1280, joints: { leftHip: { x: 0.4, y: 0.5, confidence: 0.9 } } });
  assert.deepEqual(input.frames[1].joints, {});
  // Occluded points are gaps for the core, never zero positions.
  assert.deepEqual(input.bar, [{ t: 0, x: 0.5, y: 0.4, confidence: 1 }]);
  assert.equal(input.calibration.calibrated, true);
  assert.equal(input.calibration.plateDiameterMm, 450);
  assert.ok(Math.abs(input.calibration.plateDiameterFrameHeight - (0.45 * 410.5) / 1280) < 1e-12);

  assert.deepEqual(bridge.toCoreCalibration(uncalibrated), { calibrated: false });
  assert.deepEqual(bridge.toCoreCalibration({ ...calibrated, referenceHeight: null }), { calibrated: false });
  assert.throws(() => bridge.toLiftSetInput({ ...result, poseFrames: null }), { code: 'invalid_argument' });
});

// The bridge doubles above cannot exercise the native tracker. Run its generated camera frames on macOS.
if (process.platform === 'darwin') test('plate tracking follows motion and refuses a replacement sleeve', () => {
  const { spawnSync } = require('node:child_process');
  const { mkdtempSync, rmSync } = require('node:fs');
  const { tmpdir } = require('node:os');
  const moduleRoot = join(__dirname, '../../../modules/form-movement-vision');
  const scratch = mkdtempSync(join(tmpdir(), 'plate-tracker-'));
  try {
    const binary = join(scratch, 'tracker');
    const built = spawnSync('xcrun', ['swiftc', '-O', '-j1', '-num-threads', '1', '-o', binary,
      join(moduleRoot, 'ios/MovementTypes.swift'), join(moduleRoot, 'ios/PlateTracker.swift'),
      join(moduleRoot, 'ios/LiveKinematicsEngine.swift'), join(moduleRoot, 'tests/main.swift')], { encoding: 'utf8', timeout: 120_000 });
    assert.equal(built.status, 0, built.stderr);
    const result = spawnSync(binary, [], { encoding: 'utf8', timeout: 30_000 });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
