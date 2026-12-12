// Inline Resume feedback rendered under a Resume control (D3 §5.4, placed by the lane handoff P1-1): a failed cold resume
// stays on the object the user pressed, and resuming while a different workout is open says so instead of doing nothing.
import { Notice } from '../shared/ui';
import { TC, trainingErrorCopy } from './copy';
import { HC } from './hubCopy';
import type { ServerError } from './model';

export type ResumeState =
  | { status: 'idle' }
  | { status: 'pending'; id: string }
  | { status: 'error'; id: string; error: ServerError }
  | { status: 'blocked'; id: string; openId: string };

export const IDLE: ResumeState = Object.freeze({ status: 'idle' as const });

/** True while a cold resume of this session is in flight (the Resume button shows loading). */
export const isResuming = (state: ResumeState, id: string): boolean => state.status === 'pending' && state.id === id;

/** Renders under the Resume control of `sessionId`; renders nothing for any other session's state. */
export function ResumeFeedback({ resume, sessionId, onRetry, onGoToWorkout, testID = 'a-resume-feedback' }: {
  resume: ResumeState; sessionId: string; onRetry: () => void; onGoToWorkout?: () => void; testID?: string;
}) {
  if (resume.status === 'error' && resume.id === sessionId) {
    return <Notice kind="error" captureId={`${testID}-error`} text={trainingErrorCopy(resume.error, false)} announce
      action={{ label: TC.tryAgain, onPress: onRetry }} />;
  }
  if (resume.status === 'blocked' && resume.id === sessionId) {
    return <Notice kind="info" captureId={`${testID}-blocked`} text={HC.resumeOther}
      action={onGoToWorkout ? { label: HC.goToWorkout, onPress: onGoToWorkout } : null} />;
  }
  return null;
}
