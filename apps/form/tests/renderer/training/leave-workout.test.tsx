// Back leaves a workout that still has something to save. What the phone stored keeps being sent and stays in sight, also after
// a restart; what it could not store holds the person back with a reason; and what has no answer is never dropped or made anew.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { TC } from '../../../src/features/training/copy';
import { openApp, press, savedSet, server, settle, tab, tap, workout } from '../support/trainingHome';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
const mockDevice = new Map<string, string>(); let mockFull = false;
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
  isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => mockDevice.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { if (mockFull) throw new Error('Synthetic storage failure'); mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { if (mockFull) throw new Error('Synthetic storage failure'); mockDevice.delete(key); },
}));
const listeners = new Set<(state: AppStateStatus) => void>();
beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'Date', 'performance'] });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    const change = listener as (state: AppStateStatus) => void; listeners.add(change);
    return { remove: () => { listeners.delete(change); } } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(async () => { await cleanup(); jest.useRealTimers(); listeners.clear(); mockDevice.clear(); mockFull = false; });

const ONE = '1 set waiting to save', TWO = '2 sets waiting to save', NOT_SAVED = 'This set isn’t saved yet.', FINISH = 'Finish not confirmed yet';
const BACK = 'Back to Workout', offline = () => true, online = () => false;
/** In steps, so that each request is answered before the next is due. */
const later = async (seconds: number) => { for (let at = 0; at < seconds; at += 5) { await act(async () => { jest.advanceTimersByTime(5000); }); await settle(); } };
const toFront = async () => { await act(async () => { for (const change of [...listeners]) change('active'); }); await settle(); };
const inWorkout = () => screen.queryByTestId('screen-workout') !== null;
const sheet = () => screen.queryByTestId('a-leave-sheet');
const shown = (text: string | RegExp) => screen.queryAllByText(text).length;
const stored = () => [...mockDevice].filter(([name]) => /pending-sets\.v1/.test(name)).map(([, text]) => JSON.parse(text) as { commands: { key: string }[]; finish?: { key: string } });
/** Every change that leaves the phone, also one that gets lost on the way. */
function recorded(backend = server()) {
  const { fetcher } = backend, sent: { route: string; key: string; body: Record<string, unknown> }[] = [];
  backend.fetcher = ((url: unknown, init?: RequestInit) => {
    const key = new Headers(init?.headers).get('Idempotency-Key');
    if (key) sent.push({ route: `${init?.method} ${new URL(String(url)).pathname}`, key, body: JSON.parse(String(init?.body)) as Record<string, unknown> });
    return fetcher(url as string, init);
  }) as typeof fetch;
  return Object.assign(backend, { sent });
}
/** Opens the workout and logs `sets` sets without a connection. */
async function logOffline(backend: ReturnType<typeof recorded>, sets = 1) {
  await openApp(backend); await press('Resume workout'); backend.failing = offline;
  for (let i = 0; i < sets; i++) await press(TC.confirm);
}

/* ---------------- a set this phone stored ---------------- */

test('Back leaves at once with stored sets, and the pages that offer the workout say how many wait', async () => {
  for (const [sets, line] of [[1, ONE], [2, TWO]] as const) {
    const backend = recorded(); await logOffline(backend, sets);
    await press(BACK);
    expect(inWorkout()).toBe(false); expect(sheet()).toBeNull();
    expect(screen.getByTestId('screen-workout-start')).toBeTruthy(); expect(shown(line)).toBe(1);
    await tab('Today'); expect(shown('Morning session')).toBe(1); expect(shown(line)).toBe(1);
    expect(stored()[0]!.commands).toHaveLength(sets); mockDevice.clear();
  }
});

test('they are sent without another tap once there is a connection, each once, and then nothing says that they wait', async () => {
  const backend = recorded(); await logOffline(backend, 2); await press(BACK); await tab('Today');
  await later(30); expect(shown(TWO)).toBe(1); expect(backend.open.sets).toHaveLength(1);
  backend.failing = online; await later(60);
  expect(backend.open.sets.map(set => set.setNumber)).toEqual([1, 2, 3]); expect(backend.writes).toBe(2);
  expect(shown(/waiting to save/)).toBe(0); expect(screen.getByText('3 sets logged')).toBeTruthy(); expect(stored()).toEqual([]);
  const count = backend.sent.length; await later(600); expect(backend.sent).toHaveLength(count);
});

