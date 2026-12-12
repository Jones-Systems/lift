import { useLayoutEffect, useState } from 'react';
import { AppState } from 'react-native';
import { createAccountLifecycleController, type AccountLifecycleController, type LifecycleContext } from './controller';
import type { DeletionReceipt } from './contracts';
import { Gutter, Nav, PlainAction, PrimaryAction, Screen, Section, StatusLine, Subtitle, TextAnswer, Title, Txt } from '../features/shared/ui';

export type AccountLifecycleScreenProps = { context: LifecycleContext; onBack(): void; backLabel?: string };
export function AccountLifecycleScreen(props: AccountLifecycleScreenProps) {
  const { context } = props;
  return <LifecycleSession key={JSON.stringify([context.api.baseURL, context.accountId, context.sessionKey])} {...props} />;
}

function LifecycleSession({ context, onBack, backLabel = 'Account' }: AccountLifecycleScreenProps) {
  const [controller, setController] = useState<AccountLifecycleController | null>(null);
  const [, render] = useState(0);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const clearInputs = () => { setPassword(''); setConfirmation(''); };
  useLayoutEffect(() => {
    const next = createAccountLifecycleController(context);
    const unsubscribe = next.subscribe(() => render(value => value + 1));
    const app = AppState.addEventListener('change', state => {
      if (state === 'background') clearInputs();
    });
    clearInputs();
    setController(next);
    void next.initialize();
    return () => { app.remove(); unsubscribe(); next.dispose(); };
  }, [context]);
  const state = controller?.snapshot();
  if (state?.phase === 'disposed') return null;
  const pending = !state || state.phase === 'pending' || state.phase === 'loading';
  const blocked = pending || state?.phase === 'unknown' || state?.phase === 'disabled';
  const showExport = !!context.deliverExport && !state?.canCheckStatus && !context.recoveryOnly;
  const back = () => { clearInputs(); onBack(); };
  const passwordField = <TextAnswer label="Account password" value={password} onChangeText={setPassword} secure maxLength={128}
    autoCapitalize="none" autoComplete="current-password" testID="lifecycle-password" />;
  const canConfirm = !blocked && state?.canConfirmDeletion && !!password && confirmation === 'DELETE';
  return <Screen testID="account-lifecycle" nav={<Nav back={backLabel} onBack={back} />}>
    <Gutter>
      <Title text={context.recoveryOnly ? 'Deletion status' : showExport ? 'Your account data' : 'Delete account'} />
      <Subtitle text="Confirming disables access to your entire Form account. Some records may be retained. Backup expiry is unknown." />
      <StatusLine text="Deleting your account does not cancel subscriptions. Manage billing separately." />
      <StatusLine testID="lifecycle-status" text={state?.message || 'Checking account options…'} />
    </Gutter>
    {showExport ? <Section>
      <Txt role="sectionTitle">Export</Txt>
      <Txt role="body">Exports include a manifest of missing or retained data. A complete copy of all data is not available.</Txt>
      {!state?.exportAvailable ? <StatusLine text="Export delivery is unavailable on this connection or device." /> : passwordField}
      <PrimaryAction label="Export available data" captureId="lifecycle-export" disabled={blocked || !state?.exportAvailable || !password}
        onPress={() => { clearInputs(); void controller?.exportAccount(password); }} />
    </Section> : null}
    {!state?.canCheckStatus && !context.recoveryOnly ? <Section>
      <Txt role="sectionTitle">Before you confirm</Txt>
      <Txt role="body">Start a request to save a recovery receipt on this device. You’ll need your password and a separate confirmation to disable access.</Txt>
      <PrimaryAction label="Start deletion request" captureId="lifecycle-request"
        disabled={blocked || !state?.deletionAvailable}
        onPress={() => { clearInputs(); void controller?.requestDeletion(); }} />
    </Section> : null}
    {state?.canConfirmDeletion ? <Section>
      <Txt role="sectionTitle">Confirm deletion</Txt>
      <Txt role="body">Enter your password and type DELETE. Once you confirm, you can’t sign back in.</Txt>
      {passwordField}
      <TextAnswer label="Type DELETE to confirm" value={confirmation} onChangeText={setConfirmation} maxLength={6}
        autoCapitalize="characters" autoComplete="off" testID="lifecycle-confirmation" />
      <PrimaryAction label="Disable account and request erasure" captureId="lifecycle-confirm" disabled={!canConfirm}
        onPress={() => {
          if (!canConfirm) return;
          clearInputs();
          void controller?.confirmDeletion(password, confirmation);
        }} />
      {!pending ? <PlainAction label="Leave without confirming" chevron={null} captureId="lifecycle-leave" onPress={back} /> : null}
    </Section> : null}
    {state?.canCheckStatus ? <Section>
      <PrimaryAction label="Check deletion status" captureId="lifecycle-status-check" disabled={pending}
        onPress={() => { clearInputs(); void controller?.checkStatus(); }} />
    </Section> : null}
    {state?.receipt ? <Receipt receipt={state.receipt} /> : null}
  </Screen>;
}

const phases: Record<DeletionReceipt['phase'], string> = {
  awaiting_reauthentication: 'Waiting for verification',
  disabled_pending_reconciliation: 'Access disabled. The service is reconciling the request.',
  disabled_pending_purge: 'Access disabled. Server cleanup is pending.',
  purging: 'Access disabled. Server cleanup is in progress.',
  pending_external: 'Access disabled. External cleanup is still pending.',
};
const categories = new Map(Object.entries({
  form_training_history: 'Training history', phone_challenges: 'Phone verification records',
  purchase_proofs: 'Purchase records', auth_identity: 'Sign-in identity', backups: 'Backups',
  providers: 'Linked providers', activity: 'Activity', community: 'Community', body: 'Body measurements',
  bugIntake: 'Issue reports', progressComparison: 'Progress comparisons', trainingFeedback: 'Training feedback',
  usage_limits: 'Usage records',
}));
function Receipt({ receipt }: { receipt: DeletionReceipt }) {
  return <Section>
    <Txt role="sectionTitle">Last confirmed status</Txt>
    <Txt role="bodyStrong">{phases[receipt.phase]}</Txt>
    <Txt role="meta">Request {receipt.requestId}</Txt>
    <Txt role="body">{receipt.localPurged
      ? 'The service reports its local cleanup is complete. Full erasure is still unconfirmed.'
      : 'The service has not confirmed local cleanup. Full erasure is incomplete.'}</Txt>
    {receipt.steps.map(step => {
      const date = step.status === 'retained' && step.retain_until_ms !== null
        ? ' until ' + new Date(step.retain_until_ms).toISOString().slice(0, 10) + ' UTC' : '';
      return <StatusLine key={step.category} text={`${categories.get(step.category) ?? step.category} · ${step.status}${date}`} />;
    })}
  </Section>;
}
