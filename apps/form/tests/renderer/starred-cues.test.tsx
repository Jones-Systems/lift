import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { AppMode, CuePreferences } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { ApiError } from '../../src/api/transport';
import { CuesScreen } from '../../src/features/cues/CuesScreen';
import { COPY } from '../../src/features/shared/copy';

afterEach(async () => { await cleanup(); });

const TEXT = { chest: 'Chest tall', knees: 'Knees out', brace: 'Brace first' };
const prefs = (over: Partial<CuePreferences> = {}): CuePreferences => ({
  exerciseId: 'goblet-squat', revision: 1, requiredConstraints: [{ id: 'range', text: 'Comfortable range', required: true }],
  availableCues: Object.entries(TEXT).map(([id, text]) => ({ id, text, required: false })),
  kept: ['chest', 'knees', 'brace'], rejected: [], order: ['chest', 'knees', 'brace'], replacementRequested: [], primary: [], ...over,
});
async function mount(appMode: AppMode, initial: CuePreferences | (() => CuePreferences) = prefs(), save?: (base: CuePreferences, changes: Partial<CuePreferences>) => Promise<CuePreferences>) {
  const saveCues = jest.fn(save ?? (async (base: CuePreferences, changes: Partial<CuePreferences>) => ({ ...base, ...changes, revision: base.revision + 1 })));
  const onBack = jest.fn(), onSaveAttempted = jest.fn();
  await render(<CuesScreen resources={{ cues: async () => (typeof initial === 'function' ? initial() : initial), saveCues } as unknown as FormResources} exerciseId="goblet-squat"
    exerciseName="Goblet squat" backLabel="Workout" appMode={appMode} onBack={onBack} onUnauthenticated={jest.fn()} onSaveAttempted={onSaveAttempted} />);
  await screen.findByTestId('a-cue-1');
  return { saveCues, onBack, onSaveAttempted };
}
const star = (text: string) => screen.getByRole('button', { name: `Star “${text}”` });
const selected = (text: string) => star(text).props.accessibilityState?.selected === true;
const done = async () => { await fireEvent.press(screen.getByTestId('a-cues-done')); await act(async () => { await new Promise(r => setImmediate(r)); }); };

for (const mode of ['basic', 'advanced'] as const) {
  test(`${mode}: two cues can be starred, a third is refused, and the order of starring is saved`, async () => {
    const f = await mount(mode);
    await fireEvent.press(star(TEXT.knees));
    await fireEvent.press(star(TEXT.chest));
    expect([selected(TEXT.chest), selected(TEXT.knees), selected(TEXT.brace)]).toEqual([true, true, false]);
    await fireEvent.press(star(TEXT.brace));
    expect(selected(TEXT.brace)).toBe(false);
    expect(screen.getByText(COPY.starLimit)).toBeTruthy();
    await fireEvent.press(star(TEXT.knees));
    expect(screen.queryByText(COPY.starLimit)).toBeNull();
    await fireEvent.press(star(TEXT.brace));
    await done();
    expect(f.saveCues.mock.calls[0]![1].primary).toEqual(['chest', 'brace']);
    expect(f.onSaveAttempted).toHaveBeenCalledTimes(1);
    expect(f.onBack).toHaveBeenCalledTimes(1);
  });
}

test('hiding a starred cue drops its star, and restoring it does not bring the star back', async () => {
  const f = await mount('advanced', prefs({ primary: ['chest'] }));
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });
  await fireEvent.press(screen.getByLabelText('Restore “Chest tall”'));
  expect(selected(TEXT.chest)).toBe(false);
  await done();
  expect(f.saveCues.mock.calls[0]![1].primary).toEqual([]);
});

test('after a conflict the screen shows the saved cues, and the next Done keeps a star set on another device', async () => {
  let server = prefs();
  const f = await mount('advanced', () => server, async (base, changes) => {
    if (base.revision !== server.revision) throw new ApiError(409, 'stale_revision', 'Changed elsewhere');
    return (server = { ...server, ...changes, revision: server.revision + 1 });
  });
  server = prefs({ revision: 2, primary: ['brace'] });
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
  await done();
  expect(screen.getByText(COPY.stale)).toBeTruthy();
  expect(selected(TEXT.brace)).toBe(true);
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
  await done();
  expect(server).toMatchObject({ revision: 3, order: ['knees', 'chest', 'brace'], primary: ['brace'] });
  expect(f.onBack).toHaveBeenCalledTimes(1);
});

test('a save that did not touch the stars does not send them', async () => {
  const f = await mount('advanced', prefs({ primary: ['brace'] }));
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
  await done();
  expect(f.saveCues.mock.calls[0]![1]).not.toHaveProperty('primary');
});

test('a required cue has no star', async () => {
  await mount('advanced');
  expect(screen.getByText('Comfortable range')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Star “Comfortable range”' })).toBeNull();
});

test('an API that does not report stars disables them with a reason and is never sent the field', async () => {
  const f = await mount('advanced', prefs({ primary: null }));
  expect(star(TEXT.chest).props.accessibilityState).toMatchObject({ disabled: true, selected: false });
  expect(screen.getByText(COPY.starUnavailable)).toBeTruthy();
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
  await done();
  expect(f.saveCues.mock.calls[0]![1]).not.toHaveProperty('primary');
});

test('a save that could not be confirmed still tells the workout to read its cues again', async () => {
  const f = await mount('basic', prefs(), async () => { throw new ApiError(0, 'network_unavailable', 'Lost', true); });
  await fireEvent.press(star(TEXT.chest));
  await done();
  expect(f.onBack).not.toHaveBeenCalled();
  expect(f.onSaveAttempted).toHaveBeenCalledTimes(1);
  expect(selected(TEXT.chest)).toBe(true);
});
