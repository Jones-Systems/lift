import { isRunningInExpoGo, requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ComponentType } from 'react';
import { Platform } from 'react-native';
import type { ViewProps } from 'react-native';
import type { LiftSetInput } from '../pose/liftReview';
import { PLATE_DIAMETER_MM_RANGE } from '../pose/thresholds';
import type { BarTrackPoint, BodyProportionsInput, Joint, PlateCalibration, PoseFrame } from '../pose/types';
import { FormNativeError } from './runtime';
import type { NativeBinding, NativeSubscription, NativeUnavailableReason } from './runtime';

// Typed bridge to the on-device FormMovementVision iOS module. Analysis runs natively with Apple Vision; this
// layer validates arguments before they cross the bridge and validates every payload that comes back. Video
// frames never cross the bridge: JavaScript sees joints, bar-path points, angles, reps and summaries only.

export const MOVEMENT_EXERCISE_KINDS = ['squat', 'hack_squat', 'rdl', 'deadlift', 'bench_press', 'overhead_press'] as const;
export type MovementExerciseKind = typeof MOVEMENT_EXERCISE_KINDS[number];

/** Normalized to the upright frame with a top-left origin. */
export type MovementJoint = { x: number; y: number; confidence: number };
export type MovementPoseFrame = { timestampSec: number; confidence: number; joints: Readonly<Record<string, MovementJoint>> };
export type MovementBarSource = 'tracked' | 'interpolated' | 'occluded';
/** Occluded points carry null coordinates rather than a guessed position. */
export type MovementBarPoint = { timestampSec: number; x: number | null; y: number | null; confidence: number; source: MovementBarSource };

export type MovementPlateCalibration = {
  calibrated: boolean;
  confirmedDiameterMm: number | null;
  pixelsPerMeter: number | null;
  detection: 'contour' | 'roi_fallback' | 'none';
  initialBox: { x: number; y: number; width: number; height: number } | null;
  referenceWidth: number | null;
  referenceHeight: number | null;
};

/** Saved Body Scan ratios. They shift expectations such as normal torso lean; they never diagnose. */
export type BodyProportionsHint = { torsoToLeg?: number; femurToTibia?: number };

/** A tap on the near plate or sleeve, normalized 0...1 with a top-left origin. */
export type PlateAnchorInput = {
  x: number;
  y: number;
  /** Physical plate diameter. Used for metric output only when `diameterConfirmed` is true. */
  diameterMm?: number;
  diameterConfirmed?: boolean;
  /** Clip time of the tapped preview frame. */
  frameTimeSec?: number;
};

export type MovementRep = {
  index: number;
  startSec: number; turnaroundSec: number; endSec: number;
  eccentricSec: number; concentricSec: number;
  reachedTargetZone: boolean;
  minKneeDeg: number | null; minHipDeg: number | null; maxHipDeg: number | null; minThighDeg: number | null;
  maxTorsoLeanDeg: number | null; expectedMaxTorsoLeanDeg: number | null;
  minElbowDeg: number | null; maxElbowDeg: number | null;
  rangeOfMotionScaled: number; rangeOfMotionM: number | null;
  barDriftMaxNorm: number | null; barDriftMaxM: number | null;
  meanConcentricVelocityMps: number | null;
  meanPoseConfidence: number;
};

export type MovementSetSummary = {
  exerciseKind: MovementExerciseKind;
  repCount: number;
  reps: readonly MovementRep[];
  repsInTargetZone: number;
  meanEccentricSec: number | null;
  meanConcentricSec: number | null;
  concentricSecStdDev: number | null;
  maxBarDriftNorm: number | null;
  maxBarDriftM: number | null;
  meanConcentricVelocityMps: number | null;
  velocityLossFraction: number | null;
  expectedMaxTorsoLeanDeg: number | null;
  durationSec: number;
  framesEvaluated: number;
  framesWithPose: number;
  calibration: MovementPlateCalibration;
};

