// Derived Body Scan record (the only Body Scan data that may leave the device) and the normalized proportions
// shape that programmatic form critique consumes. No photo, landmark, pixel or device identifier is included.
import type { LegOnlyEstimate, ScanCaptureSummary, ScanEstimate, ScanRatioId } from './bodyScan';

export const BODY_SCAN_SCHEMA = 'form.body-scan/v1' as const;
export const BODY_SCAN_METHOD = 'projected_2d_v1' as const;
export const SCAN_RATIO_IDS = ['torsoToLeg', 'shoulderToHip', 'upperArmToForearm', 'armSpanToHeight'] as const satisfies readonly ScanRatioId[];

export type SavedRange = Readonly<{ value: number; low: number; high: number }>;
export const SCAN_LENGTHS_METHOD = 'height_scaled_pose_v1' as const;
/** Limits of each saved length in centimetres. The server has the same ones. */
export const SCAN_LENGTH_LIMITS = Object.freeze({
  armSpan: [100, 260], insideLeg: [40, 130], hipToAnkle: [40, 130],
} as const);
export type ScanLengthId = keyof typeof SCAN_LENGTH_LIMITS;
/** Corrected for the pose model, not blended with the average for that height. `errorCm` is one standard deviation. */
export type SavedLength = Readonly<{ cm: number; errorCm: number }>;
export type SavedLengths = Readonly<{
  method: typeof SCAN_LENGTHS_METHOD;
  /** The typed height that set the scale. If the profile height changes, these lengths no longer apply. */
  heightCm: number;
  rounds: number;
  shotsPerView: number;
  depth: 'none' | 'lidar';
  correction: Readonly<{ version: string; testedOn: 'public_data' | 'people_with_iphones' }>;
}> & Readonly<Partial<Record<ScanLengthId, SavedLength>>>;
/** Exactly what the user confirmed on screen: midpoint plus the displayed outward-rounded endpoints. */
export type BodyScanSaveInput = Readonly<{
  schema: typeof BODY_SCAN_SCHEMA;
  method: typeof BODY_SCAN_METHOD;
  confidence: 'medium' | 'high';
  minimumConfidence: number;
  disagreement: number;
  ranges: Readonly<Record<ScanRatioId, SavedRange>>;
  femurToTibiaRatio: number;
  lengths?: SavedLengths;
  capture: ScanCaptureSummary;
  consentedAt: string;
}>;
export type SavedBodyScan = BodyScanSaveInput & Readonly<{ id: string; createdAt: string }>;

/** Normalized input for programmatic form critique. */
export type SavedBodyProportions = Readonly<{
  schema: 'form.body-proportions/v1';
  scanId: string;
  savedAt: string;
  torsoToLegRange: Readonly<{ low: number; high: number }>;
  torsoToLegMidpoint: number;
  femurToTibiaRatio: number;
  shoulderToHip: number;
  upperArmToForearm: number;
  armSpanToHeight: number;
  confidence: 'medium' | 'high';
}>;

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** The displayed ranges: rounded midpoint plus outward-rounded endpoints. */
export function savedRanges(estimate: ScanEstimate): Readonly<Record<ScanRatioId, SavedRange>> {
  return Object.freeze(Object.fromEntries(SCAN_RATIO_IDS.map(id => {
    const range = estimate.ranges[id];
    return [id, Object.freeze({ value: round3(range.value), low: range.display.low, high: range.display.high })];
  })) as Record<ScanRatioId, SavedRange>);
}

/** Only a personal on-device estimate can be saved. Sample results and abstentions never cross this boundary. */
export function bodyScanSaveInput(estimate: ScanEstimate | LegOnlyEstimate, consentedAt: Date): BodyScanSaveInput | null {
  if (estimate.status !== 'estimated' || estimate.source !== 'vision' || !Number.isFinite(consentedAt.getTime())) return null;
  const ranges = savedRanges(estimate);
  return Object.freeze({
    schema: BODY_SCAN_SCHEMA, method: BODY_SCAN_METHOD, confidence: estimate.confidence,
    minimumConfidence: round3(estimate.minimumConfidence), disagreement: round3(estimate.disagreement),
    ranges, femurToTibiaRatio: round3(estimate.femurToTibiaRatio),
    ...(estimate.lengths ? { lengths: estimate.lengths } : {}),
    capture: estimate.capture, consentedAt: consentedAt.toISOString(),
  });
}

export function savedBodyProportions(scan: SavedBodyScan): SavedBodyProportions {
  const { torsoToLeg, shoulderToHip, upperArmToForearm, armSpanToHeight } = scan.ranges;
  return Object.freeze({
    schema: 'form.body-proportions/v1', scanId: scan.id, savedAt: scan.createdAt,
    torsoToLegRange: Object.freeze({ low: torsoToLeg.low, high: torsoToLeg.high }),
    torsoToLegMidpoint: torsoToLeg.value, femurToTibiaRatio: scan.femurToTibiaRatio,
    shoulderToHip: shoulderToHip.value, upperArmToForearm: upperArmToForearm.value, armSpanToHeight: armSpanToHeight.value,
    confidence: scan.confidence,
  });
}
