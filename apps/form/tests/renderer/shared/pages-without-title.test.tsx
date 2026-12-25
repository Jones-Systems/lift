// A page with no title sends VoiceOver to its message, so it is never left on a button that is gone.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { WorkoutSession } from '../../../src/api/domain';
import { AdaptiveCoach, type AdaptiveCoachProps } from '../../../src/features/adaptive/AdaptiveCoach';
import { SessionDetailScreen, StatsScreen } from '../../../src/features/training/screens';

let moves: unknown[] = [];
beforeEach(() => {
  jest.useFakeTimers();
  moves = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation((node, type) => {
    const { props } = node as unknown as { props: { children: string } };
    moves.push([type, props.children]);
  });
});
afterEach(async () => { await cleanup(); jest.useRealTimers(); jest.restoreAllMocks(); });
const wait = () => act(async () => { jest.advanceTimersByTime(2000); });
const none = () => {};
const error = { status: 503, code: 'unavailable', message: 'Synthetic', effectUnknown: false };
const loading = { status: 'loading' as const }, failed = { status: 'error' as const, error };
const ready = <T,>(value: T) => ({ status: 'ready' as const, value, refreshing: false, refreshError: null });

test('a progress page that fails sends VoiceOver to the error, then to the title once it loads', async () => {
  const value = { completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [], includesActiveConfirmedSets: false };
  const page = (stats: object) => <StatsScreen appMode="basic" loadUnit="kg" active={null} exercises={{}} history={loading} stats={stats as never}
    onRefresh={none} onOpenHistory={none} onOpenSession={none} onStartWorkout={none} />;
  const view = await render(page(loading)); await wait();
  expect(moves).toEqual([]);
  await view.rerender(page(failed)); await wait();
  expect(moves).toEqual([['focus', expect.stringMatching(/\S/)]]);
  expect(screen.getByText((moves[0] as string[])[1]!)).toBeTruthy();
  await view.rerender(page(loading)); await wait();
  await view.rerender(page(ready(value))); await wait();
  expect(moves.slice(1)).toEqual([['focus', 'Look what adds up.']]);
});

test('a workout that fails to open sends VoiceOver to the error', async () => {
  const page = (session: object) => <SessionDetailScreen appMode="basic" loadUnit="kg" exercises={{}} backLabel="History" session={session as never}
    onBack={none} onResume={none} onRetry={none} />;
  const view = await render(page(loading)); await wait();
  await view.rerender(page(failed)); await wait();
  expect(moves).toHaveLength(1);
  const workout: WorkoutSession = { id: 'w', revision: 1, planId: 'plan', planRevision: 1, status: 'completed', occurrences: [], sets: [],
    planSnapshot: { name: 'Synthetic day', minutes: 30, items: [] }, startedAt: '2026-12-01T10:00:00Z', completedAt: '2026-12-01T11:00:00Z' };
  await view.rerender(page(ready(workout))); await wait();
  expect(moves.slice(1)).toEqual([['focus', 'Synthetic day']]);
});

const at = '2026-01-01T12:00:00.000Z';
const coach = { plan: { id: 'plan', revision: 4, name: 'Plan', minutes: 35, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'row', setTarget: 2, repMin: 6, repMax: 8, targetKg: 10 }] },
  appMode: 'basic', workoutState: 'idle', exercises: [], sessionGeneration: 'one', isCurrentSession: () => true, onUnauthenticated: none,
  account: { accountId: 'synthetic', profile: { revision: 2, goals: [] }, preferences: { revision: 3, equipment: [], loadUnit: 'kg' } },
  api: { captureAuthContext: () => ({ isCurrent: () => true }), request: () => new Promise(none) } } as unknown as AdaptiveCoachProps;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

test('Coach says it is checking when the answers are sent', async () => {
  await render(<AdaptiveCoach {...coach} />); await wait();
  await fireEvent.press(screen.getByRole('radio', { name: 'No symptoms' }));
  await press('Review answers'); await press('Confirm and check'); await wait();
  expect(moves.at(-1)).toEqual(['focus', 'Checking today’s options…']);
});

test('a safety stop puts VoiceOver on the instruction itself', async () => {
  await render(<AdaptiveCoach {...coach} />); await wait();
  await press('More symptoms');
  await fireEvent.press(screen.getByRole('radio', { name: 'Chest pain or pressure' })); await wait();
  expect(moves.at(-1)).toEqual(['focus', expect.stringMatching(/^Stop exercising\. .*emergency/)]);
});
