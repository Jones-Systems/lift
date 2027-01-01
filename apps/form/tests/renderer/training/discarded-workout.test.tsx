// Another device can discard a workout nothing was saved in. What was entered here stays in sight until the person decides, nothing
// keeps asking, and another workout can start.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { cleanup, screen } from '@testing-library/react-native';
import { TC } from '../../../src/features/training/copy';
import { openApp, press, server, tab, tap } from '../support/trainingHome';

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
let backend: ReturnType<typeof server>;
beforeEach(() => { backend = server(); Object.assign(backend.open, { sets: [] }); });
afterEach(async () => { await cleanup(); mockDevice.clear(); });

const stored = () => [...mockDevice.keys()].filter(key => /pending-sets\.v1/.test(key));
const KEPT = 'Not saved, but kept on this phone: 1 set';
const canStart = () => { expect(screen.queryByText(/Resume/)).toBeNull(); expect(screen.getByRole('button', { name: /^Start/ })).toBeTruthy(); };

test('the next set says so, is kept, and the person can start again', async () => {
  await openApp(backend); await press('Resume workout');
  const retries = () => screen.queryAllByRole('button', { name: /^Try again/ }).length, before = retries(); // the cues have one here
  backend.discard(); await press(TC.confirm);
  expect(screen.getByText(TC.discardedHere)).toBeTruthy();
  expect(screen.getByText(`${KEPT} from Morning session.`)).toBeTruthy();
  expect(screen.queryByText(/not_found/)).toBeNull();
  expect(screen.queryByRole('button', { name: TC.confirm })).toBeNull();
  await tap('a-kept-open');
  expect(screen.getByText('Yours: 8 reps · 10 kg')).toBeTruthy();
  expect(retries()).toBe(before);
  expect(backend.writes).toBe(1);
  await press(/^Discard, /); await tap('a-kept-discard');
  await press(TC.closeWorkout);
  await tab('Today'); canStart();
  expect(screen.queryByText(new RegExp(KEPT))).toBeNull(); expect(stored()).toEqual([]);
});

test('left undecided, it stays in sight on the other pages without blocking a start', async () => {
  await openApp(backend); await press('Resume workout');
  backend.discard(); await press(TC.confirm);
  await press(TC.closeWorkout); await press('Leave anyway');
  await tab('Today'); canStart();
  expect(screen.getByText(new RegExp(`Morning session: .*discarded on another device.*${KEPT}`))).toBeTruthy();
  expect(stored()).toHaveLength(1); expect(backend.writes).toBe(1);
});

test('a set that got no answer first is not asked about for ever', async () => {
  await openApp(backend); await press('Resume workout');
  backend.failing = () => true; await press(TC.confirm); backend.failing = () => false;
  backend.discard(); await press('Check what saved');
  expect(screen.getByText(TC.discardedHere)).toBeTruthy();
  expect(screen.queryByText(/may not have saved/)).toBeNull();
  expect(screen.getByText(`${KEPT} from Morning session.`)).toBeTruthy();
});

test('finishing it says so too', async () => {
  await openApp(backend); await press('Resume workout');
  await press('Finish');
  backend.discard(); await tap('a-finish-confirm');
  expect(screen.getByText(TC.discardedHere)).toBeTruthy();
  await press(TC.closeWorkout); await tab('Today'); canStart();
});

test.each(['other workouts', 'no other workout'])('after a restart, sets that never left the phone are shown with %s', async others => {
  if (others === 'no other workout') backend = server([], false);
  Object.assign(backend.open, { sets: [] });
  await openApp(backend); await press('Resume workout');
  backend.failing = () => true; await press(TC.confirm); backend.failing = () => false;
  backend.discard(); await openApp(backend);
  canStart();
  expect(screen.getByText(TC.discardedKept('8 reps · 10 kg'))).toBeTruthy();
  await tap('a-orphan-open'); await tap('a-orphan-discard');
  expect(screen.queryByText(/kept on this phone/)).toBeNull(); expect(stored()).toEqual([]);
});

test('resuming one that was discarded meanwhile says so and offers a start', async () => {
  await openApp(backend); backend.discard(); await press('Resume workout');
  expect(screen.getByText(TC.discardedElsewhere('Morning session'))).toBeTruthy(); canStart();
});
