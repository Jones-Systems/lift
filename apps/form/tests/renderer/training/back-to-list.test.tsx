// A workout opened from a page covers that page. Going back uncovers it as it was, so a long list is still at the same place.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, screen } from '@testing-library/react-native';
import { openApp, savedSet, server, tab, tap } from '../support/trainingHome';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only', isAvailableAsync: async () => true,
  getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {},
}));
/** Rows made from nothing, which is what puts a list back at its top, and rows drawn at all. */
const mockRows = { made: 0, drawn: 0 };
jest.mock('../../../src/features/training/parts', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  const parts = jest.requireActual<typeof import('../../../src/features/training/parts')>('../../../src/features/training/parts');
  return { ...parts, SessionRow: (row: Parameters<typeof parts.SessionRow>[0]) => {
    mockRows.drawn++; useEffect(() => { mockRows.made++; }, []);
    return parts.SessionRow(row);
  } };
});
afterEach(async () => { await cleanup(); });

test('going back from an old workout finds the history as it was left, with what the workout page read', async () => {
  const backend = server();
  await openApp(backend); await tab('Progress'); await tap('a-history-all');
  expect(screen.getByLabelText(/^Morning session, .*1 set/)).toBeTruthy();
  Object.assign(mockRows, { made: 0, drawn: 0 });
  // Another phone has added sets, and this one reads them on the workout's page.
  backend.other({ sets: [savedSet(1), savedSet(2), savedSet(3)] }); await tap('a-history-open');
  // Neither a finger nor VoiceOver reaches the history under the workout, and nothing in it is drawn.
  expect(screen.getByTestId('a-session-title')).toBeTruthy();
  expect(screen.queryByTestId('screen-history')).toBeNull();
  expect(mockRows).toEqual({ made: 0, drawn: 0 });
  await tap('a-back');
  expect(screen.queryByTestId('screen-session', { includeHiddenElements: true })).toBeNull();
  expect(screen.getByLabelText(/^Morning session, .*3 sets/)).toBeTruthy();
  expect(mockRows.made).toBe(0);
});

test('a page left for another tab does not stay under a workout', async () => {
  await openApp(server()); await tab('Progress'); await tap('a-history-all'); await tap('a-history-done');
  expect(screen.getByTestId('screen-history', { includeHiddenElements: true })).toBeTruthy();
  await tab('Today');
  expect(screen.queryByTestId('screen-history', { includeHiddenElements: true })).toBeNull();
  await tab('Progress');
  expect(screen.getByTestId('a-session-title')).toBeTruthy();
  await tap('a-back');
  expect(screen.getByTestId('a-history-done')).toBeTruthy();
});

test('Progress is not kept, because a workout’s page can add a form check to it', async () => {
  const backend = server(), reads: string[] = [];
  backend.failing = route => { reads.push(route); return false; };
  await openApp(backend); await tab('Progress'); await tap('a-history-done'); reads.length = 0;
  await tap('a-back');
  expect(screen.getByTestId('screen-stats')).toBeTruthy();
  expect(reads).toContain('GET /v1/movement-assessments/capabilities');
});
