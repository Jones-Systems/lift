// Settings, history and progress say what changed on their own: errors, results, and rows that have to wait.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { WorkoutSession } from '../../../src/api/domain';
import type { SettingsSlotContext } from '../../../src/features/contract';
import { HistoryScreen, StatsScreen } from '../../../src/features/training/screens';
import { TC } from '../../../src/features/training/copy';
import { createMemoryReminders } from '../../../src/reminders/memory';
import { SettingsScreen } from '../../../src/settings/SettingsScreen';

const say = jest.fn<(text: string) => void>();
beforeEach(() => { say.mockClear(); jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(say); });
afterEach(async () => { await cleanup(); });
const spoken = () => say.mock.calls.map(([text]) => text);
const none = () => {};
const press = (id: string) => act(async () => { await fireEvent.press(screen.getByTestId(id)); });

const settings = { accountId: 'synthetic', policies: {},
  identity: { displayName: 'Synthetic', displayNameSource: 'formProfile', email: 'person@example.test', emailVerified: true, phoneNumber: null, signInMethods: ['emailPassword'] },
  capabilities: { revokeOtherSessions: { supported: true }, revokeAllSessions: { supported: true } } };

async function mount(over: Partial<Record<keyof SettingsSlotContext, unknown>> = {}) {
  const device = createMemoryReminders({ permission: 'granted' });
  const ctx = {
    account: { accountId: 'synthetic', appAccountToken: 'synthetic-token',
      onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
      profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null, trainingBackground: null, injuryHistory: '', goals: [] },
      preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
        coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: true } },
    appMode: 'basic', settings, capabilities: null, entitlements: null, resources: { api: { baseURL: 'https://form.renderer.invalid' } },
    savePreferences: () => new Promise(none), signOut: async () => ({ status: 'saved', value: null }),
    sessionAction: async () => ({ status: 'saved', value: null }), reload: async () => undefined,
    reminders: { permission: () => device.permission(), requestPermission: () => device.requestPermission(), openSettings: async () => undefined,
      loadChoice: async () => null, saveChoice: async () => undefined },
    ...over,
  } as unknown as SettingsSlotContext;
  await render(<SettingsScreen {...ctx} />);
  await act(async () => {});
}

test('Facebook and Phone have distinct sign-in labels in Settings', async () => {
  await mount({ settings: { ...settings, identity: { ...settings.identity, signInMethods: ['facebook', 'phone'] } } });
  expect(screen.getByText('Facebook')).toBeTruthy();
  expect(screen.getByText('Phone')).toBeTruthy();
});

test('while a change is being saved, the reminder rows say they have to wait', async () => {
  await mount();
  const times = () => screen.getByTestId('a-reminders-times').props;
  expect(times().accessibilityState?.disabled).toBeFalsy();
  expect(screen.getByLabelText('Workout reminders').props.accessibilityHint).toBeUndefined();
  await press('a-unit-load-lb');
  expect(times().accessibilityState.disabled).toBe(true);
  expect(screen.getByLabelText('Workout reminders').props.accessibilityHint).toBe('Not available until the last change is saved.');
  // The native switch dims when it is disabled, so it must stay enabled to look the same.
  expect(screen.getByLabelText('Workout reminders').props.disabled).toBeFalsy();
});

test('signing out other devices says when it is done', async () => {
  await mount();
  await press('a-revoke-others'); await press('a-signout-confirm');
  expect(screen.getByText('Signed out of your other devices.')).toBeTruthy();
  expect(spoken()).toContain('Signed out of your other devices.');
});

test('a sign-out that fails says so', async () => {
  await mount({ signOut: async () => ({ status: 'failed', error: { code: 'unavailable', message: 'Synthetic', status: 503, effectUnknown: false } }) });
  await press('a-sign-out'); await press('a-signout-confirm');
  expect(spoken()).toContain("You're still signed in. Check your connection and try again.");
});

test('sign-in details that fail to load say so', async () => {
  await mount({ settings: null, reload: async () => { throw new Error('Synthetic failure'); } });
  await act(async () => { await fireEvent.press(screen.getByText('Try again')); });
  expect(spoken()).toHaveLength(1);
});

test('body privacy that fails to load says so', async () => {
  await mount({ bodyPrivacy: { status: 'error', error: { code: 'unavailable', message: 'Body choices did not load.', status: 503 } } });
  await press('a-row-privacy');
  expect(spoken()).toEqual(['Body choices did not load.']);
});

const workout = (id: string): WorkoutSession => ({ id, revision: 1, planId: 'plan', planRevision: 1, status: 'completed',
  planSnapshot: { name: 'Synthetic day', minutes: 30, items: [] }, occurrences: [], sets: [],
  startedAt: '2026-12-01T10:00:00Z', completedAt: '2026-12-01T11:00:00Z' });
const pages = (count: number, nextBefore: string | null = 'next') => ({ status: 'ready' as const, refreshing: false, refreshError: null,
  value: { items: Array.from({ length: count }, (_, i) => workout(`w${i}`)), nextBefore } });
const history = (count: number, more: React.ComponentProps<typeof HistoryScreen>['more']) => <HistoryScreen appMode="basic" loadUnit="kg"
  pages={pages(count)} more={more} onBack={none} onOpen={none} onLoadMore={none} onRefresh={none} onStartWorkout={none} />;
const idle = { state: 'idle' as const, error: null }, loading = { state: 'loading' as const, error: null };

test('history says how many more workouts arrived, and nothing when it only refreshes', async () => {
  await render(history(2, idle));
  await screen.rerender(history(3, idle));
  expect(spoken()).toEqual([]);
  await screen.rerender(history(3, loading)); await screen.rerender(history(5, idle));
  expect(spoken()).toEqual(['2 more workouts loaded']);
  await screen.rerender(history(5, loading)); await screen.rerender(history(6, idle));
  expect(spoken()).toEqual(['2 more workouts loaded', '1 more workout loaded']);
});

test('history says when more workouts fail to load', async () => {
  await render(history(2, loading));
  await screen.rerender(history(2, { state: 'idle', error: { code: 'unavailable', message: 'Synthetic', status: 503 } as never }));
  expect(spoken()).toEqual([TC.getUnavailable]);
});

test('progress says when its numbers could not be updated', async () => {
  const value = { completedSessions: 1, confirmedSets: 2, repetitions: 10, volumeKg: 0, byExercise: [], includesActiveConfirmedSets: false };
  await render(<StatsScreen appMode="basic" loadUnit="kg" active={null} exercises={{}} history={pages(1)}
    stats={{ status: 'ready', value, refreshing: false, refreshError: { code: 'unavailable', message: 'Synthetic', status: 503 } } as never}
    onRefresh={none} onOpenHistory={none} onOpenSession={none} onStartWorkout={none} />);
  expect(spoken()).toEqual([TC.statsStale]);
});

test('the warning to get an injury checked is spoken when an answer brings it up', async () => {
  await mount(); await press('a-row-injury');
  await act(async () => { await fireEvent.press(screen.getByRole('checkbox', { name: 'Knee' })); });
  expect(spoken()).toEqual([]);
  await press('a-check-yes');
  expect(screen.getByTestId('a-injury-pause')).toBeTruthy();
  expect(spoken()).toEqual([expect.stringMatching(/^New, severe or worsening pain should be checked by a clinician.*your knee/)]);
});
