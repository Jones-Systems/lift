// What this phone still has for a workout that another phone finished: it stays in sight until the server has answered or the
// person decides, and it never claims more than is known.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { SourceWorkoutSession } from '../../../src/api/domain';
import type { FormResources } from '../../../src/api/resources';
import type { SourceTrainingResources } from '../../../src/api/sourceTrainingResources';
import { FoundationProvider } from '../../../src/features/shared/foundation';
import { TC } from '../../../src/features/training/copy';
import { KeptSets } from '../../../src/features/training/keptSets';
import { pendingSetStore, type PendingEntry } from '../../../src/features/training/pendingSets';
import { openApp, press, savedSet, server, settle, tab, tap, workout } from '../support/trainingHome';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
const mockDevice = new Map<string, string>(); let mockFull = false, mockLocked = false;
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
  isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => { if (mockLocked) throw new Error('Synthetic locked storage'); return mockDevice.get(key) ?? null; },
  setItemAsync: async (key: string, value: string) => { if (mockFull) throw new Error('Synthetic storage failure'); mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { if (mockFull) throw new Error('Synthetic storage failure'); mockDevice.delete(key); },
}));
afterEach(async () => { await cleanup(); mockDevice.clear(); mockFull = mockLocked = false; });

type Backend = ReturnType<typeof server>;
const ITEM = /pending-sets\.v1/;
const stored = () => [...mockDevice].filter(([key]) => ITEM.test(key)).map(([, text]) => JSON.parse(text) as { commands: { key: string }[] });
const finished = { status: 'completed', completedAt: '2026-01-02T12:30:00.000Z' } as const;
const KEPT = (what: string) => `Not saved, but kept on this phone: ${what} from Morning session.`;
const sheet = () => within(screen.getByTestId('a-kept-sheet'));
const inSheet = async (name: string | RegExp) => { await fireEvent.press(sheet().getByRole('button', { name })); await settle(); };
const key = '00000000-0000-4000-8000-000000000001';
const keep = (sessionId: string, entry: PendingEntry) => pendingSetStore({ baseURL: 'https://form.renderer.invalid', accountId: 'account-1', sessionId })
  .save({ entries: [entry], finish: null, unreadable: [] });
const logTwo = async () => { await press(TC.confirm); await press(TC.confirm); };
/** One rep fewer for set 1. */
const editFirst = async () => { await tap('a-setlog-1'); await act(async () => { fireEvent.press(screen.getAllByRole('button', { name: 'Decrease Reps' })[1]!); }); await tap('a-set-save'); };
/** Without signal this phone does something, and another phone finishes the workout. Then the app is opened again. */
async function leftover(backend: Backend, offline: () => Promise<void>, reopen: () => Promise<unknown> = () => openApp(backend)) {
  await openApp(backend); await press('Resume workout');
  backend.failing = () => true; await offline(); backend.failing = () => false;
  backend.other(finished); await reopen();
}

test('sets that were still waiting when another phone finished the workout stay in sight', async () => {
  const backend = server(); await leftover(backend, logTwo);
  for (const page of ['Today', 'Progress']) { await tab(page); expect(screen.getByText(KEPT('2 sets'))).toBeTruthy(); }
  await press(/^Morning session/); expect(screen.getByTestId('a-session-title')).toBeTruthy(); expect(screen.getByText(KEPT('2 sets'))).toBeTruthy();
  await tap('a-kept-open');
  expect(sheet().getByText('Dumbbell row, set 2')).toBeTruthy(); expect(sheet().getByText('Dumbbell row, set 3')).toBeTruthy();
  expect(sheet().getAllByText('Yours: 8 reps · 10 kg')).toHaveLength(2); expect(sheet().getAllByText(TC.keptSet)).toHaveLength(2);
  expect(sheet().queryByRole('button', { name: /^Try again/ })).toBeNull();
  expect(backend.open.sets).toHaveLength(1); expect(stored()[0]!.commands).toHaveLength(2);
});

