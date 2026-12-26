// The history of someone who has trained for a long time: more pages must not mean more work for the rows already there.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, screen } from '@testing-library/react-native';
import { openApp, server, tab, tap, workout } from '../support/trainingHome';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only', isAvailableAsync: async () => true,
  getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {},
}));
const mockDrawn: string[] = [];
jest.mock('../../../src/features/training/parts', () => {
  const parts = jest.requireActual<typeof import('../../../src/features/training/parts')>('../../../src/features/training/parts');
  return { ...parts, SessionRow: (row: Parameters<typeof parts.SessionRow>[0]) => { mockDrawn.push(row.session.id); return parts.SessionRow(row); } };
});
afterEach(async () => { await cleanup(); });

test('each further page draws its own rows, not all the rows above it again', async () => {
  const older = Array.from({ length: 78 }, (_, i) => workout(`old-${i}`, `Workout ${i}`, { status: 'completed', completedAt: '2026-01-02T12:30:00.000Z' }));
  await openApp(server(older)); await tab('Progress'); await tap('a-history-all');
  for (const shown of [40, 60, 80]) {
    mockDrawn.length = 0;
    await tap('a-history-more');
    expect(screen.getAllByTestId(/^a-history-(open|done|old-\d+)$/)).toHaveLength(shown);
    // The twenty new rows, and the row that was last until now.
    expect(mockDrawn).toHaveLength(21);
  }
  expect(screen.getByTestId('a-history-end')).toBeTruthy();
});
