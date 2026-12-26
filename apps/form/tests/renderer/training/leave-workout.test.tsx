// Back leaves a workout that still has something to save. What the phone stored keeps being sent and stays in sight, also after
// a restart; what it could not store holds the person back with a reason; and what has no answer is never dropped or made anew.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { TC } from '../../../src/features/training/copy';
import { pendingSetStore } from '../../../src/features/training/pendingSets';
import { openApp, plan, press, savedSet, server, settle, tab, tap, workout } from '../support/trainingHome';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
const mockDevice = new Map<string, string>(); let mockFull = false;
/** While set, what the phone keeps is read or written only once this is over. */
let mockSlowRead: Promise<void> | null = null, mockSlowWrite: Promise<void> | null = null, mockReads = 0;
let mockDelete: (() => Promise<void>) | null = null;
let mockRead: ((key: string) => void | Promise<void>) | null = null, mockWrite: ((value: string) => void) | null = null;
const mockItem = /pending-sets\.v1/;
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
  isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => { if (mockItem.test(key)) { mockReads++; await mockRead?.(key); await mockSlowRead; } return mockDevice.get(key) ?? null; },
  setItemAsync: async (key: string, value: string) => { if (mockItem.test(key)) { await mockSlowWrite; mockWrite?.(value); } if (mockFull) throw new Error('Synthetic storage failure'); mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { if (mockItem.test(key)) await mockDelete?.(); if (mockFull) throw new Error('Synthetic storage failure'); mockDevice.delete(key); },
}));
const listeners = new Set<(state: AppStateStatus) => void>();
const initialAppState = AppState.currentState;
beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'Date', 'performance'] });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    const change = listener as (state: AppStateStatus) => void; listeners.add(change);
    return { remove: () => { listeners.delete(change); } } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(async () => { await cleanup(); AppState.currentState = initialAppState; jest.useRealTimers(); jest.restoreAllMocks(); listeners.clear(); mockDevice.clear(); mockFull = false; mockSlowRead = mockSlowWrite = mockDelete = mockRead = mockWrite = null; });

const ONE = '1 set waiting to save', TWO = '2 sets waiting to save', NOT_SAVED = 'This set isn’t saved yet.', FINISH = 'Finish not confirmed yet';
const BACK = 'Back to Workout', offline = () => true, online = () => false;
/** In steps, so that each request is answered before the next is due. */
const later = async (seconds: number) => { for (let at = 0; at < seconds; at += 5) { await act(async () => { jest.advanceTimersByTime(5000); }); await settle(); } };
const toFront = async () => { await act(async () => { for (const change of [...listeners]) change('active'); }); await settle(); };
const inWorkout = () => screen.queryByTestId('screen-workout') !== null;
const sheet = () => screen.queryByTestId('a-leave-sheet');
const shown = (text: string | RegExp) => screen.queryAllByText(text).length;
const stored = () => [...mockDevice].filter(([name]) => mockItem.test(name)).map(([, text]) => JSON.parse(text) as { commands: { key: string }[]; finish?: { key: string } });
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

/* ---------------- returning to an active workout ---------------- */

const THREE_HOURS = 3 * 60 * 60_000;
const MINUTE = 60_000;
const READ_OPEN = 'GET /v1/workout-sessions/open';
const changeAppState = async (state: AppStateStatus) => {
  await act(async () => { AppState.currentState = state; for (const change of [...listeners]) change(state); });
  await settle();
};

test('the return question waits for a visit at three hours since the last set and Keep going survives reopening', async () => {
  AppState.currentState = 'active';
  const backend = recorded(), start = Date.parse(backend.open.startedAt);
  const last = start + 10 * 60_000;
  backend.other({ sets: [savedSet(1, { performedAt: new Date(last).toISOString(), createdAt: new Date(last + 60_000).toISOString() })] });
  const clock = jest.spyOn(Date, 'now').mockReturnValue(last + THREE_HOURS - 1);
  const app = await openApp(backend); await press('Resume workout');
  expect(shown(TC.returnToWorkout)).toBe(0);
  clock.mockReturnValue(last + THREE_HOURS);
  await app.cover(false); expect(shown(TC.returnToWorkout)).toBe(0);
  await act(async () => { AppState.currentState = 'background'; for (const change of [...listeners]) change('background'); });
  AppState.currentState = 'active'; await toFront();
  expect(shown(TC.returnToWorkout)).toBe(1);
  expect(screen.getByRole('button', { name: 'Finish at last set' })).toBeTruthy();
  await press('Keep going');
  expect(shown(TC.returnToWorkout)).toBe(0);
  await press(BACK); await tap('a-resume');
  expect(shown(TC.returnToWorkout)).toBe(0);
  expect(backend.sent).toEqual([]); expect(backend.open.status).toBe('active');
  clock.mockReturnValue(last + 2 * THREE_HOURS);
  await app.cover(true); await app.cover(false);
  expect(shown(TC.returnToWorkout)).toBe(1);
});

test.each([true, false])('the return finish uses the ordinary completion command (confirmed set: %s)', async (hasSet) => {
  AppState.currentState = 'active';
  const backend = recorded();
  if (!hasSet) backend.other({ sets: [] });
  const revision = backend.open.revision;
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse(backend.open.startedAt) + THREE_HOURS);
  await openApp(backend); await press('Resume workout');
  expect(shown(TC.returnToWorkout)).toBe(1); expect(backend.sent).toEqual([]);
  await press(hasSet ? 'Finish at last set' : 'Finish workout');
  expect(backend.sent.map(({ route, body }) => ({ route, body }))).toEqual([
    { route: 'POST /v1/workout-sessions/open/complete', body: { expectedRevision: revision } },
  ]);
  expect(backend.open.status).toBe('completed');
  expect(shown(TC.returnToWorkout)).toBe(0);
  expect(screen.getByTestId('screen-session')).toBeTruthy();
  expect(screen.queryByText(/\b2 min\b/) !== null).toBe(hasSet);
});