export type MovementCapabilities = {
  available: boolean;
  reason: 'available' | NativeUnavailableReason;
  clipAnalysis: boolean;
  videoPicker: boolean;
  liveTracking: boolean;
  liveUnavailableReason: string | null;
  simulator: boolean;
  cameraPermission: 'granted' | 'denied' | 'restricted' | 'undetermined' | null;
  thermalState: 'nominal' | 'fair' | 'serious' | 'critical' | 'unknown' | null;
  exerciseKinds: readonly MovementExerciseKind[];
  maxClipDurationSec: number | null;
};

export type PickedClip =
  | { status: 'cancelled' }
  | { status: 'picked'; clipId: string; uri: string; durationSec: number; width: number; height: number; nominalFps: number; rotationDeg: number };

export type ClipPreviewFrame = { uri: string; width: number; height: number; timeSec: number };

export type ClipAnalysisOptions = {
  exerciseKind: MovementExerciseKind;
  /** 30...60 analyzed frames per second; default 30. */
  sampleFps?: number;
  plateAnchor?: PlateAnchorInput | null;
  proportions?: BodyProportionsHint | null;
  includePoseFrames?: boolean;
};

export type ClipAnalysisResult = {
  clipId: string;
  exerciseKind: MovementExerciseKind;
  durationSec: number;
  sampleFps: number;
  framesAnalyzed: number;
  frameWidth: number;
  frameHeight: number;
  rotationDeg: number;
  visionRevision: number;
  calibration: MovementPlateCalibration;
  barPath: readonly MovementBarPoint[];
  loadSignal: 'bar' | 'joints';
  summary: MovementSetSummary;
  poseFrames: readonly MovementPoseFrame[] | null;
};

export type AnalysisProgress = { clipId: string; progress: number; framesAnalyzed: number };

export type MovementPhase = 'no_pose' | 'ready' | 'eccentric' | 'concentric';
export type LiveFrameSummary = {
  sessionId: string;
  timestampSec: number;
  phase: MovementPhase;
  repCount: number;
  inTargetZone: boolean;
  kneeDeg: number | null; hipDeg: number | null; thighDeg: number | null; torsoLeanDeg: number | null; elbowDeg: number | null;
  side: 'left' | 'right' | null;
  poseConfidence: number;
  barSource: MovementBarSource | null;
  barDriftNorm: number | null;
  barDriftM: number | null;
  thermalState: string;
  targetFps: number;
  processingFps: number | null;
  calibrated: boolean;
};
export type LiveRepEvent = MovementRep & { sessionId: string };
export type LiveSessionFinished = {
  sessionId: string;
  reason: 'stopped' | 'backgrounded' | 'interrupted' | 'runtime_error' | 'destroyed';
  summary: MovementSetSummary;
  recordedClip: { clipId: string; uri: string; truncated: boolean } | null;
};
export type LivePlateAnchored = { sessionId: string; calibration: MovementPlateCalibration };

export type LiveSessionOptions = {
  exerciseKind: MovementExerciseKind;
  proportions?: BodyProportionsHint | null;
  plateAnchor?: PlateAnchorInput | null;
  /** Keep a local, ephemeral recording for later clip analysis. Never uploaded. */
  record?: boolean;
  /** Telemetry events per second, 1...10; default 5. */
  summaryHz?: number;
};

export type LiveSessionHandlers = {
  onFrame?: (summary: LiveFrameSummary) => void;
  onRep?: (rep: LiveRepEvent) => void;
  onPlateAnchored?: (event: LivePlateAnchored) => void;
  onFinished?: (finished: LiveSessionFinished) => void;
};

type MovementEvents = {
  onAnalysisProgress: AnalysisProgress;
  onLiveFrameSummary: LiveFrameSummary;
  onLiveRepCompleted: LiveRepEvent;
  onLiveSessionFinished: LiveSessionFinished;
  onLivePlateAnchored: LivePlateAnchored;
};
type NativePlateAnchor = { x: number; y: number; diameterMm?: number; diameterConfirmed: boolean; frameTimeSec?: number };

