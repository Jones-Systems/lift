// Logging a workout with VoiceOver: every action in a logged set can be reached, and results are said aloud.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Exercise, PerformedSet, PlanItem, WorkoutSession } from '../../../src/api/domain';
import type { FormResources } from '../../../src/api/resources';
import { HiddenScreens } from '../../../src/features/shared/ui';
import { TC } from '../../../src/features/training/copy';
import { SetLogRow, TargetTable } from '../../../src/features/training/parts';
import { WorkoutScreen } from '../../../src/features/training/WorkoutScreen';

const at = '2026-01-02T12:00:00.000Z';
let said: string[] = [];
beforeEach(() => {
  said = [];
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(text => { said.push(text); });
});
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

const target = (id: string, exerciseId: string): PlanItem => ({ id, exerciseId, setTarget: 2, repMin: 6, repMax: 8, targetKg: 10 });
const set = (setNumber: number, over: Partial<PerformedSet> = {}): PerformedSet => ({ id: `set-${over.occurrenceId ?? 'one'}-${setNumber}`,
  occurrenceId: 'one', setNumber, reps: 8, weightKg: 10, status: 'confirmed', createdAt: at, updatedAt: at, revision: 1, ...over });
const session = (sets: PerformedSet[]): WorkoutSession => {
  const items = [target('a', 'row'), target('b', 'squat')];
  return { id: 'session', revision: 3, planId: 'plan', planRevision: 1, status: 'active', startedAt: at, completedAt: null, sets,
    planSnapshot: { name: 'Morning session', minutes: 30, items },
    occurrences: [{ id: 'one', itemId: 'a', exerciseId: 'row', position: 0, target: items[0]! },
      { id: 'two', itemId: 'b', exerciseId: 'squat', position: 1, target: items[1]! }] };
};
const exercise = (id: string, name: string) => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }) as unknown as Exercise;
const exercises = { row: exercise('row', 'Dumbbell row'), squat: exercise('squat', 'Goblet squat') };
const resources = { cues: async () => { throw new Error('none'); }, voidSet: async () => {} } as unknown as FormResources;

function screenFor(sets: PerformedSet[], over: Record<string, unknown> = {}) {
  const workout = { session: session(sets), commands: [], notice: null, complete: null, refresh: { state: 'idle', error: null },
    logSet: () => true, editSet: () => true, voidSet: () => true, retryCommand() {}, async reconcile() {}, resetFinish() {},
    dismissNotice() {}, async finish() {}, ...over } as unknown as React.ComponentProps<typeof WorkoutScreen>['workout'];
  return <WorkoutScreen resources={resources} appMode="basic" workout={workout} exercises={exercises} loadUnit="kg" stats={null}
    onLeave={() => {}} onOpenCues={() => {}} />;
}
async function open(sets: PerformedSet[], over?: Record<string, unknown>) {
  const view = await render(screenFor(sets, over));
  await act(async () => {});
  return { show: async (next: PerformedSet[], change?: Record<string, unknown>) => { await view.rerender(screenFor(next, change)); await act(async () => {}); } };
}

/** iPhone hides everything inside an accessible element, so a button in one cannot be reached. */
function hidden(element: ReturnType<typeof screen.getByRole>): boolean {
  for (let node = element.parent; node; node = node.parent) if (node.props.accessible === true) return true;
  return false;
}

test('Try again in an unconfirmed set can be reached and says which set it is for', async () => {
  const retry = jest.fn();
  await render(<SetLogRow n={2} reps={8} weightKg={10} unit="kg" status="unknown" onRetry={retry} />);
  const button = screen.getByRole('button', { name: `${TC.tryAgain}, set 2` });
  expect(hidden(button)).toBe(false);
  await fireEvent.press(button);
  expect(retry).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Set 2 · 8 reps · 10 kg, Not confirmed')).toBeTruthy();
});

test('Confirm in a set from another device can be reached, and the set itself still opens for editing', async () => {
  const confirm = jest.fn(), edit = jest.fn();
  await render(<SetLogRow n={1} reps={8} weightKg={10} unit="kg" status="draft" onPress={edit} onConfirm={confirm} testID="row" />);
  const button = screen.getByRole('button', { name: 'Confirm, set 1' });
  expect(hidden(button)).toBe(false);
  await fireEvent.press(button);
  expect([confirm.mock.calls.length, edit.mock.calls.length]).toEqual([1, 0]);
  await fireEvent.press(screen.getByRole('button', { name: 'Set 1 · 8 reps · 10 kg, Not confirmed' }));
  await fireEvent.press(screen.getByTestId('row'));
  expect([confirm.mock.calls.length, edit.mock.calls.length]).toEqual([1, 2]);
});

