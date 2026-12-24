// Settings → Email and password. The server decides which changes an account can make; this never offers another.
// Split from the credential screens in PR #42.
import { useState } from 'react';
import type { AccountSecuritySlotContext } from '../../contract';
import { COPY } from '../../shared/copy';
import { AccountRow, Footnote, Gutter, Nav, Notice, RowGroup, Screen, Section, StatusLine, Title } from '../../shared/ui';
import { ChangeEmailScreen } from '../change-email/ChangeEmailScreen';
import { ChangePasswordScreen } from '../change-password/ChangePasswordScreen';
import { securityActions } from '../model';

export function AccountSecurityScreen(ctx: AccountSecuritySlotContext) {
  const [page, setPage] = useState<'menu' | 'password' | 'email'>('menu');
  const [leaving, setLeaving] = useState(false);
  const [stuck, setStuck] = useState(false);
  const actions = securityActions(ctx.settings, ctx.account.accountId);

  const leave = async (refresh: boolean) => {
    if (leaving) return;
    setLeaving(true); setStuck(false);
    if (!(await ctx.leave(refresh))) { setStuck(true); setLeaving(false); }
  };
  const stuckNotice = stuck
    ? <Notice kind="error" text={COPY.network} captureId="a-security-stuck" announce /> : null;

  if (page === 'password' && actions.changePassword) {
    return <ChangePasswordScreen credentials={ctx.credentials} readSettings={ctx.readSettings} onBack={() => setPage('menu')}
      onDone={() => void leave(true)} leaving={leaving} leaveNotice={stuckNotice} />;
  }
  if (page === 'email' && actions.changeEmail && actions.email) {
    return <ChangeEmailScreen credentials={ctx.credentials} currentEmail={actions.email} readSettings={ctx.readSettings}
      onBack={() => setPage('menu')} onDone={() => void leave(true)} leaving={leaving} leaveNotice={stuckNotice} />;
  }
  return (
    <Screen testID="screen-account-security" nav={<Nav back="Settings" onBack={() => void leave(false)} />}>
      <Gutter><Title text="Email and password" testID="a-security-title" /></Gutter>
      {stuckNotice ? <Section tight>{stuckNotice}</Section> : null}
      <RowGroup>
        {actions.email ? <AccountRow label="Email" value={actions.email} testID="a-security-email"
          detail={actions.emailVerified ? null : 'Not confirmed'} /> : null}
        {actions.changeEmail ? <AccountRow label="Change email" testID="a-security-change-email" onPress={() => setPage('email')} /> : null}
        {actions.changePassword ? <AccountRow label="Change password" testID="a-security-change-password" onPress={() => setPage('password')} last /> : null}
      </RowGroup>
      <Gutter>
        {actions.email && !actions.emailVerified ? <Footnote testID="a-security-unconfirmed"
          text={`We haven’t checked that this inbox is yours.${actions.passwordRecovery ? ' Password reset codes go there, so make sure you can open it.' : ''}`} /> : null}
        {actions.changeEmail ? null : <StatusLine text="You can’t change your email in the app yet." testID="a-security-email-status" />}
      </Gutter>
    </Screen>
  );
}