export interface FormMovementVisionNative {
  getCapabilities(): Omit<MovementCapabilities, 'available' | 'reason'>;
  requestCameraPermission(): Promise<string>;
  pickVideoFromLibrary(): Promise<unknown>;
  extractClipPreviewFrame(clipId: string, timeSec: number): Promise<unknown>;
  analyzeClip(clipId: string, options: Record<string, unknown>): Promise<unknown>;
  cancelClipAnalysis(clipId: string): boolean;
  disposeClip(clipId: string): boolean;
  startLiveSession(options: Record<string, unknown>): Promise<unknown>;
  stopLiveSession(sessionId: string): Promise<unknown>;
  setLivePlateAnchor(sessionId: string, anchor: NativePlateAnchor | null): void;
  addListener<E extends keyof MovementEvents>(event: E, listener: (payload: MovementEvents[E]) => void): NativeSubscription;
}

export type LiveMovementCameraViewProps = ViewProps & {
  anchorOnTap?: boolean;
  showSkeleton?: boolean;
  showGuides?: boolean;
  showTargetZone?: boolean;
  showBarPath?: boolean;
  plateDiameterMm?: number;
  plateDiameterConfirmed?: boolean;
  onPlateAnchored?: (event: { nativeEvent: { x: number; y: number; diameterConfirmed: boolean } }) => void;
};

/** The pose core owns the accepted plate range; the native module enforces the same bounds. */
export const PLATE_DIAMETER_MM = Object.freeze({ min: PLATE_DIAMETER_MM_RANGE[0], max: PLATE_DIAMETER_MM_RANGE[1], standard: 450 });
export const PROPORTION_RANGES = Object.freeze({ torsoToLeg: [0.3, 1.2], femurToTibia: [0.6, 1.6] } as const);
const CLIP_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// MARK: - Binding

/** Local module: requires a rebuilt iOS binary. Import stays safe in Expo Go, on web and under Node/Jest. */
export function bindMovementVision(): NativeBinding<FormMovementVisionNative> {
  if (Platform.OS !== 'ios') return { module: null, reason: 'platform_unsupported' };
  try {
    if (isRunningInExpoGo()) return { module: null, reason: 'expo_go' };
    const module = requireOptionalNativeModule<FormMovementVisionNative>('FormMovementVision');
    return module ? { module } : { module: null, reason: 'native_module_missing' };
  } catch {
    return { module: null, reason: 'native_probe_failed' };
  }
}

let cameraView: ComponentType<LiveMovementCameraViewProps> | null | undefined;

/** The native camera + HUD view, or null where the module is unavailable. */
export function getLiveMovementCameraView(binding = bindMovementVision()): ComponentType<LiveMovementCameraViewProps> | null {
  if (!binding.module) return null;
  if (cameraView === undefined) {
    try { cameraView = requireNativeView<LiveMovementCameraViewProps>('FormMovementVision'); }
    catch { cameraView = null; }
  }
  return cameraView;
}

// MARK: - Argument guards (fail before anything crosses the bridge)

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const invalid = (message: string) => new FormNativeError('invalid_argument', message);

export function isExerciseKind(value: unknown): value is MovementExerciseKind {
  return typeof value === 'string' && (MOVEMENT_EXERCISE_KINDS as readonly string[]).includes(value);
}

export function assertClipId(clipId: unknown): string {
  if (typeof clipId !== 'string' || !CLIP_ID.test(clipId)) throw invalid('clipId must be a clip returned by this module.');
  return clipId;
}

/**
 * Normalizes a plate tap. The diameter is forwarded only with explicit confirmation, so the native side can
 * never calibrate from a default or guessed plate size.
 */