test('Try again in the Advanced table can be reached and says which set it is for', async () => {
  const retry = jest.fn();
  await render(<TargetTable target={target('a', 'row')} loadLabel="kg" unit="kg" onRetry={retry}
    rows={[{ n: 2, set: null, status: 'unknown', current: false, reps: 8, weightKg: 10 }]} />);
  const button = screen.getByRole('button', { name: `${TC.tryAgain}, set 2` });
  expect(hidden(button)).toBe(false);
  await fireEvent.press(button);
  expect(retry).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText(/^Set 2\. Target .* Done 8 × 10 kg, Not confirmed$/).props.accessible).toBe(true);
});

test('a set is announced once it is saved, with how many are done, and never for sets already there', async () => {
  const view = await open([set(1)]);
  expect(said).toEqual([]);
  await view.show([set(1), set(2, { status: 'draft' })]);
  expect(said).toEqual([]);
  await view.show([set(1), set(2, { revision: 2 })]);
  expect(said).toEqual(['Set 2 saved. 2 of 2 sets done.']);
  await view.show([set(1), set(2, { revision: 2 })]);
  expect(said).toHaveLength(1);
});

test('a hidden workout stays quiet and does not replay a save when it returns', async () => {
  const workout = (hidden: boolean, sets: PerformedSet[]) =>
    <HiddenScreens hidden={hidden}>{screenFor(sets, { notice: sets.length ? { kind: 'info', text: 'Saved.' } : null })}</HiddenScreens>;
  const view = await render(workout(true, []));
  await view.rerender(workout(true, [set(1)]));
  await view.rerender(workout(false, [set(1)]));
  expect(said).toEqual([]);
  await view.rerender(workout(false, [set(1), set(2)]));
  expect(said).toEqual(['Set 2 saved. 2 of 2 sets done.']);
});

test('a changed or removed set is announced, and so is one saved for another movement', async () => {
  // The first movement is done, so the screen opens on the second.
  const view = await open([set(1), set(2)]);
  await view.show([set(1, { reps: 7, revision: 2 }), set(2)]);
  await view.show([set(1, { reps: 7, revision: 2 }), set(2, { status: 'voided', revision: 2 })]);
  await view.show([set(1, { reps: 7, revision: 2 }), set(2, { status: 'voided', revision: 2 }), set(1, { occurrenceId: 'two' })]);
  expect(said).toEqual(['Dumbbell row: Set 1 saved. 2 of 2 sets done.',
    'Dumbbell row: Set 2 removed. 1 of 2 sets done.', 'Set 1 saved. 1 of 2 sets done.']);
});

test('a set that waits for an earlier one says so once, in its row and aloud, and Try again on the earlier one stays reachable', async () => {
  const add = (key: string, status: string, waiting: PerformedSet) => ({ key, state: { status }, payload: { kind: 'add', set: waiting } });
  const remove = { key: 'c', state: { status: 'idle' }, payload: { kind: 'void', setId: 'set-one-1' } };
  const view = await open([set(1)], { commands: [add('a', 'pending', set(2))] });
  expect(said).toEqual([]);
  await view.show([set(1)], { commands: [add('a', 'unknown', set(2)), add('b', 'idle', set(3))] });
  expect(said).toEqual(['Set 3 waiting to save.']);
  expect(screen.getByLabelText('Set 3 · 8 reps · 10 kg, Waiting to save').props.accessible).toBe(true);
  expect(hidden(screen.getByRole('button', { name: `${TC.tryAgain}, set 2` }))).toBe(false);
  await view.show([set(1)], { commands: [add('a', 'unknown', set(2)), add('b', 'idle', set(3)), remove] });
  expect(said.at(-1)).toBe('Set 1 waiting to remove.');
  await view.show([set(1), set(2)], { commands: [add('b', 'pending', set(3)), remove] });
  await view.show([set(1), set(2), set(3)], { commands: [{ ...remove, state: { status: 'pending' } }] });
  await view.show([set(1, { status: 'voided', revision: 2 }), set(2), set(3)]);
  expect(said.slice(2)).toEqual(['Set 2 saved. 2 of 2 sets done.', 'Set 3 saved. 3 of 2 sets done.', 'Set 1 removed. 2 of 2 sets done.']);
});