test('a set whose answer was lost is asked about under its own key, and is saved once', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout');
  backend.losing = true; await press(TC.confirm); await press(BACK); expect(inWorkout()).toBe(false); expect(sheet()).toBeNull();
  await tab('Today'); expect(backend.open.sets).toHaveLength(2);
  backend.losing = false; await toFront();
  expect(new Set(backend.sent.map(call => JSON.stringify(call))).size).toBe(1);
  expect(backend.open.sets).toHaveLength(2); expect(shown(/waiting to save/)).toBe(0); expect(stored()).toEqual([]);
});

test('a phone without a connection asks less and less often, and at once when the app comes back to the front', async () => {
  const backend = recorded(); await logOffline(backend); await press(BACK); await tab('Today');
  let asked = 0; backend.failing = () => { asked++; return true; };
  await later(60); const early = asked; expect(early).toBeGreaterThan(1); expect(early).toBeLessThan(8);
  asked = 0; for (let minute = 0; minute < 10; minute++) await later(60);
  expect(asked).toBeGreaterThan(5); expect(asked).toBeLessThan(13);
  backend.failing = online; await toFront(); expect(backend.open.sets).toHaveLength(2);
});

test('the workout opens again without a connection, with the set in it, and one queue sends it', async () => {
  const backend = recorded(); await logOffline(backend); await press(BACK); await tab('Today');
  await press('Resume workout'); expect(inWorkout()).toBe(true); expect(screen.getByText(TC.setUnknown(2))).toBeTruthy();
  await press(TC.confirm); await press(BACK); await tab('Today'); expect(shown(TWO)).toBe(1);
  backend.failing = online; await toFront();
  expect(backend.open.sets).toHaveLength(3); expect(backend.writes).toBe(2); expect(stored()).toEqual([]);
});

test('leaving by a tab instead of Back sends and says the same', async () => {
  const backend = recorded(); await logOffline(backend); await tab('Today'); expect(shown(ONE)).toBe(1);
  backend.failing = online; await later(60); expect(backend.open.sets).toHaveLength(2); expect(shown(/waiting to save/)).toBe(0);
  await tab('Workout'); expect(inWorkout()).toBe(true);
});

test('Back is as before when nothing waits', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout'); await press(TC.confirm); await press(BACK);
  expect(inWorkout()).toBe(false); expect(sheet()).toBeNull(); expect(shown(/waiting to save|not confirmed/)).toBe(0);
  const count = backend.sent.length; await later(600); expect(backend.sent).toHaveLength(count);
});

test('sets of a workout that Today does not offer stay in sight by its name, and go to that workout', async () => {
  const backend = recorded(server([workout('second', 'Evening stretch')])); let second = 0;
  await openApp(backend); await tab('Progress'); await press(/^Evening stretch/); await press('Resume workout');
  backend.failing = offline; await press(TC.confirm); await press(BACK);
  await tab('Today'); expect(screen.getByText('Evening stretch: 1 set waiting to save.')).toBeTruthy(); expect(shown(ONE)).toBe(0);
  await press('Resume workout'); expect(screen.queryByTestId('screen-workout')).toBeNull(); // the other one is not on this phone yet
  backend.failing = online; await later(60); second = backend.sent.filter(call => call.route.includes('/second/')).length;
  expect(second).toBe(backend.sent.length); expect(backend.open.sets).toHaveLength(1); expect(shown(/waiting to save/)).toBe(0); expect(stored()).toEqual([]);
});

/* ---------------- after the app was closed ---------------- */

test('after a restart stored sets are sent and shown without opening the workout', async () => {
  const backend = recorded(); await logOffline(backend, 2); await press(BACK); const [first] = backend.sent;
  backend.failing = route => !route.startsWith('GET'); await openApp(backend);
  expect(inWorkout()).toBe(false); expect(shown(TWO)).toBe(1); expect(stored()[0]!.commands).toHaveLength(2);
  backend.failing = online; await later(60);
  expect(shown(/waiting to save/)).toBe(0); expect(backend.open.sets).toHaveLength(3); expect(backend.writes).toBe(2);
  expect(new Set(backend.sent.map(call => call.key)).size).toBe(2); expect(backend.sent.filter(call => call.key === first!.key).every(call => call.body.id === first!.key)).toBe(true);
  expect(stored()).toEqual([]);
});

