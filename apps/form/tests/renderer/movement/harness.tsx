// Synthetic seams for the Form Check suites: a fake FormMovementVision native module behind the real typed bridge
// (so its argument and payload guards run), fake Movement Assessment and Body Scan stores, and fixture clips from
// the pose core's deterministic generator. No video, image or person is involved anywhere.
import { jest } from '@jest/globals';
import type { ComponentType } from 'react';
import { View } from 'react-native';
import {
  AssessmentIdentities, decodeMovementAssessment, type MovementAssessmentInput, type MovementAssessmentRecord, type MovementAssessmentStore,
  type MovementAssessmentList, type MovementCapabilities, type MovementHistory, type ScoredMovementAssessmentRecord,
  type UnscoredReviewV2, type UnscoredReviewRecord,
} from '../../../src/api/movementAssessments';
import type { SavedBodyProportions } from '../../../src/body/scan/proportions';
import type { MovementPorts } from '../../../src/features/movement/ports';
import { sampleClipFor } from '../../../src/features/movement/review';
import {
  MovementVisionBridge, type FormMovementVisionNative, type LiveMovementCameraViewProps,
} from '../../../src/native/movementVision';
import type { ExerciseKind } from '../../../src/pose';
import type { GeneratedClip } from '../../../src/pose/fixtures';

export const CLIP = '0f8fad5b-d9cb-469f-a165-70867728950e';
export const REPLAY_CLIP = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
export const W = 1080, H = 1920;

type Listener = (payload: unknown) => void;
export type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void };
export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
}

/** Frame size matching the clip's shape: portrait for standing lifts, landscape for the bench. */
export function frameSize(clip: GeneratedClip | null) {
  return clip && clip.truth.aspectRatio > 1 ? { width: H, height: W } : { width: W, height: H };
}

export function calibrationFor(clip: GeneratedClip | null, calibrated: boolean) {
  const { width, height } = frameSize(clip);
  return calibrated && clip
    ? { calibrated: true, confirmedDiameterMm: 450, pixelsPerMeter: height / clip.truth.metresPerFrameHeight, detection: 'contour',
      initialBox: null, referenceWidth: width, referenceHeight: height }
    : { calibrated: false, confirmedDiameterMm: null, pixelsPerMeter: null, detection: 'none', initialBox: null,
      referenceWidth: width, referenceHeight: height };
}

export function emptySummary(exerciseKind: ExerciseKind, calibration: unknown, reps: unknown[] = []) {
  return { exerciseKind, repCount: reps.length, reps, repsInTargetZone: 0, meanEccentricSec: null, meanConcentricSec: null,
    concentricSecStdDev: null, maxBarDriftNorm: null, maxBarDriftM: null, meanConcentricVelocityMps: null, velocityLossFraction: null,
    expectedMaxTorsoLeanDeg: null, durationSec: 10, framesEvaluated: 300, framesWithPose: 300, calibration };
}

/** What the native module would return for a clip: joints and bar points only, in the bridge's wire shape. */
export function clipResult(clipId: string, exercise: ExerciseKind, calibrated: boolean, clip = sampleClipFor(exercise)) {
  const calibration = calibrationFor(clip, calibrated);
  const { width, height } = frameSize(clip);
  return {
    clipId, exerciseKind: exercise, durationSec: clip.durationS, sampleFps: 30, framesAnalyzed: clip.frames.length,
    frameWidth: width, frameHeight: height, rotationDeg: 0, visionRevision: 1, calibration,
    barPath: (clip.bar ?? []).map(p => ({ timestampSec: p.t, x: p.x, y: p.y, confidence: p.confidence, source: 'tracked' })),
    loadSignal: 'bar', summary: emptySummary(exercise, calibration),
    poseFrames: clip.frames.map(f => ({ timestampSec: f.t, confidence: 0.9, joints: f.joints })),
  };
}

export const liveRep = (index: number, overrides: Record<string, unknown> = {}) => ({
  index: index + 1, startSec: index * 4, turnaroundSec: index * 4 + 2, endSec: index * 4 + 3.4, eccentricSec: 2.1, concentricSec: 1.3,
  reachedTargetZone: true, minKneeDeg: 72, minHipDeg: 60, maxHipDeg: 172, minThighDeg: -6, maxTorsoLeanDeg: 38,
  expectedMaxTorsoLeanDeg: 45, minElbowDeg: null, maxElbowDeg: null, rangeOfMotionScaled: 0.5, rangeOfMotionM: null,
  barDriftMaxNorm: 0.02, barDriftMaxM: null, meanConcentricVelocityMps: null, meanPoseConfidence: 0.9, ...overrides,
});

export type FakeNative = ReturnType<typeof fakeNative>;

