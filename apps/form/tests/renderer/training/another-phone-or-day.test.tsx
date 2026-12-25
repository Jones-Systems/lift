// A workout and the pages around it while the world moves on: another day, a second unfinished workout, another phone.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, screen } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';
import { openApp, press, savedSet, server, settle, tab, tap, workout } from '../support/trainingHome';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only', isAvailableAsync: async () => true,
  getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {},
}));
afterEach(async () => { await cleanup(); jest.useRealTimers(); jest.restoreAllMocks(); });

const ELSEWHERE = 'Morning session was finished on another device.';
const offline = (route: string) => !route.startsWith('GET');
const older = () => server([workout('older', 'Older session', { sets: [], startedAt: '2026-01-01T12:00:00.000Z' })]);

test('Today and Workout do not keep yesterday’s date, or the time in another time zone, when the app returns to the front', async () => {
  jest.useFakeTimers({ now: Date.parse('2026-01-02T22:00:00.000Z'), doNotFake: ['setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance'] });
  let timeZone = 'UTC';
  for (const name of ['toLocaleDateString', 'toLocaleTimeString'] as const) {
    const real = Date.prototype[name];
    jest.spyOn(Date.prototype, name).mockImplementation(function (this: Date, locales?: unknown, options?: object) {
      return real.call(this, locales as string, { timeZone, ...options });
    });
  }
  const listeners: ((state: AppStateStatus) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.push(listener as (state: AppStateStatus) => void); return { remove() {} } as ReturnType<typeof AppState.addEventListener>;
  });
  const back = async () => { await act(async () => listeners.forEach(listener => listener('active'))); await settle(); };
  await openApp(server());
  expect(screen.getByText('Fri, Jan 2')).toBeTruthy();
  expect(screen.getByText('In progress · started 12:00 PM')).toBeTruthy();
  timeZone = 'America/Detroit'; await back();
  expect(screen.getByText('In progress · started 7:00 AM')).toBeTruthy();
  jest.setSystemTime(Date.parse('2026-01-03T12:00:00.000Z')); await back();
  expect(screen.getByText('Sat, Jan 3')).toBeTruthy();
  expect(screen.getByText('In progress · started Fri, Jan 2, 7:00 AM')).toBeTruthy();
  // Left open in front of the person, too.
  await tab('Workout'); jest.setSystemTime(Date.parse('2026-01-02T13:00:00.000Z'));
  await act(async () => { await jest.advanceTimersByTimeAsync(60_000); });
  expect(screen.getByText('In progress · started 7:00 AM')).toBeTruthy();
});

test('Resume workout opens the workout it stands under, not the one opened before', async () => {
  const backend = older();
  await openApp(backend); await press('Resume workout');
  await tab('Progress'); await press(/^Older session/); await press('Resume workout');
  expect(screen.getByTestId('screen-workout')).toBeTruthy();
  expect(screen.getByText('Older session')).toBeTruthy();
  await press('Confirm set'); await tab('Progress'); await tap('a-back');
  expect(screen.getByRole('button', { name: /^Older session.* 1 set/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^Morning session.* 1 set/ })).toBeTruthy();
});

test('a workout with something unsaved stays open, and the other one says why it does not', async () => {
  const backend = older();
  await openApp(backend); await press('Resume workout');
  backend.failing = offline; await press('Confirm set');
  await tab('Progress'); await press(/^Older session/); await press('Resume workout');
  expect(screen.queryByTestId('screen-workout')).toBeNull();
  expect(screen.getByText('Another workout still has something to save. Go to Workout and save it first.')).toBeTruthy();
  await tab('Workout');
  expect(screen.getByLabelText('Set 2 · 8 reps · 10 kg, Not confirmed')).toBeTruthy();
  backend.failing = () => false; await press('Try again, set 2');
  await tab('Progress'); await press('Resume workout');
  expect(screen.getByTestId('screen-workout')).toBeTruthy();
  expect(screen.getByText('Older session')).toBeTruthy();
});

test('a workout that another phone finished is closed as soon as this one knows, without leaving the page the person is on', async () => {
  const backend = server();
  await openApp(backend); await press('Resume workout');
  backend.other({ status: 'completed', completedAt: '2026-01-02T12:30:00.000Z', sets: [savedSet(1), savedSet(2)] });
  await tab('Today');
  expect(screen.getByTestId('screen-today')).toBeTruthy();
  expect(screen.getByText(ELSEWHERE)).toBeTruthy();
  await press('Start');
  expect(screen.queryByTestId('screen-workout')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Confirm set' })).toBeNull();
});

test('that it was finished on another device is said once, and not again on the next tab', async () => {
  const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility'); said.mockClear(); // React Native's own mock keeps the calls of earlier tests
  const backend = server();
  await openApp(backend); await press('Resume workout');
  backend.other({ status: 'completed', completedAt: '2026-01-02T12:30:00.000Z' });
  await tab('Progress');
  expect(screen.getByText(ELSEWHERE)).toBeTruthy();
  expect(said.mock.calls.filter(([text]) => text === ELSEWHERE)).toHaveLength(1);
  await tab('Today');
  expect(screen.queryByText(ELSEWHERE)).toBeNull();
});

test('it is not said about a workout that this phone finished', async () => {
  const backend = server();
  await openApp(backend); await press('Resume workout');
  const release = backend.hold('POST /v1/workout-sessions/open/complete');
  await tap('a-workout-finish'); await tap('a-finish-confirm');
  await tab('Today'); release(); await settle();
  expect(backend.open.status).toBe('completed');
  expect(screen.queryByText('In progress · started 12:00 PM')).toBeNull();
  expect(screen.queryByText(ELSEWHERE)).toBeNull();
});

test('sets that another phone added are in the open workout as soon as this one has read them', async () => {
  const backend = server();
  await openApp(backend); await press('Resume workout');
  backend.other({ sets: [savedSet(1), savedSet(2, { reps: 6 })] });
  await tab('Today');
  expect(screen.getByText('2 sets logged')).toBeTruthy();
  await press('Resume workout');
  expect(screen.getByLabelText('Set 2 · 6 reps · 10 kg, Saved')).toBeTruthy();
  expect(screen.getByText('Set 3 of 3')).toBeTruthy();
});
