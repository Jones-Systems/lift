// The second tap of a double tap lands on whatever took the button's place. While logging a workout it must do nothing more.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { ApiError } from '../../../src/api/client';
import type { Exercise, PerformedSet, PlanItem, WorkoutSession } from '../../../src/api/domain';
import type { FormResources } from '../../../src/api/resources';
import { WorkoutScreen } from '../../../src/features/training/WorkoutScreen';
import { useWorkout } from '../../../src/features/training/useWorkout';

const mockIds = { last: 0 };
jest.mock('expo-crypto', () => ({ randomUUID: () => `00000000-0000-4000-8000-${String(++mockIds.last).padStart(12, '0')}` }));
beforeEach(() => { jest.useFakeTimers(); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

const LATER = 1000;
const at = '2026-01-02T12:00:00.000Z';
const item = (id: string, exerciseId: string): PlanItem => ({ id, exerciseId, setTarget: 2, repMin: 6, repMax: 8, targetKg: 10 });
const items = [item('a', 'row'), item('b', 'squat')];
const exercise = (id: string, name: string) => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }) as unknown as Exercise;
const exercises = { row: exercise('row', 'Dumbbell row'), squat: exercise('squat', 'Goblet squat') };
const saved = (occurrenceId: string, setNumber: number): PerformedSet => ({ id: `${occurrenceId}-${setNumber}`, occurrenceId, setNumber,
  reps: 8, weightKg: 10, status: 'confirmed', createdAt: at, updatedAt: at, revision: 1 });

/** The real queue behind the real screen. The server takes `answerMs` to answer; null means there is no signal. */
async function open(sets: PerformedSet[] = [], answerMs: number | null = 50) {
  const sent: string[] = [];
  let session: WorkoutSession = { id: 'session', revision: 3, planId: 'plan', planRevision: 1, status: 'active', startedAt: at, completedAt: null, sets,
    planSnapshot: { name: 'Morning session', minutes: 30, items },
    occurrences: [{ id: 'one', itemId: 'a', exerciseId: 'row', position: 0, target: items[0]! },
      { id: 'two', itemId: 'b', exerciseId: 'squat', position: 1, target: items[1]! }] };
  const answer = async () => {
    if (answerMs === null) throw new ApiError(0, 'network_unavailable', 'offline', true);
    await new Promise((done) => setTimeout(done, answerMs));
  };
  const write = async (what: string, set: PerformedSet) => {
    sent.push(what);
    await answer();
    session = { ...session, revision: session.revision + 1, sets: [...session.sets.filter((x) => x.id !== set.id), set] };
    return { set, sessionRevision: session.revision };
  };
  const resources = {
    cues: async () => { throw new Error('none'); },
    workout: async () => { await answer(); return session; },
    addSet: (_: unknown, set: PerformedSet, key: string) => write(`add ${set.occurrenceId} ${set.setNumber}: ${set.reps}`, { ...saved(set.occurrenceId, set.setNumber), ...set, id: key }),
    editSet: (_: unknown, set: PerformedSet, changes: Partial<PerformedSet>) => write(`edit ${set.id}: ${changes.reps}`, { ...set, ...changes, revision: set.revision + 1 }),
    voidSet: (_: unknown, set: PerformedSet) => write(`remove ${set.id}`, { ...set, status: 'voided', revision: set.revision + 1 }),
    completeWorkout: async () => { sent.push('finish'); await answer(); return session = { ...session, status: 'completed', completedAt: at }; },
  } as unknown as FormResources;
  const initial = session;
  function Workout() {
    const workout = useWorkout({ resources, initial, onUnauthenticated() {}, onCompleted() {}, onChanged() {} });
    return <WorkoutScreen resources={resources} appMode="basic" workout={workout} exercises={exercises} loadUnit="kg" stats={null}
      onLeave={() => {}} onOpenCues={() => {}} />;
  }
  await render(<Workout />);
  await wait(LATER);
  return { sent };
}
const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
/** A finger on the glass: a parent that takes the touch keeps it from the button. */
async function touch(target: ReturnType<typeof screen.getByRole>) {
  if (await fireEvent(target, 'startShouldSetResponderCapture') !== true) await fireEvent.press(target);
}
const tap = (id: string) => touch(screen.getByTestId(id));
const tapNamed = (name: string | RegExp) => touch(screen.getByRole('button', { name }));
/** Both taps reach the button as it was drawn for the first one. */
const tapTwiceAtOnce = (id: string) => { const drawn = screen.getByTestId(id); return act(async () => { await touch(drawn); await touch(drawn); }); };
/** The second tap falls on whatever is under the finger by then. */
const doubleTap = async (id: string, then = id) => { await tap(id); await wait(300); await tap(then); };
const primary = () => within(screen.getByTestId('a-workout-primary')).getByText(/./).props.children;