export function fakeNative(options: { live?: boolean; exercise?: ExerciseKind; calibrated?: boolean; permission?: string } = {}) {
  const listeners = new Map<string, Set<Listener>>();
  const calls: { name: string; args: unknown[] }[] = [];
  const analysis = { pending: null as Deferred<unknown> | null };
  const stop = { pending: null as Deferred<unknown> | null };
  const native = {
    getCapabilities: () => ({
      clipAnalysis: true, videoPicker: true, liveTracking: options.live === true, liveUnavailableReason: options.live ? null : 'no_camera',
      simulator: false, cameraPermission: options.permission ?? 'granted', thermalState: 'nominal',
      exerciseKinds: ['squat', 'hack_squat', 'rdl', 'deadlift', 'bench_press', 'overhead_press'], maxClipDurationSec: 180,
    }),
    requestCameraPermission: async () => { calls.push({ name: 'requestCameraPermission', args: [] }); return 'granted'; },
    pickVideoFromLibrary: async () => {
      calls.push({ name: 'pickVideoFromLibrary', args: [] });
      return { status: 'picked', clipId: CLIP, uri: `file:///synthetic/${CLIP}.mov`, durationSec: 12, width: W, height: H, nominalFps: 30, rotationDeg: 0 };
    },
    extractClipPreviewFrame: async (clipId: string, timeSec: number) => {
      calls.push({ name: 'extractClipPreviewFrame', args: [clipId, timeSec] });
      return { uri: `file:///synthetic/${clipId}-preview.jpg`, width: W, height: H, timeSec };
    },
    analyzeClip: (clipId: string, nativeOptions: Record<string, unknown>) => {
      calls.push({ name: 'analyzeClip', args: [clipId, nativeOptions] });
      analysis.pending = deferred<unknown>();
      return analysis.pending.promise;
    },
    cancelClipAnalysis: (clipId: string) => { calls.push({ name: 'cancelClipAnalysis', args: [clipId] }); return true; },
    disposeClip: (clipId: string) => { calls.push({ name: 'disposeClip', args: [clipId] }); return true; },
    startLiveSession: async (nativeOptions: Record<string, unknown>) => {
      calls.push({ name: 'startLiveSession', args: [nativeOptions] });
      return { sessionId: 'live-1' };
    },
    stopLiveSession: (sessionId: string) => {
      calls.push({ name: 'stopLiveSession', args: [sessionId] });
      stop.pending = deferred<unknown>();
      return stop.pending.promise;
    },
    setLivePlateAnchor: (sessionId: string, anchor: unknown) => { calls.push({ name: 'setLivePlateAnchor', args: [sessionId, anchor] }); },
    addListener: (event: string, listener: Listener) => {
      const set = listeners.get(event) ?? new Set<Listener>();
      set.add(listener); listeners.set(event, set);
      return { remove: () => { set.delete(listener); } };
    },
  };
  const emit = (event: string, payload: unknown) => { for (const listener of [...(listeners.get(event) ?? [])]) listener(payload); };
  const named = (name: string) => calls.filter(c => c.name === name);
  return { native: native as unknown as FormMovementVisionNative, calls, named, emit, analysis, stop, listeners };
}

export function bridgeFor(fake: FakeNative | null): MovementVisionBridge {
  return fake ? new MovementVisionBridge({ module: fake.native }) : new MovementVisionBridge({ module: null, reason: 'native_module_missing' });
}

export function record(id: string, input: MovementAssessmentInput, createdAt?: string): ScoredMovementAssessmentRecord;
export function record(id: string, input: UnscoredReviewV2, createdAt?: string): UnscoredReviewRecord;
export function record(id: string, input: MovementAssessmentInput | UnscoredReviewV2, createdAt?: string): MovementAssessmentRecord;
export function record(id: string, input: MovementAssessmentInput | UnscoredReviewV2, createdAt = '2026-12-15T10:00:00.000Z'): MovementAssessmentRecord {
  // Round-trip through the real decoder so the suites only ever show what the API contract accepts.
  return decodeMovementAssessment(JSON.parse(JSON.stringify({ ...input, id, accountId: 'synthetic-account', createdAt })));
}

