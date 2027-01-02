import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccountLifecycleScreen } from '../../src/account-lifecycle/AccountLifecycleScreen';
import { LifecycleError, type DeletionReceipt, type RecoveryReceipt } from '../../src/account-lifecycle/contracts';
import type { LifecycleContext } from '../../src/account-lifecycle/controller';
import type { AccountExport } from '../../src/account-lifecycle/wholeExport';
import { createLifecycleRecovery, openSignedOutLifecycleRecovery } from '../../src/integration/lifecycleSession';

afterEach(async () => { await cleanup(); });

const receipt: RecoveryReceipt = {
  accountId: 'synthetic-account', baseURL: 'https://form.renderer.invalid',
  requestId: '11111111-1111-4111-8111-111111111111', commandKey: 'synthetic-command', statusSecret: 's'.repeat(64),
};
const waiting: DeletionReceipt = {
  requestId: receipt.requestId, phase: 'awaiting_reauthentication', initiated: true, disabled: false,
  localPurged: false, complete: false, requestedAt: '2026-10-11T12:00:00Z', backupExpiryAt: null,
  billingCancellation: 'not_performed', reauthentication: 'password_only_qualified_source',
  steps: ['form_training_history', 'phone_challenges', 'purchase_proofs', 'auth_identity', 'backups', 'providers', 'activity', 'community']
    .map(category => ({ category, status: 'pending', retain_until_ms: null })),
};
const disabled: DeletionReceipt = { ...waiting, phase: 'disabled_pending_purge', disabled: true };
const grant = { purpose: 'account_delete', method: 'password', grant: 'g'.repeat(43), expiresAt: '2099-01-01T00:00:00Z' };
const confirm = 'Delete my account';
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const enter = (id: string, value: string) => fireEvent.changeText(screen.getByTestId(id + '-input'), value);

function fixture() {
  let saved: RecoveryReceipt | null = null;
  const effects: string[] = [], onBack = jest.fn();
  const context: LifecycleContext = {
    accountId: receipt.accountId, sessionKey: 'synthetic-shell', isCurrent: () => true, actionsQualified: true,
    createReceipt: async () => receipt,
    receipts: { load: async () => saved, save: async value => { saved = value; effects.push('save'); } },
    onAccessDisabled: async () => { effects.push('cleanup'); },
    api: {
      baseURL: receipt.baseURL,
      settings: async () => ({ accountId: receipt.accountId, capabilities: { accountDeletion: { supported: true } }, stagedAccountLifecycle: {
        status: 'configured_unverified', initiation: true, passwordActionReauthentication: true,
        phoneActionReauthentication: false, oauthActionReauthentication: false, wholeAccountDeletionComplete: true,
        exportMaxBytes: 16777216, billingCancellation: 'not_performed',
      } }),
      initiate: async () => { effects.push('initiate'); return waiting; },
      grant: async (_purpose, password) => {
        effects.push('grant');
        if (password !== 'synthetic-password') throw new LifecycleError('action_reauthentication_failed');
        return grant;
      },
      confirm: async () => { effects.push('confirm'); return disabled; },
      status: async () => { effects.push('status'); return disabled; },
      export: async () => { throw new Error('Unexpected export'); },
    },
  };
  return { context, onBack, effects };
}

test('Export your data first precedes deletion, asks separately and returns to the same unconfirmed request', async () => {
  const f = fixture();
  const run = jest.fn<AccountExport['run']>().mockResolvedValue('delivered');
  const context = { ...f.context, accountExport: { isCurrent: () => true, run } };
  const exportFirst = 'Export your data first';
  await render(<AccountLifecycleScreen context={context} onBack={f.onBack} />);
  expect(screen.queryByText(exportFirst)).toBeNull();
  await press('Continue');
  const buttons = screen.getAllByRole('button');
  const link = screen.getByRole('button', { name: exportFirst });
  expect(buttons.indexOf(link)).toBeLessThan(buttons.indexOf(screen.getByRole('button', { name: confirm })));
  await enter('lifecycle-password', 'synthetic-password');
  await enter('lifecycle-confirmation', 'DELETE');
  await press(exportFirst);
  expect(screen.queryByText(confirm)).toBeNull();
  expect(screen.getByTestId('export-password-input').props.value).toBe('');
  await enter('export-password', 'fresh-password');
  await press('Export my data');
  expect(await screen.findByText(/Check that the file/)).toBeTruthy();
  expect(run.mock.calls.map(([password]) => password)).toEqual(['fresh-password']);
  await fireEvent.press(screen.getByText('Delete account'));
  expect(screen.getByText('Request ' + receipt.requestId)).toBeTruthy();
  expect(screen.getByTestId('lifecycle-password-input').props.value).toBe('');
  expect(screen.getByTestId('lifecycle-confirmation-input').props.value).toBe('');
  expect(screen.getByRole('button', { name: confirm, disabled: true })).toBeTruthy();
  expect(f.effects).toEqual(['save', 'initiate']);
  await press('Check deletion status');
  expect(screen.getByText('Account closed. Deleting your data.')).toBeTruthy();
  expect(screen.queryByText(exportFirst)).toBeNull();
});