export function normalizePlateAnchor(input: PlateAnchorInput): NativePlateAnchor {
  if (!isRecord(input)) throw invalid('A plate anchor object is required.');
  const { x, y, diameterMm, diameterConfirmed, frameTimeSec } = input;
  if (!isFiniteNumber(x) || !isFiniteNumber(y) || x < 0 || x > 1 || y < 0 || y > 1) {
    throw invalid('Plate anchor x and y must be normalized 0...1.');
  }
  if (diameterConfirmed !== undefined && typeof diameterConfirmed !== 'boolean') throw invalid('diameterConfirmed must be a boolean.');
  const anchor: NativePlateAnchor = { x, y, diameterConfirmed: diameterConfirmed === true };
  if (diameterMm !== undefined) {
    if (!isFiniteNumber(diameterMm) || diameterMm < PLATE_DIAMETER_MM.min || diameterMm > PLATE_DIAMETER_MM.max) {
      throw invalid(`diameterMm must be ${PLATE_DIAMETER_MM.min}...${PLATE_DIAMETER_MM.max}.`);
    }
    if (anchor.diameterConfirmed) anchor.diameterMm = diameterMm;
  }
  if (frameTimeSec !== undefined) {
    if (!isFiniteNumber(frameTimeSec) || frameTimeSec < 0) throw invalid('frameTimeSec must be a non-negative number.');
    anchor.frameTimeSec = frameTimeSec;
  }
  return anchor;
}

export function normalizeProportions(input: BodyProportionsHint | null | undefined): BodyProportionsHint | null {
  if (input === null || input === undefined) return null;
  if (!isRecord(input)) throw invalid('proportions must be an object.');
  const result: BodyProportionsHint = {};
  for (const key of ['torsoToLeg', 'femurToTibia'] as const) {
    const value = input[key];
    if (value === undefined || value === null) continue;
    const [low, high] = PROPORTION_RANGES[key];
    if (!isFiniteNumber(value) || value < low || value > high) throw invalid(`${key} must be ${low}...${high}.`);
    result[key] = value;
  }
  return Object.keys(result).length ? result : null;
}

function nativeClipOptions(options: ClipAnalysisOptions): Record<string, unknown> {
  if (!isRecord(options) || !isExerciseKind(options.exerciseKind)) throw invalid('exerciseKind is not a supported exercise.');
  const sampleFps = options.sampleFps ?? 30;
  if (!isFiniteNumber(sampleFps) || sampleFps < 30 || sampleFps > 60) throw invalid('sampleFps must be 30...60.');
  if (options.includePoseFrames !== undefined && typeof options.includePoseFrames !== 'boolean') {
    throw invalid('includePoseFrames must be a boolean.');
  }
  return {
    exerciseKind: options.exerciseKind, sampleFps,
    plateAnchor: options.plateAnchor ? normalizePlateAnchor(options.plateAnchor) : null,
    proportions: normalizeProportions(options.proportions),
    includePoseFrames: options.includePoseFrames ?? true,
  };
}

function nativeLiveOptions(options: LiveSessionOptions): Record<string, unknown> {
  if (!isRecord(options) || !isExerciseKind(options.exerciseKind)) throw invalid('exerciseKind is not a supported exercise.');
  const summaryHz = options.summaryHz ?? 5;
  if (!isFiniteNumber(summaryHz) || summaryHz < 1 || summaryHz > 10) throw invalid('summaryHz must be 1...10.');
  if (options.record !== undefined && typeof options.record !== 'boolean') throw invalid('record must be a boolean.');
  return {
    exerciseKind: options.exerciseKind, summaryHz, record: options.record ?? false,
    plateAnchor: options.plateAnchor ? normalizePlateAnchor(options.plateAnchor) : null,
    proportions: normalizeProportions(options.proportions),
  };
}

// MARK: - Payload guards (never trust the shape of what comes back)

const PHASES: readonly string[] = ['no_pose', 'ready', 'eccentric', 'concentric'];
const BAR_SOURCES: readonly string[] = ['tracked', 'interpolated', 'occluded'];
const nullableNumber = (value: unknown) => value === null || isFiniteNumber(value);

/** Metric values are usable only with an explicitly confirmed plate and a measured scale. */
export function isCalibrated(calibration: unknown): calibration is MovementPlateCalibration & { calibrated: true; pixelsPerMeter: number; confirmedDiameterMm: number } {
  return isRecord(calibration) && calibration.calibrated === true
    && isFiniteNumber(calibration.pixelsPerMeter) && calibration.pixelsPerMeter > 0
    && isFiniteNumber(calibration.confirmedDiameterMm) && calibration.confirmedDiameterMm >= PLATE_DIAMETER_MM.min
    && calibration.confirmedDiameterMm <= PLATE_DIAMETER_MM.max;
}

