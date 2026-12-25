// The credential model owns every rule; this screen presents it. The code goes to the new address, so people leave
// the app to read it: nothing here ends when the app goes to the background.
// Split from the credential screens in PR #42.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { normalizeCredentialEmail, validCredentialEmail, type CredentialsPort } from '../../../api/credentials';
import type { AccountSettings } from '../../../api/settings';
import { useAnnounce } from '../../shared/announce';
import { COPY } from '../../shared/copy';
import { t } from '../../shared/tokens';
import { Gutter, Nav, Notice, PlainAction, PrimaryAction, Screen, Subtitle, TextAnswer, Title, Txt } from '../../shared/ui';
import { createChangeEmailController } from '../model';

const CHANGED = 'Email changed', UNCONFIRMED = 'We don’t know if your email changed';

export function ChangeEmailScreen({ credentials, currentEmail, readSettings, onBack, onDone, leaving, leaveNotice }: {
  credentials: CredentialsPort;
  currentEmail: string;
  readSettings: () => Promise<AccountSettings | null>;
  onBack: () => void;
  /** Leaves for Settings after a confirmed or unconfirmed change, reading the account again on the way. */
  onDone: () => void;
  leaving: boolean;
  leaveNotice: ReactNode;
}) {
  const [controller, setController] = useState(() => createChangeEmailController(credentials, { currentEmail }));
  useEffect(() => () => controller.dispose(), [controller]);
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [show, setShow] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkNotice, setCheckNotice] = useState<string | null>(null);
  // Set when a fresh read shows the new address after a lost confirmation.
  const [found, setFound] = useState<string | null>(null);

  const busy = state.status === 'pending';
  const startOver = (notice: string | null) => {
    setCode(''); setCheckNotice(notice);
    setController(createChangeEmailController(credentials, { currentEmail }));
  };

  const changed = state.step === 'done' ? state.newEmail : found;
  const unconfirmed = !changed && state.step === 'code' && state.status === 'unknown';
  // Each result replaces the whole form, so it is said aloud as well as shown.
  useAnnounce(changed ? CHANGED : unconfirmed ? UNCONFIRMED : null);
  if (changed) {
    return (
      <Screen testID="screen-email-changed" nav={<Nav />}>
        <Gutter>
          <Title text={CHANGED} testID="a-email-change-title" />
          <Subtitle text={`Sign in with ${changed} from now on. Your password is the same.`} />
        </Gutter>
        <Gutter style={{ marginTop: t.space.s32, gap: t.space.s20 }}>
          <Txt role="body" tone="secondary" testID="a-email-change-devices">Your other devices are still signed in. You can sign them out in Settings.</Txt>
          {leaveNotice}
          <PrimaryAction label="Back to Settings" captureId="a-email-change-done" loading={leaving} onPress={onDone} />
        </Gutter>
      </Screen>
    );
  }

  if (unconfirmed) {
    const check = async () => {
      setChecking(true); setCheckNotice(null);
      const settings = await readSettings();
      setChecking(false);
      const now = settings?.identity.email;
      if (!now) setCheckNotice(COPY.network);
      else if (normalizeCredentialEmail(now) === state.newEmail) setFound(state.newEmail);
      else startOver(`Your email is still ${now}. Send a new code to try again.`);
    };
    return (
      <Screen testID="screen-email-unconfirmed" nav={<Nav back="Settings" onBack={onDone} />}>
        <Gutter>
          <Title text={UNCONFIRMED} testID="a-email-change-title" />
          <Subtitle text={state.issue?.code === 'network_unavailable'
            ? 'We lost the connection to Form before it answered. Check your connection, then look up which email is in use.'
            : 'Form didn’t confirm the change. Look up which email is in use before you try again.'} />
        </Gutter>
        <Gutter style={{ marginTop: t.space.s32, gap: t.space.s20 }}>
          {checkNotice ? <Notice kind="error" text={checkNotice} captureId="a-email-change-notice" announce /> : leaveNotice}
          <PrimaryAction label="Check my account" captureId="a-email-change-check" loading={checking || leaving} onPress={() => void check()} />
        </Gutter>
      </Screen>
    );
  }

  const problem = state.status === 'failed' || state.status === 'unknown';
  if (state.step === 'code') {
    const valid = /^\d{8}$/.test(code);
    const confirm = () => {
      if (!valid || busy) return;
      void controller.confirm(code).then(() => setCode(''));
    };
    return (
      <Screen testID="screen-change-email-code" nav={busy ? <Nav /> : <Nav back="Email and password" onBack={onBack} />}>
        <Gutter>
          <Title text="Enter the code" testID="a-email-change-title" />
          <Subtitle text={`For ${state.newEmail}`} />
        </Gutter>
        <Gutter style={{ marginTop: t.space.s32, gap: t.space.s20 }}>
          {state.notice ? <Notice kind={problem ? 'error' : 'info'} text={state.notice} captureId="a-email-change-notice" announce /> : null}
          <TextAnswer label="8-digit code" value={code} onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 8))}
            testID="a-email-change-code" keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode"
            error={state.issue?.code === 'INVALID_OTP'} onSubmitEditing={confirm} />
          <Txt role="meta" tone="secondary">The code works for 10 minutes. If nothing arrives, check the address. An email that already has a Form account won’t get a code.</Txt>
        </Gutter>
        <Gutter style={{ marginTop: t.space.s32, gap: t.space.s8 }}>
          <PrimaryAction label="Change email" captureId="a-email-change-confirm" disabled={!valid} loading={busy} onPress={confirm} />
          <PlainAction label="Send a new code" captureId="a-email-change-resend" chevron={null} placement="centered" disabled={busy}
            onPress={() => startOver(null)} />
        </Gutter>
      </Screen>
    );
  }

  const valid = validCredentialEmail(email) && password.length > 0;
  const send = () => {
    if (!valid || busy) return;
    setCheckNotice(null);
    void controller.requestCode(email, password).then(() => {
      if (controller.snapshot().issue?.code !== 'invalid_email') setPassword('');
    });
  };
  const notice = state.status === 'unknown' && state.issue?.code === 'network_unavailable'
    ? 'Couldn’t reach Form, so we don’t know if the code was sent. Check your connection, then try again.' : state.notice ?? checkNotice;
  return (
    <Screen testID="screen-change-email" nav={busy ? <Nav /> : <Nav back="Email and password" onBack={onBack} />}>
      <Gutter>
        <Title text="Change email" testID="a-email-change-title" />
        <Subtitle text={`You sign in with ${currentEmail}. We’ll send an 8-digit code to the new address.`} />
      </Gutter>
      <Gutter style={{ marginTop: t.space.s32, gap: t.space.s20 }}>
        {notice ? <Notice kind={problem ? 'error' : 'info'} text={notice} captureId="a-email-change-notice" announce /> : null}
        <TextAnswer label="New email" value={email} onChangeText={setEmail} testID="a-email-change-address" keyboardType="email-address"
          autoComplete="email" textContentType="emailAddress" autoCapitalize="none" maxLength={254}
          error={state.issue?.code === 'invalid_email'} />
        <TextAnswer label="Current password" value={password} onChangeText={setPassword} testID="a-email-change-password" secure={!show}
          autoComplete="current-password" textContentType="password" autoCapitalize="none" maxLength={128} onSubmitEditing={send}
          error={state.issue?.code === 'INVALID_PASSWORD'}
          trailing={<PlainAction label={show ? 'Hide' : 'Show'} chevron={null} onPress={() => setShow(!show)}
            accessibilityLabel={show ? 'Hide password' : 'Show password'} />} />
      </Gutter>
      <Gutter style={{ marginTop: t.space.s32 }}>
        <PrimaryAction label="Email me a code" captureId="a-email-change-send" disabled={!valid} loading={busy} onPress={send} />
      </Gutter>
    </Screen>
  );
}