test('closure requires an explicit request, fresh password and exact confirmation, then reports only the confirmed scope', async () => {
  const f = fixture(), said: string[] = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); });
  await render(<AccountLifecycleScreen context={f.context} onBack={f.onBack} backLabel="Settings" />);
  expect(screen.getByText(/does not cancel a subscription/)).toBeTruthy();
  for (const kept of [/without your name or email address/, /stay linked to that account ID/, /sign-in attempts by network address/, /Older server backups/, /can stay after you remove the app/, /invite list/, /another phone never sent/, /until you check the deletion status/, /imported Apple Health data/])
    expect(screen.getByText(kept)).toBeTruthy();
  expect(screen.queryByTestId('lifecycle-password')).toBeNull();
  expect(f.effects).toEqual([]);
  await press('Continue');
  expect(f.effects).toEqual(['save', 'initiate']);
  expect(screen.queryByTestId('lifecycle-export')).toBeNull();
  expect(screen.getByText(/Nothing is deleted yet. Save the request ID/)).toBeTruthy();
  expect(screen.getByText('Request ' + receipt.requestId)).toBeTruthy();
  expect(screen.getByTestId('lifecycle-password-input').props.secureTextEntry).toBe(true);
  await enter('lifecycle-password', 'incorrect');
  await enter('lifecycle-confirmation', 'Delete');
  expect(screen.getByRole('button', { name: confirm, disabled: true })).toBeTruthy();
  await press(confirm);
  expect(f.effects).toEqual(['save', 'initiate']);
  await enter('lifecycle-confirmation', 'DELETE');
  await press(confirm);
  // Beside the button, and aloud: the status line is off screen at the top of a long page.
  expect(within(await screen.findByTestId('lifecycle-confirm-error')).getByText('That password didn’t work. Enter it again.')).toBeTruthy();
  expect(said).toEqual(['That password didn’t work. Enter it again.']);
  expect(screen.getByTestId('lifecycle-password-input').props.value).toBe('');
  expect(screen.getByTestId('lifecycle-confirmation-input').props.value).toBe('');
  await enter('lifecycle-password', 'synthetic-password');
  await enter('lifecycle-confirmation', 'DELETE');
  await press(confirm);
  expect(await screen.findByText('Account closed. Deleting your data.')).toBeTruthy();
  expect(screen.queryByTestId('lifecycle-confirm-error')).toBeNull();
  expect(screen.getByText(/still deleting your data/)).toBeTruthy();
  expect(screen.queryByText(/Your account is deleted|Account deleted/)).toBeNull();
  expect(screen.queryByTestId('lifecycle-password')).toBeNull();
  expect(screen.queryByTestId('lifecycle-confirm')).toBeNull();
  expect(f.effects).toEqual(['save', 'initiate', 'grant', 'grant', 'confirm', 'cleanup']);
});

test('leaving a saved request sends no confirmation, and an unqualified host cannot resume it', async () => {
  const f = fixture();
  const view = await render(<AccountLifecycleScreen context={f.context} onBack={f.onBack} />);
  await press('Continue');
  await enter('lifecycle-password', 'synthetic-password');
  await press('Keep my account');
  expect(f.onBack).toHaveBeenCalledTimes(1);
  expect(f.effects).toEqual(['save', 'initiate']);
  await view.rerender(<AccountLifecycleScreen context={{ ...f.context, actionsQualified: false, sessionKey: 'new-shell',
    api: { ...f.context.api, status: async () => waiting } }} onBack={f.onBack} />);
  await press('Check deletion status');
  expect(screen.getByText(/can’t be confirmed right now/)).toBeTruthy();
  expect(screen.queryByTestId('lifecycle-password')).toBeNull();
  expect(screen.queryByTestId('lifecycle-confirm')).toBeNull();
  expect(screen.queryByTestId('lifecycle-request')).toBeNull();
});