test('a saved-set write in flight holds the question, and a stale revision cannot finish a changed workout', async () => {
  AppState.currentState = 'active';
  const backend = recorded(), start = Date.parse(backend.open.startedAt);
  const clock = jest.spyOn(Date, 'now').mockReturnValue(start);
  const app = await openApp(backend); await press('Resume workout');
  const release = backend.hold('POST /v1/workout-sessions/open/sets');
  try {
    await press(TC.confirm);
    clock.mockReturnValue(start + THREE_HOURS);
    await app.cover(true); await app.cover(false);
    expect(shown(TC.returnToWorkout)).toBe(0);
    expect(backend.sent.map(call => call.route)).toEqual(['POST /v1/workout-sessions/open/sets']);
  } finally { release(); }
  await settle();
  expect(shown(TC.returnToWorkout)).toBe(1);
  backend.other({ sets: [...backend.open.sets, savedSet(3, { createdAt: new Date(start + THREE_HOURS).toISOString() })] });
  await press('Finish at last set');
  expect(backend.open.status).toBe('active');
  expect(backend.open.sets).toHaveLength(3);
  expect(backend.sent.filter(call => call.route.endsWith('/complete'))).toHaveLength(1);
  await press('Keep going');
  await app.cover(true); await app.cover(false);
  expect(shown(TC.returnToWorkout)).toBe(0);
});

