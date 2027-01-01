// Form Check: on-device movement review wired to Workout sets, Session Detail and Progress.
export { BarPathOverlaySvg, inTargetZone } from './BarPathOverlaySvg';
export { MC as MOVEMENT_COPY } from './copy';
export { EXERCISE_KIND_LABELS, EXERCISE_KIND_OPTIONS, exerciseKindLabel, mapExerciseKind } from './exerciseMapping';
export { MovementCapabilitiesSection } from './MovementCapabilitiesSection';
export { FormCheck, MovementCaptureFlow, SavedAssessmentModal } from './MovementCaptureFlow';
export { CapabilityStrip, MovementReviewView, StatusPill } from './MovementReviewView';
export { movementPortsFor, type FormCheckTarget, type MovementPorts, type MovementVisionPort } from './ports';
export {
  assessmentFingerprint, badgeText, coreProportions, nativeProportions, reviewFromInput, reviewFromLiveSummary, reviewFromRecord,
  sampleClipFor, sampleInput, type MovementReview, type ReviewRep,
} from './review';
export { useSessionAssessments, type SessionAssessments } from './useSessionAssessments';