test('they stay in sight when another phone has finished more workouts since than the first page of history holds', async () => {
  const backend = server(); await leftover(backend, logTwo, async () => {});
  backend.add(...Array.from({ length: 41 }, (_, i) => workout(`later-${i}`, `Later session ${i}`, finished)));
  let pages = 0; const from = (lost: number) => { pages = 0; backend.failing = route => route === 'GET /v1/history' && ++pages === lost; };
  from(3); await openApp(backend); expect(screen.queryByTestId('a-kept-open')).toBeNull(); // the signal drops on the way back
  from(0); await tab('Progress'); expect(screen.getByText(KEPT('2 sets'))).toBeTruthy();
  await tap('a-kept-open'); for (const _ of [1, 2]) { await inSheet('Discard, Dumbbell row, set 2'); await tap('a-kept-discard'); }
  from(0); await openApp(backend); expect(screen.queryByTestId('a-kept-open')).toBeNull(); expect(pages).toBe(1); // nothing left to look for
});

test('they are shown after leaving the workout too, and not over a workout that is open', async () => {
  const backend = server(); await leftover(backend, logTwo, () => press('Check what saved'));
  expect(screen.getByText(/already finished.*kept on this phone: movement 1, set 2; movement 1, set 3\.$/)).toBeTruthy(); expect(screen.queryByTestId('a-kept-open')).toBeNull();
  expect(backend.writes).toBe(2); // each asked about once, by the workout's own screen
  await press('Back to Workout'); expect(screen.queryByText(KEPT('2 sets'))).toBeNull(); // Back asks first
  await press('Leave anyway'); expect(screen.getByText(KEPT('2 sets'))).toBeTruthy(); expect(stored()[0]!.commands).toHaveLength(2);
});

test('the other tabs say so when a set is refused after the person left the workout by tab', async () => {
  const backend = server(); await leftover(backend, () => press(TC.confirm), async () => {});
  await tab('Today'); await tab('Progress');
  // Nothing is lost, and the workout does not come back as if it were open.
  await tab('Workout'); expect(screen.queryByTestId('screen-workout')).toBeNull();
  for (const page of ['Today', 'Progress']) { await tab(page); expect(screen.getByText(KEPT('1 set'))).toBeTruthy(); }
  expect(stored()[0]!.commands).toHaveLength(1);
});

test('they also say so when the person has seen the refusal in the workout and then leaves it by tab', async () => {
  const backend = server(); await leftover(backend, () => press(TC.confirm), () => press('Check what saved'));
  await tab('Today'); expect(screen.getByText(KEPT('1 set'))).toBeTruthy();
  await tap('a-kept-open'); await inSheet('Discard, Dumbbell row, set 2'); await tap('a-kept-discard');
  expect(stored()).toHaveLength(0);
});

test('a refused set that the phone could not store stays with its workout, and the other tab says that it was finished', async () => {
  const backend = server(); mockFull = true; await leftover(backend, () => press(TC.confirm), async () => {});
  await press('Check what saved'); expect(screen.getByText(/this phone couldn’t store: movement 1, set 2\.$/)).toBeTruthy();
  await tab('Today'); expect(screen.getByText('Morning session was finished on another device.')).toBeTruthy();
  await tab('Workout'); expect(screen.getByText(/this phone couldn’t store: movement 1, set 2\.$/)).toBeTruthy();
});

test('sets kept from an earlier workout stay out of the way of an open one', async () => {
  await keep('done', { key, kind: 'add', set: { occurrenceId: 'occ', reps: 5, weightKg: 10, status: 'confirmed' } });
  await openApp(server()); const text = 'Not saved, but kept on this phone: 1 set from Evening session.'; expect(screen.getByText(text)).toBeTruthy();
  await press('Resume workout'); expect(screen.queryByText(text)).toBeNull();
  await press('Back to Workout'); expect(screen.getByText(text)).toBeTruthy();
});

test('the notices leave room for the page and the tabs, however large the text is and however many workouts have one', async () => {
  const backend = server(); await leftover(backend, logTwo, async () => {});
  await keep('done', { key, kind: 'add', set: { occurrenceId: 'occ', reps: 5, weightKg: 10, status: 'confirmed' } });
  await openApp(backend);
  /** What scrolls, and never gets higher than its share of the screen. */
  const area = (node: ReturnType<typeof screen.getByTestId>) => {
    let at: typeof node | null = node;
    while (at && !(at.type === 'RCTScrollView' && (StyleSheet.flatten(at.props.style as object) as { maxHeight?: unknown }).maxHeight)) at = at.parent;
    return at;
  };
  const [first, second] = screen.getAllByTestId('a-kept-open').map(area);
  expect(first).toBeTruthy(); expect(second).toBe(first);
  expect(StyleSheet.flatten(first!.props.style as object)).toMatchObject({ flexGrow: 0, maxHeight: Dimensions.get('window').height / 3 });
  expect(within(first!).queryByRole('tab')).toBeNull(); expect(screen.getByRole('tab', { name: 'Today' })).toBeTruthy();
});

