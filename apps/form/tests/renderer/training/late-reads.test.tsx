// Answers that arrive late, or not at all: the pages around a workout never go back to numbers the app already knows are old.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, screen } from '@testing-library/react-native';
import { TC } from '../../../src/features/training/copy';
import { openApp, press, savedSet, server, settle, tab, tap } from '../support/trainingHome';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
const mockDevice = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
  isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => mockDevice.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { mockDevice.delete(key); },
}));
afterEach(async () => { await cleanup(); mockDevice.clear(); jest.useRealTimers(); });

test('totals read before a set was saved do not replace the newer ones', async () => {
  const backend = server(), late = backend.hold('GET /v1/stats');
  await openApp(backend);
  await press('Resume workout'); await press(TC.confirm); await tab('Progress');
  expect(screen.getByLabelText('4 confirmed sets')).toBeTruthy();
  late(); await settle();
  expect(screen.getByLabelText('4 confirmed sets')).toBeTruthy();
});

test('the page of a finished workout does not turn into another workout opened just before', async () => {
  const backend = server(), late = backend.hold('GET /v1/workout-sessions/done');
  await openApp(backend); await tab('Progress'); await press(/^Evening session/);
  // Meanwhile the open workout was finished on another phone, and this one finds out when it is resumed.
  await tab('Today'); backend.other({ status: 'completed', completedAt: '2026-01-02T12:30:00.000Z' });
  await press('Resume workout');
  expect(screen.getByTestId('a-session-title').props.children).toBe('Morning session');
  late(); await settle();
  expect(screen.getByTestId('a-session-title').props.children).toBe('Morning session');
});

test('the page of the open workout shows a set that was saved while the page was loading', async () => {
  const backend = server();
  await openApp(backend); await press('Resume workout');
  const saved = backend.hold('POST /v1/workout-sessions/open/sets'), loading = backend.hold('GET /v1/workout-sessions/open');
  backend.other({ sets: [savedSet(1, { reps: 7, revision: 2 })] });
  await tab('Progress'); await press(/^Morning session/); // read before the set
  await tab('Workout'); await press(TC.confirm); await tab('Progress');
  saved(); await settle(); loading(); await settle();
  expect(screen.getByText('2 sets logged')).toBeTruthy();
});

test('what this phone saved is shown everywhere, also when nothing can be read afterwards', async () => {
  const backend = server();
  await openApp(backend); await press('Resume workout'); backend.failing = route => route.startsWith('GET');
  await press(TC.confirm); await tab('Progress');
  expect(screen.getByRole('button', { name: /^Morning session.* 2 sets/ })).toBeTruthy();
  await tab('Workout'); await press('Finish'); await tap('a-finish-confirm');
  expect(screen.getByText('Completed')).toBeTruthy(); expect(screen.getByText('2 sets logged')).toBeTruthy();
  await tab('Today'); expect(screen.queryByRole('button', { name: 'Resume workout' })).toBeNull();
});

test('History edits a finished set once, refreshes volume and can undo against the saved revision', async () => {
  const backend = server(), saved = backend.hold('PATCH /v1/workout-sessions/done/sets/set-1');
  await openApp(backend, 'advanced'); await tab('Progress'); await tap('a-history-all'); await tap('a-history-done');
  await press(/^Set 1\. Target/); await press('Increase Reps'); await press('Increase Weight, kg'); await tap('a-set-save');
  expect(screen.getByText(/Saving set 1/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Set 2\. Target/ })).toBeNull();
  saved(); await settle();
  expect(screen.getByRole('button', { name: /^Set 1\. Target .*Done 9 × 10.5 kg/ })).toBeTruthy();
  expect(screen.getByText('174.5 kg volume')).toBeTruthy();
  await tap('a-back'); await tap('a-back');
  expect(screen.getByText('254.5 kg total volume')).toBeTruthy();
  await tap('a-history-done'); await press('Undo');
  expect(screen.getByText('160 kg volume')).toBeTruthy();
  await tap('a-back');
  expect(screen.getByText('240 kg total volume')).toBeTruthy();
  expect(backend.writes).toBe(2);
});

