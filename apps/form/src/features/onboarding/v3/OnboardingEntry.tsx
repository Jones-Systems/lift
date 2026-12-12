// The seams the shell uses for v3 onboarding (nothing here is mounted unless `isOnboardingV3Enabled()`):
//   - `SignedOutEntry`: fresh mode. Welcome's "I already have an account" opens sign-in; Save opens the account
//     creation variant of the same AuthFlow. The shell keeps passing AuthFlow its own props through `auth`.
//   - `SignedInOnboarding`: the signed-in modes, with the account's first-plan command and schedule.
//   - `resolveOnboardingLaunch`: the one question the shell asks after loading an account.
//   - `clearAllOnboardingDeviceState`: sign-out and account deletion.
import { useMemo, useState, type ComponentProps } from 'react';
import type { Account, Exercise } from '../../../api/domain';
import type { FormResources } from '../../../api/resources';
import { AuthFlow } from '../../auth/AuthFlow';
import {
  clearOnboardingDeviceState, createCommitmentStore, createDraftStore, type CommitmentStore, type DraftStore, type FlowRecorder,
} from '../draft';
import type { CommitInput, ScheduleTemplatePort } from '../commit';
import type { OnboardingFeatures } from './flags';
import { createFirstWorkoutPort, type FirstWorkoutCaps } from './firstWorkout';
import { createHandoffStore, type HandoffMarker, type HandoffStore } from './handoff';
import { firstPlanRecoveryLaunch, resolveLaunchPhase, type OnboardingLaunch } from './launch';
import { OnboardingV3, type OnboardingDone } from './OnboardingV3';

export type OnboardingStores = { drafts: DraftStore; commitments: CommitmentStore; handoffs: HandoffStore };

let stores: OnboardingStores | null = null;

/** The device stores, created once. Each is a this-device-only secure-store item. */
export function onboardingStores(): OnboardingStores {
  stores ??= { drafts: createDraftStore(), commitments: createCommitmentStore(), handoffs: createHandoffStore() };
  return stores;
}

/** Tests only. `null` returns to the real stores. */
export function setOnboardingStoresForTests(next: OnboardingStores | null): void {
  stores = next;
}

/** Sign-out and deletion: no draft, commitment or handoff marker stays on the device. */
export function clearAllOnboardingDeviceState(): Promise<void> {
  return clearOnboardingDeviceState(onboardingStores());
}

/**
 * Where an account goes after it loads. It never rejects: if the marker cannot be read, the result is what the
 * legacy shell decides from the account alone.
 */
export async function resolveOnboardingLaunch(account: Account, store: HandoffStore = onboardingStores().handoffs): Promise<OnboardingLaunch> {
  try {
    return resolveLaunchPhase(account, await store.load(account.accountId));
  } catch {
    return account.onboarding.status === 'completed' ? { phase: 'ready' } : { phase: 'onboarding', mode: 'signed-in-resume' };
  }
}

/**
 * Today's Build my plan: the stored marker's launch when there is one (same key, no second plan), otherwise the plan
 * stage run fresh. Never rejects.
 */
export async function resolveFirstPlanRecoveryLaunch(account: Account, store?: HandoffStore): Promise<OnboardingLaunch> {
  return firstPlanRecoveryLaunch(await resolveOnboardingLaunch(account, store));
}

type AuthProps = Omit<ComponentProps<typeof AuthFlow>, 'variant' | 'onBack' | 'prefillName'>;

/** Signed out: Welcome through Save, then the shell's own sign-in carries the person to Building. */
export function SignedOutEntry({ auth, features }: { auth: AuthProps; features?: Partial<OnboardingFeatures> }) {
  const [view, setView] = useState<'onboarding' | 'sign-in'>('onboarding');
  const { drafts, commitments, handoffs } = onboardingStores();
  if (view === 'sign-in') return <AuthFlow {...auth} variant="returning" onBack={() => setView('onboarding')} />;
  return (
    <OnboardingV3 mode="fresh" account={null} resources={null} isCurrentSession={() => true}
      drafts={drafts} commitments={commitments} handoffs={handoffs} features={features}
      renderSave={({ onBack, prefillName }) => <AuthFlow {...auth} variant="save-plan" prefillName={prefillName} onBack={onBack} />}
      onSignInInstead={() => setView('sign-in')} onDone={() => undefined} />
  );
}

export type SignedInOnboardingProps = {
  mode: 'signed-in-resume' | 'resume-handoff' | 'first-plan-recovery';
  account: Account;
  marker?: HandoffMarker | null;
  resources: FormResources;
  isCurrentSession: () => boolean;
  /** A local generator; when given, the server first-plan command is not used. */
  firstPlan?: CommitInput['firstPlan'];
  schedule?: ScheduleTemplatePort;
  exercises?: readonly Exercise[];
  features?: Partial<OnboardingFeatures>;
  metrics?: FlowRecorder;
  /** What Home can present. Absent: Ready offers Go to Today only (no Start my first workout). */
  firstWorkout?: FirstWorkoutCaps;
  /** Opened from Today: Building offers Back to Today whenever no row is running. */
  backToToday?: boolean;
  onUnauthenticated: () => void;
  onAccount?: (account: Account) => void;
  onCreatePlan?: () => void;
  onDone: (result: OnboardingDone) => void;
};

/** Signed in: the first plan comes from the keyed server command unless a local generator is supplied. */
export function SignedInOnboarding({ firstWorkout: caps, ...props }: SignedInOnboardingProps) {
  const { drafts, commitments, handoffs } = onboardingStores();
  const port = useMemo(() => (caps ? createFirstWorkoutPort(props.resources, caps) : undefined),
    // The caps are two booleans: a fresh object each render must not rebuild the port.
    [props.resources, caps?.renderHome, caps?.renderSourceTraining]);
  return (
    <OnboardingV3 {...props} firstWorkout={port} drafts={drafts} commitments={commitments} handoffs={handoffs}
      storedFirstPlanCommand={props.firstPlan ? undefined : props.resources.createStoredFirstPlan} />
  );
}
