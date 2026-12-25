// Emailed-code password reset. The credential model owns every rule; this screen only presents it.
// The flow belongs to the mounted screen, not the sign-in attempt: people leave the app to read the code.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createCredentialsPort, validCredentialEmail, validNewPassword } from '../../api/credentials';
import type { FormResources } from '../../api/resources';
import type { Capabilities } from '../../api/domain';
import { createForgotPasswordController } from '../credentials/model';
import { t } from '../shared/tokens';
import { Gutter, Nav, Notice, PlainAction, PrimaryAction, Screen, Subtitle, TextAnswer, Title, Txt } from '../shared/ui';

export function passwordRecoveryAvailable(capabilities: Capabilities | null): boolean {
  const status = capabilities?.authentication.emailPassword.passwordRecovery;
  return status === 'configured_unverified' || status === 'verified';
}

function openFlow(api: FormResources['api']) {
  const port = createCredentialsPort(api, { isCurrent: () => true });
  const controller = createForgotPasswordController(port);
  return { controller, dispose() { controller.dispose(); port.dispose(); } };
}

export function ForgotPasswordScreen({ api, initialEmail, onSignIn }: {
  api: FormResources['api'];
  initialEmail: string;
  /** Leaves for email sign-in; a notice is supplied only after a confirmed reset. */
  onSignIn: (email: string, notice?: string) => void;
}) {
  const [flow, setFlow] = useState(() => openFlow(api));
  useEffect(() => () => flow.dispose(), [flow]);
  const { controller } = flow;
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot);
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [now, setNow] = useState(Date.now);

  const busy = state.status === 'pending';
  const resendIn = Math.max(0, Math.ceil((state.resendAt - now) / 1000));
  useEffect(() => {
    if (!state.resendAt) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= state.resendAt) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [state.resendAt]);
  useEffect(() => {
    // Another sign-in took over this device's session, so this flow can no longer act.
    if (state.status === 'disposed') onSignIn(email);
    else if (state.step === 'done') onSignIn(state.email, state.notice ?? undefined);
  }, [state, email, onSignIn]);

  const problem = state.status === 'failed' || state.status === 'unknown';
  const notice = state.notice
    ? <Notice kind={problem ? 'error' : 'info'} text={state.notice} captureId="a-reset-notice" announce /> : null;

  if (state.step === 'email') {
    const valid = validCredentialEmail(email);
    const send = () => { if (valid) void controller.requestCode(email); };
    return (
      <Screen testID="screen-reset-email" nav={<Nav back="Sign in" onBack={() => onSignIn(email)} />}>
        <Gutter>
          <Title text="Reset your password" testID="a-reset-title" />
          <Subtitle text="Enter the email you sign in with. We’ll send it an 8-digit code." />
        </Gutter>
        <Gutter style={{ marginTop: t.space.s32, gap: t.space.s20 }}>
          {notice}
          <TextAnswer label="Email" value={email} onChangeText={setEmail} testID="a-reset-email-field" keyboardType="email-address"
            autoComplete="email" textContentType="username" autoCapitalize="none" maxLength={254} onSubmitEditing={send} />
        </Gutter>
        <Gutter style={{ marginTop: t.space.s32, gap: t.space.s8 }}>
          <PrimaryAction label="Email me a code" captureId="a-reset-send" onPress={send} disabled={!valid} loading={busy} />
        </Gutter>
      </Screen>
    );
  }

  const valid = /^\d{8}$/.test(code) && validNewPassword(password);
  const submit = () => { if (valid) void controller.submit(code, password); };
  const changeEmail = () => {
    setCode(''); setPassword(''); setShow(false);
    setFlow(openFlow(api));
  };
  const resend = () => {
    if (Date.now() < state.resendAt) return;
    setCode('');
    void controller.requestCode(state.email);
  };
  const clock = `${Math.floor(resendIn / 60)}:${String(resendIn % 60).padStart(2, '0')}`;
  return (
    <Screen testID="screen-reset-code" nav={<Nav back="Email" onBack={changeEmail} />}>
      <Gutter>
        <Title text={state.resetUnconfirmed ? 'Try your new password' : 'Choose a new password'} testID="a-reset-title" />
        <Subtitle text={state.resetUnconfirmed ? `For ${state.email}` : `Enter the 8-digit code for ${state.email}, then a new password.`} />
      </Gutter>
      <Gutter style={{ marginTop: t.space.s32, gap: t.space.s20 }}>
        {notice}
        {state.resetUnconfirmed ? null : (
          <>
            <TextAnswer label="8-digit code" value={code} onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 8))}
              testID="a-reset-code-field" keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode"
              error={state.issue?.code === 'INVALID_OTP'} />
            <TextAnswer label="New password" value={password} onChangeText={setPassword} testID="a-reset-password-field" secure={!show}
              autoComplete="new-password" textContentType="newPassword" autoCapitalize="none" maxLength={128} onSubmitEditing={submit}
              trailing={<PlainAction label={show ? 'Hide' : 'Show'} chevron={null} onPress={() => setShow(!show)}
                accessibilityLabel={show ? 'Hide password' : 'Show password'} />} />
            <Txt role="meta" tone="secondary" testID="a-reset-hint">At least 12 characters. A passphrase works well.</Txt>
          </>
        )}
      </Gutter>
      <Gutter style={{ marginTop: t.space.s32, gap: t.space.s8 }}>
        {state.resetUnconfirmed
          ? <PrimaryAction label="Go to sign in" captureId="a-reset-sign-in" onPress={() => onSignIn(state.email)} disabled={busy} />
          : <PrimaryAction label="Change password" captureId="a-reset-submit" onPress={submit} disabled={!valid} loading={busy} />}
        <PlainAction label="Send a new code" captureId="a-reset-resend" chevron={null} placement="centered"
          disabled={busy || resendIn > 0} onPress={resend} />
        {resendIn > 0 ? (
          <Txt role="meta" tone="secondary" testID="a-reset-countdown" style={{ textAlign: 'center' }}>{`Send a new code in ${clock}`}</Txt>
        ) : null}
      </Gutter>
    </Screen>
  );
}
