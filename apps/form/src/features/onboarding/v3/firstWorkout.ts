// Ready's "Start my first workout" (D5 §3.2): the narrow port the shell injects, and the pure state around one start.
// React Native free. The start follows the training command semantics: the same key after an unknown result, a new
// key after a definite failure, and a conflict ends at Go to Today. Every message comes from training/copy.ts.
import type { StoredPlan, StoredWorkoutSession } from '../../../api/domain';
import type { FormResources } from '../../../api/resources';
import { TC, trainingErrorCopy } from '../../training/copy';
import { commandStateFrom, toServerError, type ServerError } from '../../training/model';
import { COPY } from './copy';
import { canStartFirstWorkout } from './readyModel';

/** What the host can present. The shell passes it; `renderHome` false means no port at all. */
export type FirstWorkoutCaps = Readonly<{ renderHome: boolean; renderSourceTraining: boolean }>;

/** Starts exactly this plan revision with this key. Rejects with the transport's ApiError. */
export type FirstWorkoutPort = Readonly<{
  canStart(plan: StoredPlan): boolean;
  start(plan: StoredPlan, key: string): Promise<StoredWorkoutSession>;
}>;

/**
 * The port over the verified source-training client, which decodes the plan, refuses an archived one and verifies
 * the receipt. No `renderHome` means Home cannot present a workout, so there is no port and Ready offers Today only.
 */
export function createFirstWorkoutPort(resources: FormResources, caps: FirstWorkoutCaps): FirstWorkoutPort | undefined {
  if (!caps.renderHome) return undefined;
  return Object.freeze({
    canStart: (plan: StoredPlan) => canStartFirstWorkout(plan, caps),
    start: async (plan: StoredPlan, key: string) => (await resources.sourceTraining()).startWorkout(plan, key),
  });
}

export type StartState =
  | { status: 'idle' }
  | { status: 'pending'; key: string }
  | { status: 'unknown'; key: string; error: ServerError }
  | { status: 'failed'; error: ServerError }
  | { status: 'conflict'; error: ServerError };

/** 401 → 'unauthenticated'. Otherwise the training command state; `unknown` keeps `key` so Try again repeats it. */
export function startFailure(error: unknown, key: string): Exclude<StartState, { status: 'idle' | 'pending' }> | 'unauthenticated' {
  const server = toServerError(error);
  if (server.status === 401) return 'unauthenticated';
  const state = commandStateFrom(server);
  switch (state.status) {
    case 'unknown': return { status: 'unknown', key, error: state.error };
    case 'conflict': return { status: 'conflict', error: state.error };
    case 'failed': return { status: 'failed', error: state.error };
    // commandStateFrom never answers idle or pending for an error.
    default: return { status: 'failed', error: server };
  }
}

/** The status under the card. Null for idle and pending. */
export function startStatus(state: StartState): { tone: 'warning' | 'error'; message: string } | null {
  switch (state.status) {
    case 'unknown': return { tone: 'warning', message: TC.writeUnknown };
    case 'failed': case 'conflict': return { tone: 'error', message: trainingErrorCopy(state.error, true) };
    default: return null;
  }
}

export type ReadyActionId = 'start' | 'today';
export type ReadyAction = { id: ReadyActionId; label: string; testID: string; disabled?: boolean; busy?: boolean };

const START_TEST_ID = 'a-start-workout';
const TODAY_TEST_ID = 'a-go-today';

/** The footer for the verified-plan exit (D5 §3.1). The pill keeps one testID while its label changes. */
export function readyStartActions(canStart: boolean, state: StartState): { primary: ReadyAction; secondary?: ReadyAction } {
  const today = (extra: Partial<ReadyAction> = {}): ReadyAction => ({ id: 'today', label: COPY.ready.today, testID: TODAY_TEST_ID, ...extra });
  if (!canStart || state.status === 'conflict') return { primary: today() };
  switch (state.status) {
    case 'pending':
      return { primary: { id: 'start', label: COPY.ready.starting, testID: START_TEST_ID, busy: true }, secondary: today({ disabled: true }) };
    case 'unknown': case 'failed':
      return { primary: { id: 'start', label: TC.tryAgain, testID: START_TEST_ID }, secondary: today() };
    default:
      return { primary: { id: 'start', label: COPY.ready.start, testID: START_TEST_ID }, secondary: today() };
  }
}