test('a phone that cannot load the workouts yet says that it still keeps something, and looks again by itself', async () => {
  const backend = recorded(); await logOffline(backend); await press(BACK);
  await openApp(backend); expect(shown(TC.keptUnread)).toBe(1);
  backend.failing = online; await later(60);
  expect(shown(TC.keptUnread)).toBe(0); expect(backend.open.sets).toHaveLength(2); expect(stored()).toEqual([]);
});

test('a phone that keeps nothing says nothing while the workouts cannot be loaded', async () => {
  const backend = recorded(); backend.failing = offline; await openApp(backend); expect(shown(TC.keptUnread)).toBe(0);
});

/* ---------------- a set this phone could not store ---------------- */

const inSheet = async (name: string) => { await fireEvent.press(within(sheet()!).getByRole('button', { name })); await settle(); };

test('a set the phone could not store holds the person back and says why; Try again stores it and leaves', async () => {
  const backend = recorded(); mockFull = true; await logOffline(backend); await press(BACK);
  expect(inWorkout()).toBe(true); expect(within(sheet()!).getByText(NOT_SAVED)).toBeTruthy(); expect(within(sheet()!).getByText(/^This phone couldn’t store it\./)).toBeTruthy();
  await inSheet('Try again'); expect(inWorkout()).toBe(true); expect(within(sheet()!).getByText(NOT_SAVED)).toBeTruthy();
  mockFull = false; await inSheet('Try again');
  expect(inWorkout()).toBe(false); expect(sheet()).toBeNull(); expect(stored()[0]!.commands).toHaveLength(1); expect(shown(ONE)).toBe(1);
  backend.failing = online; await later(60); expect(backend.open.sets).toHaveLength(2); expect(backend.writes).toBe(1);
});

test('closing that question keeps the person in the workout with the set', async () => {
  const backend = recorded(); mockFull = true; await logOffline(backend); await press(BACK); await inSheet('Close');
  expect(sheet()).toBeNull(); expect(inWorkout()).toBe(true); expect(screen.getByText(/^Set 2 may not have saved\./)).toBeTruthy();
});

test('Leave without it drops a set that was never sent, and keeps asking about one that may have arrived', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout');
  mockFull = true; backend.losing = true; await press(TC.confirm); backend.failing = offline; await press(TC.confirm); // set 2 arrived, set 3 never left
  await press(BACK); expect(within(sheet()!).getByText('These sets aren’t saved yet.')).toBeTruthy();
  await inSheet('Leave without them'); expect(inWorkout()).toBe(false); await tab('Today'); expect(shown(ONE)).toBe(1);
  backend.losing = false; backend.failing = online; await later(60);
  expect(backend.open.sets.map(set => set.setNumber)).toEqual([1, 2]); expect(new Set(backend.sent.map(call => call.key)).size).toBe(1);
  expect(shown(/waiting to save/)).toBe(0);
});

test('Today repeats that the app must stay open for a set that only the app holds', async () => {
  const backend = recorded(); mockFull = true; await logOffline(backend); await tab('Today');
  expect(shown(ONE)).toBe(1); expect(shown('This phone can’t store what isn’t saved yet. Keep the app open until it is.')).toBe(1);
  mockFull = false; await later(60); // still without a connection, but the phone can store it by now
  expect(stored()[0]!.commands).toHaveLength(1); expect(shown(ONE)).toBe(1); expect(shown(/Keep the app open/)).toBe(0);
  backend.failing = online; await later(60); expect(backend.open.sets).toHaveLength(2); expect(shown(/waiting to save/)).toBe(0);
});

test('Leave without it leaves the stored sets waiting', async () => {
  const backend = recorded(); await logOffline(backend); mockFull = true; await press(TC.confirm); await press(BACK);
  expect(within(sheet()!).getByText(NOT_SAVED)).toBeTruthy(); expect(within(sheet()!).getByText('This phone couldn’t store it. If you leave now, it’s lost.')).toBeTruthy();
  await inSheet('Leave without it'); await tab('Today'); expect(shown(ONE)).toBe(1); mockFull = false;
  backend.failing = online; await later(60); expect(backend.open.sets).toHaveLength(2); expect(stored()).toEqual([]);
});

/* ---------------- a finish without an answer, and a refusal ---------------- */

