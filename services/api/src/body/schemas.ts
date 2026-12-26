import { z } from 'zod';

export const bodyConsentVersion = 'form.body-consent/v1' as const;
const identifier = z.string().min(1).max(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/);
const positiveLength = z.number().finite().positive();

// Future retained contracts only; schema acceptance never enables a server capability.
export const bodyPurposeChoicesSchema = z.object({
  consentVersion: z.literal(bodyConsentVersion),
  retention: z.enum(['no_save', 'measurements_only', 'photos_only', 'photos_and_measurements']),
  retainImages: z.boolean(),
  retainMeasurements: z.boolean(),
  externalProviderProcessing: z.boolean(),
  sharedSystemImprovement: z.boolean(),
}).strict().superRefine((choice, context) => {
  const images = choice.retention === 'photos_only' || choice.retention === 'photos_and_measurements';
  const measurements = choice.retention === 'measurements_only' || choice.retention === 'photos_and_measurements';
  if (choice.retainImages !== images || choice.retainMeasurements !== measurements) {
    context.addIssue({ code: 'custom', message: 'Retention requires matching explicit purpose choices.' });
  }
  if (choice.retention === 'no_save' && (choice.externalProviderProcessing || choice.sharedSystemImprovement)) {
    context.addIssue({ code: 'custom', message: 'No-save excludes remote processing and shared improvement.' });
  }
});

export const manualExternalLengthSchema = z.object({
  construct: z.enum(['external_upper_arm', 'external_forearm', 'external_upper_leg', 'arm_span', 'sitting_height', 'stature']),
  value: positiveLength,
  unit: z.enum(['cm', 'mm']),
  side: z.enum(['left', 'right', 'not_applicable']),
  protocol: z.object({
    id: identifier,
    version: identifier,
    startEndpoint: identifier,
    endEndpoint: identifier,
    pose: identifier,
    instrument: identifier,
  }).strict(),
  provenance: z.object({
    kind: z.literal('manual_reported'),
    operator: z.enum(['self_reported', 'assisted_reported']),
    methodVersion: identifier,
    measuredAt: z.iso.datetime({ offset: true }),
  }).strict(),
}).strict().superRefine((measurement, context) => {
  const bilateral = ['external_upper_arm', 'external_forearm', 'external_upper_leg'].includes(measurement.construct);
  if (bilateral === (measurement.side === 'not_applicable')) {
    context.addIssue({ code: 'custom', message: 'Side must match the external measurement construct.' });
  }
  if (measurement.protocol.startEndpoint === measurement.protocol.endEndpoint) {
    context.addIssue({ code: 'custom', message: 'Distinct endpoints are required.' });
  }
});

export const retainedManualMeasurementRequestSchema = z.object({
  expectedRevision: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  choices: bodyPurposeChoicesSchema,
  measurements: z.array(manualExternalLengthSchema).min(1).max(32),
}).strict().superRefine((request, context) => {
  if (request.choices.retention !== 'measurements_only' || !request.choices.retainMeasurements ||
    request.choices.retainImages || request.choices.externalProviderProcessing || request.choices.sharedSystemImprovement) {
    context.addIssue({ code: 'custom', message: 'Manual retention requires measurements-only consent without external or improvement use.' });
  }
});

// This validates future reported geometry inputs; it computes no anatomy or assessment.
export const reportedExternalRatioInputSchema = z.object({
  construct: z.literal('reported_external_length_ratio'),
  numerator: manualExternalLengthSchema,
  denominator: manualExternalLengthSchema,
}).strict().superRefine((input, context) => {
  if (input.numerator.unit !== input.denominator.unit ||
    input.numerator.protocol.id !== input.denominator.protocol.id ||
    input.numerator.protocol.version !== input.denominator.protocol.version ||
    input.numerator.protocol.pose !== input.denominator.protocol.pose ||
    input.numerator.protocol.instrument !== input.denominator.protocol.instrument ||
    input.numerator.provenance.methodVersion !== input.denominator.provenance.methodVersion ||
    input.numerator.provenance.measuredAt !== input.denominator.provenance.measuredAt) {
    context.addIssue({ code: 'custom', message: 'Ratio inputs require compatible units, protocol, pose, instrument, method and measurement time.' });
  }
  const quotient = input.numerator.value / input.denominator.value;
  if (!Number.isFinite(quotient) || quotient <= 0) {
    context.addIssue({ code: 'custom', message: 'Ratio inputs must have a finite positive quotient.' });
  }
});

