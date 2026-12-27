// The seams Form Check talks through: the on-device vision bridge and camera view, saved Movement Assessments
// and the latest saved Body Scan. Screens receive these as one object so tests can supply synthetic ones.
import type { ComponentType } from 'react';
import { createBodyScanStore, type BodyScanStore } from '../../api/bodyScans';
import { createMovementAssessmentStore, type MovementAssessmentStore } from '../../api/movementAssessments';
import type { FormResources } from '../../api/resources';
import {
  getLiveMovementCameraView, movementVision, type LiveMovementCameraViewProps, type MovementVisionBridge,
} from '../../native/movementVision';
import type { ExerciseKind } from '../../pose';

export type MovementVisionPort = Pick<MovementVisionBridge,
  'getCapabilities' | 'requestCameraPermission' | 'pickVideoFromLibrary' | 'extractClipPreviewFrame' | 'analyzeClip'
  | 'cancelClipAnalysis' | 'disposeClip' | 'startLiveSession'>;

export type MovementPorts = {
  vision: MovementVisionPort;
  /** The native camera + HUD view; null where the module is unavailable. */
  cameraView: ComponentType<LiveMovementCameraViewProps> | null;
  /** Null when saving isn't available (no signed-in session). */
  assessments: MovementAssessmentStore | null;
  workout?: FormResources['workout'];
  bodyScans: Pick<BodyScanStore, 'latestProportions'> | null;
};

/** What a check is attached to. Every field is optional: a quick check from Progress has no workout. */
export type FormCheckTarget = {
  exerciseKind: ExerciseKind | null;
  exerciseLabel?: string;
  workoutSessionId?: string;
  exerciseOccurrenceId?: string;
  setId?: string;
  setRevision?: number;
};

/**
 * Production ports bound to a signed-in resource owner and the caller's mounted lifetime. Native probing happens
 * here, never at import. Both stores share one captured auth intent: late answers from another sign-in are refused.
 */
export function movementPortsFor(resources: FormResources | null, accountId: string, isCurrent: () => boolean = () => true): MovementPorts {
  const bound = resources?.boundTo(isCurrent);
  const session = bound?.sessionRequest() ?? null;
  return {
    vision: movementVision(),
    cameraView: getLiveMovementCameraView(),
    assessments: session ? createMovementAssessmentStore(session.request, session.isCurrent, accountId) : null,
    workout: session ? bound?.workout : undefined,
    bodyScans: session ? createBodyScanStore(session.request, session.isCurrent, accountId) : null,
  };
}