test('keeping the account does not block deleting it later, once the old request has ended', async () => {
  const f = fixture(); let saved: RecoveryReceipt | null = null, made = 0;
  const context: LifecycleContext = { ...f.context, refreshDeletionAccess: async () => true,
    createReceipt: async () => made++ ? { ...receipt, requestId: '22222222-2222-4222-8222-222222222222', commandKey: 'second-command' } : receipt,
    receipts: { load: async () => saved, save: async value => { saved = value; }, discard: async () => { saved = null; } },
    api: { ...f.context.api, initiate: async value => ({ ...waiting, requestId: value.requestId }),
      status: async () => { throw new LifecycleError('status_receipt_invalid'); } } };
  const view = await render(<AccountLifecycleScreen context={context} onBack={f.onBack} />);
  await press('Continue');
  await press('Keep my account');
  await view.unmount();
  await render(<AccountLifecycleScreen context={{ ...context, sessionKey: 'later' }} onBack={f.onBack} />);
  await press('Check deletion status');
  expect(await screen.findByText(/earlier request ended and nothing was deleted/)).toBeTruthy();
  await press('Continue');
  expect(screen.getByText('Request 22222222-2222-4222-8222-222222222222')).toBeTruthy();
  expect(screen.getByTestId('lifecycle-password-input').props.value).toBe('');
  expect(screen.getByRole('button', { name: confirm, disabled: true })).toBeTruthy();
});

test('an uncertain confirmation allows only a status check and rejects inconsistent evidence', async () => {
  const f = fixture();
  f.context.api.confirm = async () => { f.effects.push('confirm'); throw new LifecycleError('deletion_effect_unknown'); };
  f.context.api.status = async () => ({ ...disabled, complete: true });
  await render(<AccountLifecycleScreen context={f.context} onBack={f.onBack} />);
  await press('Continue');
  await enter('lifecycle-password', 'synthetic-password');
  await enter('lifecycle-confirmation', 'DELETE');
  await press(confirm);
  expect(screen.getByText(/Don’t try again yet/)).toBeTruthy();
  expect(screen.queryByText(/Nothing is deleted yet/)).toBeNull();
  expect(screen.getByText('We don’t know yet if your account is deleted.')).toBeTruthy();
  await press('Check deletion status');
  expect(screen.getByText(/couldn’t confirm the request/)).toBeTruthy();
  expect(screen.queryByText(/Nothing is deleted yet/)).toBeNull();
  expect(screen.queryByTestId('lifecycle-confirm')).toBeNull();
  expect(f.effects).toEqual(['save', 'initiate', 'grant', 'confirm']);
  f.context.api.status = async () => ({ ...disabled, phase: 'disabled_pending_reconciliation' });
  await press('Check deletion status');
  expect(screen.getByText(/Deleting starts soon/)).toBeTruthy();
  expect(f.effects.at(-1)).toBe('cleanup');
});

test('signed-out recovery shows retained and pending records without exposing a secret or collecting a password', async () => {
  const result: DeletionReceipt = { ...disabled, phase: 'pending_external', localPurged: true,
    steps: disabled.steps.map(step => ({ ...step, status: ['purchase_proofs', 'auth_identity'].includes(step.category)
      ? 'retained' : ['form_training_history', 'phone_challenges'].includes(step.category) ? 'complete' : 'pending' })) };
  const selected = createLifecycleRecovery({
    selection: { accountId: receipt.accountId, baseURL: receipt.baseURL, sessionKey: 'recovery', isCurrent: () => true },
    receiptCustody: async () => ({ receipts: { load: async () => receipt, save: async () => { throw new Error('Read only'); } } }),
    fetcher: async () => new Response(JSON.stringify(result), { status: 200 }),
  })!;
  try {
    await render(<AccountLifecycleScreen context={selected.context} onBack={() => {}} backLabel="Sign in" />);
    expect(screen.getByText('Deletion status')).toBeTruthy();
    await press('Check deletion status');
    expect(await screen.findByText('Account closed. Some data isn’t deleted yet.')).toBeTruthy();
    expect(screen.getByText('Purchase records · Kept')).toBeTruthy();
    expect(screen.getByText('Older server backups · Not deleted yet')).toBeTruthy();
    expect(screen.getByText('Profile, plans and workouts · Deleted')).toBeTruthy();
    expect(screen.getByText(/still deleting your data/)).toBeTruthy();
    expect(screen.queryByText(receipt.statusSecret, { exact: false })).toBeNull();
    expect(screen.queryByTestId('lifecycle-password')).toBeNull();
    expect(screen.queryByTestId('lifecycle-request')).toBeNull();
  } finally { selected.dispose(); }
});