export type BodyPurposeChoices = z.infer<typeof bodyPurposeChoicesSchema>;
export type ManualExternalLength = z.infer<typeof manualExternalLengthSchema>;
export type RetainedManualMeasurementRequest = z.infer<typeof retainedManualMeasurementRequestSchema>;

export interface BodyAccountContext {
  readonly accountId: string;
}

export interface FutureRetainedBodyCommand {
  readonly context: BodyAccountContext;
  readonly commandKey: string;
  readonly request: RetainedManualMeasurementRequest;
}

export type FutureBodyDeletionState = 'accepted' | 'pending' | 'complete' | 'failed';

// Derived Body Scan result as confirmed by the user. Ratios are projected 2D estimates, never anatomical measures.
const scanRatio = z.number().finite().gt(0).lt(5);
const scanRange = z.object({ value: scanRatio, low: scanRatio, high: scanRatio }).strict()
  .refine(range => range.low <= range.value && range.value <= range.high, { message: 'Range must contain its midpoint.' });
// Lengths in centimetres, scaled by the typed height and corrected for the pose model. Not blended with the average
// for that height; `errorCm` is one standard deviation. Each length is left out when the scan could not estimate it.
const scanLength = (min: number, max: number) => z.object({
  cm: z.number().min(min).max(max), errorCm: z.number().gt(0).max(10),
}).strict();
const scanLengths = z.object({
  method: z.literal('height_scaled_pose_v1'),
  heightCm: z.number().min(50).max(260),
  armSpan: scanLength(100, 260).optional(),
  insideLeg: scanLength(40, 130).optional(),
  hipToAnkle: scanLength(40, 130).optional(),
  rounds: z.number().int().min(1).max(3),
  shotsPerView: z.number().int().min(1).max(60),
  depth: z.enum(['none', 'lidar']),
  correction: z.object({
    version: z.string().regex(/^[A-Za-z0-9._-]{1,32}$/),
    testedOn: z.enum(['public_data', 'people_with_iphones']),
  }).strict(),
}).strict().refine(value => value.armSpan || value.insideLeg || value.hipToAnkle, { message: 'Send at least one length.' });

// `minimumConfidence` and `disagreement` are plausibility limits, not the quality bar: the app decides whether a scan
// is good enough. Apple's weakest joint score on real people is about 0.43-0.78 and hardly predicts length error.
export const bodyScanSaveRequestSchema = z.object({
  schema: z.literal('form.body-scan/v1'),
  method: z.literal('projected_2d_v1'),
  confidence: z.enum(['medium', 'high']),
  minimumConfidence: z.number().min(0.3).max(1),
  disagreement: z.number().min(0).max(0.1),
  ranges: z.object({
    torsoToLeg: scanRange, shoulderToHip: scanRange, upperArmToForearm: scanRange, armSpanToHeight: scanRange,
  }).strict(),
  femurToTibiaRatio: scanRatio,
  lengths: scanLengths.optional(),
  capture: z.object({
    motion: z.enum(['measured', 'unavailable']),
    maxTiltDeg: z.number().min(0).max(3).nullable(),
    shortEdgePx: z.number().int().min(720).max(16384),
    lensType: z.literal('rear_wide'),
    zoomFactor: z.literal(1),
    visionRevision: z.number().int().min(1).max(1000),
  }).strict(),
  consentedAt: z.iso.datetime({ offset: true }),
}).strict().superRefine((scan, context) => {
  if ((scan.capture.motion === 'measured') !== (scan.capture.maxTiltDeg !== null)) {
    context.addIssue({ code: 'custom', message: 'Tilt is reported only with measured motion.' });
  }
  if (scan.confidence === 'high' && (scan.capture.motion !== 'measured' || scan.minimumConfidence < 0.9 || scan.disagreement > 0.015)) {
    context.addIssue({ code: 'custom', message: 'High confidence requires measured leveling, 0.90 landmarks and 0.015 agreement.' });
  }
});
export type BodyScanSaveRequest = z.infer<typeof bodyScanSaveRequestSchema>;
