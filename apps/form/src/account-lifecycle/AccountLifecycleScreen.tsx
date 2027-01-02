import { useLayoutEffect, useState } from 'react';
import { AppState } from 'react-native';
import { freeRelease } from '../api/client';
import { createAccountLifecycleController, type AccountLifecycleController, type LifecycleContext } from './controller';
import type { DeletionReceipt } from './contracts';
import { AccountExportScreen } from './AccountExportScreen';
import { Gutter, Nav, Notice, PlainAction, PrimaryAction, Screen, Section, StatusLine, Subtitle, TextAnswer, Title, Txt } from '../features/shared/ui';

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
  const [showExport, setShowExport] = useState(false);
  const clearInputs = () => { setPassword(''); setConfirmation(''); };
  useLayoutEffect(() => {
    const next = createAccountLifecycleController(context);
    const unsubscribe = next.subscribe(() => render(value => value + 1));
    const app = AppState.addEventListener('change', state => {
      if (state === 'background') clearInputs();
    });
    clearInputs();
    setShowExport(false);
    setController(next);
    void next.initialize();
    return () => { app.remove(); unsubscribe(); next.dispose(); };
  }, [context]);
  const state = controller?.snapshot();
  if (state?.phase === 'disposed') return null;
  const exporter = controller?.exportBeforeDeletion();
  if (showExport && exporter) {
    return <AccountExportScreen source={exporter} backLabel="Delete account" onBack={() => setShowExport(false)} />;
  }
  const pending = !state || state.phase === 'pending' || state.phase === 'loading';
  const deleted = state?.receipt?.complete === true;
  const blocked = pending || state?.phase === 'unknown' || state?.phase === 'disabled';
  const back = () => { clearInputs(); onBack(); };
  const passwordField = <TextAnswer label="Account password" value={password} onChangeText={setPassword} secure maxLength={128}
    autoCapitalize="none" autoComplete="current-password" testID="lifecycle-password" />;
  const canConfirm = !blocked && state?.canConfirmDeletion && !!password && confirmation === 'DELETE';
  return <Screen testID="account-lifecycle" nav={<Nav back={backLabel} onBack={back} />}>
    <Gutter>
      <Title text={context.recoveryOnly ? 'Deletion status' : 'Delete account'} />
      {deleted ? null : <Subtitle text="Deleting your account is permanent. You can’t undo it or sign back in." />}
      {!freeRelease ? <StatusLine text="Deleting your account does not cancel a subscription. Cancel it where you bought it." /> : null}
      <StatusLine testID="lifecycle-status" text={state?.message || 'Checking account options…'} />
    </Gutter>
    {context.recoveryOnly ? null : <Section>
      <Txt role="sectionTitle">What is deleted</Txt>
      <Txt role="body">{freeRelease
        ? 'Your name, email address and password. Your profile, plans, workouts, form checks and other training data.'
        : 'Your name, email address and password. Your profile, plans, workouts, body measurements, body scans, form checks, imported Apple Health data and other training data.'}</Txt>
      <Txt role="sectionTitle">What is kept</Txt>
      {kept.map(text => <Txt key={text} role="body">{text}</Txt>)}
    </Section>}
    {!state?.canCheckStatus && !context.recoveryOnly ? <Section>
      <Txt role="body">Next, you’ll enter your password and confirm. Nothing is deleted until then.</Txt>
      <PrimaryAction label="Continue" captureId="lifecycle-request"
        disabled={blocked || !state?.deletionAvailable}
        onPress={() => { clearInputs(); void controller?.requestDeletion(); }} />
    </Section> : null}
    {state?.canConfirmDeletion ? <Section>
      {exporter ? <PlainAction label="Export your data first" captureId="lifecycle-export"
        onPress={() => { clearInputs(); setShowExport(true); }} /> : null}
      <Txt role="sectionTitle">Confirm deletion</Txt>
      <Txt role="body">Enter your password and type DELETE. We start deleting as soon as you confirm.</Txt>
      {passwordField}
      <TextAnswer label="Type DELETE to confirm" value={confirmation} onChangeText={setConfirmation} maxLength={6}
        autoCapitalize="characters" autoComplete="off" testID="lifecycle-confirmation" />
      {/* The status line is at the top of the page, out of sight from this button. */}
      {state.phase === 'error' ? <Notice kind="error" text={state.message} captureId="lifecycle-confirm-error" announce /> : null}
      <PrimaryAction label="Delete my account" captureId="lifecycle-confirm" disabled={!canConfirm}
        onPress={() => {
          if (!canConfirm) return;
          clearInputs();
          void controller?.confirmDeletion(password, confirmation);
        }} />
      {!pending ? <PlainAction label="Keep my account" chevron={null} captureId="lifecycle-leave" onPress={back} /> : null}
    </Section> : null}
    {state?.canCheckStatus && !deleted ? <Section>
      <PrimaryAction label="Check deletion status" captureId="lifecycle-status-check" disabled={pending}
        onPress={() => { clearInputs(); void controller?.checkStatus(); }} />
    </Section> : null}
    {state?.canClearDevice ? <Section>
      <Txt role="sectionTitle">Clear this phone</Txt>
      <Txt role="body">{freeRelease
        ? 'If your account is deleted, you can remove unsent workout sets and reminders from this phone. If your account isn’t deleted, sign in instead, or you’ll lose those sets.'
        : 'If your account is deleted, you can remove what this phone still keeps for it: workout sets it never sent, reminders and its Apple Health reading position. If your account isn’t deleted, sign in instead, or you’ll lose those sets.'}</Txt>
      <PrimaryAction label="Clear this phone" captureId="lifecycle-clear-device" disabled={pending}
        onPress={() => { void controller?.clearDevice(); }} />
    </Section> : null}
    {state?.receipt ? <Receipt receipt={state.receipt} current={state.receiptCurrent} /> : null}
  </Screen>;
}