async function replaySingleTimedSet() {
  AppState.currentState = 'active';
  const backend = recorded(), start = Date.parse(backend.open.startedAt);
  backend.other({ sets: [] });
  const revision = backend.open.revision;
  const performedAt = new Date(start + 10 * MINUTE).toISOString();
  const received = start + 200 * MINUTE;
  const createdAt = new Date(received).toISOString();
  backend.setTime = () => ({ createdAt, performedAt });
  jest.useFakeTimers({ now: Date.parse(performedAt), doNotFake: ['setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'performance'] });
  await logOffline(backend);
  jest.setSystemTime(received);
  backend.failing = online;
  await press('Try again, set 1');
  expect(backend.sent.map(call => call.body.performedAt)).toEqual([performedAt, performedAt]);
  expect(backend.sent[1]!.body.clientNow).toBe(createdAt);
  expect(new Set(backend.sent.map(call => call.key)).size).toBe(1);
  expect(backend.open.revision).toBe(revision + 1);
  expect(backend.open.sets).toHaveLength(1);
  expect(stored()).toEqual([]);
  return backend;
}

test('a replayed set uses its corrected time after a failed return read and a later successful visit', async () => {
  const backend = await replaySingleTimedSet();
  let failedReads = 0;
  backend.failing = route => { if (route !== READ_OPEN) return false; failedReads++; return true; };
  await changeAppState('background'); await changeAppState('active');
  expect(shown(TC.returnToWorkout)).toBe(0);

  await changeAppState('background');
  backend.failing = online;
  const release = backend.hold(READ_OPEN);
  try {
    await changeAppState('active');
    expect(shown(TC.returnToWorkout)).toBe(0);
  } finally { release(); }
  await settle();
  expect(shown(TC.returnToWorkout)).toBe(1);
  expect(failedReads).toBe(1);
  expect(backend.open.status).toBe('active');
  expect(backend.sent).toHaveLength(2);
});

test('history-only timing requires a successful page on return even when detail succeeds', async () => {
  const backend = await replaySingleTimedSet();
  backend.historyOnlyTiming = true;
  let pages = 0;
  backend.failing = route => route === 'GET /v1/history' && ++pages === 1;
  await changeAppState('background'); await changeAppState('active');
  expect(shown(TC.returnToWorkout)).toBe(0);
  const release = backend.hold('GET /v1/history');
  try {
    await changeAppState('background'); await changeAppState('active');
    expect(shown(TC.returnToWorkout)).toBe(0);
  } finally { release(); }
  await settle();
  expect(shown(TC.returnToWorkout)).toBe(1);
  expect(pages).toBe(2);
  expect(backend.sent).toHaveLength(2);
  await press('Finish at last set');
  expect(shown(/\b12 min\b/)).toBe(1);
});

test('a late timing page cannot qualify another visit after the new detail read fails', async () => {
  const backend = await replaySingleTimedSet();
  backend.historyOnlyTiming = true;
  const release = backend.hold('GET /v1/history');
  let pages = 0;
  backend.failing = route => { if (route === 'GET /v1/history') pages++; return false; };
  try {
    await changeAppState('background'); await changeAppState('active');
    expect(pages).toBe(1);
    backend.failing = route => route === READ_OPEN;
    await changeAppState('background'); await changeAppState('active');
  } finally { release(); }
  await settle();
  expect(shown(TC.returnToWorkout)).toBe(0);
  expect(backend.sent).toHaveLength(2);
});

test.each(['delayed', 'failed'])('history-only timing hides minutes when history is %s despite successful detail', async timing => {
  const backend = await replaySingleTimedSet();
  backend.historyOnlyTiming = true;
  backend.failing = route => timing === 'failed' && route === 'GET /v1/history';
  const release = backend.hold('GET /v1/history');
  try {
    await press('Finish'); await tap('a-finish-confirm');
    expect(screen.getByTestId('screen-session')).toBeTruthy();
    expect(shown(/\b\d+ min\b/)).toBe(0);
  } finally { release(); }
  await settle();
  if (timing === 'failed') {
    backend.failing = online;
    await tab('Progress');
  }
  expect(shown(/\b12 min\b/)).toBe(1);
  expect(backend.sent.filter(call => call.route.endsWith('/complete'))).toHaveLength(1);
});

test.each(['delayed', 'failed'])('manual completion omits unresolved minutes when the timing read is %s', async timing => {
  const backend = await replaySingleTimedSet();
  backend.failing = route => route === 'GET /v1/history' || (timing === 'failed' && route === READ_OPEN);
  const release = timing === 'delayed' ? backend.hold(READ_OPEN) : () => {};
  try {
    await press('Finish'); await tap('a-finish-confirm');
    expect(screen.getByTestId('screen-session')).toBeTruthy();
    expect(shown(/\b\d+ min\b/)).toBe(0);
    expect(backend.sent.filter(call => call.route.endsWith('/complete'))).toHaveLength(1);
  } finally { release(); }
  await settle();
  if (timing === 'failed') {
    expect(shown(/\b\d+ min\b/)).toBe(0);
    backend.failing = online;
    await tab('Progress'); // the history refresh can resolve the same session after the point read failed
  }
  expect(shown(/\b12 min\b/)).toBe(1);
});

test.each(['logged a set', 'finished'])('a foreground visit waits for the server when another phone %s', async change => {
  AppState.currentState = 'active';
  const backend = recorded(), start = Date.parse(backend.open.startedAt);
  const clock = jest.spyOn(Date, 'now').mockReturnValue(start);
  await openApp(backend); await press('Resume workout');
  await changeAppState('background');
  const otherAt = new Date(start + 185 * MINUTE).toISOString();
  if (change === 'finished') backend.other({ status: 'completed', completedAt: otherAt });
  else backend.other({ sets: [...backend.open.sets, savedSet(2, { createdAt: otherAt })] });
  clock.mockReturnValue(start + 190 * MINUTE);

  const release = backend.hold(READ_OPEN);
  try {
    await changeAppState('active');
    expect(shown(TC.returnToWorkout)).toBe(0);
    expect(inWorkout()).toBe(true);
  } finally { release(); }
  await settle();
  expect(shown(TC.returnToWorkout)).toBe(0);
  if (change === 'finished') expect(screen.getByTestId('screen-session')).toBeTruthy();
  else expect(screen.getByLabelText('Set 2, recorded')).toBeTruthy();
  expect(backend.sent).toEqual([]);
});

test('a late read from an older visit cannot offer a finish when the current read failed', async () => {
  AppState.currentState = 'active';
  const backend = recorded(), start = Date.parse(backend.open.startedAt);
  const clock = jest.spyOn(Date, 'now').mockReturnValue(start);
  await openApp(backend); await press('Resume workout');
  await changeAppState('background');
  clock.mockReturnValue(start + 190 * MINUTE);
  const release = backend.hold(READ_OPEN);
  let failedReads = 0;
  try {
    await changeAppState('active');
    await changeAppState('background');
    backend.failing = route => { if (route !== READ_OPEN) return false; failedReads++; return true; };
    await changeAppState('active');
  } finally { release(); }
  await settle();
  expect(shown(TC.returnToWorkout)).toBe(0);
  expect(failedReads).toBe(1);
  expect(backend.sent).toEqual([]);
});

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
  expect(sheet()).toBeNull(); expect(inWorkout()).toBe(true); expect(screen.getByText(/can’t store.*Keep the app open/)).toBeTruthy();
  expect(backend.sent).toEqual([]); mockFull = false; backend.failing = online; await later(5);
  expect(backend.open.sets.map(set => set.setNumber)).toEqual([1, 2]); expect(backend.sent).toHaveLength(1);
});

test('Leave without it drops a set that was never sent, and keeps asking about one that may have arrived', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout');
  backend.losing = true; await press(TC.confirm); mockFull = true; backend.failing = offline;
  await press(TC.confirm); await tap('a-log-another'); // set 2 arrived, sets 3 and 4 never left
  await press(BACK); expect(within(sheet()!).getByText('These sets aren’t saved yet.')).toBeTruthy(); expect(backend.sent).toHaveLength(1);
  await inSheet('Leave without them'); expect(inWorkout()).toBe(false); await tab('Today'); expect(shown(ONE)).toBe(1);
  mockFull = false; backend.losing = false; backend.failing = online; await later(60);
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

async function openStarterWeek(sets: ReturnType<typeof savedSet>[]) {
  const week = ['A', 'B'].map((id, i) => ({ ...plan, id, name: `Full body ${id}`,
    items: [{ ...plan.items[0]!, id: `starter-w${i + 1}of2-row` }] }));
  const backend = recorded(), first = week[0]!, target = first.items[0]!;
  backend.other({ planId: first.id, planSnapshot: first, sets,
    occurrences: [{ ...backend.open.occurrences[0]!, itemId: target.id, target }] });
  await openApp(backend, 'basic', false, 'account-1', week);
  await press('Resume workout');
  return backend;
}

test('a pending then refused set cannot use up a starter turn even if another phone finishes the empty workout', async () => {
  const backend = await openStarterWeek([]);
  backend.failing = route => route.startsWith('POST');
  await press(TC.confirm); await press(BACK);
  expect(shown(ONE)).toBe(1);
  expect(screen.getByRole('button', { name: 'Start Full body A' })).toBeEnabled();
  backend.other({ status: 'completed', completedAt: '2026-01-02T12:30:00.000Z' });
  backend.failing = online; await later(60); await tab('Today');
  expect(stored()[0]!.commands).toHaveLength(1);
  expect(backend.open.sets).toHaveLength(0);
  expect(screen.getByText('Full body A')).toBeVisible();
  expect(screen.queryByText('Full body B')).toBeNull();
});

test('an unanswered finish keeps A until the server confirms it, then Today offers B', async () => {
  const backend = await openStarterWeek([savedSet(1)]);
  backend.failing = route => route.endsWith('/complete');
  await press('Finish'); await tap('a-finish-confirm'); await press(TC.keepGoing); await press(BACK); await inSheet('Leave anyway');
  expect(shown(FINISH)).toBe(1);
  expect(screen.getByRole('button', { name: 'Start Full body A' })).toBeEnabled();
  await tab('Today');
  expect(screen.getByText('Full body A')).toBeVisible();
  backend.failing = online; await later(60);
  expect(backend.open.status).toBe('completed');
  expect(screen.getByText('Full body B')).toBeVisible();
});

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

/* ---------------- while nobody is looking ---------------- */

const finished = { status: 'completed', completedAt: '2026-01-02T12:30:00.000Z' } as const;
const slow = () => { let end = () => {}; const wait = new Promise<void>(resolve => { end = resolve; }); return { wait, end: async () => { end(); await settle(); } }; };
const inReview = async (name: string | RegExp) => { await fireEvent.press(within(screen.getByTestId('a-kept-sheet')).getByRole('button', { name })); await settle(); };
const KEPT = 'Not saved, but kept on this phone: 1 set from Morning session.';

/** Press where the first retry action was, even if another row has moved into its place. */
const retryTop = async () => {
  const actions = within(screen.getByTestId('a-kept-sheet')).getAllByRole('button', { name: /^Try again|^Retry removal/ });
  const target = actions[0]!;
  if (await fireEvent(target, 'startShouldSetResponderCapture') !== true) await fireEvent.press(target);
  await settle();
};
const pending = () => pendingSetStore({ baseURL: 'https://form.renderer.invalid', accountId: 'account-1', sessionId: 'open' });

test('a failed refusal write warns on Back and retries only storage with backoff until a restart is safe', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout');
  let attempts = 0;
  mockWrite = value => {
    if (JSON.parse(value).refused && ++attempts <= 2) throw new Error('Synthetic refusal write failure');
  };
  backend.refusing = () => true; await press(TC.confirm); backend.refusing = online;
  const key = backend.sent[0]!.key;
  expect((await pending().load()).refused).toBeUndefined();
  expect(shown(/kept on this phone/)).toBe(0);
  expect(shown(/Keep the app open/)).toBeGreaterThan(0);
  await press(BACK);
  expect(within(sheet()!).getByRole('button', { name: 'Try again' })).toBeTruthy();
  expect(within(sheet()!).queryByText(/stays on this phone/)).toBeNull();
  await later(5); expect(attempts).toBe(2);
  await later(5); expect(attempts).toBe(2);
  await later(5); expect(attempts).toBe(3);
  expect((await pending().load()).refused?.[key]?.status).toBe(422);
  await inSheet('Leave anyway'); await openApp(backend); await later(120);
  expect(backend.sent.map(call => call.key)).toEqual([key]);
  expect(shown('1 set not saved')).toBe(1);
  await press('Resume workout'); await press(TC.confirm);
  expect(backend.open.sets.map(set => set.id)).toEqual(['set-1', backend.sent[1]!.key]);
});

test('a restart during Removing never sends the set the person chose to leave behind', async () => {
  const backend = recorded(); await logOffline(backend);
  const first = stored()[0]!.commands[0]!.key;
  mockFull = true; await press(TC.confirm); await press(BACK);
  const retry = slow(), removal = slow(); mockFull = false; mockSlowWrite = retry.wait;
  mockWrite = () => { mockSlowWrite = removal.wait; };
  await inSheet('Try again'); await inSheet('Leave without it'); await retry.end();
  const snapshot = new Map(mockDevice);
  const removing = shown('Removing…');
  // Drain the original process, then relaunch with exactly what was durable at the interruption.
  mockWrite = null; mockSlowWrite = null; await removal.end(); await cleanup();
  expect(removing).toBe(1);
  mockDevice.clear(); for (const [key, value] of snapshot) mockDevice.set(key, value);
  backend.failing = online; backend.sent.length = 0; await openApp(backend); await later(120); await toFront();
  expect(backend.sent.map(call => call.key)).toEqual([first]);
  expect(backend.open.sets.map(set => set.id)).toEqual(['set-1', first]);
});

test('a delayed first discovery failure warns and retries with backoff and on foreground without a tab change', async () => {
  const backend = recorded(); await logOffline(backend); backend.other(finished); backend.failing = online;
  const name = [...mockDevice.keys()].find(key => mockItem.test(key)), read = slow();
  let attempts = 0;
  mockRead = async key => {
    if (key !== name) return;
    attempts++; await read.wait; throw new Error('Synthetic discovery failure');
  };
  await openApp(backend); expect(attempts).toBe(1); await read.end();
  expect(shown(/can’t read.*try again/i)).toBe(1);
  await later(5); expect(attempts).toBe(2);
  await later(5); expect(attempts).toBe(2);
  await later(5); expect(attempts).toBe(3);
  mockRead = null; await toFront();
  expect(shown(/can’t read/)).toBe(0); expect(screen.getByText(KEPT)).toBeTruthy();
  await tap('a-kept-open'); await inReview(/^Discard/); await tap('a-kept-discard');
  expect(stored()).toEqual([]);
});

for (const cover of ['shell', 'inactive']) test(`a stale edit answered while covered (${cover}) stays for review when the workout returns`, async () => {
  const backend = recorded(), app = await openApp(backend); await press('Resume workout');
  await tap('a-setlog-1'); await fireEvent.press(screen.getAllByRole('button', { name: 'Decrease Reps' })[1]!);
  backend.other({ sets: [savedSet(1, { reps: 5, revision: 2 })] });
  const release = backend.hold('PATCH /v1/workout-sessions/open/sets/set-1');
  await tap('a-set-save');
  if (cover === 'shell') {
    await app.cover(true); release(); await settle(); await app.cover(false);
  } else {
    const previous = AppState.currentState;
    AppState.currentState = 'inactive';
    try { release(); await settle(); } finally { AppState.currentState = previous; }
  }
  expect(stored()[0]?.commands.map(entry => entry.key)).toEqual([backend.sent[0]!.key]);
  await tap('a-kept-open');
  expect(screen.getByText('Yours: 7 reps · 10 kg')).toBeTruthy();
  expect(screen.getByText('Saved: 5 reps · 10 kg')).toBeTruthy();
  await inReview(/^Discard/); await tap('a-kept-discard'); expect(stored()).toEqual([]);
});

for (const fails of [false, true]) test(`Leave without it waits for the retry write and durable removal (removal fails: ${fails})`, async () => {
  const backend = recorded(); await logOffline(backend);
  const first = stored()[0]!.commands[0]!.key;
  mockFull = true; await press(TC.confirm); await press(BACK);
  const writing = slow(); mockFull = false; mockSlowWrite = writing.wait;
  const lengths: number[] = [];
  mockWrite = value => {
    const count = JSON.parse(value).commands.length;
    lengths.push(count);
    if (fails && count === 1) throw new Error('Synthetic removal failure');
  };
  await inSheet('Try again'); await inSheet('Leave without it');
  const waited = inWorkout(); mockSlowWrite = null; await writing.end();
  expect(lengths).toEqual([2, 1]);
  expect(waited).toBe(true);
  if (fails) {
    expect(inWorkout()).toBe(true); expect(shown(/couldn’t remove/)).toBeGreaterThan(0);
    expect(stored()[0]!.commands).toHaveLength(2);
    mockWrite = null; await inSheet('Leave without it');
  }
  expect(inWorkout()).toBe(false); expect(shown(ONE)).toBe(1);
  expect(stored()[0]!.commands.map(command => command.key)).toEqual([first]);
  backend.failing = online; await openApp(backend);
  expect(backend.open.sets.map(set => set.id)).toEqual(['set-1', first]);
  expect(new Set(backend.sent.map(call => call.key))).toEqual(new Set([first]));
});

test('a finished queue retries an unanswered edit with backoff until the connection returns', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout'); backend.failing = offline;
  await tap('a-setlog-1'); await fireEvent.press(screen.getAllByRole('button', { name: 'Decrease Reps' })[1]!); await tap('a-set-save');
  const key = backend.sent[0]!.key; backend.sent.length = 0;
  backend.other(finished); backend.failing = route => route.startsWith('PATCH'); await openApp(backend);
  expect(shown(/Not confirmed yet: 1 change/)).toBe(1); expect(backend.sent).toHaveLength(1);
  await later(5); expect(backend.sent).toHaveLength(2);
  await later(5); expect(backend.sent).toHaveLength(2);
  await later(600); expect(backend.sent.length).toBeGreaterThan(10); expect(backend.sent.length).toBeLessThan(17);
  backend.failing = online; await toFront();
  expect(backend.open.sets[0]).toMatchObject({ reps: 7, revision: 2 }); expect(stored()).toEqual([]);
  expect(new Set(backend.sent.map(call => call.key))).toEqual(new Set([key]));
  const count = backend.sent.length; await later(120); expect(backend.sent).toHaveLength(count);
});

