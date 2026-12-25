// Answers that arrive late, or not at all: the pages around a workout never go back to numbers the app already knows are old.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, screen } from '@testing-library/react-native';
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
afterEach(async () => { await cleanup(); mockDevice.clear(); });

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