/** Drops any metric field the native side reported without a valid calibration. */
export function enforceCalibration(summary: MovementSetSummary): MovementSetSummary {
  if (isCalibrated(summary.calibration)) return summary;
  return {
    ...summary, maxBarDriftM: null, meanConcentricVelocityMps: null, velocityLossFraction: null,
    reps: summary.reps.map(rep => ({ ...rep, rangeOfMotionM: null, barDriftMaxM: null, meanConcentricVelocityMps: null })),
  };
}

function isBarPoint(value: unknown): value is MovementBarPoint {
  if (!isRecord(value) || !isFiniteNumber(value.timestampSec) || typeof value.source !== 'string' || !BAR_SOURCES.includes(value.source)) return false;
  if (value.source === 'occluded') return value.x === null && value.y === null;
  return isFiniteNumber(value.x) && isFiniteNumber(value.y) && value.x >= 0 && value.x <= 1 && value.y >= 0 && value.y <= 1;
}

function isSummary(value: unknown): value is MovementSetSummary {
  return isRecord(value) && isExerciseKind(value.exerciseKind) && Number.isInteger(value.repCount)
    && Array.isArray(value.reps) && value.reps.length === value.repCount && isRecord(value.calibration);
}

export function parseFrameSummary(value: unknown, sessionId: string): LiveFrameSummary | null {
  if (!isRecord(value) || value.sessionId !== sessionId || !isFiniteNumber(value.timestampSec)) return null;
  if (typeof value.phase !== 'string' || !PHASES.includes(value.phase) || !Number.isInteger(value.repCount)) return null;
  if (typeof value.inTargetZone !== 'boolean' || !nullableNumber(value.kneeDeg) || !nullableNumber(value.barDriftNorm)) return null;
  const summary = value as LiveFrameSummary;
  // A metric drift without calibration is a protocol violation; keep the frame, drop the metric.
  return summary.calibrated === true ? summary : { ...summary, barDriftM: null };
}

export function parseClipResult(value: unknown, clipId: string): ClipAnalysisResult {
  if (!isRecord(value) || value.clipId !== clipId || !isSummary(value.summary) || !Array.isArray(value.barPath)
    || !value.barPath.every(isBarPoint) || !isRecord(value.calibration)) {
    throw new FormNativeError('protocol_violation', 'The native analysis result was malformed.');
  }
  const result = value as ClipAnalysisResult;
  return { ...result, summary: enforceCalibration(result.summary) };
}

// MARK: - Pose core adapter

const CORE_JOINTS: ReadonlySet<string> = new Set<Joint>([
  'nose', 'neck', 'leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist',
  'leftHip', 'rightHip', 'root', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle',
]);

/** The pose core's calibration: plate diameter as a fraction of frame height, only when calibrated. */
export function toCoreCalibration(calibration: MovementPlateCalibration): PlateCalibration {
  if (!isCalibrated(calibration) || !isFiniteNumber(calibration.referenceHeight) || calibration.referenceHeight <= 0) {
    return { calibrated: false };
  }
  const diameterPx = (calibration.confirmedDiameterMm / 1000) * calibration.pixelsPerMeter;
  return { calibrated: true, plateDiameterMm: calibration.confirmedDiameterMm,
    plateDiameterFrameHeight: diameterPx / calibration.referenceHeight };
}

/**
 * Maps an on-device clip result to the pose core's input so `analyzeLiftSet` can review it. Occluded bar
 * points are dropped (the core treats missing points as gaps) and interpolated ones keep their lower confidence.
 * Pass the saved Body Scan proportions in the core's own shape.
 */
