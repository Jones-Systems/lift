import { FRONT_JOINTS, STANDING_JOINTS, type ScanCapture, type ScanPoint } from '../scan/bodyScan';
import { MAX_STANDS } from './limits';
import type { CaptureReading, CaptureView, CapturedObservation, FrameCrop, FrameIntrinsics, FrameJoints3d, FrameOutline } from './types';

export const record = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
/** Every required key and nothing beyond the optional ones. */
export const exact = (v: Record<string, unknown>, keys: readonly string[], optional: readonly string[] = []) =>
  keys.every(k => Object.prototype.hasOwnProperty.call(v, k))
  && Object.keys(v).every(k => keys.includes(k) || optional.includes(k));
const unit = (v: unknown): v is number => typeof v === 'number' && v >= 0 && v <= 1;
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const degrees = (v: unknown): v is number => finite(v) && Math.abs(v) <= 180;
const pixels = (v: unknown): v is number => count(v) && v > 0 && v <= 16384;

const CAPTURE_KEYS = ['widthPx', 'heightPx', 'zoomFactor', 'lensType', 'motion', 'pitchDeg', 'rollDeg',
  'opticalCenter', 'visionRevision', 'deviceModel'] as const;
const PERSON_KEYS = ['stand', 'personCount', 'poseCount', 'capture'] as const;
const POSE_KEYS = [...PERSON_KEYS, 'aspectRatio', 'joints', 'confidence', 'personAligned'] as const;
const DEPTH_KEYS = ['joints3d', 'bodyHeightM', 'heightEstimation'] as const;
const OUTLINE_KEYS = ['left', 'right', 'top', 'bottom'] as const;
/** Vision's 3D joints in Form's names. */
export const JOINTS_3D: readonly string[] = [...FRONT_JOINTS.filter(name => name !== 'nose'),
  'root', 'spine', 'centerShoulder', 'centerHead', 'topHead'];

function intrinsicsOf(value: unknown): FrameIntrinsics | null {
  if (!record(value) || !exact(value, ['fx', 'fy', 'cx', 'cy'])) return null;
  const { fx, fy, cx, cy } = value;
  // The optical centre may fall outside a crop, so only its size is bounded.
  if (!finite(fx) || !finite(fy) || !finite(cx) || !finite(cy) || fx <= 0 || fy <= 0 || fx > 65536 || fy > 65536
    || Math.abs(cx) > 16384 || Math.abs(cy) > 16384) return null;
  return Object.freeze({ fx, fy, cx, cy });
}

function cropOf(value: unknown, widthPx: number, heightPx: number): FrameCrop | null {
  if (!record(value) || !exact(value, ['x', 'y', 'width', 'height', 'sourceWidthPx', 'sourceHeightPx'])) return null;
  const { x, y, width, height, sourceWidthPx, sourceHeightPx } = value;
  if (!count(x) || !count(y) || !pixels(width) || !pixels(height) || !pixels(sourceWidthPx) || !pixels(sourceHeightPx)
    || x + width > sourceWidthPx || y + height > sourceHeightPx
    // The analyzed image may be smaller than its crop, never larger or stretched.
    || widthPx > width || heightPx > height || Math.abs(widthPx / heightPx - width / height) > 0.005) return null;
  return Object.freeze({ x, y, width, height, sourceWidthPx, sourceHeightPx });
}

// Geometry provenance from the native capture. Anything outside this exact shape is an invalid envelope.
function captureMetadata(value: unknown): CapturedObservation['capture'] | null {
  if (!record(value) || !exact(value, CAPTURE_KEYS, ['intrinsics', 'crop'])) return null;
  const { widthPx, heightPx, zoomFactor, lensType, motion, pitchDeg, rollDeg, opticalCenter, visionRevision, deviceModel } = value;
  if (!pixels(widthPx) || !pixels(heightPx)
    || !finite(zoomFactor) || zoomFactor <= 0 || zoomFactor > 100
    || (lensType !== 'rear_wide' && lensType !== 'other')
    || !count(visionRevision) || visionRevision > 1000
    || typeof deviceModel !== 'string' || !/^[A-Za-z0-9,._-]{1,64}$/.test(deviceModel)
    || !record(opticalCenter) || !exact(opticalCenter, ['x', 'y']) || !unit(opticalCenter.x) || !unit(opticalCenter.y)) return null;
  if (motion === 'measured' ? !degrees(pitchDeg) || !degrees(rollDeg)
    : motion !== 'unavailable' || pitchDeg !== null || rollDeg !== null) return null;
  const intrinsics = value.intrinsics === undefined ? undefined : intrinsicsOf(value.intrinsics);
  const crop = value.crop === undefined ? undefined : cropOf(value.crop, widthPx, heightPx);
  if (intrinsics === null || crop === null) return null;
  return Object.freeze({ widthPx, heightPx, zoomFactor, lensType, motion: motion as ScanCapture['motion'],
    pitchDeg: pitchDeg as number | null, rollDeg: rollDeg as number | null,
    opticalCenter: Object.freeze({ x: opticalCenter.x, y: opticalCenter.y }), visionRevision, deviceModel,
    ...(intrinsics ? { intrinsics } : {}), ...(crop ? { crop } : {}) });
}