export function legacyInput(exerciseKind: ExerciseKind = 'squat', links: Partial<MovementAssessmentInput> = {}): MovementAssessmentInput {
  const press = exerciseKind === 'bench_press' || exerciseKind === 'overhead_press';
  return { schemaVersion: 1, exerciseKind, captureMode: 'post_clip', exerciseLabel: 'Selected lift',
    captureProtocol: { cameraView: 'side', fps: 30, trackerMode: 'pose_and_plate', plateCalibrated: true,
      plateDiameterMm: 450, protocolFingerprint: 'legacy-protocol' },
    summary: { repCount: 5, validFrameRatio: 0.98, avgBottomKneeAngleDeg: 74, avgBottomElbowAngleDeg: press ? 69 : null,
      avgBottomThighAngleDeg: -2, avgTorsoLeanDeg: 42, avgEccentricSec: 2.4, avgConcentricSec: 1.7,
      maxHorizontalDriftPct: 7, maxHorizontalDriftCm: 8.5, meanConcentricVelocityMs: 0.62, velocityLossPct: 13 },
    reps: [{ repIndex: 1, bottomKneeAngleDeg: 74, bottomElbowAngleDeg: press ? 69 : null, bottomThighAngleDeg: -2,
      torsoLeanDeg: 42, eccentricSec: 2.4, concentricSec: 1.7, pauseSec: 0.3, horizontalDriftPct: 7, horizontalDriftCm: 8.5,
      meanVelocityMs: 0.62, status: 'pass' }],
    barPathSummary: [{ x: 0.5, y: 0.4, phase: 'concentric', repIndex: 1 }],
    critique: { strengths: ['Old coaching praise'], issues: [{ code: 'old_issue', severity: 'high', title: 'Old coaching fault', cue: 'Old coaching cue' }],
      proportionAdjusted: true },
    capability: { overallScore: 79, depthConsistency: 70, tempoControl: 71, barPathEfficiency: 72, romScore: 73 }, ...links,
  };
}

export function fakeStore(initial: MovementAssessmentRecord[] = [], capabilities: MovementCapabilities | null = null) {
  const items = [...initial];
  const identities = new AssessmentIdentities();
  let next = 1;
  const store = {
    identities,
    saveMovementAssessment: jest.fn(async (input: MovementAssessmentInput | UnscoredReviewV2, key: string) => {
      void key;
      const saved = record(`saved-${next++}`, input, `2026-12-15T11:0${next}:00.000Z`);
      items.push(saved);
      identities.receipt(saved);
      return saved;
    }),
    listMovementAssessments: jest.fn(async (filters?: { workoutSessionId?: string; exerciseKind?: string }): Promise<MovementAssessmentList> =>
      ({ items: items.filter(i => (!filters?.workoutSessionId || i.workoutSessionId === filters.workoutSessionId)
        && (!filters?.exerciseKind || i.exerciseKind === filters.exerciseKind)) })),
    getMovementAssessment: jest.fn(async (id: string) => { const found = items.find(i => i.id === id); if (!found) throw new Error('missing'); return found; }),
    deleteMovementAssessment: jest.fn(async (id: string, key: string) => {
      void key;
      const at = items.findIndex(i => i.id === id);
      if (at >= 0) items.splice(at, 1);
    }),
    getMovementCapabilities: jest.fn(async () => capabilities ?? emptyCapabilities()),
    getMovementHistory: jest.fn(async (): Promise<MovementHistory> => {
      if (capabilities) return { window: capabilities.window, newer: capabilities.newer, unscoredSave: true,
        exercises: capabilities.exercises.map(({ exerciseKind, latestAt, assessmentCount, comparability }) => ({
          exerciseKind, latestAt, assessmentCount, protocolChanged: comparability.status === 'protocol_changed',
        })) };
      return { window: { ...emptyCapabilities().window, assessmentCount: items.length }, unscoredSave: true,
        exercises: [...new Set(items.map(i => i.exerciseKind))].map(exerciseKind => ({ exerciseKind,
          latestAt: items.find(i => i.exerciseKind === exerciseKind)!.createdAt,
          assessmentCount: items.filter(i => i.exerciseKind === exerciseKind).length, protocolChanged: false })) };
    }),
  };
  return { store: store as MovementAssessmentStore & typeof store, items };
}

export function emptyCapabilities(): MovementCapabilities {
  return { schema: 'form.movement-capabilities/v1', generatedAt: '2026-12-15T12:00:00.000Z',
    window: { assessmentCount: 0, limit: 200, truncated: false }, exercises: [] };
}

export const SAVED_PROPORTIONS: SavedBodyProportions = Object.freeze({
  schema: 'form.body-proportions/v1', scanId: 'scan-1', savedAt: '2026-12-14T10:00:00.000Z',
  torsoToLegRange: Object.freeze({ low: 0.5, high: 0.6 }), torsoToLegMidpoint: 0.55, femurToTibiaRatio: 1.15,
  shoulderToHip: 1.4, upperArmToForearm: 1.15, armSpanToHeight: 1.02, confidence: 'high',
});

export function bodyScans(proportions: SavedBodyProportions | null = null) {
  return { latestProportions: jest.fn(async () => proportions) };
}

export function fakeCamera() {
  const rendered: LiveMovementCameraViewProps[] = [];
  const Camera: ComponentType<LiveMovementCameraViewProps> = props => { rendered.push(props); return <View testID={props.testID} />; };
  return { Camera, rendered, last: () => rendered[rendered.length - 1]! };
}

export function ports(overrides: Partial<MovementPorts> & { fake?: FakeNative | null } = {}): MovementPorts {
  const { fake = null, ...rest } = overrides;
  return { vision: bridgeFor(fake), cameraView: null, assessments: null, bodyScans: null, ...rest };
}