export function toLiftSetInput(result: ClipAnalysisResult, proportions: BodyProportionsInput | null = null): LiftSetInput {
  const aspectRatio = result.frameWidth > 0 && result.frameHeight > 0 ? result.frameWidth / result.frameHeight : 1;
  if (!result.poseFrames) throw invalid('Analyze the clip with includePoseFrames to review it.');
  const frames: PoseFrame[] = result.poseFrames.map(frame => {
    const joints: PoseFrame['joints'] = {};
    for (const [name, joint] of Object.entries(frame.joints)) {
      if (CORE_JOINTS.has(name)) joints[name as Joint] = { x: joint.x, y: joint.y, confidence: joint.confidence };
    }
    return { t: frame.timestampSec, aspectRatio, joints };
  });
  const bar: BarTrackPoint[] = [];
  for (const point of result.barPath) {
    if (point.x !== null && point.y !== null) bar.push({ t: point.timestampSec, x: point.x, y: point.y, confidence: point.confidence });
  }
  return {
    exercise: result.exerciseKind, frames, bar: bar.length ? bar : null,
    protocol: { mode: 'offline', nominalFps: result.sampleFps },
    calibration: toCoreCalibration(result.calibration),
    proportions,
  };
}

// MARK: - API

function unavailable(reason: NativeUnavailableReason): FormNativeError {
  return new FormNativeError(reason, 'On-device movement analysis is unavailable.');
}

/** Bridge bound to one native binding. Production code uses the default instance; tests inject a fake. */
export class MovementVisionBridge {
  constructor(private readonly binding: NativeBinding<FormMovementVisionNative> = bindMovementVision()) {}

  /** Never throws: an unavailable module reports why. */
  getCapabilities(): MovementCapabilities {
    const none = (reason: NativeUnavailableReason): MovementCapabilities => ({
      available: false, reason, clipAnalysis: false, videoPicker: false, liveTracking: false,
      liveUnavailableReason: reason, simulator: false, cameraPermission: null, thermalState: null,
      exerciseKinds: [], maxClipDurationSec: null,
    });
    if (!this.binding.module) return none(this.binding.reason);
    try {
      const native = this.binding.module.getCapabilities();
      return {
        ...native, available: true, reason: 'available',
        exerciseKinds: (native.exerciseKinds ?? []).filter(isExerciseKind),
      };
    } catch {
      return none('native_probe_failed');
    }
  }

  async requestCameraPermission(): Promise<string> {
    return this.native().requestCameraPermission();
  }

  async pickVideoFromLibrary(): Promise<PickedClip> {
    const picked = await this.native().pickVideoFromLibrary();
    if (isRecord(picked) && picked.status === 'cancelled') return { status: 'cancelled' };
    if (!isRecord(picked) || picked.status !== 'picked' || typeof picked.clipId !== 'string' || !CLIP_ID.test(picked.clipId)
      || !isFiniteNumber(picked.durationSec)) {
      throw new FormNativeError('protocol_violation', 'The native picker result was malformed.');
    }
    return picked as PickedClip;
  }

  async extractClipPreviewFrame(clipId: string, timeSec = 0): Promise<ClipPreviewFrame> {
    assertClipId(clipId);
    if (!isFiniteNumber(timeSec) || timeSec < 0) throw invalid('timeSec must be a non-negative number.');
    const frame = await this.native().extractClipPreviewFrame(clipId, timeSec);
    if (!isRecord(frame) || typeof frame.uri !== 'string' || !frame.uri.startsWith('file://')) {
      throw new FormNativeError('protocol_violation', 'The native preview frame was malformed.');
    }
    return frame as ClipPreviewFrame;
  }

  /** Runs the full on-device analysis. Progress events are filtered to this clip and unsubscribed afterwards. */
  async analyzeClip(clipId: string, options: ClipAnalysisOptions, onProgress?: (progress: AnalysisProgress) => void): Promise<ClipAnalysisResult> {
    assertClipId(clipId);
    const nativeOptions = nativeClipOptions(options);
    const native = this.native();
    const subscription = onProgress ? native.addListener('onAnalysisProgress', event => {
      if (isRecord(event) && event.clipId === clipId && isFiniteNumber(event.progress)) onProgress(event);
    }) : null;
    try {
      return parseClipResult(await native.analyzeClip(clipId, nativeOptions), clipId);
    } finally {
      subscription?.remove();
    }
  }