test('a finished set can be kept before the irreversible removal, even across tabs', async () => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'Date', 'performance'] });
  const backend = server();
  const remove = async () => { await press(/^Set 1 ·/); await tap('a-set-remove'); await tap('a-set-remove-confirm'); };
  const later = async () => { await act(async () => { jest.advanceTimersByTime(10_000); }); await settle(); };
  await openApp(backend); await tab('Progress'); await tap('a-history-done');
  await remove(); await tab('Today'); await press('Undo'); await later();
  expect(backend.writes).toBe(0);
  await tab('Progress'); await remove(); await later();
  expect(screen.getByText('1 set logged')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Set 1 ·/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  await tap('a-back'); expect(screen.getByLabelText('2 confirmed sets')).toBeTruthy();
  expect(backend.writes).toBe(1);
});

test('a lost correction reply can be retried without a second change, even after leaving History', async () => {
  const backend = server(); backend.losing = true;
  await openApp(backend); await tab('Progress'); await tap('a-history-done');
  await press(/^Set 2 ·/); await press('Decrease Reps'); await tap('a-set-save');
  expect(screen.getByText(/couldn’t confirm/)).toBeTruthy();
  await tap('a-back'); backend.losing = false; await tap('a-correction-retry');
  await tap('a-history-done');
  expect(screen.getByRole('button', { name: /^Set 2 · 7 reps/ })).toBeTruthy();
  await press('Undo');
  expect(screen.getByRole('button', { name: /^Set 2 · 8 reps/ })).toBeTruthy();
  expect(backend.writes).toBe(3);
});

test('another phone wins a revision conflict and retry reads the workout without replaying the edit', async () => {
  const backend = server();
  backend.other({ status: 'completed', completedAt: '2026-01-02T12:30:00.000Z' });
  await openApp(backend); await tab('Progress'); await tap('a-history-open');
  await press(/^Set 1 ·/); await press('Increase Reps');
  backend.other({ sets: [savedSet(1, { reps: 5, revision: 2 })] });
  backend.failing = route => route === 'GET /v1/workout-sessions/open';
  await tap('a-set-save');
  expect(screen.getByText(/another device/)).toBeTruthy();
  backend.failing = () => false; await tap('a-correction-retry');
  expect(screen.getByRole('button', { name: /^Set 1 · 5 reps/ })).toBeTruthy();
  expect(screen.getByText(/another device/)).toBeTruthy();
  expect(backend.writes).toBe(1);
});

test('the removal window never writes under a later sign-in', async () => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'Date', 'performance'] });
  const backend = server(), app = await openApp(backend);
  await tab('Progress'); await tap('a-history-done');
  await press(/^Set 1 ·/); await tap('a-set-remove'); await tap('a-set-remove-confirm');
  app.signOut();
  await act(async () => { jest.advanceTimersByTime(10_000); }); await settle();
  expect(backend.writes).toBe(0);
});

test('a refused correction leaves the saved set intact and can be cancelled', async () => {
  const backend = server(), send = backend.fetcher;
  backend.fetcher = async (url, init) => init?.method === 'PATCH'
    ? new Response(JSON.stringify({ error: { code: 'invalid_set', message: 'Refused' } }), { status: 422 })
    : send(url, init);
  await openApp(backend); await tab('Progress'); await tap('a-history-done');
  await press(/^Set 1 ·/); await press('Increase Reps'); await tap('a-set-save');
  expect(screen.getByText(/couldn’t save the change/)).toBeTruthy();
  expect(screen.getByTestId('a-correction-retry')).toBeTruthy();
  await press('Cancel change');
  expect(screen.getByRole('button', { name: /^Set 1 · 8 reps/ })).toBeTruthy();
  expect(screen.queryByTestId('a-correction-retry')).toBeNull();
});