test('a finished queue reports and retries a failed second storage read after discovery', async () => {
  const backend = recorded(); await logOffline(backend); backend.other(finished); backend.failing = online;
  const [name] = [...mockDevice.keys()].filter(key => mockItem.test(key));
  let reads = 0;
  mockRead = key => { if (key === name && ++reads > 1) throw new Error('Synthetic locked storage'); };
  await openApp(backend);
  expect(reads).toBe(2); expect(shown(/can’t read.*Morning session/)).toBe(1);
  await later(5); expect(reads).toBe(3); await later(5); expect(reads).toBe(3);
  expect(stored()[0]!.commands).toHaveLength(1);
  mockRead = null; await toFront();
  expect(shown(/can’t read/)).toBe(0); expect(screen.getByText(KEPT)).toBeTruthy();
  await tap('a-kept-open'); await inReview(/^Discard/); await tap('a-kept-discard');
  expect(stored()).toEqual([]);
});

for (const status of ['active', 'completed'] as const) test(`a quick second tap cannot remove the set below a retried edit (${status})`, async () => {
  const backend = recorded(), clock = jest.spyOn(performance, 'now').mockReturnValue(0);
  // Two offline decisions about successive versions. Other devices have since changed each version.
  await pending().save({ finish: null, unreadable: [], entries: [
    { key: '00000000-0000-4000-8000-000000000001', kind: 'edit', base: savedSet(1), changes: { status: 'confirmed', reps: 7, weightKg: 10 } },
    { key: '00000000-0000-4000-8000-000000000002', kind: 'void', base: savedSet(1, { revision: 2, reps: 6 }) },
  ] });
  backend.other({ ...(status === 'completed' ? finished : {}), sets: [savedSet(1, { revision: 3, reps: 5 })] });
  await openApp(backend); if (status === 'active') await press('Resume workout');
  await tap('a-kept-open'); clock.mockReturnValue(1000); await retryTop();
  clock.mockReturnValue(1180); await retryTop();
  expect(backend.open.sets[0]).toMatchObject({ status: 'confirmed', reps: 7 });
  expect(stored()[0]!.commands).toHaveLength(1);
  expect(screen.getByText('Dumbbell row, removal of set 1')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Retry removal, Dumbbell row, removal of set 1' })).toBeTruthy();
  clock.mockReturnValue(2180); await retryTop();
  expect(backend.open.sets[0]!.status).toBe('voided'); expect(stored()).toEqual([]);
});

test('a quick second tap cannot retry a different refused set', async () => {
  const backend = recorded(), clock = jest.spyOn(performance, 'now').mockReturnValue(0);
  backend.refusing = () => true; await openApp(backend); await press('Resume workout');
  await press(TC.confirm); await press(TC.confirm); await tap('a-kept-open');
  const [one, two] = stored()[0]!.commands;
  backend.refusing = () => false; clock.mockReturnValue(1000); await retryTop();
  clock.mockReturnValue(1180); await retryTop();
  expect(backend.open.sets.map(set => set.id)).toEqual(['set-1', one!.key]);
  expect(stored()[0]!.commands.map(entry => entry.key)).toEqual([two!.key]);
});

test('a workout that finishes while the phone still reads what it kept gets one queue, so nothing decided later comes back', async () => {
  const backend = recorded(); backend.other({ sets: [savedSet(1), savedSet(2)] });
  await openApp(backend); await press('Resume workout'); backend.failing = offline;
  for (const set of [1, 2]) { await tap(`a-setlog-${set}`); await act(async () => { fireEvent.press(screen.getAllByRole('button', { name: 'Decrease Reps' })[1]!); }); await tap('a-set-save'); }
  await press(BACK); const [first, second] = stored()[0]!.commands.map(({ key }) => key);
  // The phone is slow to read. Meanwhile another one changes both sets and finishes the workout.
  const reading = slow(); mockSlowRead = reading.wait; backend.failing = online; backend.sent.length = 0; await openApp(backend);
  backend.other({ ...finished, sets: [savedSet(1, { reps: 5, revision: 2 }), savedSet(2, { reps: 6, revision: 2 })] });
  await tab('Progress'); await tab('Today');
  const release = backend.hold('PATCH /v1/workout-sessions/open/sets/set-2'); mockSlowRead = null; await reading.end();
  expect(backend.sent.map(({ key }) => key)).toEqual([first, second]);
  await tap('a-kept-open'); await inReview('Discard, Dumbbell row, change to set 1'); await tap('a-kept-discard');
  release(); await settle(); expect(stored()[0]!.commands.map(({ key }) => key)).toEqual([second]);
  await inReview('Try again, Dumbbell row, change to set 2'); await later(120);
  expect(backend.open.sets.map(set => set.reps)).toEqual([5, 7]); expect(stored()).toEqual([]); expect(screen.queryByTestId('a-kept-open')).toBeNull();
  expect(backend.sent).toHaveLength(3);
});

for (const [reason, refuse] of [
  ['A movement can have 100 sets at most.', (backend: ReturnType<typeof recorded>) => backend.other({ sets: Array.from({ length: 100 }, (_, i) => savedSet(i + 1)) })],
  ['That set can’t be saved.', (backend: ReturnType<typeof recorded>) => { backend.refusing = () => true; }],
] as const) test(`a set refused out of sight stays with its reason through restarts until the person decides: ${reason}`, async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout'); refuse(backend);
  const release = backend.hold('POST /v1/workout-sessions/open/sets');
  await press(TC.confirm); await press(BACK); const [{ key }] = stored()[0]!.commands as [{ key: string }];
  release(); await settle(); const kept = `${reason} Not saved, but kept on this phone: 1 set.`;
  for (const _ of ['first', 'second', 'third']) {
    await openApp(backend); await later(120);
    expect(stored()[0]!.commands.map(command => command.key)).toEqual([key]); expect(shown('1 set not saved')).toBe(1); expect(shown(kept)).toBe(1); expect(shown(/waiting to save/)).toBe(0);
  }
  expect(backend.writes).toBe(1); // asked once, and not again by itself
  await press('Resume workout'); await tap('a-kept-open'); expect(within(screen.getByTestId('a-kept-sheet')).getByText(reason)).toBeTruthy();
  await inReview('Close'); await press(BACK); expect(within(sheet()!).getByText(/^Form couldn’t save 1 set to this workout\. It stays on this phone/)).toBeTruthy();
  await inSheet('Leave anyway'); await tab('Today'); expect(shown(kept)).toBe(1);
  await press('Resume workout'); await tap('a-kept-open'); await inReview(/^Discard/); await tap('a-kept-discard');
  expect(stored()).toEqual([]); await press(BACK); expect(sheet()).toBeNull(); await tab('Today'); expect(shown(/not saved/i)).toBe(0);
});