test('a phone that cannot read its storage yet is asked again', async () => {
  const backend = server(); await leftover(backend, logTwo, async () => {});
  mockLocked = true; await openApp(backend); expect(screen.queryByTestId('a-kept-open')).toBeNull();
  mockLocked = false; await tab('Progress'); expect(screen.getByText(KEPT('2 sets'))).toBeTruthy();
});

test('Finish left open when another phone finished the workout closes, so what was not saved can be read', async () => {
  const backend = server(); await openApp(backend); await press('Resume workout');
  const late = backend.hold('POST /v1/workout-sessions/open/sets'); backend.other(finished);
  await press(TC.confirm); await press('Finish'); expect(screen.getByTestId('a-finish-sheet')).toBeTruthy();
  late(); await settle();
  expect(screen.queryByTestId('a-finish-sheet')).toBeNull(); expect(screen.getByText(/already finished.*kept on this phone: movement 1, set 2\.$/)).toBeTruthy();
});

test('what the server had saved after all is never called unsaved, also if it was corrected since', async () => {
  const backend = server(); await openApp(backend); await press('Resume workout');
  backend.losing = true; await press(TC.confirm); backend.losing = false; expect(backend.open.sets).toHaveLength(2);
  backend.other({ ...finished, sets: backend.open.sets.map(set => set.setNumber === 2 ? { ...set, reps: 3, revision: 2 } : set) });
  await openApp(backend); expect(screen.queryByText(/kept on this phone|Not confirmed/)).toBeNull(); expect(stored()).toEqual([]);
});

test('while an answer is missing the change is only called unconfirmed, and cannot be discarded', async () => {
  const backend = server(); await leftover(backend, editFirst, async () => {});
  backend.failing = route => route.startsWith('PATCH'); await openApp(backend, 'advanced');
  expect(screen.getByText('Not confirmed yet: 1 change from Morning session.')).toBeTruthy();
  await tab('Progress'); await press(/^Morning session/); expect(screen.getByLabelText(/^Set 1\..*Done 8 × 10 kg/)).toBeTruthy(); await tap('a-kept-open');
  expect(sheet().getByText('Dumbbell row, change to set 1')).toBeTruthy(); expect(sheet().getByText(TC.unconfirmed)).toBeTruthy();
  expect(sheet().queryByRole('button', { name: /^Discard/ })).toBeNull();
  const speak = jest.spyOn(AccessibilityInfo, 'announceForAccessibility'); speak.mockClear();
  backend.failing = () => false; await inSheet(/^Try again/);
  expect(speak.mock.calls).toEqual([['Dumbbell row: Set 1 saved. 1 of 3 sets done.']]);
  expect(backend.open.sets[0]).toMatchObject({ reps: 7, revision: 2 }); expect(screen.queryByTestId('a-kept-open')).toBeNull(); expect(stored()).toEqual([]);
  expect(screen.getByLabelText(/^Set 1\..*Done 7 × 10 kg/)).toBeTruthy(); // the page behind it follows
});

test('a removal kept from a finished workout is called a removal while it waits and while it is sent', async () => {
  const backend = server(); backend.other({ sets: [savedSet(1), savedSet(2)] });
  await leftover(backend, async () => { await editFirst(); await tap('a-setlog-2'); await tap('a-set-remove'); await tap('a-set-remove-confirm'); }, async () => {});
  backend.failing = route => route.startsWith('PATCH'); await openApp(backend); await tap('a-kept-open');
  expect(sheet().getByText('Dumbbell row, removal of set 2')).toBeTruthy(); expect(sheet().getByText('Waiting to remove')).toBeTruthy(); expect(sheet().queryByText(TC.waiting)).toBeNull();
  const late = backend.hold('POST /v1/workout-sessions/open/sets/set-2/void'); backend.failing = () => false;
  await inSheet(/^Try again/); expect(sheet().getByText(TC.removing)).toBeTruthy(); expect(sheet().queryByText(TC.saving)).toBeNull();
  late(); await settle(); expect(backend.open.sets[1]!.status).toBe('voided'); expect(stored()).toEqual([]);
});

