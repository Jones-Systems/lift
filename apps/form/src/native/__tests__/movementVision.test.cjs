const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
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
const appStateListeners = new Set();
const previewTimers = new Map();
let previewNow = 0;
let timerId = 0;
function advancePreviewClock(ms) {
  previewNow += ms;
  for (const [id, { fn, at }] of previewTimers) {
    if (at > previewNow) continue;
    previewTimers.delete(id);
    fn();
  }
}
const moduleUnderTest = { exports: {} };
new Function('require', 'module', 'exports', 'performance', 'setTimeout', 'clearTimeout', compiled)(name => {
  if (name === './runtime') return { FormNativeError };
  // The pose core owns the plate range; load the real constants so the bridge cannot drift from them.
  if (name === '../pose/thresholds') return require('../../pose/thresholds.ts');
  if (name === '../pose/types') return require('../../pose/types.ts');
  if (name === 'react-native') {
    return {
      Platform: { get OS() { return env.os; } },
      AppState: { addEventListener: (kind, listener) => {
        assert.equal(kind, 'change');
        appStateListeners.add(listener);
        return { remove: () => appStateListeners.delete(listener) };
      } },
    };
  }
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
}, moduleUnderTest, moduleUnderTest.exports, { now: () => previewNow }, (fn, ms) => {
  previewTimers.set(++timerId, { fn, at: previewNow + ms });
  return timerId;
}, id => previewTimers.delete(id));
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
    const api = new bridge.MovementVisionBridge(binding);
    const capabilities = api.getCapabilities();
    assert.equal(capabilities.available, false);
    assert.equal(capabilities.reason, reason);
    assert.equal(capabilities.liveTracking, false);
    assert.equal(capabilities.clipAnalysis, false);
    assert.equal(api.getPosePreviewPort(new AbortController().signal), null);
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