test('a refused set goes again under its own key when the person asks, and does not keep them from finishing', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout');
  backend.refusing = () => true; await press(TC.confirm); const [{ key }] = stored()[0]!.commands as [{ key: string }];
  await tap('a-kept-open'); backend.refusing = () => false; await inReview(/^Try again/);
  expect(backend.open.sets.map(set => set.id)).toEqual(['set-1', key]); expect(stored()).toEqual([]);
  backend.refusing = () => true; await press(TC.confirm); await press('Finish'); await tap('a-finish-confirm');
  expect(backend.open.status).toBe('completed'); expect(screen.getByTestId('a-session-title')).toBeTruthy(); expect(screen.getByText(KEPT)).toBeTruthy(); expect(stored()[0]!.commands).toHaveLength(1);
});

test('a change refused out of sight is kept too, and is made again on the version the person then sees', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout'); backend.failing = offline;
  await tap('a-setlog-1'); await act(async () => { fireEvent.press(screen.getAllByRole('button', { name: 'Decrease Reps' })[1]!); }); await tap('a-set-save'); await press(BACK);
  backend.other({ sets: [savedSet(1, { reps: 5, revision: 2 })] }); backend.failing = online;
  for (const _ of ['first', 'second']) { await openApp(backend); await later(60); expect(shown('1 change not saved')).toBe(1); expect(stored()[0]!.commands).toHaveLength(1); }
  await press('Resume workout'); await tap('a-kept-open'); await inReview(/^Try again/);
  expect(backend.open.sets.map(set => set.reps)).toEqual([7]); expect(stored()).toEqual([]);
});