test('a kept change is only made again on the version the person sees', async () => {
  const backend = server(), correct = (reps: number, revision: number) => backend.other({ sets: [savedSet(1, { reps, revision })] });
  await leftover(backend, editFirst, async () => {}); correct(5, 2); await openApp(backend);
  expect(screen.getByText(KEPT('1 change'))).toBeTruthy(); await tap('a-kept-open');
  for (const [seen, next, revision] of [[5, 6, 3], [6, 4, 4]] as const) {
    expect(sheet().getByText('Yours: 7 reps · 10 kg')).toBeTruthy(); expect(sheet().getByText(`Saved: ${seen} reps · 10 kg`)).toBeTruthy(); expect(sheet().getByText(TC.removeConflict)).toBeTruthy();
    correct(next, revision); await inSheet(/^Try again/); expect(backend.open.sets[0]!.reps).toBe(next);
  }
  await inSheet(/^Try again/); expect(backend.open.sets[0]).toMatchObject({ reps: 7, revision: 5 }); expect(stored()).toEqual([]);
});

test('a kept change to a set that was removed can only be discarded', async () => {
  const backend = server(); await leftover(backend, editFirst, async () => {});
  backend.other({ sets: [savedSet(1, { status: 'voided', revision: 2 })] }); await openApp(backend); await tap('a-kept-open');
  expect(sheet().getByText('Saved: Removed')).toBeTruthy(); expect(sheet().getByText('This set was removed and can’t be edited.')).toBeTruthy();
  expect(sheet().queryByRole('button', { name: /^Try again/ })).toBeNull();
  await inSheet(/^Discard/); await inSheet('Discard'); expect(screen.queryByTestId('a-kept-open')).toBeNull(); expect(stored()).toEqual([]);
});

test('a kept set goes only when the person discards it, and only once the phone has let go of it', async () => {
  const backend = server(); await leftover(backend, logTwo); await tap('a-kept-open');
  await inSheet('Discard, Dumbbell row, set 2'); expect(sheet().getByText('Discard this phone’s copy? Your saved workout and totals won’t change.')).toBeTruthy();
  await inSheet('Keep'); expect(stored()[0]!.commands).toHaveLength(2);
  mockFull = true; await inSheet('Discard, Dumbbell row, set 2'); await inSheet('Discard');
  expect(sheet().getByText('This phone couldn’t store that, so nothing changed.')).toBeTruthy(); expect(sheet().getAllByText(TC.keptSet)).toHaveLength(2);
  mockFull = false; await inSheet('Discard, Dumbbell row, set 2'); await inSheet('Discard');
  expect(sheet().getAllByText(TC.keptSet)).toHaveLength(1); expect(stored()[0]!.commands).toHaveLength(1);
  await openApp(backend); expect(screen.getByText(KEPT('1 set'))).toBeTruthy(); await tap('a-kept-open');
  await inSheet(/^Discard/); await inSheet('Discard'); expect(screen.queryByTestId('a-kept-open')).toBeNull(); expect(stored()).toEqual([]);
  expect(backend.open.sets).toHaveLength(1);
});

test('what this phone cannot read is mentioned until it is discarded, also from the earlier app', async () => {
  const backend = server(); await leftover(backend, logTwo, async () => {});
  const [name] = [...mockDevice.keys()].filter(key => ITEM.test(key));
  for (const damaged of ['{', JSON.stringify({ version: 1, commands: [{ key: 'k', payload: { kind: 'add' } }, { key: 'k', payload: { kind: 'add', set: null } }] })]) {
    mockDevice.set(name!, damaged); await openApp(backend); expect(screen.getByText('This phone can’t read something it kept for this workout.')).toBeTruthy();
    await tap('a-kept-open'); expect(sheet().getByText(/can’t read/)).toBeTruthy(); await inSheet('Discard'); await inSheet('Discard');
    expect(screen.queryByTestId('a-kept-open')).toBeNull(); expect(stored()).toEqual([]);
  }
});