test('a finish without an answer can be left, stays stored, and is asked about as the same finish', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout');
  backend.failing = offline; await press('Finish'); await tap('a-finish-confirm'); await press(TC.keepGoing);
  await press(BACK); expect(within(sheet()!).getByText(/stays saved on this phone/)).toBeTruthy(); expect(inWorkout()).toBe(true);
  await inSheet('Stay'); expect(sheet()).toBeNull(); expect(inWorkout()).toBe(true);
  await press(BACK); await inSheet('Leave anyway'); expect(inWorkout()).toBe(false);
  await tab('Today'); expect(shown(FINISH)).toBe(1); expect(stored()[0]!.finish!.key).toBe(backend.sent[0]!.key);
  backend.failing = online; await later(60);
  expect(backend.open.status).toBe('completed'); expect(new Set(backend.sent.map(call => JSON.stringify(call))).size).toBe(1);
  expect(shown(FINISH)).toBe(0); expect(stored()).toEqual([]);
});

test('after a restart it is asked about again, and Today says so until then', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout');
  backend.failing = offline; await press('Finish'); await tap('a-finish-confirm'); await press(TC.keepGoing); await press(BACK); await inSheet('Leave anyway');
  backend.failing = route => !route.startsWith('GET'); await openApp(backend); expect(shown(FINISH)).toBe(1);
  backend.failing = online; await later(60);
  expect(backend.open.status).toBe('completed'); expect(new Set(backend.sent.map(call => JSON.stringify(call))).size).toBe(1); expect(shown(FINISH)).toBe(0);
});

test('a finish that another phone overtook is not made anew, and Today says why the workout is still open', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout');
  backend.failing = offline; await press('Finish'); await tap('a-finish-confirm'); await press(TC.keepGoing); await press(BACK); await inSheet('Leave anyway'); await tab('Today');
  backend.other({ sets: [savedSet(1), savedSet(2)] }); backend.failing = online; await later(60);
  expect(backend.open.status).toBe('active'); expect(shown(FINISH)).toBe(0); expect(screen.getByText(/^This changed somewhere else/)).toBeTruthy();
  const count = backend.sent.length; await later(600); expect(backend.sent).toHaveLength(count);
});

test('a set that a finished workout refused can be left, and stays on this phone for the person to decide', async () => {
  const backend = recorded(); await logOffline(backend); const [first] = backend.sent;
  backend.other({ status: 'completed', completedAt: '2026-01-02T12:30:00.000Z' }); backend.failing = online; await press('Check what saved');
  await press(BACK); expect(within(sheet()!).getByText(/stays saved on this phone/)).toBeTruthy(); expect(inWorkout()).toBe(true);
  await inSheet('Leave anyway'); expect(inWorkout()).toBe(false);
  expect(screen.getByText('Not saved, but kept on this phone: 1 set from Morning session.')).toBeTruthy();
  expect(stored()[0]!.commands.map(({ key }) => key)).toEqual([first!.key]); expect(new Set(backend.sent.map(call => call.key)).size).toBe(1);
});

test('a set refused after the person left is said on Today, and opening the workout answers it', async () => {
  const backend = recorded(); await logOffline(backend, 2); backend.refusing = true; await press(BACK); await tab('Today');
  await openApp(backend); // the queue starts over from what is stored, so neither set has been asked about
  backend.failing = online; await later(60);
  expect(screen.getByText('That set can’t be saved.')).toBeTruthy(); expect(shown(/waiting to save/)).toBe(0);
  await press('Resume workout'); expect(screen.getByText('That set can’t be saved.')).toBeTruthy();
  await press(BACK); await tab('Today'); expect(shown('That set can’t be saved.')).toBe(0);
});

/* ---------------- another account ---------------- */

test('sets that wait when the person signs out go to no other account, and are sent when that person is back', async () => {
  const backend = recorded(); const session = await (async () => { const app = await openApp(backend); await press('Resume workout'); return app; })();
  backend.failing = offline; await press(TC.confirm); await press(BACK); await tab('Today'); const [first] = backend.sent;
  // The session has ended, and the screens have not gone yet.
  session.signOut(); backend.failing = online; const count = backend.sent.length;
  await toFront(); await later(600); expect(backend.sent).toHaveLength(count); expect(stored()[0]!.commands).toHaveLength(1);
  // Someone else on this phone neither sees nor sends them.
  await openApp(backend, 'basic', false, 'account-2'); await toFront(); await later(600);
  expect(shown(/waiting to save/)).toBe(0); expect(shown(TC.keptUnread)).toBe(0); expect(backend.sent).toHaveLength(count); expect(stored()[0]!.commands).toHaveLength(1);
  await openApp(backend); await later(60);
  expect(backend.sent.slice(count).map(call => call.key)).toEqual([first!.key]); expect(backend.open.sets).toHaveLength(2); expect(stored()).toEqual([]);
});
