import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SignedOutRecovery } from '../../src/account-lifecycle/SignedOutRecovery';
import type { RecoveryReceipt } from '../../src/account-lifecycle/contracts';
import * as lifecycle from '../../src/integration/lifecycleSession';

const receipt: RecoveryReceipt = {
  accountId: 'synthetic-account', baseURL: 'https://form.renderer.invalid',
  requestId: 'abcd1234-1111-4111-8111-111111111111', commandKey: 'synthetic-command', statusSecret: 's'.repeat(64),
};
const openRecovery = lifecycle.openSignedOutLifecycleRecovery;
const input = () => screen.getByLabelText('Request ID');
const enter = (value: string) => fireEvent.changeText(input(), value);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const releases: (() => void)[] = [];

afterEach(async () => {
  await cleanup();
  await act(async () => { releases.splice(0).forEach(release => release()); });
});

function fixture() {
  let current = true;
  const props = {
    api: { baseURL: receipt.baseURL, captureAuthContext: jest.fn(() => ({ isCurrent: () => true })) },
    onBack: jest.fn(), isCurrent: () => current, sessionKey: 'synthetic-cold-start',
  };
  const read = jest.fn<NonNullable<Parameters<typeof openRecovery>[0]['readReceipt']>>().mockResolvedValue(receipt);
  const status = jest.fn(async () => new Response(null, { status: 503 }));
  const dispose = jest.fn();
  const deliver = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const open = jest.spyOn(lifecycle, 'openSignedOutLifecycleRecovery').mockImplementation(async options => {
    const recovery = await openRecovery({ ...options, readReceipt: read, fetcher: status });
    if (!recovery) return null;
    await deliver();
    return { context: recovery.context, dispose() { dispose(); recovery.dispose(); } };
  });
  function holdNextResult() {
    let release!: () => void;
    deliver.mockReturnValueOnce(new Promise<void>(resolve => { release = resolve; }));
    releases.push(release);
    return () => act(async () => { release(); });
  }
  return { props, open, read, status, dispose, holdNextResult, invalidate: () => { current = false; } };
}

test('opening a saved request is read-only and stays on the device until a separate status check', async () => {
  const f = fixture();
  const view = await render(<SignedOutRecovery {...f.props} />);
  expect(screen.getByRole('button', { name: 'Open request', disabled: true })).toBeTruthy();
  await fireEvent(input(), 'submitEditing');
  await enter(' ' + receipt.requestId.toUpperCase() + ' ');
  expect(f.open).not.toHaveBeenCalled();
  expect(f.props.api.captureAuthContext).not.toHaveBeenCalled();
  expect(f.read).not.toHaveBeenCalled();
  await press('Open request');
  expect(f.read.mock.calls).toEqual([[receipt.baseURL, receipt.requestId]]);
  expect(f.open.mock.calls[0][0].sessionKey).toBe(f.props.sessionKey);
  expect(screen.getByTestId('account-lifecycle')).toBeTruthy();
  expect(screen.queryByTestId('lifecycle-password-input')).toBeNull();
  expect(screen.queryByTestId('lifecycle-request')).toBeNull();
  expect(screen.queryByTestId('lifecycle-confirm')).toBeNull();
  expect(screen.queryByTestId('lifecycle-export')).toBeNull();
  expect(screen.queryByText(receipt.accountId, { exact: false })).toBeNull();
  expect(screen.queryByText(receipt.statusSecret, { exact: false })).toBeNull();
  expect(f.status).not.toHaveBeenCalled();
  await press('Check deletion status');
  expect(f.status).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/Status is unavailable/)).toBeTruthy();
  await press('Back to Sign in');
  expect(f.props.onBack).toHaveBeenCalledTimes(1);
  expect(f.open.mock.calls[0][0].isCurrent()).toBe(false);
  expect(screen.queryByTestId('account-lifecycle')).toBeNull();
  expect(f.dispose).toHaveBeenCalledTimes(1);
  await view.unmount();
  expect(f.dispose).toHaveBeenCalledTimes(1);
  expect(fetch).not.toHaveBeenCalled();
});

