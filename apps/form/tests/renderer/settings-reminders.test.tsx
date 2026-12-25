import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Preferences } from '../../src/api/domain';
import type { SaveResult, SettingsSlotContext } from '../../src/features/contract';
import { createMemoryReminders, type MemoryReminders } from '../../src/reminders/memory';
import type { ReminderChoice } from '../../src/reminders/schedule';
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
  const choices: ReminderChoice[] = [];
  const base = account(remindersEnabled);
  const ctx = { account: base, appMode: 'basic', settings: null, capabilities: null, entitlements: null,
    resources: { api: { baseURL: 'http://127.0.0.1:9' } } as SettingsSlotContext['resources'],
    async savePreferences(changes) {
      saves.push(changes);
      return { status: 'saved', value: { ...base.preferences, ...changes, revision: base.preferences.revision + 1 } };
    },
    async saveProfile() { throw new Error('not used'); },
    async signOut(): Promise<SaveResult<null>> { return { status: 'saved', value: null }; },
    openAccess() {}, openPlans() {}, openAccount() {}, close() {}, async reload() {},
    ...(device ? { reminders: { permission: () => device.permission(), requestPermission: () => device.requestPermission(),
      openSettings: () => device.openSettings(), loadChoice: async () => choices.at(-1) ?? null,
      saveChoice: async (_accountId: string, choice: ReminderChoice) => { choices.push(choice); } } } : {}),
  } satisfies SettingsSlotContext;
  const result = await render(<SettingsScreen {...ctx} />);
  await act(async () => {});
  return { saves, choices, appListeners, result };
}

const reminderSwitch = () => screen.getByLabelText('Workout reminders');

afterEach(async () => { await cleanup(); });

test('reminders are off by default; turning on shows days and time, then asks iPhone, then saves', async () => {
  const device = createMemoryReminders({ permission: 'undetermined', answer: 'granted' });
  const f = await mount(device);
  const prompts = () => device.calls.filter(call => call === 'requestPermission').length;
  expect(prompts()).toBe(0); // no system prompt when Settings opens
  expect(screen.queryByTestId('a-reminders-times')).toBeNull();
  expect(reminderSwitch().props.value).toBe(false);

  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', true); });
  expect(screen.getByText('Get workout reminders?')).toBeTruthy();
  expect(prompts()).toBe(0);
  await act(async () => { fireEvent.press(screen.getByTestId('a-reminders-later')); });
  expect(screen.queryByText('Get workout reminders?')).toBeNull();
  expect(f.saves).toEqual([]);

  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', true); });
  await act(async () => { fireEvent.press(screen.getByTestId('a-reminders-confirm')); });
  expect(prompts()).toBe(1);
  expect(f.saves).toEqual([{ remindersEnabled: true }]);
  expect(reminderSwitch().props.value).toBe(true);
  expect(screen.getByText('Mon, Wed and Fri at 6:00 PM')).toBeTruthy();

  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', false); });
  expect(f.saves.at(-1)).toEqual({ remindersEnabled: false });
  expect(screen.queryByTestId('a-reminders-times')).toBeNull();
  expect(reminderSwitch().props.value).toBe(false);
});

test('a refused permission offers Open Settings, and returning with permission clears it', async () => {
  const device = createMemoryReminders({ permission: 'undetermined', answer: 'denied' });
  const f = await mount(device);
  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', true); });
  await act(async () => { fireEvent.press(screen.getByTestId('a-reminders-confirm')); });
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
  expect(screen.getByText(/Notifications for Form are turned off/)).toBeTruthy();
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
  expect(screen.getByTestId('a-reminders-footnote').props.children).toBe("Reminders aren't available in this version of Form. You may need to update the app.");
});

test('days and time can be picked before turning on and edited later', async () => {
  const f = await mount(createMemoryReminders({ permission: 'undetermined', answer: 'granted' }));
  const press = (id: string) => act(async () => { fireEvent.press(screen.getByTestId(id)); });
  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', true); });
  for (const day of [1, 3, 5]) await press(`a-reminders-day-${day}`);
  expect(screen.getByText('Pick at least one day.')).toBeTruthy();
  await press('a-reminders-confirm');
  expect(f.choices).toEqual([]);
  await press('a-reminders-day-6');
  await act(async () => { fireEvent.press(screen.getByLabelText('Decrease Time')); });
  await press('a-reminders-confirm');
  expect(f.choices).toEqual([{ weekdays: [6], hour: 17, minute: 45 }]);
  expect(screen.getByText('Sat at 5:45 PM')).toBeTruthy();

  await press('a-reminders-times');
  await press('a-reminders-day-7');
  await press('a-reminders-close'); // an abandoned edit is dropped
  await press('a-reminders-times');
  await press('a-reminders-day-2');
  await act(async () => { fireEvent.press(screen.getByLabelText('Increase Time')); });
  await press('a-reminders-confirm');
  expect(f.choices.at(-1)).toEqual({ weekdays: [2, 6], hour: 18, minute: 0 });
  expect(screen.getByText('Tue and Sat at 6:00 PM')).toBeTruthy();
  expect(f.saves).toEqual([{ remindersEnabled: true }]);
});

test('taking away the last reminder day is spoken, because it blocks the button', async () => {
  await mount(createMemoryReminders({ permission: 'undetermined', answer: 'granted' }));
  const say = jest.mocked(AccessibilityInfo.announceForAccessibility);
  say.mockClear();
  await act(async () => { fireEvent(reminderSwitch(), 'valueChange', true); });
  expect(say).not.toHaveBeenCalledWith('Pick at least one day.');
  for (let day = 1; day <= 7; day++) {
    const chip = screen.getByTestId(`a-reminders-day-${day}`);
    if (chip.props.accessibilityState.checked) await act(async () => { fireEvent.press(chip); });
  }
  expect(screen.getByText('Pick at least one day.')).toBeTruthy();
  expect(say).toHaveBeenCalledWith('Pick at least one day.');
});
