// A workout opened from a page covers that page. Going back uncovers it as it was, so a long list is still at the same place.
// The history is also kept while the person is on another tab, with every page they loaded.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, screen } from '@testing-library/react-native';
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

const finished = (id: string) => workout(id, `Workout ${id}`, { status: 'completed', completedAt: '2026-01-02T12:30:00.000Z' });
const many = (name: string, count: number) => Array.from({ length: count }, (_, i) => finished(`${name}-${i}`));
const rows = () => screen.getAllByTestId(/^a-history-(open|done|old-\d+|new-\d+)$/).map(row => String(row.props.testID).replace('a-history-', ''));
/** Two of the three pages are loaded. */
async function longHistory(adaptiveCoach = false) {
  const backend = server(many('old', 58));
  await openApp(backend, 'basic', adaptiveCoach); await tab('Progress'); await tap('a-history-all'); await tap('a-history-more');
  expect(rows()).toHaveLength(40);
  mockRows.made = 0;
  return backend;
}

test.each(['Today', 'Workout', 'Coach', 'Progress'])('the history keeps its place and its pages when the person goes to %s and back', async name => {
  await longHistory(); const before = rows();
  await tab(name);
  if (name !== 'Progress') expect(screen.queryByTestId('screen-history')).toBeNull();
  await tab('Progress');
  expect(rows()).toEqual(before);
  expect(mockRows.made).toBe(0);
  await tap('a-history-more');
  expect(rows()).toHaveLength(60);
  expect(screen.getByTestId('a-history-end')).toBeTruthy();
});

test('it also keeps them behind an open workout and behind the check-in', async () => {
  await longHistory(true); await tab('Today'); await press('Resume workout');
  expect(screen.getByTestId('screen-workout')).toBeTruthy();
  expect(screen.queryByTestId('screen-history')).toBeNull();
  await tab('Coach');
  expect(screen.getByTestId('screen-coach')).toBeTruthy();
  expect(screen.queryByTestId('screen-history')).toBeNull();
  await tab('Progress');
  expect(rows()).toHaveLength(40);
  expect(mockRows.made).toBe(0);
});

test('a workout started on another phone meanwhile is on top, and the older pages stay', async () => {
  const backend = await longHistory(), before = rows();
  await tab('Today'); backend.add(finished('new-0')); await tab('Progress');
  expect(rows()).toEqual(['new-0', ...before]);
  expect(mockRows.made).toBe(1);
});

test('after more new workouts than one page holds, the history starts again instead of leaving some out', async () => {
  const backend = await longHistory(), added = many('new', 25);
  await tab('Today'); backend.add(...added); await tab('Progress');
  expect(rows()).toHaveLength(20);
  await tap('a-history-more');
  expect(rows()).toEqual([...added, ...many('old', 13)].map(({ id }) => id).toSpliced(25, 0, 'open', 'done'));
});

test('a page that was still loading when the person left is there when they come back', async () => {
  const backend = await longHistory(), release = backend.hold('GET /v1/history');
  await tap('a-history-more'); await tab('Today'); release(); await settle(); await tab('Progress');
  expect(rows()).toHaveLength(60);
});

test('a workout left for another tab still has the history under it, until the person leaves the history', async () => {
  await openApp(server()); await tab('Progress'); await tap('a-history-all'); await tap('a-history-done');
  mockRows.made = 0;
  await tab('Today');
  expect(screen.queryByTestId('screen-history')).toBeNull();
  await tab('Progress');
  expect(screen.getByTestId('a-session-title')).toBeTruthy();
  await tap('a-back');
  expect(screen.getByTestId('a-history-done')).toBeTruthy();
  expect(mockRows.made).toBe(0);
  await tap('a-back'); await tab('Today');
  expect(screen.queryByTestId('screen-history', { includeHiddenElements: true })).toBeNull();
});

test('Progress is not kept, because a workout’s page can add a form check to it', async () => {
  const backend = server(), reads: string[] = [];
  backend.failing = route => { reads.push(route); return false; };
  await openApp(backend); await tab('Progress'); await tap('a-history-done'); reads.length = 0;
  await tap('a-back');
  expect(screen.getByTestId('screen-stats')).toBeTruthy();
  expect(reads).toContain('GET /v1/movement-assessments/capabilities');
});