/** The list alone, for a workout from a source plan: its sets hold a performance instead of reps and weight. */
test('a kept change to a source workout shows both performances', async () => {
  const at = '2026-01-02T12:00:00.000Z';
  const performed = (reps: number, value: number, revision: number) => ({ id: 'set-1', occurrenceId: 'occ', setNumber: 1, status: 'confirmed', revision, createdAt: at, updatedAt: at,
    schema: 'form.source-performed-set/v2', performance: { schema: 'form.source-performance/v2', kind: 'repetitions', reps, load: { state: 'knownValue', value, unit: 'kg', basis: 'perSide' } } });
  const session = { id: 'source', revision: 5, status: 'completed', startedAt: at, planSnapshot: { name: 'Source session', schema: 'form.source-prescription-plan/v1' },
    occurrences: [{ id: 'occ', position: 0, exerciseId: 'row', target: { native: { sets: 3 } } }], sets: [performed(6, 12, 2)] } as unknown as SourceWorkoutSession;
  const { schema, status, performance } = performed(7, 10, 1), stale = Object.assign(new Error('Changed'), { status: 409, code: 'stale_revision' });
  const sent: unknown[][] = [], source = { workout: async () => session, editSet: async (...args: unknown[]) => { sent.push(args); throw stale; } } as unknown as SourceTrainingResources;
  await keep('source', { key, kind: 'edit', base: performed(8, 10, 1), changes: { schema, status, performance } } as never);
  await render(<KeptSets sessions={[session]} openIds={[]} onFound={() => {}} unread={false} onRefresh={() => {}} visible accountId="account-1" exercises={{}} loadUnit="kg" isCurrent={() => true} source={source}
    resources={{ api: { baseURL: 'https://form.renderer.invalid' } } as FormResources} onUnauthenticated={() => {}} onChanged={() => {}} onSession={() => {}} />,
  { wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider> });
  await settle(); expect(sent).toHaveLength(1); await tap('a-kept-open');
  expect(sheet().getByText('Movement 1, change to set 1')).toBeTruthy();
  expect(sheet().getByText('Yours: 7 reps · 10 kg each side')).toBeTruthy(); expect(sheet().getByText('Saved: 6 reps · 12 kg each side')).toBeTruthy();
});

test('the question before a kept set is discarded is spoken, because it replaces the button that was pressed', async () => {
  const backend = server(); await leftover(backend, logTwo); await tap('a-kept-open');
  const speak = jest.spyOn(AccessibilityInfo, 'announceForAccessibility'); speak.mockClear();
  await inSheet('Discard, Dumbbell row, set 2');
  expect(speak.mock.calls).toEqual([[TC.discardConfirm]]);
  await inSheet('Keep'); await inSheet('Discard, Dumbbell row, set 3');
  expect(speak.mock.calls).toEqual([[TC.discardConfirm], [TC.discardConfirm]]);
});

test('Add to this workout sends only the chosen set, with the tap time and key that survived a restart', async () => {
  const backend = server(), before = new Date().toISOString();
  await leftover(backend, logTwo, async () => {});
  const [first, second] = stored()[0]!.commands as { key: string; performedAt: string }[];
  expect(first!.performedAt >= before && first!.performedAt <= new Date().toISOString()).toBe(true);
  await openApp(backend);
  expect(backend.open.sets).toHaveLength(1);
  expect(backend.adds.map(({ body }) => body.allowCompleted)).toEqual([undefined, undefined]);
  await tap('a-kept-open');
  expect(sheet().getByRole('button', { name: 'Discard, Dumbbell row, set 2' })).toBeTruthy();
  await inSheet('Add to this workout, Dumbbell row, set 2');
  expect(backend.adds).toHaveLength(3);
  for (const i of [0, 2]) {
    const { key: sent, body } = backend.adds[i]!;
    expect(sent).toBe(first!.key);
    expect(body).toMatchObject({ version: 2, performedAt: first!.performedAt, id: sent, next: true });
    expect(Date.parse(String(body.clientNow))).toBeGreaterThanOrEqual(Date.parse(first!.performedAt));
  }
  expect(backend.adds[2]!.body.allowCompleted).toBe(true);
  expect(backend.open).toMatchObject(finished);
  expect(backend.open.sets.map(s => s.id)).toEqual(['set-1', first!.key]);
  expect(stored()[0]!.commands.map(c => c.key)).toEqual([second!.key]);
  await openApp(backend);
  expect(backend.adds).toHaveLength(3);
  await tap('a-kept-open'); await inSheet(/^Discard/); await tap('a-kept-discard');
  expect(stored()).toEqual([]);
});