type Depth = Pick<CapturedObservation, 'joints3d' | 'bodyHeightM' | 'heightEstimation'>;
function depthOf(value: Record<string, unknown>): Depth | null {
  if (DEPTH_KEYS.every(key => value[key] === undefined)) return {};
  const { joints3d, bodyHeightM, heightEstimation } = value;
  if (!record(joints3d) || !exact(joints3d, ['space', 'unit', 'joints']) || joints3d.space !== 'root_relative'
    || joints3d.unit !== 'm' || !record(joints3d.joints)
    || !finite(bodyHeightM) || bodyHeightM <= 0 || bodyHeightM > 3
    || (heightEstimation !== 'reference' && heightEstimation !== 'measured')) return null;
  const joints: Record<string, FrameJoints3d['joints'][string]> = {};
  for (const [name, point] of Object.entries(joints3d.joints)) {
    if (!JOINTS_3D.includes(name) || !record(point) || !exact(point, ['x', 'y', 'z'])) return null;
    const { x, y, z } = point;
    if (!finite(x) || !finite(y) || !finite(z) || Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 5) return null;
    joints[name] = Object.freeze({ x, y, z });
  }
  return { joints3d: Object.freeze({ space: 'root_relative', unit: 'm', joints: Object.freeze(joints) }), bodyHeightM, heightEstimation };
}

function outlineOf(value: unknown): FrameOutline | null {
  if (!record(value) || !exact(value, OUTLINE_KEYS)) return null;
  const { left, right, top, bottom } = value;
  if (!unit(left) || !unit(right) || !unit(top) || !unit(bottom) || left >= right || top >= bottom) return null;
  return Object.freeze({ left, right, top, bottom });
}

/** An unusable pose is still a valid observation; the estimator says why. Any other shape returns null. */
export function parseObservation(value: unknown, view: CaptureView): CapturedObservation | null {
  if (!record(value) || !count(value.personCount) || !count(value.poseCount)
    || !count(value.stand) || value.stand < 1 || value.stand > MAX_STANDS) return null;
  const capture = captureMetadata(value.capture);
  if (!capture) return null;
  const counted = { view, stand: value.stand, personCount: value.personCount, poseCount: value.poseCount, capture };
  if (value.personCount !== 1 || value.poseCount !== 1) {
    if (!exact(value, PERSON_KEYS)) return null;
    return Object.freeze({ ...counted, personAligned: false, aspectRatio: capture.widthPx / capture.heightPx,
      joints: Object.freeze({}) });
  }
  const { aspectRatio, joints } = value;
  if (!exact(value, POSE_KEYS, [...DEPTH_KEYS, 'outline']) || typeof value.personAligned !== 'boolean' || !unit(value.confidence)
    || !finite(aspectRatio) || aspectRatio <= 0 || !record(joints)) return null;
  const names: readonly string[] = view === 'front' ? FRONT_JOINTS : STANDING_JOINTS;
  const points: Record<string, ScanPoint> = {};
  for (const [name, joint] of Object.entries(joints)) {
    if (!names.includes(name) || !record(joint) || !exact(joint, ['x', 'y', 'confidence'])
      || !unit(joint.confidence) || !unit(joint.x) || !unit(joint.y)) return null;
    points[name] = Object.freeze({ x: joint.x, y: joint.y, confidence: joint.confidence });
  }
  const depth = depthOf(value);
  const outline = value.outline === undefined ? undefined : outlineOf(value.outline);
  if (!depth || outline === null) return null;
  return Object.freeze({ ...counted, personAligned: value.personAligned, aspectRatio, joints: Object.freeze(points), ...depth,
    ...(outline ? { outline } : {}) });
}

/** One live position check for this exact lease operation and view, or null when it belongs to anything else. */
export function parseReading(value: unknown, owner: Readonly<{ leaseId: string; operationId?: string }>, view: CaptureView): CaptureReading | null {
  if (!record(value) || !exact(value, ['leaseId', 'operationId', 'view', 'sequence', 'held', 'observation'])
    || value.leaseId !== owner.leaseId || value.operationId !== owner.operationId || value.view !== view
    || !count(value.sequence) || typeof value.held !== 'boolean') return null;
  const observation = parseObservation(value.observation, view);
  return observation && Object.freeze({ view, sequence: value.sequence, held: value.held, observation });
}
