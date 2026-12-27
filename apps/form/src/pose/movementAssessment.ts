// On-device assessment contracts. Pattern is distinct from the Body Scan suggestion taxonomy.
import type {
  BarTrackPoint, CameraView, CaptureProtocol, ConfidenceLevel, ExerciseKind,
  Joint, LiftSetAnalysis, PlateCalibration, PoseFrame, PreSetWindow, SetupIssue, WithheldReason
} from './types';

export type Pattern = 'squat' | 'hinge' | 'lunge_single_leg' | 'push' | 'pull' | 'overhead'
export type Side = LiftSetAnalysis['side']
export type Reason = WithheldReason | 'unknown_view' | 'ambiguous' | 'unsupported'
  | 'invalid_input' | 'identity_uncertain' | 'missing_reference' | 'uncertain_contact'
  | 'not_comparable' | 'insufficient_evidence' | 'disabled' | 'safety_hold'
  | 'movement_unconfirmed' | 'stale_review' | 'safety_unverified' | 'eligibility_unknown' | 'ineligible'
  | 'comparison_direction_unknown' | 'comparison_wrong_direction' | 'needs_clinician_decision'
  | 'retest_missing' | 'retest_unknown' | 'retest_unchanged' | 'retest_worse' | 'retest_unclear'
export type Confidence = Exclude<ConfidenceLevel, 'low'>
export type UnknownResult = { status: 'not_sure', confidence: 'low', reason: Reason }
export type Withheld = { status: 'withheld', confidence: 'low', reason: Reason }
export type BarSample = { source: 'tracked' | 'interpolated', point: BarTrackPoint }
  | { source: 'occluded', t: number }
export type PreviewSignals = {
  footPoints: boolean             // detector capability, never a visibility vote
  supportPlane: boolean
  plateTracker: boolean
}
export type Film = {
  previewSignals?: PreviewSignals
  frames: readonly PoseFrame[]              // directly observed joints only
  bar: readonly BarSample[]
  protocol: Omit<CaptureProtocol, 'view'> & { view: CameraView | 'unknown' }
  calibration: PlateCalibration
  support: 'flat' | 'raised' | 'unknown'
  singleSubject: boolean | null
}
export type PreviewPoseEvent = {
  schema: 'movement.preview-pose/v1'
  signals: PreviewSignals
  sessionId: string
  sequence: number
  frame: PoseFrame
  bar: BarSample | null
  singleSubject: boolean | null
  actualFps: number
  view: CameraView | 'unknown'
}
export type PreviewPort = {
  startPosePreview(options: { exerciseKind: ExerciseKind, requiredView: CameraView },
    onPreviewPose: (event: PreviewPoseEvent) => void): Promise<{ sessionId: string }>
  stopPosePreview(sessionId: string): Promise<void>
}
export type Fix = {
  code: SetupIssue | 'joint_hidden' | 'foot_hidden' | 'plate_hidden' | 'unstable'
  side?: Side
  joint?: Joint
  message: string
}
export type FramingTarget = Metric | 'reps' | 'ascent' | 'heel' | 'speed'
type FramingObservation = 'sustainedChain' | 'visiblePlate' | 'directHeel' | 'directToe' | 'directPlane'
  | 'directChain' | 'knownRoll' | 'flatSupport' | 'unloaded' | 'inPlane' | 'calibratedScale'
  | 'independentScale' | 'stablePlane' | 'frontal' | 'knownSide' | 'pelvisFrame' | 'simultaneousBilateral'
  | 'clock' | 'plumb' | 'plateCalibrated' | 'standingHeight'
// Only true supports a claim. False means checked but not sustained, null means unchecked.
// Omitted keys do not apply to the target.
export type TargetEvidence = Readonly<Partial<Record<FramingObservation, boolean | null>>>
export type FilmingEvidence = {
  singleSubject: Film['singleSubject']
  subjectCoveredS: number | null // sampled time covered by the clip assertion, not an identity track
  protocolView: Film['protocol']['view']
  window: PreSetWindow | null
  targets: Readonly<Partial<Record<FramingTarget, TargetEvidence>>>
}
export type UnavailableFraming =
  | { target: FramingTarget, status: 'unavailable', reason: Reason, fix: Fix, confidence: Confidence }
  | { target: FramingTarget, status: 'unavailable', reason: Reason, fix?: never, confidence?: never }
  | { target: FramingTarget, status: 'not_sure', reason: Reason }
export type MeasurementFraming = UnavailableFraming
  | { target: FramingTarget, status: 'framed', confidence: Confidence }
export type FilmingCheckResult = { evidence: FilmingEvidence } & (
  | (UnknownResult & { measurements: readonly UnavailableFraming[] })
  | { status: 'ready', confidence: Confidence, measurements: readonly MeasurementFraming[] }
  | { status: 'not_ready', fixes: readonly [Fix, ...Fix[]], confidence: Confidence,
      measurements: readonly UnavailableFraming[] }
)
export type RecognitionResult = UnknownResult
  | { status: 'pattern_only', pattern: Pattern, confidence: Confidence, reason: Reason }
  | { status: 'identified', exercise: ExerciseKind, pattern: Pattern,
      confidence: Confidence, patternConfidence: Confidence }
