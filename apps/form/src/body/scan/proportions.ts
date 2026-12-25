// Derived Body Scan record (the only Body Scan data that may leave the device) and the normalized proportions
// shape that programmatic form critique consumes. No photo, landmark, pixel or device identifier is included.
import type { ScanCaptureSummary, ScanEstimate, ScanRatioId } from './bodyScan';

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

export type StructuralNoteId = 'long_legs_relative_to_torso' | 'long_torso_relative_to_legs'
  | 'long_thigh_relative_to_shin' | 'long_shin_relative_to_thigh' | 'long_arms' | 'short_arms';
export type StructuralExpectation = 'more_forward_torso_lean' | 'more_upright_torso' | 'more_hip_travel'
  | 'more_knee_travel' | 'shorter_pull' | 'longer_pull';
export type StructuralNote = Readonly<{
  id: StructuralNoteId;
  movement: 'squat' | 'deadlift';
  expectation: StructuralExpectation;
  text: string;
}>;

/** Normalized input for Phase 2 programmatic form critique. Expectations explain, never diagnose. */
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
  structuralNotes: readonly StructuralNote[];
}>;

// Descriptive cut points. A note applies only when the whole displayed range sits beyond its cut point.
export const STRUCTURAL_CUTS = Object.freeze({
  shortTorsoBelow: 0.58,
  longTorsoAbove: 0.68,
  longThighAbove: 1.15,
  longShinBelow: 0.95,
  longArmsAbove: 1.05,
  shortArmsBelow: 0.95,
});

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** The displayed ranges: rounded midpoint plus outward-rounded endpoints. */
export function savedRanges(estimate: ScanEstimate): Readonly<Record<ScanRatioId, SavedRange>> {
  return Object.freeze(Object.fromEntries(SCAN_RATIO_IDS.map(id => {
    const range = estimate.ranges[id];
    return [id, Object.freeze({ value: round3(range.value), low: range.display.low, high: range.display.high })];
  })) as Record<ScanRatioId, SavedRange>);
}

/** Only a personal on-device estimate can be saved. Sample results and abstentions never cross this boundary. */
export function bodyScanSaveInput(estimate: ScanEstimate, consentedAt: Date): BodyScanSaveInput | null {
  if (estimate.status !== 'estimated' || estimate.source !== 'vision' || !Number.isFinite(consentedAt.getTime())) return null;
  const ranges = savedRanges(estimate);
  return Object.freeze({
    schema: BODY_SCAN_SCHEMA, method: BODY_SCAN_METHOD, confidence: estimate.confidence,
    minimumConfidence: round3(estimate.minimumConfidence), disagreement: round3(estimate.disagreement),
    ranges, femurToTibiaRatio: round3(estimate.femurToTibiaRatio),
    capture: estimate.capture, consentedAt: consentedAt.toISOString(),
  });
}

export function structuralNotes(scan: Pick<BodyScanSaveInput, 'ranges' | 'femurToTibiaRatio'>): readonly StructuralNote[] {
  const notes: StructuralNote[] = [];
  const { torsoToLeg, armSpanToHeight } = scan.ranges;
  if (torsoToLeg.high < STRUCTURAL_CUTS.shortTorsoBelow) notes.push({
    id: 'long_legs_relative_to_torso', movement: 'squat', expectation: 'more_forward_torso_lean',
    text: 'Your legs are long relative to your torso, so expect more forward torso lean in a squat. That lean is normal for you, not a fault.',
  });
  if (torsoToLeg.low > STRUCTURAL_CUTS.longTorsoAbove) notes.push({
    id: 'long_torso_relative_to_legs', movement: 'squat', expectation: 'more_upright_torso',
    text: 'Your torso is long relative to your legs, so a fairly upright squat torso is expected.',
  });
  if (scan.femurToTibiaRatio > STRUCTURAL_CUTS.longThighAbove) notes.push({
    id: 'long_thigh_relative_to_shin', movement: 'squat', expectation: 'more_hip_travel',
    text: 'Your thighs are long relative to your shins, so your hips travel further back at squat depth.',
  });
  if (scan.femurToTibiaRatio < STRUCTURAL_CUTS.longShinBelow) notes.push({
    id: 'long_shin_relative_to_thigh', movement: 'squat', expectation: 'more_knee_travel',
    text: 'Your shins are long relative to your thighs, so your knees typically travel further forward in a squat.',
  });
  if (armSpanToHeight.low > STRUCTURAL_CUTS.longArmsAbove) notes.push({
    id: 'long_arms', movement: 'deadlift', expectation: 'shorter_pull',
    text: 'Your arms are long for your height, which shortens the deadlift pull.',
  });
  if (armSpanToHeight.high < STRUCTURAL_CUTS.shortArmsBelow) notes.push({
    id: 'short_arms', movement: 'deadlift', expectation: 'longer_pull',
    text: 'Your arms are short for your height, so the bar travels further in a deadlift.',
  });
  return Object.freeze(notes.map(note => Object.freeze(note)));
}

export function savedBodyProportions(scan: SavedBodyScan): SavedBodyProportions {
  const { torsoToLeg, shoulderToHip, upperArmToForearm, armSpanToHeight } = scan.ranges;
  return Object.freeze({
    schema: 'form.body-proportions/v1', scanId: scan.id, savedAt: scan.createdAt,
    torsoToLegRange: Object.freeze({ low: torsoToLeg.low, high: torsoToLeg.high }),
    torsoToLegMidpoint: torsoToLeg.value, femurToTibiaRatio: scan.femurToTibiaRatio,
    shoulderToHip: shoulderToHip.value, upperArmToForearm: upperArmToForearm.value, armSpanToHeight: armSpanToHeight.value,
    confidence: scan.confidence, structuralNotes: structuralNotes(scan),
  });
}