test('a finished deletion says so, lists what was kept and offers nothing more to do', async () => {
  const f = fixture();
  const kept = ['purchase_proofs', 'backups'];
  const done: DeletionReceipt = { ...disabled, phase: 'complete', localPurged: true, complete: true,
    steps: [...disabled.steps, { category: 'coach', status: 'pending', retain_until_ms: null }, { category: 'bodyScans', status: 'pending', retain_until_ms: null }, { category: 'movementAssessments', status: 'pending', retain_until_ms: null }]
      .map(step => ({ ...step, status: kept.includes(step.category) ? 'retained' : step.category === 'community' ? 'not_applicable' : 'complete' })) };
  f.context.api.confirm = async () => { f.effects.push('confirm'); return done; };
  await render(<AccountLifecycleScreen context={f.context} onBack={f.onBack} />);
  await press('Continue');
  await enter('lifecycle-password', 'synthetic-password');
  await enter('lifecycle-confirmation', 'DELETE');
  await press(confirm);
  expect(await screen.findByText('Your account is deleted.')).toBeTruthy();
  expect(screen.getByText('Account deleted.')).toBeTruthy();
  for (const line of ['Name, email and sign-in · Deleted', 'Body scans · Deleted', 'Form checks · Deleted', 'Coach · Deleted', 'Community · Nothing saved',
    'Purchase records · Kept', 'Older server backups · Kept']) expect(screen.getByText(line)).toBeTruthy();
  expect(screen.queryByTestId('lifecycle-status-check')).toBeNull();
  expect(screen.queryByTestId('lifecycle-confirm')).toBeNull();
  expect(f.effects).toEqual(['save', 'initiate', 'grant', 'confirm', 'cleanup']);
});

test('reopening by request ID offers only a status check, even when verification is still pending', async () => {
  const status = jest.fn(async () => new Response(JSON.stringify(waiting)));
  const selected = await openSignedOutLifecycleRecovery({
    api: { baseURL: receipt.baseURL, captureAuthContext: () => ({ isCurrent: () => true }) },
    sessionKey: 'cold-start', requestId: receipt.requestId, isCurrent: () => true,
    readReceipt: async () => receipt, fetcher: status,
  });
  if (!selected) throw Error('Expected a signed-out recovery context');
  try {
    await render(<AccountLifecycleScreen context={selected.context} onBack={() => selected.dispose()} backLabel="Sign in" />);
    expect(status).not.toHaveBeenCalled();
    await press('Check deletion status');
    expect(status).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/isn’t deleted yet. Sign in to it/)).toBeTruthy();
    expect(screen.getByText('Not confirmed. Nothing is deleted yet.')).toBeTruthy();
    expect(screen.queryByTestId('lifecycle-password-input')).toBeNull();
    expect(screen.queryByTestId('lifecycle-confirm')).toBeNull();
    expect(screen.queryByTestId('lifecycle-request')).toBeNull();
    expect(screen.queryByText(receipt.statusSecret, { exact: false })).toBeNull();
    await press('Back to Sign in');
    expect(selected.context.isCurrent()).toBe(false);
  } finally { selected.dispose(); }
});

test('when the server no longer knows the request, clearing this phone is offered with its risk and done only when chosen', async () => {
  const clear = jest.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('synthetic failure')).mockResolvedValue(undefined);
  const selected = await openSignedOutLifecycleRecovery({
    api: { baseURL: receipt.baseURL, captureAuthContext: () => ({ isCurrent: () => true }) }, sessionKey: 'cold-start', requestId: receipt.requestId,
    isCurrent: () => true, readReceipt: async () => receipt, fetcher: async () => new Response('{}', { status: 401 }), clearDeviceData: clear,
  });
  try {
    await render(<AccountLifecycleScreen context={selected!.context} onBack={() => {}} backLabel="Sign in" />);
    expect(screen.queryByRole('button', { name: 'Clear this phone' })).toBeNull();
    await press('Check deletion status');
    expect(screen.getByText(/If your account isn’t deleted, sign in instead/)).toBeTruthy();
    expect(clear).not.toHaveBeenCalled();
    await press('Clear this phone');
    expect(await screen.findByText(/Some data may still be on this phone. Try again/)).toBeTruthy();
    await press('Clear this phone');
    expect(await screen.findByText('This phone no longer holds data for this account.')).toBeTruthy();
    expect(clear.mock.calls).toEqual([[receipt.accountId, receipt.baseURL], [receipt.accountId, receipt.baseURL]]);
    expect(screen.queryByRole('button', { name: 'Clear this phone' })).toBeNull();
  } finally { selected?.dispose(); }
});

