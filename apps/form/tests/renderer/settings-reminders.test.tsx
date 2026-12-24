import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Preferences } from '../../src/api/domain';
import type { SaveResult, SettingsSlotContext } from '../../src/features/contract';
import { createMemoryReminders, type MemoryReminders } from '../../src/reminders/memory';
import { SettingsScreen } from '../../src/settings/SettingsScreen';

function account(remindersEnabled: boolean): Account {
  return { accountId: 'synthetic-reminders', appAccountToken: 'synthetic-token',
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
    profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null,
      trainingBackground: 'returning', injuryHistory: '', goals: ['strength'] },
    preferences: { revision: 3, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30, equipment: [], remindersEnabled } };
}

async function mount(device: MemoryReminders | null, remindersEnabled = false) {
  const appListeners = new Set<(state: string) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appListeners.add(listener as (state: string) => void);
    return { remove: () => { appListeners.delete(listener as (state: string) => void); } };
  });
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  const saves: Partial<Preferences>[] = [];
  const base = account(remindersEnabled);
  const ctx = { account: base, appMode: 'basic', settings: null, capabilities: null, entitlements: null,
    resources: {} as SettingsSlotContext['resources'],
    async savePreferences(changes) {
      saves.push(changes);
      return { status: 'saved', value: { ...base.preferences, ...changes, revision: base.preferences.revision + 1 } };
    },
    async saveProfile() { throw new Error('not used'); },
    async signOut(): Promise<SaveResult<null>> { return { status: 'saved', value: null }; },
    openAccess() {}, openPlans() {}, openAccount() {}, close() {}, async reload() {},
    ...(device ? { reminders: { permission: () => device.permission(), requestPermission: () => device.requestPermission(),
      openSettings: () => device.openSettings() } } : {}),
  } satisfies SettingsSlotContext;
  const result = await render(<SettingsScreen {...ctx} />);
  await act(async () => {});
  return { saves, appListeners, result };
}

const reminderSwitch = () => screen.getByLabelText('Workout reminders');

afterEach(async () => { await cleanup(); });

test('turning reminders on shows the primer first, then asks iPhone, then saves', async () => {
  const device = createMemoryReminders({ permission: 'undetermined', answer: 'granted' });
  const f = await mount(device);
  const prompts = () => device.calls.filter(call => call === 'requestPermission').length;
  expect(prompts()).toBe(0); // no system prompt when Settings opens
  expect(screen.getByTestId('a-reminders-footnote').props.children)
    .toBe('Get a reminder on your training days: Mon, Wed and Fri at 6:00 PM.');
  expect(reminderSwitch().props.value).toBe(false);

  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', true); });
  expect(screen.getByText('Get workout reminders?')).toBeTruthy();
  expect(prompts()).toBe(0);
  await act(async () => { fireEvent.press(screen.getByTestId('a-reminders-primer-later')); });
  expect(screen.queryByText('Get workout reminders?')).toBeNull();
  expect(f.saves).toEqual([]);

  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', true); });
  await act(async () => { fireEvent.press(screen.getByTestId('a-reminders-primer-allow')); });
  expect(prompts()).toBe(1);
  expect(f.saves).toEqual([{ remindersEnabled: true }]);
  expect(reminderSwitch().props.value).toBe(true);
  expect(screen.getByTestId('a-reminders-footnote').props.children).toBe('Mon, Wed and Fri at 6:00 PM, on your training days.');

  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', false); });
  expect(f.saves.at(-1)).toEqual({ remindersEnabled: false });
  expect(reminderSwitch().props.value).toBe(false);
});

test('a refused permission offers Open Settings, and returning with permission clears it', async () => {
  const device = createMemoryReminders({ permission: 'undetermined', answer: 'denied' });
  const f = await mount(device);
  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', true); });
  await act(async () => { fireEvent.press(screen.getByTestId('a-reminders-primer-allow')); });
  expect(f.saves).toEqual([]);
  expect(reminderSwitch().props.value).toBe(false);
  expect(screen.getByTestId('a-reminders-denied')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByTestId('a-reminders-open-settings')); });
  expect(device.calls.at(-1)).toBe('openSettings');

  device.setPermission('granted');
  await act(async () => { for (const listener of f.appListeners) listener('active'); });
  expect(screen.queryByTestId('a-reminders-denied')).toBeNull();
  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', true); });
  expect(f.saves).toEqual([{ remindersEnabled: true }]); // already allowed: no primer, no second prompt
  expect(device.calls.filter(call => call === 'requestPermission')).toHaveLength(1);
  await f.result.unmount();
  expect(f.appListeners.size).toBe(0);
});

test('saved on while iPhone refuses notifications is shown honestly with the recovery path', async () => {
  await mount(createMemoryReminders({ permission: 'denied' }), true);
  expect(reminderSwitch().props.value).toBe(true);
  expect(screen.getByTestId('a-reminders-footnote').props.children).toMatch(/off in iPhone Settings/);
  expect(screen.getByTestId('a-reminders-open-settings')).toBeTruthy();
});

test('without a reminders port, or on an unsupported device, the row stays read-only', async () => {
  await mount(null, true);
  expect(screen.queryByLabelText('Workout reminders')).toBeNull();
  expect(screen.getByTestId('a-reminders')).toBeTruthy();
  expect(screen.getByText('On')).toBeTruthy();
  await cleanup();
  await mount(createMemoryReminders({ permission: 'unsupported' }));
  expect(screen.queryByLabelText('Workout reminders')).toBeNull();
  expect(screen.getByTestId('a-reminders-footnote').props.children).toBe("Reminders aren't available on this device.");
});
