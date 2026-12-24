import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiError, DISABLED_API_BASE, FormApi } from '../../src/api/client';
import type { Account, Preferences } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import type { AccountSettings } from '../../src/api/settings';
import type { SaveResult, SettingsSlotContext } from '../../src/features/contract';
import { JourneySettings } from '../../src/journeys/account/settings';
import { palettes } from '../../src/journeys/shared/tokens';

beforeEach(() => { jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined); });
afterEach(async () => { await cleanup(); });

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const state = (id: string) => screen.getByTestId(id).props.accessibilityState;

function fixture() {
  const account: Account = {
    accountId: 'synthetic', appAccountToken: 'synthetic',
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
    profile: { revision: 2, name: 'Avery', age: null, heightCm: 165, weightKg: 50,
      trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'] },
    preferences: { revision: 3, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30,
      equipment: ['dumbbells'], remindersEnabled: false },
  };
  const session = { supported: true, method: 'POST', authentication: 'currentFormSession', requestBody: 'emptyObject' } as const;
  const settings: AccountSettings = {
    accountId: account.accountId,
    identity: { displayName: 'Avery', displayNameSource: 'formProfile', email: 'avery@example.invalid', emailVerified: true,
      phoneNumber: '+12025550123', signInMethods: ['emailPassword', 'phone'] },
    capabilities: {
      signOut: { ...session, path: '/api/auth/sign-out', scope: 'currentFormSession' },
      revokeSession: { ...session, path: '/api/auth/revoke-session', scope: 'selectedOwnFormSession', requestBody: 'ownSessionToken' },
      revokeOtherSessions: { ...session, path: '/api/auth/revoke-other-sessions', scope: 'otherFormSessions' },
      revokeAllSessions: { ...session, path: '/api/auth/revoke-sessions', scope: 'allFormSessions' },
      accountDeletion: { supported: false, status: 'unavailable', reason: 'retentionCleanupNotImplemented' },
    },
    policies: {
      sessions: { providerLogout: 'notClaimed', billingCancellation: 'notIncluded', deviceDataErasure: 'notIncluded' },
      reminders: { preferenceField: 'remindersEnabled', preferencePath: '/v1/me/preferences', effect: 'preferenceOnly',
        osPermission: 'unverified', scheduling: 'unverified', delivery: 'unverified' },
      privacy: { status: 'pendingIntegration', contractOwner: 'rootBodyContract', bodyRetention: 'unavailable', accountDataDeletion: 'unavailable' },
    },
  };
  const savePreferences = jest.fn<SettingsSlotContext['savePreferences']>();
  const signOut = jest.fn<SettingsSlotContext['signOut']>().mockResolvedValue({ status: 'saved', value: null });
  const sessionAction = jest.fn<NonNullable<SettingsSlotContext['sessionAction']>>();
  const ctx: SettingsSlotContext = {
    account, settings, resources: new FormResources(new FormApi(DISABLED_API_BASE)),
    appMode: 'advanced', capabilities: null, entitlements: null,
    signOut, sessionAction, savePreferences, saveProfile: jest.fn<SettingsSlotContext['saveProfile']>(),
    openAccount: jest.fn(), openPlans: jest.fn(), openAccess: jest.fn(), close: jest.fn(),
    reload: jest.fn<SettingsSlotContext['reload']>().mockResolvedValue(undefined),
  };
  return { ctx, account, settings, savePreferences, signOut, sessionAction };
}

for (const variant of ['harbor', 'tempo'] as const) {
  test(`${variant} keeps the saved mode and exact retry across the privacy page`, async () => {
    const { ctx, account, savePreferences } = fixture();
    const retry = jest.fn<() => Promise<SaveResult<Preferences>>>().mockResolvedValue({
      status: 'saved', value: { ...account.preferences, revision: 4, appMode: 'advanced' },
    });
    savePreferences.mockResolvedValueOnce({ status: 'unknown', retry });
    await render(<JourneySettings ctx={ctx} variant={variant} />);
    expect(StyleSheet.flatten(screen.getByTestId('a-settings-title').props.style)).toMatchObject({ color: palettes[variant].ink });
    expect(screen.getByTestId('a-mode-basic').props.accessibilityRole).toBe('radio');
    expect(state('a-mode-basic').checked).toBe(true);
    await press('a-mode-basic');
    expect(savePreferences).not.toHaveBeenCalled();
    await press('a-mode-advanced');
    expect(savePreferences).toHaveBeenCalledWith({ appMode: 'advanced' });
    expect(state('a-mode-advanced')).toMatchObject({ checked: false, disabled: true });
    expect(state('a-unit-load-lb').disabled).toBe(true);
    await press('a-row-privacy');
    expect(screen.getByTestId('screen-settings-privacy')).toBeTruthy();
    await press('a-back');
    expect(ctx.close).not.toHaveBeenCalled();
    await press('a-mode-retry');
    expect(retry).toHaveBeenCalledTimes(1);
    expect(savePreferences).toHaveBeenCalledTimes(1);
    expect(state('a-mode-advanced')).toMatchObject({ checked: true, disabled: false });
    await press('a-back');
    expect(ctx.close).toHaveBeenCalledTimes(1);
  });
}

test('unit choices stay on the last confirmed values through pending, conflict and failed saves', async () => {
  const { ctx, account, savePreferences } = fixture();
  let finish!: (outcome: SaveResult<Preferences>) => void;
  savePreferences.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce({ status: 'failed', error: new ApiError(400, 'invalid', 'Height unit not saved.') });
  await render(<JourneySettings ctx={ctx} variant="tempo" />);
  await press('a-unit-load-lb');
  expect(state('a-unit-load-kg').checked).toBe(true);
  expect(state('a-unit-load-lb')).toMatchObject({ busy: true, checked: false });
  expect(state('a-sign-out').disabled).toBe(true);
  await act(async () => { finish({ status: 'stale', latest: { ...account.preferences, revision: 4, loadUnit: 'lb' } }); });
  expect(screen.getByText(/settings changed on another device/)).toBeTruthy();
  expect(state('a-unit-load-lb').checked).toBe(true);
  expect(screen.getByText('165 cm, 110 lb')).toBeTruthy();
  await press('a-unit-height-ft-in');
  expect(savePreferences.mock.calls).toEqual([[{ loadUnit: 'lb' }], [{ heightUnit: 'ft-in' }]]);
  expect(screen.getByText('Height unit not saved.')).toBeTruthy();
  expect(state('a-unit-height-cm').checked).toBe(true);
});

test('profile fallback, supplied destinations and independent privacy choices follow current shell capabilities', async () => {
  const { ctx } = fixture();
  const view = await render(<JourneySettings ctx={ctx} variant="harbor" />);
  expect(screen.getByRole('button', { name: 'Name, Avery' })).toBeTruthy();
  await press('a-row-name');
  expect(ctx.openAccount).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('a-row-cues')).toBeNull();
  expect(screen.queryByTestId('a-row-community')).toBeNull();
  expect(screen.queryByRole('button', { name: /Workout reminders|Account deletion/ })).toBeNull();
  const openEdit = jest.fn(), openBodyChoice = jest.fn(), openCuesIndex = jest.fn();
  await view.rerender(<JourneySettings variant="harbor" ctx={{ ...ctx, openEdit, openBodyChoice, openCuesIndex,
    bodyPrivacy: { status: 'ready', photos: { label: 'Photos', value: 'Off' },
      derived: { label: 'Measurements', value: 'Not offered' }, improvement: { label: 'Improvement', value: 'Off' } },
  }} />);
  await press('a-row-injury');
  expect(openEdit).toHaveBeenCalledWith('workAround');
  await press('a-row-cues');
  expect(openCuesIndex).toHaveBeenCalledTimes(1);
  await press('a-row-privacy');
  expect(screen.queryByRole('button', { name: /Measurements/ })).toBeNull();
  await press('a-body-photos');
  await press('a-body-improvement');
  expect(openBodyChoice.mock.calls).toEqual([['photos'], ['improvement']]);
});