test('a kept set spanning a revision jump hides obsolete minutes until a successful read', async () => {
  const first = savedSet(1, { createdAt: '2026-01-02T12:05:00.000Z' });
  const performedAt = '2026-01-02T12:10:00.000Z';
  const backend = server([workout('open', 'Morning session', { ...finished, sets: [first], durationMinutes: 7 })]);
  await keep('open', { key, kind: 'add', performedAt, set: { occurrenceId: 'occ', reps: 5, weightKg: 10, status: 'confirmed' } });
  await openApp(backend);
  expect(backend.open.revision).toBe(3);
  expect(backend.adds).toHaveLength(1);
  backend.other({ sets: [{ ...first, reps: 6, revision: 2 }] });
  await tab('Progress'); await press(/^Morning session/);
  expect(screen.getByText(/\b7 min\b/)).toBeTruthy();
  await tap('a-kept-open');
  backend.setTime = () => ({ createdAt: '2026-01-02T15:20:00.000Z', performedAt });
  backend.failing = route => route === 'GET /v1/history' || route === 'GET /v1/workout-sessions/open';
  await inSheet(/^Add to this workout/);
  expect(backend.open).toMatchObject({ ...finished, revision: 5 });
  expect(backend.adds.map(call => call.key)).toEqual([key, key]);
  expect(screen.getByText('2 sets logged')).toBeTruthy();
  expect(screen.queryByText(/\b\d+ min\b/)).toBeNull();
  backend.failing = () => false;
  await tab('Progress');
  expect(screen.getByText(/\b12 min\b/)).toBeTruthy();
  expect(stored()).toEqual([]);
});

test('a legacy kept set cannot supply minutes while a newer set from another phone is missing', async () => {
  const first = savedSet(1, { createdAt: '2026-01-02T12:05:00.000Z' });
  const backend = server([workout('open', 'Morning session', { ...finished, sets: [first], durationMinutes: 7 })]);
  const set = { occurrenceId: 'occ', reps: 5, weightKg: 10, status: 'confirmed' } as const;
  await keep('open', { key, kind: 'add', set });
  await openApp(backend, 'advanced');
  expect(backend.open.revision).toBe(3);
  expect(backend.adds).toEqual([{ key, body: { ...set, id: key, next: true } }]);
  const edited = { ...first, reps: 6, revision: 2 };
  backend.other({ sets: [edited] });
  await tab('Progress'); await press(/^Morning session/);
  expect(screen.getByLabelText(/^Set 1\..*Done 6 × 10 kg/)).toBeTruthy();
  expect(screen.getByText(/\b7 min\b/)).toBeTruthy();
  await tap('a-kept-open');
  const offline = savedSet(2, { createdAt: '2026-01-02T15:15:00.000Z', performedAt: '2026-01-02T12:10:00.000Z' });
  backend.other({ sets: [edited, offline], durationMinutes: 12 });
  backend.setTime = () => ({ createdAt: '2026-01-02T15:20:00.000Z' });
  const failed = new Set<string>();
  backend.failing = route => {
    if (route !== 'GET /v1/history' && route !== 'GET /v1/workout-sessions/open') return false;
    failed.add(route); return true;
  };
  await inSheet(/^Add to this workout/);
  expect(backend.open).toMatchObject({ ...finished, revision: 6 });
  expect(backend.adds).toHaveLength(2);
  expect(backend.adds[1]).toEqual({ key, body: { ...set, id: key, next: true, version: 2, allowCompleted: true } });
  expect(failed).toEqual(new Set(['GET /v1/history', 'GET /v1/workout-sessions/open']));
  expect(screen.getByText(/2 confirmed sets/)).toBeTruthy();
  expect(screen.queryByText(/\b\d+ min\b/)).toBeNull();
  backend.failing = () => false;
  await tab('Progress');
  expect(screen.getByText(/3 confirmed sets/)).toBeTruthy();
  expect(screen.getByText(/\b12 min\b/)).toBeTruthy();
  expect(stored()).toEqual([]);
});

test('an older kept set can be added without inventing a tap time, and a lost answer never duplicates it', async () => {
  const backend = server();
  await keep('open', { key, kind: 'add', set: { occurrenceId: 'occ', reps: 5, weightKg: 10, status: 'confirmed' } });
  backend.other(finished); await openApp(backend); await tap('a-kept-open');
  backend.losing = true; await inSheet(/^Add to this workout/);
  expect(backend.adds[1]!.body).toEqual({ version: 2, allowCompleted: true, next: true, id: key, occurrenceId: 'occ', reps: 5, weightKg: 10, status: 'confirmed' });
  expect(sheet().queryByRole('button', { name: /^Discard|^Add to this workout/ })).toBeNull();
  backend.losing = false; await openApp(backend);
  expect(backend.open.sets.filter(s => s.id === key)).toHaveLength(1);
  expect(backend.adds).toHaveLength(2); expect(stored()).toEqual([]);
});
