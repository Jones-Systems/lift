// The credential model owns every rule; this screen presents it. Passwords live in this component's memory only.
// Split from the credential screens in PR #42.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { validNewPassword, type CredentialsPort } from '../../../api/credentials';
import type { AccountSettings } from '../../../api/settings';
import { useAnnounce } from '../../shared/announce';
import { COPY } from '../../shared/copy';
import { t } from '../../shared/tokens';
import { Gutter, Nav, Notice, PlainAction, PrimaryAction, Screen, Subtitle, TextAnswer, Title, Txt } from '../../shared/ui';
import { createChangePasswordController } from '../model';

const CHANGED = 'Password changed', UNCONFIRMED = 'We don’t know if your password changed';

export function ChangePasswordScreen({ credentials, readSettings, onBack, onDone, leaving, leaveNotice }: {
  credentials: CredentialsPort;
  readSettings: () => Promise<AccountSettings | null>;
  onBack: () => void;
  /** Leaves for Settings after a confirmed or unconfirmed change, reading the account again on the way. */
  onDone: () => void;
  leaving: boolean;
  leaveNotice: ReactNode;
}) {
  const [controller, setController] = useState(() => createChangePasswordController(credentials));
  useEffect(() => () => controller.dispose(), [controller]);
  const state = useSyncExternalStore(controller.subscribe, controller.snapshot);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [show, setShow] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkNotice, setCheckNotice] = useState<string | null>(null);

  // Each result replaces the whole form, so it is said aloud as well as shown.
  useAnnounce(state.status === 'saved' ? CHANGED : state.status === 'unknown' ? UNCONFIRMED : null);

  if (state.status === 'saved') {
    return (
      <Screen testID="screen-password-changed" nav={<Nav />}>
        <Gutter>
          <Title text={CHANGED} testID="a-password-title" />
          <Subtitle text="Your other devices were signed out. Use the new password to sign in on them." />
        </Gutter>
        <Gutter style={{ marginTop: t.space.s32, gap: t.space.s20 }}>
          {leaveNotice}
          <PrimaryAction label="Back to Settings" captureId="a-password-done" loading={leaving} onPress={onDone} />
        </Gutter>
      </Screen>
    );
  }

  if (state.status === 'unknown') {
    // A completed change ends this device's old session, so a successful read means the old password still stands.
    const check = async () => {
      setChecking(true); setCheckNotice(null);
      const settings = await readSettings();
      setChecking(false);
      if (!settings) { setCheckNotice(COPY.network); return; }
      setCheckNotice('It looks like your password didn’t change, because you’re still signed in here. You can try again.');
      setController(createChangePasswordController(credentials));
    };
    return (
      <Screen testID="screen-password-unconfirmed" nav={<Nav back="Settings" onBack={onDone} />}>
        <Gutter>
          <Title text={UNCONFIRMED} testID="a-password-title" />
          <Subtitle text={state.issue?.code === 'network_unavailable'
            ? 'We lost the connection to Form before it answered. Check your connection, then find out which password is in use.'
            : 'Form didn’t confirm the change. Find out which password is in use before you try again.'} />
        </Gutter>
        <Gutter style={{ marginTop: t.space.s32, gap: t.space.s20 }}>
          {checkNotice ? <Notice kind="error" text={checkNotice} captureId="a-password-notice" announce /> : leaveNotice}
          <PrimaryAction label="Check my account" captureId="a-password-check" loading={checking || leaving} onPress={() => void check()} />
          <Txt role="meta" tone="secondary">If the change went through, you’ll be asked to sign in with the new password.</Txt>
        </Gutter>
      </Screen>
    );
  }

  const busy = state.status === 'pending';
  const valid = current.length > 0 && validNewPassword(next) && confirmation.length > 0;
  const submit = () => {
    if (!valid || busy) return;
    setCheckNotice(null);
    void controller.submit(current, next, confirmation).then(() => {
      const { status, issue } = controller.snapshot();
      if (issue?.code === 'password_mismatch') return;
      setCurrent('');
      if (status !== 'failed') { setNext(''); setConfirmation(''); }
    });
  };
  const notice = state.notice ?? checkNotice;
  return (
    // No way back while the request is in flight: its answer decides which password works.
    <Screen testID="screen-change-password" nav={busy ? <Nav /> : <Nav back="Email and password" onBack={onBack} />}>
      <Gutter>
        <Title text="Change password" testID="a-password-title" />
        <Subtitle text="This signs out your other devices. You stay signed in here." />
      </Gutter>
      <Gutter style={{ marginTop: t.space.s32, gap: t.space.s20 }}>
        {notice ? <Notice kind={state.notice ? 'error' : 'info'} text={notice} captureId="a-password-notice" announce /> : null}
        <TextAnswer label="Current password" value={current} onChangeText={setCurrent} testID="a-password-current" secure={!show}
          autoComplete="current-password" textContentType="password" autoCapitalize="none" maxLength={128}
          error={state.issue?.code === 'INVALID_PASSWORD'}
          trailing={<PlainAction label={show ? 'Hide' : 'Show'} chevron={null} onPress={() => setShow(!show)}
            accessibilityLabel={show ? 'Hide passwords' : 'Show passwords'} />} />
        <TextAnswer label="New password" value={next} onChangeText={setNext} testID="a-password-new" secure={!show}
          autoComplete="new-password" textContentType="newPassword" autoCapitalize="none" maxLength={128} />
        <TextAnswer label="New password again" value={confirmation} onChangeText={setConfirmation} testID="a-password-confirm" secure={!show}
          autoComplete="new-password" textContentType="newPassword" autoCapitalize="none" maxLength={128}
          error={state.issue?.code === 'password_mismatch'} onSubmitEditing={submit} />
        <Txt role="meta" tone="secondary" testID="a-password-hint">At least 12 characters. A passphrase works well.</Txt>
      </Gutter>
      <Gutter style={{ marginTop: t.space.s32 }}>
        <PrimaryAction label="Change password" captureId="a-password-submit" disabled={!valid} loading={busy} onPress={submit} />
      </Gutter>
    </Screen>
  );
}