test('a correction that waits for an earlier set is still said to wait as a change', async () => {
  const change = { key: 'c', state: { status: 'idle' }, payload: { kind: 'edit', setId: 'set-one-1', changes: { reps: 9, weightKg: 10 } } };
  const view = await open([set(1)]);
  await view.show([set(1)], { commands: [change] });
  expect(said).toEqual(['Change to set 1 waiting to save.']);
});

test('the list identifies the current movement and both entries describe progress', async () => {
  await open([set(1)]);
  await fireEvent.press(screen.getByTestId('a-all-movements'));
  expect(screen.getByRole('button', { name: 'Dumbbell row, 1 of 2 sets done', selected: true })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Goblet squat, 0 of 2 sets done', selected: false })).toBeTruthy();
});

test('the Advanced table disables editing while a set is saving', async () => {
  const edit = jest.fn();
  await render(<TargetTable target={target('a', 'row')} loadLabel="kg" unit="kg" onPress={edit}
    rows={[{ n: 1, set: set(1), status: 'pending', current: false }]} />);
  const row = screen.getByRole('button', { name: /^Set 1\. Target/ });
  expect(row).toBeDisabled();
  await fireEvent.press(row);
  expect(edit).not.toHaveBeenCalled();
});

test('the next set in the Advanced table is identified without its highlight', async () => {
  await render(<TargetTable target={target('a', 'row')} loadLabel="kg" unit="kg"
    rows={[{ n: 2, set: null, status: 'saved', current: true }]} />);
  expect(screen.getByLabelText(/^Current set 2\. Target/)).toBeTruthy();
  expect(screen.getByText('Current')).toBeTruthy();
});

test('moving to the next movement is announced', async () => {
  await open([set(1), set(2)]);
  // Resuming starts at the first unfinished movement; go back, then on.
  await fireEvent.press(screen.getByTestId('a-all-movements'));
  await fireEvent.press(screen.getByRole('button', { name: /^Dumbbell row/ }));
  expect(said).toEqual(['Dumbbell row. Movement 1 of 2.']);
  await fireEvent.press(screen.getByTestId('a-workout-primary'));
  expect(said.at(-1)).toBe('Goblet squat. Movement 2 of 2.');
  expect(said).toHaveLength(2);
});

test('finishing, waiting for sets and a failed refresh are announced', async () => {
  const view = await open([set(1)]);
  await view.show([set(1)], { complete: { state: { status: 'pending' } } });
  expect(said).toEqual([TC.finishPending]);
  await view.show([set(1)], { refresh: { state: 'idle', error: { status: 0, code: 'network_unavailable', message: 'offline', unknownOutcome: false } } });
  expect(said).toHaveLength(2);
  const command = { key: 'k', state: { status: 'pending' }, payload: { kind: 'add', set: set(2) } };
  await view.show([set(1)], { commands: [command] });
  expect(said).toHaveLength(2);
  await fireEvent.press(screen.getByTestId('a-workout-finish'));
  expect(said.at(-1)).toBe('Waiting for your sets to save first.');
});

test('a correction that is refused or not stored while Finish waits for it is shown there, and said once', async () => {
  const finish = jest.fn(async () => {}), retry = jest.fn();
  const change = { key: 'c', state: { status: 'pending' }, payload: { kind: 'edit', setId: 'set-one-1', changes: { reps: 9 } } };
  const view = await open([set(1)], { commands: [change], finish });
  await fireEvent.press(screen.getByTestId('a-workout-finish'));
  const confirm = () => within(screen.getByTestId('a-finish-sheet')).getByRole('button', { name: 'Finish workout' });
  await fireEvent.press(confirm());
  for (const text of [TC.removeConflict, 'The phone couldn’t store that, so nothing changed.']) {
    await view.show([set(1)], { notice: { kind: 'info', text }, finish });
    expect(within(screen.getByTestId('a-finish-sheet')).getByText(text)).toBeTruthy();
    expect(said.filter(line => line === text)).toHaveLength(1);
  }
  await view.show([set(1)], { notice: { kind: 'error', text: 'Not saved.', retryKey: 'c' }, retryCommand: retry, finish });
  await fireEvent.press(within(screen.getByTestId('a-finish-sheet')).getByRole('button', { name: TC.tryAgain }));
  expect(retry).toHaveBeenCalledWith('c');
  expect(finish).not.toHaveBeenCalled();
  await fireEvent.press(confirm());
  expect(finish).toHaveBeenCalledTimes(1);
});