test('a set refused while the person is in the workout stays too, if the app closes before they read it or another phone finishes', async () => {
  const backend = recorded(); backend.refusing = () => true; await openApp(backend); await press('Resume workout'); await press(TC.confirm);
  expect(shown('That set can’t be saved.')).toBe(1); expect(screen.getByText(KEPT)).toBeTruthy();
  backend.refusing = () => false; await press(TC.confirm); expect(backend.open.sets.map(set => set.setNumber)).toEqual([1, 2]);
  await openApp(backend); expect(shown('1 set not saved')).toBe(1); expect(screen.getByText('2 sets logged')).toBeTruthy();
  backend.other(finished); await tab('Progress'); await tab('Today'); await later(60);
  expect(screen.getByText(KEPT)).toBeTruthy(); expect(shown(/^1 set not saved/)).toBe(0); expect(stored()[0]!.commands).toHaveLength(1); expect(backend.writes).toBe(2);
});

test('a phone that cannot remove what is saved by now tries again now and then, and says nothing', async () => {
  const backend = recorded(); await logOffline(backend); await press(BACK); await tab('Today'); mockFull = true; backend.failing = online; await toFront();
  expect(backend.open.sets).toHaveLength(2); mockReads = 0; await later(600); expect(mockReads).toBeLessThan(60); expect(shown(/waiting to save|not saved/)).toBe(0);
  await openApp(backend); mockReads = 0; await later(600); expect(mockReads).toBeLessThan(60); expect(shown(/waiting to save|not saved/)).toBe(0);
  mockFull = false; await later(60); expect(stored()).toEqual([]); expect(backend.open.sets).toHaveLength(2);
});