test.each(['google', 'facebook', 'apple'] as const)('deleting with %s checks the same identity after DELETE and never asks for a password', async method => {
  const f = fixture(), nonce = 'a'.repeat(43);
  const context: LifecycleContext = { ...f.context, deletionMethod: method, activeAppleSubscription: true,
    requestIdentity: async (provider, challenge) => {
      expect(provider).toBe(method); expect(challenge).toBe(nonce);
      f.effects.push('prompt'); return { token: 'synthetic-proof' };
    },
    api: { ...f.context.api,
      settings: async () => ({ accountId: receipt.accountId, capabilities: { accountDeletion: { supported: true, reauthentication: method } },
        stagedAccountLifecycle: { status: 'configured_unverified', initiation: true, passwordActionReauthentication: false,
          phoneActionReauthentication: false, oauthActionReauthentication: true, wholeAccountDeletionComplete: true,
          exportMaxBytes: 16777216, billingCancellation: 'not_performed' } }),
      initiate: async () => ({ ...waiting, reauthentication: method }),
      challenge: async () => ({ method, nonce }),
      proofGrant: async (id, proof) => {
        expect(id).toBe(receipt.requestId); expect(proof).toEqual({ method, nonce, token: 'synthetic-proof' });
        f.effects.push('grant'); return { ...grant, method };
      },
      confirm: async () => ({ ...disabled, reauthentication: method, ...(method === 'apple' ? { appleRevocation: 'pending' } : {}) }),
    } };
  await render(<AccountLifecycleScreen context={context} onBack={f.onBack} />);
  expect(screen.getByText(/Your Apple subscription is active.*Apple bills separately/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Manage Apple subscriptions' })).toBeTruthy();
  await press('Continue');
  expect(screen.queryByTestId('lifecycle-password')).toBeNull();
  await press(confirm);
  expect(f.effects).toEqual(['save']);
  await enter('lifecycle-confirmation', 'DELETE');
  await press(confirm);
  expect(await screen.findByText('Account closed. Deleting your data.')).toBeTruthy();
  expect(f.effects).toEqual(['save', 'prompt', 'grant', 'cleanup']);
  if (method === 'apple') expect(screen.getByText(/still asking Apple/)).toBeTruthy();
});

test('phone deletion needs a requested code and DELETE, and never saves the code with the receipt', async () => {
  const f = fixture(), challengeId = '22222222-2222-4222-8222-222222222222';
  const context: LifecycleContext = { ...f.context, deletionMethod: 'phone',
    api: { ...f.context.api,
      settings: async () => ({ accountId: receipt.accountId, capabilities: { accountDeletion: { supported: true, reauthentication: 'phone' } },
        stagedAccountLifecycle: { status: 'configured_unverified', initiation: true, passwordActionReauthentication: false,
          phoneActionReauthentication: true, oauthActionReauthentication: false, wholeAccountDeletionComplete: true,
          exportMaxBytes: 16777216, billingCancellation: 'not_performed' } }),
      initiate: async () => ({ ...waiting, reauthentication: 'phone' }),
      challenge: async (id, method, resend) => {
        expect(id).toBe(receipt.requestId); expect(method).toBe('phone');
        if (resend) expect(resend).toBe(challengeId);
        f.effects.push(resend ? 'resend' : 'send');
        return { method, challengeId };
      },
      proofGrant: async (_, proof) => {
        expect(proof).toEqual({ method: 'phone', challengeId, code: '123456' });
        f.effects.push('grant'); return { ...grant, method: 'phone' };
      },
      confirm: async () => ({ ...disabled, reauthentication: 'phone' }),
    } };
  await render(<AccountLifecycleScreen context={context} onBack={f.onBack} />);
  await press('Continue');
  expect(screen.queryByTestId('lifecycle-password-input')).toBeNull();
  expect(screen.queryByTestId('lifecycle-code-input')).toBeNull();
  await press('Send code');
  await press('Resend code');
  await enter('lifecycle-code', '123456');
  expect(screen.getByRole('button', { name: confirm, disabled: true })).toBeTruthy();
  await enter('lifecycle-confirmation', 'DELETE');
  await press(confirm);
  expect(await screen.findByText('Account closed. Deleting your data.')).toBeTruthy();
  expect(await f.context.receipts!.load()).toEqual(receipt);
  expect(f.effects).toEqual(['save', 'send', 'resend', 'grant', 'cleanup']);
});