export type Metric = 'kneeInteriorDeg' | 'trunkThighBendDeg' | 'pelvisThighFlexionDeg'
  | 'trunkLeanDeg' | 'flatFootShinDeg' | 'armElevationDeg' | 'elbowInteriorDeg'
  | 'thighAboveLevelDeg' | 'hipDropCm' | 'kneeOffsetShins' | 'kneeDifferenceDeg'
  | 'eccentricS' | 'pauseS' | 'concentricS' | 'driftShare' | 'meanConcentricMps'
  | 'midfootTurnShareHeight' | 'midfootMaxShareHeight'
export type Estimate = { value: number, low: number, high: number }
export type RetestOutcome = 'supports_comparison' | 'unchanged' | 'worse' | 'unclear' | 'unknown' | 'needs_clinician_decision'
export type Observation =
  | { kind: 'number', metric: Metric, estimate: Estimate }
  | { kind: 'reps', count: number }
  | { kind: 'ascent', directShare: number }
  | { kind: 'heel', lifted: true, onsetDeg: Estimate }
  | { kind: 'heel', lifted: false }
  | { kind: 'speed', result: 'dip', travelFraction: Estimate }
  | { kind: 'speed', result: 'smooth' }
  | { kind: 'comparison', change: 'raised_heels' | 'holding_on', deeper: boolean }
  | { kind: 'retest', outcome: RetestOutcome }
export type Finding = (Withheld & { requested: Metric | Observation['kind'] })
  | { status: 'observed', observation: Observation, rep: number | null,
      view: CameraView, side: Side | 'both', confidence: Confidence, basis: string }
export type Seen = Extract<Finding, { status: 'observed' }>
export type FilmFinding<T extends Observation = Observation> = Readonly<{
  kind: 'film_finding'
  version: 1
  finding: Seen & { observation: T }
  readerVersion: string
  applicability: {
    exercise: ExerciseKind, variantId: string, setupId: string, view: CameraView,
    side: Side | 'both', purposeId: string, reviewGeneration: number
  }
  observedAtMs: number
  expiresAtMs: number
}>
export type Check = {
  protocolId: string, instructions: string, keepConstant: readonly string[],
  supports: string, weakens: string, stopRuleId: string
}
export type PossibleLimit = Withheld | {
  status: 'possible', observation: FilmFinding, questionToCheck: string,
  alternatives: readonly [string, string, ...string[]], followUp: Check,
  confidence: Confidence, evidenceIds: readonly [string, ...string[]]
}
export type Option = { exerciseId: string, setup: string, cue: string, doseId: string | null }
export type ExerciseGuidance = Withheld | {
  status: 'suggestion', basis: Extract<PossibleLimit, { status: 'possible' }>,
  followUpResult: FilmFinding, why: string, practice: Option, easier: Option,
  replacesExerciseId: string | null, retest: Check, confidence: Confidence,
  evidenceIds: readonly [string, ...string[]]
}
export type GuidanceContext = {
  safety: 'hold' | 'unknown' | 'eligible_for_review'
  exercise: ExerciseKind
  reviewGeneration: number
  nowMs: number
  variantId: string
  demand: null | {
    observedLift: string, setupId: string, fitVersion: string,
    flatFootShinDeg?: Estimate, pelvisThighFlexionDeg?: Estimate,
    independentHingeLimitDeg?: Estimate
  }
  goalId: string
  setupId: string
  ruleVersion: string
}
export type MovementAssessmentLogic = {
  checkFilming(film: Film, chosen: ExerciseKind, required: CameraView,
    requested: readonly FramingTarget[]): FilmingCheckResult
  recognize(film: Film): RecognitionResult
  observe(film: Film, confirmed: ExerciseKind, analysis: LiftSetAnalysis): readonly Finding[]
  consider(findings: readonly FilmFinding[], context: GuidanceContext): PossibleLimit
  suggest(limit: PossibleLimit, followUp: FilmFinding | Withheld, context: GuidanceContext): ExerciseGuidance
}

export type UnscoredReviewV2 = {
  schemaVersion: 2
  kind: 'unscored'
  exerciseKind: ExerciseKind
  captureMode: 'post_clip' | 'live'
  workoutSessionId?: string
  exerciseOccurrenceId?: string
  setId?: string
  setRevision?: number
  confirmedRepCount: number | null
}
export type SavedFilmNumbersV2 = {
  schemaVersion: 2
  measurementRevision: number
  reps: readonly {
    repIndex: number
    trunkThighBendDeg?: Estimate
    flatFootShinDeg?: Estimate
    heelOnsetDeg?: Estimate
    dipTravelFraction?: Estimate
  }[]
}