  cancelClipAnalysis(clipId: string): boolean {
    return this.binding.module ? this.binding.module.cancelClipAnalysis(assertClipId(clipId)) : false;
  }

  /** Deletes the ephemeral local copy. Safe to call when the module is unavailable. */
  disposeClip(clipId: string): boolean {
    return this.binding.module ? this.binding.module.disposeClip(assertClipId(clipId)) : false;
  }

  /** Starts live tracking. Handlers only ever see events for this session. */
  async startLiveSession(options: LiveSessionOptions, handlers: LiveSessionHandlers = {}): Promise<LiveMovementSession> {
    const nativeOptions = nativeLiveOptions(options);
    const native = this.native();
    const started = await native.startLiveSession(nativeOptions);
    if (!isRecord(started) || typeof started.sessionId !== 'string' || !started.sessionId) {
      throw new FormNativeError('protocol_violation', 'The native live session result was malformed.');
    }
    return new LiveMovementSession(native, started.sessionId, handlers);
  }

  private native(): FormMovementVisionNative {
    if (!this.binding.module) throw unavailable(this.binding.reason);
    return this.binding.module;
  }
}

export class LiveMovementSession {
  private readonly subscriptions: NativeSubscription[];
  private finished: Promise<LiveSessionFinished> | null = null;
  private ended = false;
  private delivered = false;

  constructor(private readonly native: FormMovementVisionNative, readonly sessionId: string, private readonly handlers: LiveSessionHandlers) {
    this.subscriptions = [
      native.addListener('onLiveFrameSummary', event => {
        const frame = this.ended ? null : parseFrameSummary(event, sessionId);
        if (frame) handlers.onFrame?.(frame);
      }),
      native.addListener('onLiveRepCompleted', event => {
        if (!this.ended && isRecord(event) && event.sessionId === sessionId && Number.isInteger(event.index)) handlers.onRep?.(event);
      }),
      native.addListener('onLivePlateAnchored', event => {
        if (!this.ended && isRecord(event) && event.sessionId === sessionId && isRecord(event.calibration)) handlers.onPlateAnchored?.(event);
      }),
      native.addListener('onLiveSessionFinished', event => {
        if (this.ended || !isRecord(event) || event.sessionId !== sessionId || !isSummary(event.summary)) return;
        this.end();
        this.deliver({ ...event, summary: enforceCalibration(event.summary) });
      }),
    ];
  }

  get active(): boolean { return !this.ended; }

  setPlateAnchor(anchor: PlateAnchorInput | null): void {
    if (this.ended) throw new FormNativeError('session_ended', 'The live session has ended.');
    this.native.setLivePlateAnchor(this.sessionId, anchor === null ? null : normalizePlateAnchor(anchor));
  }

  /** Stops capture and resolves with the final set summary. Repeated calls share one result. */
  stop(): Promise<LiveSessionFinished> {
    this.finished ??= this.native.stopLiveSession(this.sessionId).then(result => {
      if (!isRecord(result) || result.sessionId !== this.sessionId || !isSummary(result.summary)) {
        throw new FormNativeError('protocol_violation', 'The native session summary was malformed.');
      }
      const finished = result as LiveSessionFinished;
      const checked = { ...finished, summary: enforceCalibration(finished.summary) };
      this.deliver(checked);
      return checked;
    }).finally(() => this.end());
    return this.finished;
  }

  /** onFinished fires exactly once, from whichever of the event or the stop result arrives first. */
  private deliver(finished: LiveSessionFinished): void {
    if (this.delivered) return;
    this.delivered = true;
    this.handlers.onFinished?.(finished);
  }

  private end(): void {
    if (this.ended) return;
    this.ended = true;
    this.subscriptions.forEach(subscription => subscription.remove());
  }
}

let defaultBridge: MovementVisionBridge | null = null;
/** Lazily bound so importing this file never probes native code. */
export function movementVision(): MovementVisionBridge {
  defaultBridge ??= new MovementVisionBridge();
  return defaultBridge;
}
