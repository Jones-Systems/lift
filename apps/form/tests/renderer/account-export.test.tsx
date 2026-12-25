import React from 'react';
import { Share } from 'react-native';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { clearExportFiles, shareExport } from '../../src/account-lifecycle/exportFile';
import { LifecycleError, type ExportReceipt } from '../../src/account-lifecycle/contracts';
import type { AccountExport } from '../../src/account-lifecycle/wholeExport';
import type { SettingsSlotContext } from '../../src/features/contract';
import { SettingsScreen } from '../../src/settings/SettingsScreen';

const mockDisk = new Map<string, string | null>();
jest.mock('expo-file-system', () => {
  class Entry {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) { this.uri = parts.map(part => typeof part === 'string' ? part : part.uri).join('/'); }
    get exists() { return mockDisk.has(this.uri); }
    create() { if (this.exists) throw new Error('Already there'); mockDisk.set(this.uri, null); }
    write(text: string) { mockDisk.set(this.uri, text); }
    delete() { if (!this.exists) throw new Error('Not there'); for (const uri of [...mockDisk.keys()]) if (uri === this.uri || uri.startsWith(this.uri + '/')) mockDisk.delete(uri); }
  }
  return { File: Entry, Directory: Entry, Paths: { cache: { uri: 'file:///cache' } } };
});
beforeEach(() => { mockDisk.clear(); });
afterEach(async () => { await cleanup(); });

const receipt = { records: [{ category: 'identity', value: { accountId: 'synthetic' } }], manifest: {
  schemaVersion: 'form.account-export.v1', snapshotAtMs: Date.UTC(2026, 9, 11, 12), complete: false, scope: { accountId: 'synthetic', epoch: 0 },
  categories: [{ category: 'identity', status: 'complete', count: 1 }], omissions: [], residuals: [] } } as unknown as ExportReceipt;
const row = 'Export your data', button = 'Export my data';
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function openPrivacy(run: AccountExport['run'] | null, offered: boolean | null = true) {
  const ctx = {
    account: { accountId: 'synthetic', appAccountToken: 'synthetic-token',
      onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
      profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null, trainingBackground: null, injuryHistory: '', goals: [] },
      preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
        coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: false } },
    appMode: 'basic', capabilities: null, entitlements: null, resources: { api: { baseURL: 'https://form.renderer.invalid' } }, openBody: () => undefined,
    settings: { accountId: 'synthetic', identity: { displayName: 'Synthetic', email: 'a@example.invalid', phoneNumber: null, signInMethods: ['emailPassword'] },
      capabilities: { revokeOtherSessions: { supported: true }, revokeAllSessions: { supported: true }, accountDeletion: { supported: false } },
      stagedAccountLifecycle: offered === null ? {} : { export: offered },
      policies: { reminders: { effect: 'preferenceOnly' }, sessions: { providerLogout: 'notClaimed', billingCancellation: 'notIncluded', deviceDataErasure: 'notIncluded' }, privacy: {} } },
    lifecycle: { accountClosureEnabled: false, accountExport: run && { isCurrent: () => true, run } },
  } as unknown as SettingsSlotContext;
  await render(<SettingsScreen {...ctx} />);
  await fireEvent.press(screen.getByTestId('a-row-privacy'));
}

test('exporting is offered only when both the server and this phone can do it', async () => {
  const run = async () => 'delivered' as const;
  for (const [phone, server] of [[null, true], [run, false], [run, null]] as const) {
    await openPrivacy(phone, server);
    expect(screen.getByTestId('screen-settings-privacy')).toBeTruthy();
    expect(screen.queryByText(row)).toBeNull();
    await cleanup();
  }
  await openPrivacy(run);
  expect(screen.getByRole('button', { name: row })).toBeTruthy();
});

test('an export needs the password each time and says plainly how it ended', async () => {
  const run = jest.fn<AccountExport['run']>();
  await openPrivacy(run);
  await press(row);
  expect(screen.getByText(/It lists what was left out/)).toBeTruthy();
  expect(screen.getByTestId('export-password-input').props.secureTextEntry).toBe(true);
  expect(screen.getByRole('button', { name: button, disabled: true })).toBeTruthy();
  const cases: [() => Promise<'delivered' | 'cancelled'>, RegExp][] = [
    [async () => { throw new LifecycleError('action_reauthentication_failed'); }, /password didn’t work/],
    [async () => { throw new LifecycleError('account_export_changed'); }, /kept changing/],
    [async () => { throw new Error('disk full'); }, /couldn’t finish your export/],
    [async () => 'cancelled', /closed the share sheet/],
    [async () => 'delivered', /Check that the file is where you saved or sent it/],
  ];
  for (const [answer, words] of cases) {
    run.mockImplementationOnce(answer);
    await fireEvent.changeText(screen.getByTestId('export-password-input'), 'synthetic-password');
    await press(button);
    expect(await screen.findByText(words)).toBeTruthy();
    expect(screen.getByTestId('export-password-input').props.value).toBe('');
  }
  expect(run.mock.calls.map(([password]) => password)).toEqual(Array(cases.length).fill('synthetic-password'));
});

test('leaving the page while the export is prepared stops it before anything is shared', async () => {
  let stillHere = () => true, finish = (_: null) => {};
  await openPrivacy((_password, here) => { stillHere = here; return new Promise(resolve => { finish = resolve; }); });
  await press(row);
  await fireEvent.changeText(screen.getByTestId('export-password-input'), 'synthetic-password');
  await press(button);
  expect(stillHere()).toBe(true);
  await fireEvent.press(screen.getByText('Privacy & data'));
  expect(stillHere()).toBe(false);
  await act(async () => { finish(null); });
  expect(screen.getByRole('button', { name: row })).toBeTruthy();
});

test('the shared file holds the whole export, and no copy stays in Form however sharing ends', async () => {
  const share = jest.spyOn(Share, 'share');
  const uri = 'file:///cache/account-export/form-export-2026-10-11.json';
  for (const end of ['sharedAction', 'dismissedAction', 'failed'] as const) {
    // Left by a run that Form didn't live to finish.
    mockDisk.set('file:///cache/account-export', null); mockDisk.set('file:///cache/account-export/old.json', 'old');
    share.mockImplementationOnce(async content => {
      expect(content).toEqual({ url: uri });
      expect([...mockDisk.keys()]).toEqual(['file:///cache/account-export', uri]);
      expect(JSON.parse(mockDisk.get(uri)!)).toEqual(receipt);
      if (end === 'failed') throw new Error('No share sheet');
      return { action: end } as Awaited<ReturnType<typeof Share.share>>;
    });
    if (end === 'failed') await expect(shareExport(receipt)).rejects.toThrow('No share sheet');
    else expect(await shareExport(receipt)).toBe(end === 'sharedAction' ? 'delivered' : 'cancelled');
    expect(mockDisk.size).toBe(0);
  }
  clearExportFiles();
  mockDisk.set('file:///cache/account-export', null);
  clearExportFiles();
  expect(mockDisk.size).toBe(0);
});