test('slow failed deletes retry only local cleanup with backoff after leaving an edited set', async () => {
  const backend = recorded(), firstDelete = slow(); let deletes = 0;
  await openApp(backend); await press('Resume workout'); backend.failing = offline;
  await tap('a-setlog-1'); await fireEvent.press(screen.getAllByRole('button', { name: 'Decrease Reps' })[1]!); await tap('a-set-save');
  await press(BACK); await tab('Today'); backend.sent.length = 0; backend.failing = online;
  mockDelete = async () => {
    if (++deletes === 1) await firstDelete.wait;
    if (deletes <= 11) throw new Error('Synthetic storage failure');
  };
  await toFront(); const reads = mockReads;
  expect(backend.open.sets[0]!.reps).toBe(7); expect(deletes).toBe(1);
  await firstDelete.end();
  expect(backend.sent).toHaveLength(1); expect(mockReads).toBe(reads); expect(deletes).toBe(1);
  await later(5); expect(deletes).toBe(2);
  await later(5); expect(deletes).toBe(2);
  await later(600); expect(deletes).toBe(12);
  expect(stored()).toEqual([]); expect(backend.sent).toHaveLength(1); expect(mockReads - reads).toBeLessThan(3);
});

for (const restart of [false, true]) test(`a finished workout retries only the failed delete of a saved edit (restart: ${restart})`, async () => {
  const backend = recorded(), firstDelete = slow(); let deletes = 0;
  await openApp(backend); await press('Resume workout'); backend.failing = offline;
  await tap('a-setlog-1'); await fireEvent.press(screen.getAllByRole('button', { name: 'Decrease Reps' })[1]!); await tap('a-set-save');
  await press(BACK); await tab('Today'); backend.sent.length = 0;
  mockDelete = async () => {
    if (++deletes === 1) { await firstDelete.wait; throw new Error('Synthetic storage failure'); }
  };
  backend.other(finished); backend.failing = online;
  if (restart) await openApp(backend); else await toFront();
  expect(backend.open.sets[0]!.reps).toBe(7); expect(deletes).toBe(1);
  await firstDelete.end(); expect(deletes).toBe(1);
  await later(60); expect(deletes).toBe(2); expect(stored()).toEqual([]);
  expect(backend.sent).toHaveLength(1);
});