test('invalid, missing and denied requests share one accessible error and allow explicit retry', async () => {
  const f = fixture();
  f.read.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('synthetic device denial'));
  const view = await render(<SignedOutRecovery {...f.props} />);
  await enter('invalid');
  await press('Open request');
  const error = screen.getByRole('alert').props.accessibilityLabel;
  expect(error).toMatch(/Check the request ID/);
  expect(f.read).not.toHaveBeenCalled();
  await enter(receipt.requestId);
  expect(screen.queryByRole('alert')).toBeNull();
  for (let attempt = 0; attempt < 2; attempt++) {
    await press('Open request');
    expect(screen.getByRole('alert').props.accessibilityLabel).toBe(error);
    expect(input().props.accessibilityHint).toBe(error);
    expect(screen.queryByTestId('account-lifecycle')).toBeNull();
  }
  expect(f.read).toHaveBeenCalledTimes(2);
  expect(f.status).not.toHaveBeenCalled();
  f.props.api.captureAuthContext.mockImplementationOnce(() => { throw new Error('synthetic auth denial'); });
  await press('Open request');
  expect(screen.getByRole('alert').props.accessibilityLabel).toBe(error);
  await fireEvent(input(), 'submitEditing');
  expect(screen.getByRole('button', { name: 'Check deletion status' })).toBeTruthy();
  await view.unmount();
  expect(f.dispose).toHaveBeenCalledTimes(1);
});

test('losing the original guard retires an open request even if the route remains mounted', async () => {
  const f = fixture();
  const view = await render(<SignedOutRecovery {...f.props} />);
  await enter(receipt.requestId);
  await press('Open request');
  expect(screen.getByRole('button', { name: 'Check deletion status' })).toBeTruthy();
  f.invalidate();
  await view.rerender(<SignedOutRecovery {...f.props} />);
  expect(screen.queryByTestId('account-lifecycle')).toBeNull();
  expect(f.dispose).toHaveBeenCalledTimes(1);
  expect(f.status).not.toHaveBeenCalled();
  await press('Back to Sign in');
  expect(f.props.onBack).toHaveBeenCalledTimes(1);
});

test('repeated keyboard and button submits share one lookup and an edit cancels its late result', async () => {
  const f = fixture();
  const release = f.holdNextResult();
  await render(<SignedOutRecovery {...f.props} />);
  await enter(receipt.requestId);
  const submit = input().props.onSubmitEditing;
  await act(async () => { submit(); submit(); });
  expect(screen.getByTestId('lifecycle-open-request').props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  await press('Open request');
  expect(f.open).toHaveBeenCalledTimes(1);
  await enter('22222222-2222-4222-8222-222222222222');
  expect(f.open.mock.calls[0][0].isCurrent()).toBe(false);
  expect(f.read).toHaveBeenCalledTimes(1);
  await press('Open request');
  expect(screen.getByRole('alert')).toBeTruthy();
  await release();
  expect(f.dispose).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.queryByTestId('account-lifecycle')).toBeNull();
  expect(f.status).not.toHaveBeenCalled();
});

test.each(['back', 'unmount', 'session change', 'guard invalidation'])('a late success is discarded after %s', async reason => {
  const f = fixture();
  const release = f.holdNextResult();
  const view = await render(<SignedOutRecovery {...f.props} />);
  await enter(receipt.requestId);
  await press('Open request');
  expect(f.read).toHaveBeenCalledTimes(1);
  if (reason === 'back') await press('Back to Sign in');
  if (reason === 'unmount') await view.unmount();
  if (reason === 'session change') await view.rerender(<SignedOutRecovery {...f.props} sessionKey="new-session" />);
  if (reason === 'guard invalidation') f.invalidate();
  expect(f.open.mock.calls[0][0].isCurrent()).toBe(false);
  await release();
  expect(f.dispose).toHaveBeenCalledTimes(1);
  expect(f.props.onBack).toHaveBeenCalledTimes(reason === 'back' ? 1 : 0);
  expect(f.status).not.toHaveBeenCalled();
  if (reason !== 'unmount') expect(screen.queryByTestId('account-lifecycle')).toBeNull();
  if (reason === 'session change') expect(input().props.value).toBe('');
});
