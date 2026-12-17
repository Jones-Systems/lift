import { useLayoutEffect, useState } from 'react';
import { View } from 'react-native';
import { Notice, Sheet } from '../../../features/shared/ui';
import type { SessionCommand } from '../../../settings';
import { LoadingSkeleton } from '../../../variants/a/components';
import type { Direction } from '../../port';
import { Copy, Link, Row } from '../../shared/ui';
import { intake } from '../intake/controls';
import { blockedReason, Group, type Model, Note, SettingRow } from './controls';

const commands = {
  revokeOtherSessions: {
    id: 'a-revoke-others', label: 'Sign out of other devices',
    title: "Sign out of Form on your other devices? You'll stay signed in here.",
    error: "We couldn't confirm your other devices were signed out.",
  },
  revokeAllSessions: {
    id: 'a-revoke-all', label: 'Sign out everywhere',
    title: 'Sign out of Form everywhere, including this iPhone?',
    error: 'You may still be signed in. Check your connection and try again.',
  },
  signOut: {
    id: 'a-sign-out', label: 'Sign out',
    title: 'Sign out of Form on this iPhone?',
    error: "You're still signed in. Check your connection and try again.",
  },
};

function Methods({ model }: { model: Model }) {
  const { settings, facts } = model.snapshot;
  const reason = blockedReason(model);
  const error = settings.status === 'error' ? settings.error : settings.status === 'ready' ? settings.refreshError : null;
  return <>
    {settings.status === 'loading' && <LoadingSkeleton />}
    {settings.status === 'ready' && facts && <View>{facts.signInMethods.map(method =>
      <Row key={method}
        label={method === 'emailPassword' ? 'Email and password' : method === 'apple' ? 'Apple' : method === 'google' ? 'Google'
          : facts.phoneSuffix ? `Phone · ending ${facts.phoneSuffix}` : 'Phone'}
        detail={method === 'emailPassword' ? facts.email ?? undefined : method === 'phone' ? undefined : 'Connected'} />
    )}</View>}
    {error && <Notice announce kind="error" text={error.message} />}
    {(settings.status === 'loading' || error) && <Link label="Try again" hint={reason} disabled={!!reason}
      testID="a-settings-refresh" onPress={() => { if (!reason) model.onRefresh(); }} />}
    {model.openAccountSecurity && <SettingRow label="Account security" testID="a-row-security"
      onPress={model.openAccountSecurity} />}
  </>;
}

export function Security({ model, variant }: { model: Model; variant: Direction }) {
  const [confirmation, confirm] = useState<SessionCommand | null>(null);
  const { session, facts, canRetry } = model.snapshot;
  const { PrimaryAction, PlainAction } = intake[variant];
  const reason = blockedReason(model);
  const allowed = confirmation !== null && facts?.sessionCommands.includes(confirmation);
  useLayoutEffect(() => {
    if (confirmation && !allowed) confirm(null);
  }, [allowed, confirmation]);
  useLayoutEffect(() => {
    if (model.completedSession === 'revokeOtherSessions') confirm(null);
  }, [model.completedSession]);

  const action = (command: SessionCommand) => {
    if (!facts?.sessionCommands.includes(command)) return null;
    const { label, id } = commands[command];
    const review = session?.command === command && session.state.status === 'unknown';
    const disabled = !!reason && !review;
    return <Link label={label} testID={id} icon={command === 'signOut' ? 'leave' : undefined}
      destructive={command === 'signOut'} hint={disabled || review ? reason : undefined} disabled={disabled}
      onPress={() => { if (!disabled) confirm(command); }} />;
  };
  const state = session && session.command === confirmation ? session.state : undefined;
  const confirmReason = state?.status === 'unknown' ? canRetry
    ? 'Use Try again to repeat this sign-out request.' : 'This sign-out could not be confirmed.' : reason;
  const close = () => confirm(null);
  return <Group title="Sign-in & security">
    <Methods model={model} />
    {reason && <Copy variant="note">{reason}</Copy>}
    {action('revokeOtherSessions')}
    {action('revokeAllSessions')}
    {!confirmation && model.completedSession === 'revokeOtherSessions' &&
      <Notice announce kind="success" text="Signed out of your other devices." />}
    <Note text="Signing out of Form doesn't sign you out of Apple or Google, and it doesn't cancel a membership." />
    {action('signOut')}
    {confirmation && allowed && <Sheet visible title={commands[confirmation].title} onClose={close}
      testID="a-signout-sheet" closeTestID="a-signout-close"
      actions={<>
        <PrimaryAction label={commands[confirmation].label} captureId="a-signout-confirm"
          disabled={!!reason} loading={state?.status === 'pending'} reason={confirmReason}
          onPress={() => { if (!reason) model.onSessionCommand(confirmation); }} />
        <PlainAction label="Cancel" captureId="a-signout-cancel" onPress={close} />
      </>}>
      <Copy>Your plans, workouts and settings stay in your account. Sign in again to see them.</Copy>
      {state && (state.status === 'unknown' || state.status === 'failed' || state.status === 'conflict') &&
        <Notice announce kind={state.status === 'unknown' ? 'warning' : 'error'} text={commands[confirmation].error}
          action={(state.status === 'unknown' ? canRetry : !reason) ? {
            label: 'Try again', captureId: 'a-signout-retry',
            onPress: state.status === 'unknown' ? model.onRetrySession : () => model.onSessionCommand(confirmation),
          } : null} />}
    </Sheet>}
  </Group>;
}