for (const [signal, answerMs] of [['a signal', 50], ['no signal', null]] as const) {
  test(`with ${signal}, two taps on Confirm set before the screen moves on log one set`, async () => {
    const { sent } = await open([], answerMs);
    await tapTwiceAtOnce('a-workout-primary');
    await wait(LATER);
    expect(sent).toEqual(['add one 1: 8']);
    expect(screen.queryByLabelText(/^Set 2 ·/)).toBeNull();
    expect(screen.getByText('Set 2 of 2')).toBeTruthy();
  });

  test(`with ${signal}, a double tap on Confirm set logs one set and shows the next one, and a later tap logs that`, async () => {
    await open([], answerMs);
    await doubleTap('a-workout-primary');
    expect(screen.queryByLabelText(/^Set 2 ·/)).toBeNull();
    expect(screen.getByText('Set 2 of 2')).toBeTruthy();
    expect(screen.getByLabelText(answerMs ? 'Set 1, recorded' : 'Set 1, waiting to save')).toBeTruthy();
    expect(screen.getByLabelText('Set 2, current')).toBeTruthy();
    await wait(300);
    await tap('a-workout-primary');
    expect(screen.getByLabelText(/^Set 1 ·/)).toBeTruthy();
    expect(screen.getByLabelText(/^Set 2 ·/)).toBeTruthy();
  });

  test(`with ${signal}, a double tap on the last set of a movement stays there, and one on Next logs nothing`, async () => {
    await open([saved('one', 1)], answerMs);
    await doubleTap('a-workout-primary');
    expect(screen.getByText('Movement 1 of 2')).toBeTruthy();
    expect(primary()).toBe('Next: Goblet squat');
    await wait(LATER);
    await doubleTap('a-workout-primary');
    expect(screen.getByText('Movement 2 of 2')).toBeTruthy();
    expect(screen.getByText('Set 1 of 2')).toBeTruthy();
    expect(screen.queryByLabelText(/^Set \d ·/)).toBeNull();
  });
}

test('a double tap on Log another set logs one more', async () => {
  const { sent } = await open([saved('one', 1), saved('one', 2), saved('two', 1), saved('two', 2)]);
  await tapTwiceAtOnce('a-log-another');
  await wait(300);
  await tap('a-log-another');
  await wait(LATER);
  expect(sent).toEqual(['add one 3: 8']);
  await tap('a-log-another');
  expect(sent).toEqual(['add one 3: 8', 'add one 4: 8']);
});

test('without a signal the next set starts from the one just logged', async () => {
  await open([], null);
  await tapNamed('Decrease Reps');
  await tap('a-workout-primary');
  await wait(LATER);
  await tap('a-workout-primary');
  expect(screen.getByLabelText(/^Set 1 · 7 reps · 10 kg/)).toBeTruthy();
  expect(screen.getByLabelText(/^Set 2 · 7 reps · 10 kg/)).toBeTruthy();
});

test('a double tap on Next does not ask to finish, one on Finish workout only asks, and one on the answer finishes once', async () => {
  const { sent } = await open([saved('one', 1), saved('one', 2), saved('two', 1), saved('two', 2)]);
  await doubleTap('a-workout-primary');
  expect(primary()).toBe('Finish workout');
  expect(screen.queryByTestId('a-finish-sheet')).toBeNull();
  await wait(LATER);
  await doubleTap('a-workout-primary', 'a-finish-confirm');
  expect(sent).toEqual([]);
  await wait(LATER);
  await tapTwiceAtOnce('a-finish-confirm');
  await wait(LATER);
  expect(sent).toEqual(['finish']);
});

test('a double tap on Save changes changes that set once and logs nothing on the screen behind the sheet', async () => {
  const { sent } = await open([saved('one', 1)]);
  const change = async () => {
    await tap('a-setlog-1');
    await touch(within(screen.getByTestId('a-edit-set')).getByRole('button', { name: 'Decrease Reps' }));
    await wait(LATER);
  };
  await change();
  await tapTwiceAtOnce('a-set-save');
  await wait(LATER);
  expect(sent).toEqual(['edit one-1: 7']);
  await change();
  await doubleTap('a-set-save', 'a-workout-primary');
  await wait(LATER);
  expect(sent).toEqual(['edit one-1: 7', 'edit one-1: 6']);
});

test('a double tap on Remove set removes that set once and logs nothing on the screen behind the sheet', async () => {
  const { sent } = await open([saved('one', 1)]);
  await tap('a-setlog-1');
  await tapTwiceAtOnce('a-set-remove');
  expect(sent).toEqual([]);
  await wait(LATER);
  await tapTwiceAtOnce('a-set-remove-confirm');
  await wait(300);
  await tap('a-workout-primary');
  await wait(LATER);
  expect(sent).toEqual(['remove one-1']);
});

test('a double tap that only closes a sheet logs nothing', async () => {
  const { sent } = await open([saved('one', 1)]);
  for (const [sheet, close] of [['a-workout-finish', 'Keep going'], ['a-all-movements', 'Close']] as const) {
    await tap(sheet);
    await wait(LATER);
    await tapNamed(close);
    await wait(300);
    await tap('a-workout-primary');
    await wait(LATER);
  }
  expect(sent).toEqual([]);
});

test('a double tap on Confirm for a set from another device confirms it once', async () => {
  const { sent } = await open([{ ...saved('one', 1), status: 'draft' }]);
  const confirm = screen.getByRole('button', { name: 'Confirm, set 1' });
  await act(async () => { await touch(confirm); await touch(confirm); });
  await wait(LATER);
  expect(sent).toEqual(['edit one-1: 8']);
});
