// Without a connection an open workout shows what the person entered, and its messages fit what they can press.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, screen, within } from '@testing-library/react-native';
import { openApp, press, savedSet, server, settle, tap } from '../support/trainingHome';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only', isAvailableAsync: async () => true,
  getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {},
}));
afterEach(async () => { await cleanup(); });

/** Changes leave the phone but do not arrive; pages can still be read. */
const offline = (route: string) => !route.startsWith('GET');
const step = async (id: string, name: string) => { await fireEvent.press(within(screen.getByTestId(id)).getByRole('button', { name })); await settle(); };

for (const [mode, row, one, two] of [
  ['basic', (n: number) => screen.getByTestId(`a-setlog-${n}`), 'Set 1 · 7 reps · 10 kg, Not confirmed', 'Set 2 · 9 reps · 10 kg, Waiting to save'],
  ['advanced', (n: number) => screen.getByLabelText(new RegExp(`^Set ${n}\\.`)), 'Set 1. Target 6–8 × 10 kg. Done 7 × 10 kg, Not confirmed', 'Set 2. Target 6–8 × 10 kg. Done 9 × 10 kg, Waiting to save'],
] as const) {
  test(`${mode}: a set whose change is not saved yet shows the changed numbers, and the next set starts from them`, async () => {
    const backend = server();
    backend.other({ sets: [savedSet(1), savedSet(2)] });
    await openApp(backend, mode); await press('Resume workout');
    backend.failing = offline;
    for (const [n, change] of [[1, 'Decrease Reps'], [2, 'Increase Reps']] as const) {
      await fireEvent.press(row(n)); await step('a-edit-set', change); await tap('a-set-save');
    }
    expect(screen.getByLabelText(one)).toBeTruthy();
    expect(screen.getByLabelText(two)).toBeTruthy();
    expect(within(screen.getByTestId('a-workout-reps')).getByText('9')).toBeTruthy();
  });
}

for (const [mode, row, waiting] of [
  ['basic', (n: number) => screen.getByTestId(`a-setlog-${n}`), 'Set 2 · 8 reps · 10 kg, Waiting to remove'],
  ['advanced', (n: number) => screen.getByLabelText(new RegExp(`^Set ${n}\\.`)), 'Set 2. Target 6–8 × 10 kg. Done 8 × 10 kg, Waiting to remove'],
] as const) {
  test(`${mode}: a removal that waits for an earlier change says that it is a removal`, async () => {
    const backend = server();
    backend.other({ sets: [savedSet(1), savedSet(2)] });
    await openApp(backend, mode); await press('Resume workout');
    backend.failing = offline;
    await fireEvent.press(row(1)); await step('a-edit-set', 'Decrease Reps'); await tap('a-set-save');
    await fireEvent.press(row(2)); await tap('a-set-remove'); await tap('a-set-remove-confirm');
    expect(screen.getByLabelText(waiting)).toBeTruthy();
    expect(screen.queryByText('Waiting to save')).toBeNull();
    backend.failing = () => false; await press('Try again, set 1');
    expect(backend.open.sets.map(set => set.status)).toEqual(['confirmed', 'voided']);
    expect(screen.queryByLabelText(waiting)).toBeNull();
  });
}

test('a finish without an answer names the button to press, and only calls numbers unlogged that the person still had to log', async () => {
  const backend = server();
  backend.other({ sets: [savedSet(1), savedSet(2), savedSet(3)] });
  await openApp(backend); await press('Resume workout');
  backend.failing = offline;
  await press('Finish'); await tap('a-finish-confirm');
  expect(within(screen.getByTestId('a-finish-sheet')).getByText(/Tap “Finish workout” again/)).toBeTruthy();
  expect(within(screen.getByTestId('a-finish-confirm')).getByText('Finish workout')).toBeTruthy();
  expect(screen.queryByText(/Not logged yet/, { includeHiddenElements: true })).toBeNull();
});

test('a finish without an answer still shows a set that was entered on top of the plan', async () => {
  const backend = server();
  backend.other({ sets: [savedSet(1), savedSet(2), savedSet(3)] });
  await openApp(backend); await press('Resume workout');
  await step('a-workout-reps', 'Decrease Reps');
  backend.failing = offline;
  await press('Finish'); await tap('a-finish-confirm');
  expect(screen.getByText('Not logged yet: 7 reps · 10 kg', { includeHiddenElements: true })).toBeTruthy();
});

test('a workout with one movement says so', async () => {
  await openApp(server()); await press('Resume workout');
  await press('See 1 movement');
  expect(screen.getByText('1 movement')).toBeTruthy();
});