test('a set that only the app holds stays until the person has read that the finished workout refused it', async () => {
  for (const recovers of [true, false]) {
    const backend = recorded(); mockFull = true; await logOffline(backend); await tab('Today');
    backend.other(finished); backend.failing = online; await later(120);
    expect(backend.sent).toEqual([]);
    expect(shown(/^Morning session: 1 set not saved\. .*this phone couldn’t store: 1 set\. Keep the app open/)).toBe(1);
    if (recovers) {
      mockFull = false; await later(120); expect(screen.getByText(KEPT)).toBeTruthy(); expect(stored()[0]!.commands).toHaveLength(1); expect(shown(/Keep the app open/)).toBe(0);
    } else {
      await press(TC.checkSaved); expect(inWorkout()).toBe(true); expect(screen.getByText(/this phone couldn’t store: movement 1, set 2/)).toBeTruthy();
      await press(BACK); await inSheet('Leave without it'); await tab('Today'); expect(shown(/not saved/i)).toBe(0);
    }
    mockDevice.clear(); mockFull = false;
  }
});

test('Back says that a finish is on this phone only once it is', async () => {
  for (const full of [false, true]) {
    const backend = recorded(); await openApp(backend); await press('Resume workout'); backend.failing = offline;
    const writing = slow(); mockSlowWrite = writing.wait; await press('Finish'); await tap('a-finish-confirm'); await press(BACK);
    expect(stored()).toEqual([]); expect(shown(/saved on this phone/)).toBe(0); expect(inWorkout()).toBe(true);
    mockFull = full; mockSlowWrite = null; await writing.end(); expect(inWorkout()).toBe(true);
    if (full) { expect(sheet()).toBeNull(); expect(shown(/^This phone couldn’t store that, so nothing changed\./)).toBeGreaterThan(0); expect(backend.sent).toEqual([]); }
    else { expect(within(sheet()!).getByText(/stays saved on this phone/)).toBeTruthy(); expect(stored()[0]!.finish!.key).toBe(backend.sent[0]!.key); }
    mockFull = false; mockDevice.clear();
  }
});

test('a definite first refusal after leaving is not retried automatically, and the next set goes', async () => {
  const backend = recorded(); await openApp(backend); await press('Resume workout');
  const release = backend.hold('POST /v1/workout-sessions/open/sets');
  backend.refusing = () => true; await press(TC.confirm); await press(TC.confirm);
  const [first, second] = stored()[0]!.commands.map(({ key }) => key);
  await press(BACK); await tab('Today'); backend.refusing = online; release(); await settle(); await later(600);
  expect(backend.sent.filter(({ key }) => key === first)).toHaveLength(1);
  expect(backend.open.sets.map(set => set.id)).toEqual(['set-1', second]); expect(stored()[0]!.commands.map(({ key }) => key)).toEqual([first]);
  expect(shown('1 set not saved')).toBe(1); expect(shown(/waiting to save/)).toBe(0);
});

test('a timed-out set can arrive after a 422 and a read without it, before the next set even across a restart', async () => {
  const backend = recorded(), { fetcher } = backend;
  let arrive: (() => Promise<Response>) | undefined;
  backend.fetcher = (async (url: string, init?: RequestInit) => {
    if (!arrive && init?.method === 'POST' && url.endsWith('/sets')) {
      arrive = () => fetcher(url, init);
      throw new Error('Timed out before the request arrived');
    }
    return fetcher(url, init);
  }) as typeof fetch;
  await openApp(backend); await press('Resume workout'); await press(TC.confirm); await press(TC.confirm);
  const [first, second] = stored()[0]!.commands.map(({ key }) => key);
  backend.refusing = key => key === first; await press(BACK); await tab('Today'); await later(60);
  expect(backend.sent.some(call => call.key === first)).toBe(true);
  expect(backend.open.sets.map(set => set.id)).toEqual(['set-1']);
  expect(shown(TWO)).toBe(1); expect(shown(/not saved/i)).toBe(0);
  await openApp(backend); await later(60); await press('Resume workout');
  expect(screen.queryByTestId('a-kept-open')).toBeNull();
  expect(stored()[0]!.commands.map(command => command.key)).toEqual([first, second]);
  backend.refusing = online; await arrive!(); await press('Check what saved');
  expect(backend.open.sets.map(set => set.id)).toEqual(['set-1', first, second]); expect(stored()).toEqual([]);
});

/* ---------------- another account ---------------- */

test('sets that wait when the person signs out go to no other account, and are sent when that person is back', async () => {
  const backend = recorded(), session = await openApp(backend), quiet = listeners.size; await press('Resume workout');
  backend.failing = offline; await press(TC.confirm); await press(BACK); await tab('Today'); const [first] = backend.sent;
  // The session has ended, and the screens have not gone yet.
  session.signOut(); backend.failing = online; const count = backend.sent.length;
  await toFront(); await later(600); expect(backend.sent).toHaveLength(count); expect(stored()[0]!.commands).toHaveLength(1);
  expect(listeners.size).toBe(quiet); // nothing asks any more
  // Someone else on this phone neither sees nor sends them.
  await openApp(backend, 'basic', false, 'account-2'); await toFront(); await later(600);
  expect(shown(/waiting to save/)).toBe(0); expect(shown(TC.keptUnread)).toBe(0); expect(backend.sent).toHaveLength(count); expect(stored()[0]!.commands).toHaveLength(1);
  await openApp(backend); await later(60);
  expect(backend.sent.slice(count).map(call => call.key)).toEqual([first!.key]); expect(backend.open.sets).toHaveLength(2); expect(stored()).toEqual([]);
});
