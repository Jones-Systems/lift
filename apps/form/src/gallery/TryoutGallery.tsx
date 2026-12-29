import { useState } from 'react';
import { View } from 'react-native';
import type { RecoveryReceipt } from '../account-lifecycle/contracts';
import type { AccountSettings } from '../api/settings';
import { ApiError } from '../api/transport';
import type { LifecycleHostSession } from '../integration/lifecycleSession';
import { SettingsSlot } from '../settings';
import { trendExercises } from '../features/progress/fixtures';
import { YourWeekSlot } from '../features/schedule/YourWeekScreen';
import type { WeekTarget } from '../features/schedule/yourWeek';
import { FoundationProvider } from '../features/shared/foundation';
import { HiddenScreens } from '../features/shared/screenFocus';
import { Footnote, Gutter } from '../features/shared/ui';
import { TrainingSlot } from '../features/training/TrainingSlot';
import { account, plans, sampleTraining } from './tryout';

const nothing = () => {};
const unavailable = async () => ({ status: 'failed' as const, error: new ApiError(422, 'gallery', 'Unavailable in this sample.') });
const session = { supported: true, method: 'POST', path: '', authentication: 'currentFormSession', requestBody: 'emptyObject' } as const;
const settings: AccountSettings = {
  accountId: account.accountId, identity: { displayName: 'Sample account', displayNameSource: 'formProfile', email: null,
    emailVerified: false, phoneNumber: null, signInMethods: ['apple'] },
  capabilities: {
    signOut: { ...session, scope: 'currentFormSession' }, revokeSession: { ...session, scope: 'selectedOwnFormSession' },
    revokeOtherSessions: { ...session, scope: 'otherFormSessions' }, revokeAllSessions: { ...session, scope: 'allFormSessions' },
    accountDeletion: { supported: true, status: 'available', method: 'POST', path: '/v1/me/deletion-requests',
      confirmPath: '/v1/me/deletion-requests/{requestId}/confirm', statusPath: '/v1/account-deletion/status',
      reauthentication: 'apple', billingCancellation: 'notIncluded' },
  },
  policies: {
    sessions: { providerLogout: 'notClaimed', billingCancellation: 'notIncluded', deviceDataErasure: 'notIncluded' },
    reminders: { preferenceField: 'remindersEnabled', preferencePath: '/v1/me/preferences', effect: 'preferenceOnly',
      osPermission: 'unverified', scheduling: 'unverified', delivery: 'unverified' },
    privacy: { status: 'pendingIntegration', contractOwner: 'rootBodyContract', bodyRetention: 'unavailable', accountDataDeletion: 'available' },
  },
};

// The only possible receipt is still waiting for confirmation. No identity, export or deletion actions.
function sampleClosure(): LifecycleHostSession {
  const baseURL = 'https://gallery.invalid';
  let stored: RecoveryReceipt | null = null;
  const waiting = async ({ requestId }: RecoveryReceipt) => ({
    requestId, phase: 'awaiting_reauthentication', initiated: true, disabled: false, localPurged: false, complete: false,
    requestedAt: new Date().toISOString(), backupExpiryAt: null, billingCancellation: 'not_performed', reauthentication: 'apple',
    steps: ['form_training_history', 'phone_challenges', 'purchase_proofs', 'auth_identity', 'backups', 'providers', 'activity', 'community']
      .map(category => ({ category, status: 'pending', retain_until_ms: null })),
  });
  const blocked = async (): Promise<never> => { throw new Error('Unavailable in this sample.'); };
  return {
    accountClosureEnabled: true, accountExport: null, dispose: nothing, recovery: () => null,
    cleanupSnapshot: () => ({ status: 'not_started', failedSteps: [] }),
    context: {
      accountId: account.accountId, sessionKey: 'gallery', isCurrent: () => true, actionsQualified: true, deletionMethod: 'apple',
      createReceipt: async () => ({ accountId: account.accountId, baseURL, requestId: '11111111-1111-4111-8111-111111111111',
        commandKey: 'sample', statusSecret: 'sample'.repeat(8) }),
      receipts: { load: async () => stored, save: async value => { stored = value; } },
      onAccessDisabled: blocked, requestIdentity: blocked,
      api: { baseURL, initiate: waiting, status: waiting, grant: blocked, confirm: blocked, export: blocked,
        settings: async () => ({ ...settings, stagedAccountLifecycle: { status: 'configured_unverified', initiation: true,
          passwordActionReauthentication: false, phoneActionReauthentication: false, oauthActionReauthentication: true,
          wholeAccountDeletionComplete: true, exportMaxBytes: 16777216, billingCancellation: 'not_performed' } }) },
    },
  };
}

export function TryoutGallery() {
  const [sample] = useState(sampleTraining);
  const [lifecycle] = useState(sampleClosure);
  const [page, show] = useState<'settings' | { target?: WeekTarget } | null>(null);
  const close = () => show(null);
  const shared = { account, resources: sample.resources, appMode: account.preferences.appMode, entitlements: null,
    openAccount: nothing, openPlans: nothing, reload: async () => {} };
  return <FoundationProvider>
    <Gutter><Footnote text="Sample data only · Reload to reset" /></Gutter>
    <View style={{ flex: 1, display: page ? 'none' : 'flex' }}>
      <HiddenScreens hidden={!!page}>
        <TrainingSlot {...shared} {...sample} plans={plans} storedPlans={plans} activePlan={plans[0]!}
          exercises={Object.values(trendExercises)} openWeek={target => show({ target })} openSettings={() => show('settings')}
          openPlan={nothing} openCues={nothing} savedFirstPlanDestination={() => null} />
      </HiddenScreens>
    </View>
    {page === 'settings' ? <SettingsSlot {...shared} settings={settings} lifecycle={lifecycle} capabilities={null}
      openAccess={nothing} close={close} savePreferences={unavailable} saveProfile={unavailable} signOut={unavailable} />
      : page ? <YourWeekSlot resources={sample.resources} accountId={account.accountId} target={page.target}
        backLabel="Today" onBack={close} onUnauthenticated={close} /> : null}
  </FoundationProvider>;
}
