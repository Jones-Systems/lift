// Another phone changes the same sets while this one has no signal. What was not saved is said for each set, by its movement and
// number, and the totals follow.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AppState } from 'react-native';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react-native';
import { TC } from '../../../src/features/training/copy';
import { openApp, press, savedSet, server, settle, tap } from '../support/trainingHome';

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
// These notices are read on the open workout. An inactive app keeps the edits for review instead.
const initialState = AppState.currentState;
beforeEach(() => { AppState.currentState = 'active'; });
afterEach(async () => { AppState.currentState = initialState; await cleanup(); mockDevice.clear(); });

/** Two movements with one set each: set 1 of either has the same number. */
function twoMovements() {
  const backend = server(), { occurrences: [first], planSnapshot } = backend.open, target = { ...first!.target, id: 'item-2' };
  backend.other({ planSnapshot: { ...planSnapshot, items: [...planSnapshot.items, target] },
    occurrences: [first!, { ...first!, id: 'occ-2', itemId: 'item-2', position: 1, target }], sets: [savedSet(1), savedSet(1, { id: 'other-1', occurrenceId: 'occ-2' })] });
  return backend;
}
const secondMovement = async () => {
  await tap('a-all-movements');
  await fireEvent.press(screen.getByRole('button', { name: 'Dumbbell row, 1 of 3 sets done', selected: false }));
  await settle();
};
/** One rep fewer for set 1 of the movement on the screen. */
const editFirst = async () => {
  await tap('a-setlog-1'); await act(async () => { fireEvent.press(screen.getAllByRole('button', { name: 'Decrease Reps' })[1]!); }); await tap('a-set-save');
};

test('every change that another phone overtook is named', async () => {
  const backend = twoMovements(); await openApp(backend); await press('Resume workout');
  backend.failing = () => true; await editFirst(); await secondMovement(); await editFirst(); backend.failing = () => false;
  backend.other({ sets: backend.open.sets.map(set => ({ ...set, reps: 5, revision: 2 })) });
  await fireEvent.press(screen.getAllByRole('button', { name: 'Try again' })[0]!); await settle();
  expect(screen.getByText('Movement 1, set 1 changed on another device. Check it and try again. Movement 2, set 1 changed on another device. Check it and try again.')).toBeTruthy();
  expect(backend.open.sets.map(set => set.reps)).toEqual([5, 5]);
  await editFirst(); expect(screen.queryByText(/changed on another device/)).toBeNull(); // read, and made again on that version
  expect(backend.open.sets.map(set => set.reps)).toEqual([5, 4]);
});

test('a set without an answer is named by its movement, also over another one and in the Finish sheet', async () => {
  const backend = twoMovements(); await openApp(backend); await press('Resume workout');
  backend.failing = () => true; await press(TC.confirm); await secondMovement();
  const text = 'Movement 1, set 2 may not have saved. Try again. It won’t be counted twice.';
  expect(screen.getByText(text)).toBeTruthy();
  await press('Finish'); expect(within(screen.getByTestId('a-finish-sheet')).getByText(text)).toBeTruthy();
});

test('the totals follow what another phone changed, although this phone saved nothing', async () => {
  const backend = server(); await openApp(backend, 'advanced'); await press('Resume workout'); expect(screen.getByText('Best confirmed: 10 kg')).toBeTruthy();
  backend.other({ sets: [savedSet(1, { weightKg: 12, revision: 2 })] });
  await fireEvent.press(screen.getByRole('button', { name: /^Set 1\./ })); await settle();
  await act(async () => { fireEvent.press(screen.getAllByRole('button', { name: 'Decrease Reps' })[1]!); }); await tap('a-set-save');
  expect(screen.getByText('Set 1 changed on another device. Check it and try again.')).toBeTruthy();
  expect(screen.getByText('Best confirmed: 12 kg')).toBeTruthy();
});
