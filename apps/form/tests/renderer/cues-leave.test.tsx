import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { CuePreferences } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { ApiError } from '../../src/api/transport';
import { CuesScreen } from '../../src/features/cues/CuesScreen';

afterEach(async () => { await cleanup(); });

const prefs = (over: Partial<CuePreferences> = {}): CuePreferences => ({
  exerciseId: 'goblet-squat', revision: 1, requiredConstraints: [],
  availableCues: [{ id: 'chest', text: 'Chest tall' }, { id: 'knees', text: 'Knees out' }],
  kept: ['chest', 'knees'], rejected: [], order: ['chest', 'knees'], replacementRequested: [], ...over,
} as CuePreferences);

async function mount(saveCues = jest.fn(async (base: CuePreferences, changes: Partial<CuePreferences>) =>
  prefs({ ...changes, revision: base.revision + 1 }))) {
  const onBack = jest.fn(), onUnauthenticated = jest.fn();
  const resources = { cues: async () => prefs(), saveCues } as unknown as FormResources;
  await render(<CuesScreen resources={resources} exerciseId="goblet-squat" exerciseName="Goblet squat" backLabel="Workout"
    appMode="advanced" onBack={onBack} onUnauthenticated={onUnauthenticated} />);
  await screen.findByTestId('a-cue-1');
  return { onBack, saveCues };
}
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const removeFirst = () => fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });

test('Back with nothing changed leaves without a question', async () => {
  const f = await mount();
  await press('a-back');
  expect(f.onBack).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('a-cues-leave')).toBeNull();
});

test('Back with unsaved edits asks, and Keep editing keeps them', async () => {
  const f = await mount();
  await removeFirst();
  await press('a-back');
  expect(f.onBack).not.toHaveBeenCalled();
  expect(screen.getByTestId('a-cues-leave')).toBeTruthy();
  await press('a-cues-leave-keep');
  expect(screen.queryByTestId('a-cues-leave')).toBeNull();
  expect(screen.getByLabelText('Restore “Chest tall”')).toBeTruthy();
  expect(f.onBack).not.toHaveBeenCalled();
  expect(f.saveCues).not.toHaveBeenCalled();
});

test('Discard leaves without saving', async () => {
  const f = await mount();
  await removeFirst();
  await press('a-back');
  await press('a-cues-leave-discard');
  expect(f.onBack).toHaveBeenCalledTimes(1);
  expect(f.saveCues).not.toHaveBeenCalled();
});

test('Save sends the edits once and leaves only after they are saved', async () => {
  let finish!: () => void;
  const saveCues = jest.fn((base: CuePreferences, changes: Partial<CuePreferences>) => new Promise<CuePreferences>(resolve => {
    finish = () => resolve(prefs({ ...changes, revision: base.revision + 1 }));
  }));
  const f = await mount(saveCues);
  await removeFirst();
  await press('a-back');
  await press('a-cues-leave-save');
  // Discard can't take back a save that is already on its way.
  await press('a-cues-leave-discard');
  expect(f.onBack).not.toHaveBeenCalled();
  await act(async () => { finish(); });
  expect(saveCues).toHaveBeenCalledTimes(1);
  expect(saveCues.mock.calls[0]![1]).toMatchObject({ kept: ['knees'], order: ['knees'], rejected: ['chest'] });
  expect(f.onBack).toHaveBeenCalledTimes(1);
});

test('a failed save stays on the screen with the edits and the reason', async () => {
  const f = await mount(jest.fn(async () => { throw new ApiError(500, 'server_error', 'Synthetic failure'); }));
  await removeFirst();
  await press('a-back');
  await press('a-cues-leave-save');
  expect(screen.queryByTestId('a-cues-leave')).toBeNull();
  expect(screen.getByTestId('a-notice')).toBeTruthy();
  expect(screen.getByLabelText('Restore “Chest tall”')).toBeTruthy();
  expect(f.onBack).not.toHaveBeenCalled();
});