// Exercise the real session queue and store on a Mac without opening a camera.
if (process.platform === 'darwin') test('camera starts cannot outlive their owner or stop a replacement', () => {
  const { spawnSync } = require('node:child_process');
  const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
  const root = join(__dirname, '../../../modules/form-movement-vision');
  const scratch = mkdtempSync(join(require('node:os').tmpdir(), 'recording-lifetime-'));
  const source = name => readFileSync(join(root, 'ios', name + '.swift'), 'utf8');
  try {
    // Only the store and options precede the iOS video picker.
    const store = source('ClipAnalysisEngine').split('/// The system video picker.')[0]
      .replace(/^import (UIKit|PhotosUI)$/gm, '').trimEnd().replace(/#if canImport\(UIKit\)$/, '');
    writeFileSync(join(scratch, 'Store.swift'), store);
    const engine = source('LiveMovementEngine').replace(/^import UIKit$/m, '')
      .replace('let availability = Self.liveAvailability()', 'let availability = (available: true, reason: "")')
      .replace('guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized', 'guard true')
      .replaceAll('try self.configureIfNeeded()', '()')
      .replaceAll('self.captureSession.startRunning()', '()');
    assert.ok(!engine.includes('.startRunning()'));
    const fixture = readFileSync(join(root, 'tests/RecordingLifetime.swift'), 'utf8');
    writeFileSync(join(scratch, 'Engine.swift'), engine + fixture);
    const binary = join(scratch, 'checks');
    const sources = ['CameraLevel', 'MovementTypes', 'MovementPose', 'PlateTracker', 'LiveKinematicsEngine', 'PosePreviewMailbox']
      .map(name => join(root, 'ios', name + '.swift'));
    const build = spawnSync('xcrun', ['swiftc', '-parse-as-library', '-j1', '-num-threads', '1', '-o', binary,
      ...sources, join(scratch, 'Store.swift'), join(scratch, 'Engine.swift')], { encoding: 'utf8', timeout: 120_000 });
    assert.equal(build.status, 0, build.stderr);
    const run = spawnSync(binary, [], { encoding: 'utf8', timeout: 30_000 });
    assert.equal(run.status, 0, run.stdout + run.stderr);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

if (process.platform === 'darwin') test('the lifter is told from a clearer bystander by who moves, and nobody is swapped without cause', () => {
  const { spawnSync } = require('node:child_process');
  const { mkdtempSync, rmSync } = require('node:fs');
  const root = join(__dirname, '../../../modules/form-movement-vision');
  const scratch = mkdtempSync(join(require('node:os').tmpdir(), 'lifter-follower-'));
  try {
    const binary = join(scratch, 'checks');
    const build = spawnSync('xcrun', ['swiftc', '-parse-as-library', '-j1', '-num-threads', '1', '-o', binary,
      ...['ios/MovementTypes', 'ios/MovementPose', 'ios/LifterFollower', 'tests/LifterFollowerChecks'].map(name => join(root, name + '.swift'))],
    { encoding: 'utf8', timeout: 120_000 });
    assert.equal(build.status, 0, build.stderr);
    const run = spawnSync(binary, [], { encoding: 'utf8', timeout: 30_000 });
    assert.equal(run.status, 0, run.stdout + run.stderr);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test('a clip follows the lifter only when asked', async () => {
  const options = async changes => {
    const s = fakeNative();
    await s.api.analyzeClip(CLIP, { exerciseKind: 'squat', ...changes }).catch(() => {});
    return s.calls.find(call => call[0] === 'analyzeClip')?.[2];
  };
  assert.equal(Object.hasOwn(await options({}), 'followLifter'), false);
  assert.equal(Object.hasOwn(await options({ followLifter: false }), 'followLifter'), false);
  assert.equal((await options({ followLifter: true })).followLifter, true);
  await assert.rejects(fakeNative().api.analyzeClip(CLIP, { exerciseKind: 'squat', followLifter: 'yes' }), { code: 'invalid_argument' });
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

const previewOptions = { exerciseKind: 'deadlift', requiredView: 'side' };
const signals = { footPoints: false, supportPlane: false, plateTracker: false };
const previewFrame = { aspectRatio: 9 / 16, joints: { leftHip: { x: 0.4, y: 0.6, confidence: 0.8 } } };

function fakePreview(overrides = {}) {
  const base = fakeNative().native.getCapabilities();
  const lifetime = new AbortController();
  const received = [];
  let receipt;
  let id;
  const s = fakeNative({
    getCapabilities: () => ({ ...base, simulator: false, posePreview: true }),
    newPosePreviewId: randomUUID,
    startPosePreview: async (sessionId, options) => {
      id = sessionId;
      s.calls.push(['previewStart', id, options]);
      return overrides.start ? overrides.start(id) : { sessionId: id };
    },
    stopPosePreview: sessionId => {
      s.calls.push(['previewStop', sessionId]);
      receipt = undefined;
      return overrides.stop ? overrides.stop(sessionId) : Promise.resolve();
    },
    takePosePreview: sessionId => {
      s.calls.push(['previewTake', sessionId]);
      const current = receipt;
      receipt = undefined;
      return current;
    },
  });
  const port = s.api.getPosePreviewPort(lifetime.signal);
  assert.ok(port);
  function offer(sequence, t, changes = {}, ageSec = 0) {
    receipt = { ageSec, event: { sequence, schema: 'movement.preview-pose/v1', sessionId: id,
      actualFps: 4.7, singleSubject: true, signals, view: 'unknown', frame: { t, ...previewFrame }, bar: null, ...changes } };
  }
  const wake = () => s.handlers.get('onPreviewPose')?.({ sessionId: id });
  return {
    ...s, port, lifetime, received, offer, wake,
    push(sequence, t, changes, ageSec) { offer(sequence, t, changes, ageSec); wake(); },
    start: () => port.startPosePreview(previewOptions, event => received.push(event)),
    recent: () => port.recentPreviewPoses(id).map(event => event.sequence),
  };
}

test('pose preview is optional on simulator and older binaries, without changing live Start', async () => {
  for (const simulatesDevice of [false, true]) {
    const f = fakePreview();
    const capabilities = f.native.getCapabilities();
    f.native.getCapabilities = () => ({ ...capabilities, simulator: !simulatesDevice });
    if (simulatesDevice) delete f.native.takePosePreview;
    assert.equal(f.api.getCapabilities().posePreview, false);
    assert.equal(f.api.getPosePreviewPort(f.lifetime.signal), null);
    const session = await f.api.startLiveSession({ exerciseKind: 'squat' });
    assert.equal(session.sessionId, 'live-1');
    assert.deepEqual(f.calls.map(([name]) => name), ['start']);
    await session.stop();
  }
  const older = fakeNative();
  assert.equal(older.api.getCapabilities().posePreview, false);
});

test('pose preview validates its start options and forwards only observed data and explicit capability flags', async () => {
  const f = fakePreview();
  await assert.rejects(f.port.startPosePreview({ ...previewOptions, requiredView: 'unknown' }, () => {}), { code: 'invalid_argument' });
  await assert.rejects(f.port.startPosePreview({ ...previewOptions, exerciseKind: 'row' }, () => {}), { code: 'invalid_argument' });
  assert.deepEqual(f.calls, []);
  const { sessionId } = await f.start();
  assert.deepEqual(f.calls[0], ['previewStart', sessionId, previewOptions]);
  f.push(1, 0.2, { frame: { ...previewFrame, t: 0.2, bytes: [1], joints: {
    ...previewFrame.joints, nose: { x: 0, y: 1, confidence: 1, uri: 'file:///unexpected' }, leftEye: { x: 0.5, y: 0.5, confidence: 1 },
  } }, uri: 'file:///unexpected' });
  assert.deepEqual(f.received[0], { schema: 'movement.preview-pose/v1', sessionId, sequence: 1, actualFps: 4.7, bar: null,
    singleSubject: true, view: 'unknown', signals, frame: { t: 0.2, aspectRatio: previewFrame.aspectRatio,
      joints: { ...previewFrame.joints, nose: { x: 0, y: 1, confidence: 1 } } } });
  f.push(2, 0.4, { singleSubject: null, frame: { t: 0.4, aspectRatio: 9 / 16, joints: {} } });
  assert.deepEqual(f.received[1].frame.joints, {});
  assert.equal(f.received[1].singleSubject, null);
  assert.equal(f.received[1].bar, null);
  assert.deepEqual(f.recent(), [2]);
  await f.port.stopPosePreview(sessionId);
});

test('pose preview preserves plate provenance without scale and rejects unsynchronized or malformed signals', async () => {
  const f = fakePreview();
  const { sessionId } = await f.start();
  const plateSignals = { ...signals, plateTracker: true };
  const tracked = { source: 'tracked', point: { t: 0.2, x: 0.6, y: 0.8, confidence: 0.9 } };
  const interpolated = { source: 'interpolated', point: { ...tracked.point, t: 0.4, confidence: 0.4 } };
  const occluded = { source: 'occluded', t: 0.6 };
  [tracked, interpolated, occluded].forEach((bar, i) => f.push(i + 1, [0.2, 0.4, 0.6][i], { bar, signals: plateSignals }));
  assert.deepEqual(f.received.map(event => event.bar), [tracked, interpolated, occluded]);
  const invalid = [
    { signals: undefined }, { signals: { ...signals, supportPlane: 1 } }, { bar: undefined },
    { bar: { ...tracked, point: { ...tracked.point, t: 0.8 } } },
    { bar: tracked, signals: plateSignals }, { bar: { ...occluded, t: 1 }, signals: plateSignals },
    { schema: 'other' }, { view: 'requested' }, { actualFps: 0 }, { sequence: 3.1 }, { singleSubject: 'yes' },
    { frame: { ...previewFrame, t: Number.NaN } }, { frame: { ...previewFrame, t: 0.8, aspectRatio: 0 } },
    { frame: { ...previewFrame, t: 0.8, joints: { leftHip: { x: 0.4, y: 1.1, confidence: 0.8 } } } },
    { frame: { ...previewFrame, t: 0.8, joints: { leftHip: { x: 0.4, y: 0.6, confidence: 1.1 } } } },
    { frame: { ...previewFrame, t: 0.8, joints: { leftHip: { x: 0.4, y: 0.6, confidence: 1, source: 'inferred' } } } },
    { frame: { ...previewFrame, t: 0.8, joints: { leftHeel: { x: 0.4, y: 0.6, confidence: 1 } } } },
    { sessionId: 'other-session' },
  ];
  for (const change of invalid) f.push(4, 0.8, change);
  assert.equal(f.received.length, 3);
  assert.deepEqual(f.recent(), []);
  f.push(5, 1);
  assert.deepEqual(f.recent(), [5]);
  await f.port.stopPosePreview(sessionId);
});

test('pose preview clears history on sequence or clock faults, a changed view, subject, format or signal', async () => {
  const f = fakePreview();
  const { sessionId } = await f.start();
  f.push(1, 0.2);
  f.push(2, 0.4);
  assert.deepEqual(f.recent(), [1, 2]);
  f.push(4, 0.6);
  assert.deepEqual(f.recent(), [4]);
  f.push(3, 0.7);
  assert.deepEqual(f.recent(), []);
  f.push(5, 0.5);
  f.push(4, 0.9);
  assert.deepEqual(f.received.map(event => event.sequence), [1, 2, 4]);
  f.push(6, 0.8);
  f.push(7, 1, { view: 'front' });
  assert.deepEqual(f.recent(), [7]);
  f.push(8, 1.2, { view: 'front', singleSubject: false });
  assert.deepEqual(f.recent(), [8]);
  f.push(9, 1.4, { view: 'front' });
  assert.deepEqual(f.recent(), [9]);
  f.push(10, 1.6, { view: 'front', frame: { ...previewFrame, t: 1.6, aspectRatio: 16 / 9 } });
  assert.deepEqual(f.recent(), [10]);
  f.push(11, 1.8, { view: 'front', frame: { ...previewFrame, t: 1.8, aspectRatio: 16 / 9 },
    signals: { ...signals, plateTracker: true } });
  assert.deepEqual(f.recent(), [11]);
  f.push(12, 2.5, { view: 'front', frame: { ...previewFrame, t: 2.5, aspectRatio: 16 / 9 },
    signals: { ...signals, plateTracker: true } });
  assert.deepEqual(f.recent(), [12]);
  await f.port.stopPosePreview(sessionId);
});

test('pose preview retains less than two seconds and expires by capture age even without another event', async () => {
  const f = fakePreview();
  const { sessionId } = await f.start();
  for (let i = 1; i <= 12; i++) {
    advancePreviewClock(200);
    f.push(i, i / 5);
  }
  assert.deepEqual(f.recent(), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  advancePreviewClock(499);
  assert.deepEqual(f.recent(), [5, 6, 7, 8, 9, 10, 11, 12]);
  advancePreviewClock(1);
  assert.equal(previewTimers.size, 0);
  assert.deepEqual(f.recent(), []);
  f.push(13, 2.6, {}, 0.5);
  assert.equal(f.received.length, 12);
  f.push(14, 2.8, {}, 0.45);
  assert.deepEqual(f.recent(), [14]);
  advancePreviewClock(50);
  assert.deepEqual(f.recent(), []);
  await f.port.stopPosePreview(sessionId);
});

test('one preview wake pulls the newest sample, and another scope cannot read or stop it', async () => {
  const f = fakePreview();
  const { sessionId } = await f.start();
  const another = f.api.getPosePreviewPort(new AbortController().signal);
  await assert.rejects(another.startPosePreview(previewOptions, () => {}), { code: 'busy' });
  await another.stopPosePreview(sessionId);
  assert.deepEqual(another.recentPreviewPoses(sessionId), []);
  for (let i = 1; i <= 12; i++) f.offer(i, i / 5);
  f.handlers.get('onPreviewPose')({ sessionId: 'another-session' });
  assert.equal(f.calls.length, 1);
  f.wake();
  assert.deepEqual(f.calls.slice(1), [['previewTake', sessionId]]);
  assert.deepEqual(f.received.map(event => event.sequence), [12]);
  await f.port.stopPosePreview(sessionId);
});

for (const reason of ['cancel', 'background', 'interrupted', 'runtime_error', 'destroyed', 'account_changed', 'unmount']) {
  test(`pose preview clears data and ignores a queued wake after ${reason}`, async () => {
    const f = fakePreview();
    const { sessionId } = await f.start();
    const lateWake = f.handlers.get('onPreviewPose');
    f.push(1, 0.2);
    assert.deepEqual(f.recent(), [1]);
    if (reason === 'cancel') await f.port.stopPosePreview(sessionId);
    else if (reason === 'background') for (const listener of appStateListeners) listener('background');
    else if (reason === 'account_changed' || reason === 'unmount') f.lifetime.abort();
    else f.handlers.get('onPosePreviewEnded')({ sessionId, reason });
    assert.deepEqual(f.recent(), []);
    assert.equal(previewTimers.size, 0);
    assert.equal(appStateListeners.size, 0);
    assert.deepEqual(f.removed, ['onPreviewPose', 'onPosePreviewEnded']);
    f.offer(2, 0.4);
    lateWake({ sessionId });
    assert.deepEqual(f.received.map(event => event.sequence), [1]);
    const clientStop = ['cancel', 'background', 'account_changed', 'unmount'].includes(reason);
    assert.equal(f.calls.filter(([name]) => name === 'previewStop').length, clientStop ? 1 : 0);
    if (f.lifetime.signal.aborted) await assert.rejects(f.start(), { code: 'session_ended' });
  });
}

test('aborting preview while Start is pending stops the exact session before a late handle or sample can escape', async () => {
  let resolve;
  const f = fakePreview({ start: id => new Promise(done => { resolve = () => done({ sessionId: id }); }) });
  const pending = f.start();
  const id = f.calls[0][1];
  f.offer(1, 0.2);
  const wake = f.handlers.get('onPreviewPose');
  wake({ sessionId: id });
  assert.deepEqual(f.received, []);
  f.lifetime.abort();
  assert.deepEqual(f.calls[1], ['previewStop', id]);
  resolve();
  await assert.rejects(pending, { code: 'session_ended' });
  wake({ sessionId: id });
  assert.deepEqual(f.received, []);
});

test('a wake during startup pulls the newest sample after confirmation and cannot feed a replacement session', async () => {
  let resolve;
  const f = fakePreview({ start: id => new Promise(done => { resolve = () => done({ sessionId: id }); }) });
  const pending = f.start();
  const firstId = f.calls[0][1];
  const oldWake = f.handlers.get('onPreviewPose');
  f.push(1, 0.2);
  f.push(2, 0.4);
  assert.equal(f.calls.length, 1);
  resolve();
  await pending;
  assert.deepEqual(f.recent(), [2]);
  await f.port.stopPosePreview(firstId);
  const next = f.start();
  resolve();
  const { sessionId } = await next;
  assert.notEqual(sessionId, firstId);
  f.offer(1, 0.2);
  oldWake({ sessionId: firstId });
  f.handlers.get('onPreviewPose')({ sessionId: firstId });
  assert.deepEqual(f.recent(), []);
  f.wake();
  assert.deepEqual(f.recent(), [1]);
  await f.port.stopPosePreview(sessionId);
});

test('real Start fences preview before live events, including when the optional native stop throws', async () => {
  for (const stop of [undefined, () => { throw new Error('synthetic stop failure'); }]) {
    const f = fakePreview({ stop });
    const { sessionId } = await f.start();
    f.push(1, 0.2);
    const lateWake = f.handlers.get('onPreviewPose');
    const live = await f.api.startLiveSession({ exerciseKind: 'deadlift' });
    assert.equal(live.sessionId, 'live-1');
    assert.deepEqual(f.calls.map(([name]) => name), ['previewStart', 'previewTake', 'previewStop', 'start']);
    assert.deepEqual(f.recent(), []);
    lateWake({ sessionId });
    assert.equal(f.received.length, 1);
    await live.stop();
  }
});

test('failed or malformed native preview start releases listeners and leaves real Start available', async () => {
  for (const start of [
    () => Promise.reject(new FormNativeError('camera_permission_required', 'synthetic refusal')),
    () => ({ sessionId: 'wrong' }),
  ]) {
    const f = fakePreview({ start });
    await assert.rejects(f.start(), error => ['camera_permission_required', 'protocol_violation'].includes(error.code));
    assert.equal(f.calls[0][1], f.calls[1][1]);
    assert.deepEqual(f.removed, ['onPreviewPose', 'onPosePreviewEnded']);
    assert.equal(appStateListeners.size, 0);
    const live = await f.api.startLiveSession({ exerciseKind: 'deadlift' });
    assert.equal(live.active, true);
    await live.stop();
  }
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
  // A level reading reaches the review. A picked video, an older binary or a nonsense angle leaves it unknown, never zero.
  assert.equal(bridge.toLiftSetInput({ ...result, rollDeg: -2.4 }).rollDeg, -2.4);
  for (const rollDeg of [undefined, null, Number.NaN, 40]) assert.equal(bridge.toLiftSetInput({ ...result, rollDeg }).rollDeg, null);
});
