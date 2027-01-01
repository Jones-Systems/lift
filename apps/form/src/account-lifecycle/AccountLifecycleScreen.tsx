import { useLayoutEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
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
  const method = context.deletionMethod ?? 'password';
  const provider = method === 'apple' ? 'Apple' : method === 'google' ? 'Google' : method === 'facebook' ? 'Facebook' : null;
  const canConfirm = !blocked && state?.canConfirmDeletion && confirmation === 'DELETE' &&
    (!!provider || (method === 'phone' ? state.codeSent && /^[0-9]{4,10}$/.test(password) : !!password));
  return <Screen testID="account-lifecycle" nav={<Nav back={backLabel} onBack={back} />}>
    <Gutter>
      <Title text={context.recoveryOnly ? 'Deletion status' : 'Delete account'} />
      {deleted ? null : <Subtitle text="Deleting your account is permanent. You can’t undo it or sign back in." />}
      <StatusLine text={(context.activeAppleSubscription ? 'Your Apple subscription is active. ' : '') +
        'Deleting your account does not cancel a subscription. Apple bills separately. To cancel, open Settings on your iPhone, tap your name, then Subscriptions, Form and Cancel Subscription.'} />
      {context.activeAppleSubscription ? <PlainAction label="Manage Apple subscriptions" captureId="lifecycle-subscriptions"
        disabled={pending} onPress={() => { void Linking.openURL('https://apps.apple.com/account/subscriptions').catch(() => {}); }} /> : null}
      <StatusLine testID="lifecycle-status" text={state?.message || 'Checking account options…'} />
    </Gutter>
    {context.recoveryOnly ? null : <Section>
      <Txt role="sectionTitle">What is deleted</Txt>
      <Txt role="body">Your name, email address, phone number and Form sign-in details. Your profile, plans, workouts, body measurements, body scans, form checks, imported Apple Health data and other training data.</Txt>
      <Txt role="sectionTitle">What is kept</Txt>
      {method === 'phone' ? <Txt role="body">Your number stays on the phone sign-in list until it’s removed. Earlier code requests that Form couldn’t link to your account may also remain.</Txt> : null}
      {method === 'apple' ? <Txt role="body">Form keeps an encrypted sign-in code or token briefly to remove Apple access. If Apple doesn’t confirm, you can remove access in iPhone Settings.</Txt> : null}
      {kept.map(text => <Txt key={text} role="body">{text}</Txt>)}
    </Section>}
    {!state?.canCheckStatus && !context.recoveryOnly ? <Section>
      <Txt role="body">Next, you’ll {provider ? `verify your ${provider} sign-in` : method === 'phone' ? 'verify a text message code' : 'enter your password'} and confirm. Nothing is deleted until then.</Txt>
      <PrimaryAction label="Continue" captureId="lifecycle-request"
        disabled={blocked || !state?.deletionAvailable}
        onPress={() => { clearInputs(); void controller?.requestDeletion(); }} />
    </Section> : null}
    {state?.canConfirmDeletion ? <Section>
      {exporter ? <PlainAction label="Export your data first" captureId="lifecycle-export"
        onPress={() => { clearInputs(); setShowExport(true); }} /> : null}
      <Txt role="sectionTitle">Confirm deletion</Txt>
      <Txt role="body">{provider ? `Type DELETE, then verify with the same ${provider} account you use for Form.`
        : method === 'phone' ? 'Request a code on the phone you use for Form. Enter it and type DELETE.' : 'Enter your password and type DELETE.'} We start deleting as soon as you confirm.</Txt>
      {method === 'password' ? passwordField : method === 'phone' ? <>
        <PlainAction label={state.codeSent ? 'Resend code' : 'Send code'} captureId="lifecycle-send-code" disabled={blocked}
          onPress={() => { clearInputs(); void controller?.sendCode(); }} />
        {state.codeSent ? <TextAnswer label="Text message code" value={password} onChangeText={setPassword}
          secure maxLength={10} autoCapitalize="none" autoComplete="off" testID="lifecycle-code" /> : null}
      </> : null}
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
    {state?.canCheckStatus && (!deleted || state.receipt?.appleRevocation === 'pending') ? <Section>
      <PrimaryAction label="Check deletion status" captureId="lifecycle-status-check" disabled={pending}
        onPress={() => { clearInputs(); void controller?.checkStatus(); }} />
    </Section> : null}
    {state?.canClearDevice ? <Section>
      <Txt role="sectionTitle">Clear this phone</Txt>
      <Txt role="body">If your account is deleted, you can remove what this phone still keeps for it: workout sets it never sent, reminders and its Apple Health reading position. If your account isn’t deleted, sign in instead, or you’ll lose those sets.</Txt>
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
  'Records of purchases, if you made any. They stay linked to that account ID.',
  'Counts of recent sign-in attempts by network address.',
  'Older server backups. There is no set date for clearing them yet.',
  'Your email address on the invite list, if you were invited, until we remove it.',
  'The deletion request on this device, so you can check progress. It can stay after you remove the app.',
  'Workout sets and Apple Health readings that another phone never sent. They stay on that phone.',
  'If the app closes before it’s done, workout sets and reminders on this phone stay until you check the deletion status.',
];
const outcomes: Record<string, string> = { complete: 'Deleted', retained: 'Kept', not_applicable: 'Nothing saved' };
const categories = new Map(Object.entries({
  form_training_history: 'Profile, plans and workouts', phone_challenges: 'Phone codes',
  purchase_proofs: 'Purchase records', auth_identity: 'Name, email and sign-in', backups: 'Older server backups',
  providers: 'Sign-in link in Form', bodyScans: 'Body scans', movementAssessments: 'Form checks', activity: 'Activity', coach: 'Coach', community: 'Community', body: 'Body measurements',
  bugIntake: 'Issue reports', progressComparison: 'Progress comparisons', trainingFeedback: 'Training feedback',
  usage_limits: 'Usage records', wearables: 'Apple Health data',
}));
function Receipt({ receipt, current }: { receipt: DeletionReceipt; current: boolean }) {
  return <Section>
    <Txt role="sectionTitle">Progress</Txt>
    <Txt role="bodyStrong">{current ? phases[receipt.phase] : 'We don’t know yet if your account is deleted.'}</Txt>
    <Txt role="meta">Request {receipt.requestId}</Txt>
    {current && receipt.appleRevocation ? <StatusLine text={receipt.appleRevocation === 'acknowledged'
      ? 'Apple acknowledged Form’s request to remove sign-in access.'
      : receipt.appleRevocation === 'pending' ? 'Form is still asking Apple to remove sign-in access. This won’t delay deletion.'
      : 'Apple hasn’t confirmed removal. On your iPhone, open Settings, tap your name, then Sign in with Apple and choose Form to remove access.'} /> : null}
    {current && receipt.disabled ? receipt.steps.map(step => {
      const date = step.status === 'retained' && step.retain_until_ms !== null
        ? ' until ' + new Date(step.retain_until_ms).toISOString().slice(0, 10) + ' UTC' : '';
      return <StatusLine key={step.category} text={`${categories.get(step.category) ?? step.category} · ${outcomes[step.status] ?? 'Not deleted yet'}${date}`} />;
    }) : null}
  </Section>;
}
