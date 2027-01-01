import {
  FRONT_JOINTS, STANDING_JOINTS, estimateBodyScan,
  type ScanCapture, type ScanObservation, type ScanPoint,
} from '../scan/bodyScan';
import type { CaptureView, PhotoAnalysisConsent, PhotoAnalysisResult } from './types';

const record = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const exact = (v: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(v).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(v, k));
const unit = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 1;
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const degrees = (v: unknown): v is number => finite(v) && Math.abs(v) <= 180;

const CAPTURE_KEYS = ['widthPx', 'heightPx', 'zoomFactor', 'lensType', 'motion', 'pitchDeg', 'rollDeg',
  'opticalCenter', 'visionRevision', 'deviceModel'] as const;
const PERSON_KEYS = ['frameId', 'view', 'personCount', 'poseCount', 'capture'] as const;
const POSE_KEYS = [...PERSON_KEYS, 'aspectRatio', 'joints', 'confidence', 'personAligned'] as const;

// Geometry provenance from the native capture. Anything outside this exact shape is an invalid envelope.
function captureMetadata(value: unknown): ScanCapture | null {
  if (!record(value) || !exact(value, CAPTURE_KEYS)) return null;
  const { widthPx, heightPx, zoomFactor, lensType, motion, pitchDeg, rollDeg, opticalCenter, visionRevision, deviceModel } = value;
  if (!count(widthPx) || !count(heightPx) || widthPx === 0 || heightPx === 0 || widthPx > 16384 || heightPx > 16384
    || !finite(zoomFactor) || zoomFactor <= 0 || zoomFactor > 100
    || (lensType !== 'rear_wide' && lensType !== 'other')
    || !count(visionRevision) || visionRevision > 1000
    || typeof deviceModel !== 'string' || !/^[A-Za-z0-9,._-]{1,64}$/.test(deviceModel)
    || !record(opticalCenter) || !exact(opticalCenter, ['x', 'y']) || !unit(opticalCenter.x) || !unit(opticalCenter.y)) return null;
  if (motion === 'measured' ? !degrees(pitchDeg) || !degrees(rollDeg)
    : motion !== 'unavailable' || pitchDeg !== null || rollDeg !== null) return null;
  return Object.freeze({ widthPx, heightPx, zoomFactor, lensType, motion: motion as ScanCapture['motion'],
    pitchDeg: pitchDeg as number | null, rollDeg: rollDeg as number | null,
    opticalCenter: Object.freeze({ x: opticalCenter.x, y: opticalCenter.y }), visionRevision, deviceModel });
}

// Invalid envelopes return null and retire the lease. A valid but unusable pose abstains with retake guidance.
function observe(value: unknown, view: CaptureView, id: string): ScanObservation | null {
  if (!record(value) || value.frameId !== id || value.view !== view
    || !count(value.personCount) || !count(value.poseCount)) return null;
  const capture = captureMetadata(value.capture);
  if (!capture) return null;
  const counted = { view, personCount: value.personCount, poseCount: value.poseCount, capture };
  if (value.personCount !== 1 || value.poseCount !== 1) {
    if (!exact(value, PERSON_KEYS)) return null;
    return Object.freeze({ ...counted, personAligned: false, aspectRatio: capture.widthPx / capture.heightPx,
      joints: Object.freeze({}) });
  }
  const { aspectRatio, joints } = value;
  if (!exact(value, POSE_KEYS) || typeof value.personAligned !== 'boolean' || !unit(value.confidence)
    || !finite(aspectRatio) || aspectRatio <= 0 || !record(joints)) return null;
  const names: readonly string[] = view === 'front' ? FRONT_JOINTS : STANDING_JOINTS;
  const points: Record<string, ScanPoint> = {};
  for (const [name, joint] of Object.entries(joints)) {
    if (!names.includes(name) || !record(joint) || !exact(joint, ['x', 'y', 'confidence'])
      || !unit(joint.confidence) || !unit(joint.x) || !unit(joint.y)) return null;
    points[name] = Object.freeze({ x: joint.x, y: joint.y, confidence: joint.confidence });
  }
  return Object.freeze({ ...counted, personAligned: value.personAligned, aspectRatio, joints: Object.freeze(points) });
}

export function measurePhotoPair(value: unknown, consent: PhotoAnalysisConsent, synthetic: boolean): PhotoAnalysisResult | null {
  if (!record(value) || !exact(value, ['leaseId', 'operationId', 'front', 'side'])
    || value.leaseId !== consent.leaseId || value.operationId !== consent.operationId
    || consent.frontFrameId === consent.sideFrameId) return null;
  const front = observe(value.front, 'front', consent.frontFrameId);
  const side = observe(value.side, 'side', consent.sideFrameId);
  if (!front || !side) return null;
  return estimateBodyScan(front, side, synthetic ? 'synthetic' : 'vision');
}
