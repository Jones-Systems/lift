import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { AccountLifecycleScreen } from '../../src/account-lifecycle/AccountLifecycleScreen';
import { LifecycleError, type DeletionReceipt, type RecoveryReceipt } from '../../src/account-lifecycle/contracts';
import type { LifecycleContext } from '../../src/account-lifecycle/controller';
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
const confirm = 'Disable account and request erasure';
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
      settings: async () => ({ accountId: receipt.accountId, stagedAccountLifecycle: {
        status: 'configured_unverified', initiation: true, passwordActionReauthentication: true,
        phoneActionReauthentication: false, oauthActionReauthentication: false, wholeAccountDeletionComplete: false,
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

test('closure requires an explicit request, fresh password and exact confirmation, then reports only the confirmed scope', async () => {
  const f = fixture();
  await render(<AccountLifecycleScreen context={f.context} onBack={f.onBack} backLabel="Settings" />);
  expect(screen.getByText(/does not cancel subscriptions/)).toBeTruthy();
  expect(screen.queryByTestId('lifecycle-password')).toBeNull();
  expect(f.effects).toEqual([]);
  await press('Start deletion request');
  expect(f.effects).toEqual(['save', 'initiate']);
  expect(screen.getByText(/Save the request ID/)).toBeTruthy();
  expect(screen.getByText('Request ' + receipt.requestId)).toBeTruthy();
  expect(screen.getByTestId('lifecycle-password-input').props.secureTextEntry).toBe(true);
  await enter('lifecycle-password', 'incorrect');
  await enter('lifecycle-confirmation', 'Delete');
  expect(screen.getByRole('button', { name: confirm, disabled: true })).toBeTruthy();
  await press(confirm);
  expect(f.effects).toEqual(['save', 'initiate']);
  await enter('lifecycle-confirmation', 'DELETE');
  await press(confirm);
  expect(await screen.findByText(/password could not be verified/)).toBeTruthy();
  expect(screen.getByTestId('lifecycle-password-input').props.value).toBe('');
  expect(screen.getByTestId('lifecycle-confirmation-input').props.value).toBe('');
  await enter('lifecycle-password', 'synthetic-password');
  await enter('lifecycle-confirmation', 'DELETE');
  await press(confirm);
  expect(await screen.findByText(/Server cleanup is pending/)).toBeTruthy();
  expect(screen.getByText(/Full erasure is incomplete/)).toBeTruthy();
  expect(screen.queryByTestId('lifecycle-password')).toBeNull();
  expect(screen.queryByTestId('lifecycle-confirm')).toBeNull();
  expect(f.effects).toEqual(['save', 'initiate', 'grant', 'grant', 'confirm', 'cleanup']);
});

test('leaving a saved request sends no confirmation, and an unqualified host cannot resume it', async () => {
  const f = fixture();
  const view = await render(<AccountLifecycleScreen context={f.context} onBack={f.onBack} />);
  await press('Start deletion request');
  await enter('lifecycle-password', 'synthetic-password');
  await press('Leave without confirming');
  expect(f.onBack).toHaveBeenCalledTimes(1);
  expect(f.effects).toEqual(['save', 'initiate']);
  await view.rerender(<AccountLifecycleScreen context={{ ...f.context, actionsQualified: false, sessionKey: 'new-shell',
    api: { ...f.context.api, status: async () => waiting } }} onBack={f.onBack} />);
  await press('Check deletion status');
  expect(screen.getByText(/Password confirmation is unavailable/)).toBeTruthy();
  expect(screen.queryByTestId('lifecycle-password')).toBeNull();
  expect(screen.queryByTestId('lifecycle-confirm')).toBeNull();
  expect(screen.queryByTestId('lifecycle-request')).toBeNull();
});

test('an uncertain confirmation allows only a status check and rejects inconsistent evidence', async () => {
  const f = fixture();
  f.context.api.confirm = async () => { f.effects.push('confirm'); throw new LifecycleError('deletion_effect_unknown'); };
  f.context.api.status = async () => ({ ...disabled, complete: true });
  await render(<AccountLifecycleScreen context={f.context} onBack={f.onBack} />);
  await press('Start deletion request');
  await enter('lifecycle-password', 'synthetic-password');
  await enter('lifecycle-confirmation', 'DELETE');
  await press(confirm);
  expect(screen.getByText(/Do not repeat this action/)).toBeTruthy();
  await press('Check deletion status');
  expect(screen.getByText(/Could not verify the request/)).toBeTruthy();
  expect(screen.queryByTestId('lifecycle-confirm')).toBeNull();
  expect(f.effects).toEqual(['save', 'initiate', 'grant', 'confirm']);
  f.context.api.status = async () => ({ ...disabled, phase: 'disabled_pending_reconciliation' });
  await press('Check deletion status');
  expect(screen.getByText(/reconciling the request/)).toBeTruthy();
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
    expect(await screen.findByText(/External cleanup is still pending/)).toBeTruthy();
    expect(screen.getByText('Purchase records · retained')).toBeTruthy();
    expect(screen.getByText('Backups · pending')).toBeTruthy();
    expect(screen.getByText(/Full erasure is still unconfirmed/)).toBeTruthy();
    expect(screen.queryByText(receipt.statusSecret, { exact: false })).toBeNull();
    expect(screen.queryByTestId('lifecycle-password')).toBeNull();
    expect(screen.queryByTestId('lifecycle-request')).toBeNull();
  } finally { selected.dispose(); }
});

test('reopening by request ID offers only a status check, even when verification is still pending', async () => {
  const status = jest.fn(async () => new Response(JSON.stringify(waiting)));
  const selected = await openSignedOutLifecycleRecovery({
    api: { baseURL: receipt.baseURL, captureAuthContext: () => ({ isCurrent: () => true }) },
    accountClosure: 'source-only', sessionKey: 'cold-start', requestId: receipt.requestId, isCurrent: () => true,
    readReceipt: async () => receipt, fetcher: status,
  });
  if (!selected) throw Error('Expected a signed-out recovery context');
  try {
    await render(<AccountLifecycleScreen context={selected.context} onBack={() => selected.dispose()} backLabel="Sign in" />);
    expect(status).not.toHaveBeenCalled();
    await press('Check deletion status');
    expect(status).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Sign in to the original account/)).toBeTruthy();
    expect(screen.getByText('Waiting for verification')).toBeTruthy();
    expect(screen.queryByTestId('lifecycle-password-input')).toBeNull();
    expect(screen.queryByTestId('lifecycle-confirm')).toBeNull();
    expect(screen.queryByTestId('lifecycle-request')).toBeNull();
    expect(screen.queryByText(receipt.statusSecret, { exact: false })).toBeNull();
    await press('Back to Sign in');
    expect(selected.context.isCurrent()).toBe(false);
  } finally { selected.dispose(); }
});