const phases: Record<DeletionReceipt['phase'], string> = {
  awaiting_reauthentication: 'Not confirmed. Nothing is deleted yet.',
  disabled_pending_reconciliation: 'Account closed. Deleting starts soon.',
  disabled_pending_purge: 'Account closed. Deleting your data.',
  purging: 'Account closed. Deleting your data.',
  pending_external: 'Account closed. Some data isn’t deleted yet.',
  complete: 'Account deleted.',
};
// Everything that stays after a finished deletion.
const kept = [
  'An account ID and a record that the account was deleted, without your name or email address.',
  ...(!freeRelease ? ['Records of purchases, if you made any. They stay linked to that account ID.'] : []),
  'Counts of recent sign-in attempts by network address.',
  'Older server backups. There is no set date for clearing them yet.',
  ...(!freeRelease ? ['Your email address on the invite list, if you were invited, until we remove it.'] : []),
  'The deletion request on this device, so you can check progress. It can stay after you remove the app.',
  freeRelease ? 'Workout sets that another phone never sent. They stay on that phone.'
    : 'Workout sets and Apple Health readings that another phone never sent. They stay on that phone.',
  'If the app closes before it’s done, workout sets and reminders on this phone stay until you check the deletion status.',
];
const outcomes: Record<string, string> = { complete: 'Deleted', retained: 'Kept', not_applicable: 'Nothing saved' };
const categories = new Map(Object.entries({
  form_training_history: 'Profile, plans and workouts', phone_challenges: 'Phone codes',
  purchase_proofs: 'Purchase records', auth_identity: 'Name, email and sign-in', backups: 'Older server backups',
  providers: 'Apple and Google sign-in', bodyScans: 'Body scans', movementAssessments: 'Form checks', activity: 'Activity', community: 'Community', body: 'Body measurements',
  bugIntake: 'Issue reports', progressComparison: 'Progress comparisons', trainingFeedback: 'Training feedback',
  usage_limits: 'Usage records', wearables: 'Apple Health data',
}));
function Receipt({ receipt, current }: { receipt: DeletionReceipt; current: boolean }) {
  return <Section>
    <Txt role="sectionTitle">Progress</Txt>
    <Txt role="bodyStrong">{current ? phases[receipt.phase] : 'We don’t know yet if your account is deleted.'}</Txt>
    <Txt role="meta">Request {receipt.requestId}</Txt>
    {current && receipt.disabled ? receipt.steps.map(step => {
      if (freeRelease && step.status === 'not_applicable') return null;
      const date = step.status === 'retained' && step.retain_until_ms !== null
        ? ' until ' + new Date(step.retain_until_ms).toISOString().slice(0, 10) + ' UTC' : '';
      return <StatusLine key={step.category} text={`${categories.get(step.category) ?? step.category} · ${outcomes[step.status] ?? 'Not deleted yet'}${date}`} />;
    }) : null}
  </Section>;
}
