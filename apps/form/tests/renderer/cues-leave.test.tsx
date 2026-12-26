import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { CuePreferences } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { ApiError } from '../../src/api/transport';
import { CuesScreen } from '../../src/features/cues/CuesScreen';
import { COPY } from '../../src/features/shared/copy';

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

/** An account that checks revisions the way the API does. `replies` says what happens to the next saves. */
async function mountStored(...replies: ('lose-request' | 'lose-reply')[]) {
  const f = { stored: prefs({ primary: [] }), sent: [] as object[], onBack: jest.fn() };
  const saveCues = async (base: CuePreferences, changes: Partial<CuePreferences>) => {
    const reply = replies.shift(), lost = new ApiError(0, 'network_unavailable', 'Lost', true);
    f.sent.push({ ...changes, from: base.revision });
    if (reply === 'lose-request') throw lost;
    if (base.revision !== f.stored.revision) throw new ApiError(409, 'stale_revision', 'Changed elsewhere');
    const primary = (changes.primary ?? f.stored.primary ?? []).filter(id => changes.kept!.includes(id));
    if (changes.primary && primary.length !== changes.primary.length) throw new ApiError(422, 'invalid_cue_preferences', 'A star needs a kept cue');
    f.stored = { ...f.stored, ...changes, primary, revision: base.revision + 1 };
    if (reply === 'lose-reply') throw lost;
    return f.stored;
  };
  await render(<CuesScreen resources={{ cues: async () => f.stored, saveCues } as unknown as FormResources} exerciseId="goblet-squat"
    exerciseName="Goblet squat" backLabel="Workout" appMode="advanced" onBack={f.onBack} onUnauthenticated={jest.fn()} />);
  await screen.findByTestId('a-cue-1');
  return f;
}
const tryAgain = () => fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
const star = (text: string) => fireEvent.press(screen.getByRole('button', { name: `Star “${text}”` }));

// lose-request: the first save never arrived. lose-reply: it was stored, but the answer was lost.
describe.each(['lose-request', 'lose-reply'] as const)('an unconfirmed save, %s', reply => {
  test.each(['Try again', 'Done'])('%s also saves a cue starred since', async button => {
    const f = await mountStored(reply);
    await removeFirst();
    await press('a-cues-done');
    await star('Knees out');
    if (button === 'Done') await press('a-cues-done'); else await tryAgain();
    expect(f.stored).toMatchObject({ order: ['knees'], rejected: ['chest'], primary: ['knees'], revision: 3 });
    expect(screen.queryByText(COPY.stale)).toBeNull();
    expect(f.onBack).toHaveBeenCalledTimes(1);
  });

  test('Try again with nothing changed since saves once and leaves', async () => {
    const f = await mountStored(reply);
    await removeFirst();
    await press('a-cues-done');
    await tryAgain();
    expect(f.stored).toMatchObject({ order: ['knees'], rejected: ['chest'], revision: 2 });
    expect(screen.queryByText(COPY.stale)).toBeNull();
    expect(f.onBack).toHaveBeenCalledTimes(1);
  });

  test('putting the cue back is saved too', async () => {
    const f = await mountStored(reply);
    await star('Knees out');
    await press('a-cues-done');
    await star('Knees out');
    await press('a-back');
    await press('a-cues-leave-save');
    expect(f.stored).toMatchObject({ primary: [], revision: 3 });
    expect(f.onBack).toHaveBeenCalledTimes(1);
  });
});

test('a cue starred while a save is on its way is not dropped', async () => {
  let finish!: () => void;
  const saveCues = jest.fn((base: CuePreferences, changes: Partial<CuePreferences>) => new Promise<CuePreferences>(resolve => {
    finish = () => resolve(prefs({ primary: [], ...changes, revision: base.revision + 1 }));
  }));
  const onBack = jest.fn();
  await render(<CuesScreen resources={{ cues: async () => prefs({ primary: [] }), saveCues } as unknown as FormResources} exerciseId="goblet-squat"
    exerciseName="Goblet squat" backLabel="Workout" appMode="advanced" onBack={onBack} onUnauthenticated={jest.fn()} />);
  await screen.findByTestId('a-cue-1');
  await removeFirst();
  await press('a-cues-done');
  await star('Knees out');
  await act(async () => { finish(); });
  expect(onBack).not.toHaveBeenCalled();
  await press('a-cues-done');
  expect(saveCues.mock.calls[1]).toMatchObject([{ revision: 2 }, { order: ['knees'], rejected: ['chest'], primary: ['knees'] }]);
  await act(async () => { finish(); });
  expect(onBack).toHaveBeenCalledTimes(1);
});

test('a star on a cue that another device hid meanwhile is not sent', async () => {
  const f = await mountStored('lose-request');
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
  await press('a-cues-done');
  await star('Knees out');
  f.stored = prefs({ revision: 2, kept: ['chest'], order: ['chest'], rejected: ['knees'], primary: [] });
  await tryAgain();
  expect(screen.getByText(COPY.stale)).toBeTruthy();
  expect(screen.getByLabelText('Restore “Knees out”')).toBeTruthy();
  await star('Chest tall');
  await press('a-cues-done');
  expect(f.stored).toMatchObject({ order: ['chest'], rejected: ['knees'], primary: ['chest'] });
  expect(f.onBack).toHaveBeenCalledTimes(1);
});
