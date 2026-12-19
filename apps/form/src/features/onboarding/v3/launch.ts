// Launch resolution for v3 onboarding (pure). The shell asks only the first question, with the account and the
// device marker it already has. The plan-dependent questions run inside Building, after v3's own plans read.
import type { Account, StoredPlan } from '../../../api/domain';
import type { HandoffMarker } from './handoff';

/** What the shell does after loading an account. */
export type OnboardingLaunch =
  | { phase: 'ready' }
  | { phase: 'onboarding'; mode: 'signed-in-resume' }
  | { phase: 'onboarding'; mode: 'resume-handoff'; marker: HandoffMarker }
  /** Today's Build my plan on a completed account with no plans (and no marker to replay). */
  | { phase: 'onboarding'; mode: 'first-plan-recovery' };

/**
 * - an unfinished account with no marker resumes its answers;
 * - an unfinished account with a marker, or a finished account with a marker at any stage, resumes the handoff;
 * - a finished account with no marker goes to Today.
 * The marker is already for this account: the store clears another account's marker on load.
 */
export function resolveLaunchPhase(account: Pick<Account, 'onboarding'>, marker: HandoffMarker | null): OnboardingLaunch {
  const completed = account.onboarding.status === 'completed';
  if (marker) return { phase: 'onboarding', mode: 'resume-handoff', marker };
  return completed ? { phase: 'ready' } : { phase: 'onboarding', mode: 'signed-in-resume' };
}

export type HandoffResume = 'replay-plan' | 'adopt' | 'schedule-then-ready' | 'unavailable' | 'exit-today';

/**
 * What Building does for a marker, given the account's plans (read by v3 after launch).
 * - `complete` or `plan`: run the plan stage in resume mode, replaying the marker's key when it has one.
 * - `schedule` with a live plan: run the schedule stage, then Ready.
 * - `ready` with a live plan: show Ready (adopt it).
 * - `ready` as unavailable: show Unavailable again, whatever the plans now say.
 * - a marked plan that is missing or archived: nothing to claim, so go to Today.
 */
export function resolveHandoffResume(marker: HandoffMarker, plans: readonly StoredPlan[]): HandoffResume {
  if (marker.stage === 'complete' || marker.stage === 'plan') return 'replay-plan';
  if (marker.stage === 'ready' && marker.outcome === 'unavailable') return 'unavailable';
  const live = marker.planId ? plans.find(plan => plan.id === marker.planId && !plan.archived) : undefined;
  if (!live) return 'exit-today';
  return marker.stage === 'schedule' ? 'schedule-then-ready' : 'adopt';
}

/** The marked plan when it is still live (not archived) in this plans list. */
export function markedPlan(marker: HandoffMarker, plans: readonly StoredPlan[]): StoredPlan | null {
  return marker.planId ? plans.find(plan => plan.id === marker.planId && !plan.archived) ?? null : null;
}

/** Today's Build my plan: replay an existing marker (same key), else run the plan stage fresh. */
export function firstPlanRecoveryLaunch(launch: OnboardingLaunch): OnboardingLaunch {
  return launch.phase === 'onboarding' && launch.mode === 'resume-handoff' ? launch : { phase: 'onboarding', mode: 'first-plan-recovery' };
}