test('foreign settings do not reveal identity or session actions, and a refresh error stays recoverable', async () => {
  const { ctx, settings } = fixture();
  const reload = jest.fn<SettingsSlotContext['reload']>().mockRejectedValue(new Error('Refresh failed.'));
  const view = await render(<JourneySettings variant="tempo" ctx={{ ...ctx, reload, settings: { ...settings, accountId: 'other' } }} />);
  expect(screen.queryByText(/avery@example.invalid|0123/)).toBeNull();
  expect(screen.queryByTestId('a-revoke-others')).toBeNull();
  await press('a-settings-refresh');
  expect(screen.getByText('Refresh failed.')).toBeTruthy();
  expect(screen.getByTestId('a-settings-refresh')).toBeTruthy();
  await view.rerender(<JourneySettings variant="tempo" ctx={{ ...ctx, sessionAction: undefined }} />);
  expect(screen.getByText('Phone · ending 0123')).toBeTruthy();
  expect(screen.queryByText(/12025550123/)).toBeNull();
  expect(screen.queryByTestId('a-revoke-all')).toBeNull();
});

test('losing the session port or changing accounts retires an open confirmation without a write', async () => {
  const { ctx, sessionAction, signOut } = fixture();
  const view = await render(<JourneySettings variant="tempo" ctx={ctx} />);
  await press('a-revoke-all');
  expect(screen.getByTestId('a-signout-sheet')).toBeTruthy();
  await view.rerender(<JourneySettings variant="tempo" ctx={{ ...ctx, sessionAction: undefined }} />);
  expect(screen.queryByTestId('a-signout-sheet')).toBeNull();
  await press('a-sign-out');
  expect(screen.getByTestId('a-signout-sheet')).toBeTruthy();
  await view.rerender(<JourneySettings variant="tempo" ctx={{ ...ctx, account: { ...ctx.account, accountId: 'another' }, settings: null }} />);
  expect(screen.queryByTestId('a-signout-sheet')).toBeNull();
  expect(sessionAction).not.toHaveBeenCalled();
  expect(signOut).not.toHaveBeenCalled();
});

test('session actions require confirmation, allow cancellation and only retry the unresolved command', async () => {
  const { ctx, sessionAction, signOut } = fixture();
  const retry = jest.fn<() => Promise<SaveResult<null>>>().mockResolvedValue({ status: 'saved', value: null });
  sessionAction.mockResolvedValueOnce({ status: 'unknown', retry });
  await render(<JourneySettings ctx={ctx} variant="harbor" />);
  await press('a-revoke-all');
  expect(screen.getByText(/including this iPhone/)).toBeTruthy();
  await press('a-signout-cancel');
  await press('a-revoke-others');
  expect(sessionAction).not.toHaveBeenCalled();
  await press('a-signout-confirm');
  expect(state('a-signout-confirm').disabled).toBe(true);
  await press('a-signout-close');
  expect(state('a-sign-out').disabled).toBe(true);
  await press('a-revoke-others');
  await press('a-signout-retry');
  expect(sessionAction.mock.calls).toEqual([['revokeOtherSessions']]);
  expect(retry).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Signed out of your other devices.')).toBeTruthy();
  expect(screen.queryByTestId('a-signout-sheet')).toBeNull();
  await press('a-sign-out');
  expect(signOut).not.toHaveBeenCalled();
  await press('a-signout-confirm');
  expect(signOut).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('screen-settings')).toBeNull();
});
