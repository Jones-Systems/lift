import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Dimensions } from 'react-native';
import { DISABLED_API_BASE } from '../../src/api/client';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { FormRuntime } from '../../src/FormRuntime';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { Journeys } from '../../src/journeys';
import { resolveLaunch } from '../../src/journeys/launch';
import { timeText } from '../../src/journeys/dates';
import { calendar } from '../../src/journeys/sample/calendar';
import { cueSwap } from '../../src/journeys/shared/cueSwapState';
import { createJournal, decode, encode, journalKey, type Scenario } from '../../src/journeys/sample/journal';
import { initialSetup, routineFor, shorter } from '../../src/journeys/sample/routine';
import type { Direction } from '../../src/journeys/port';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

beforeEach(async () => { await AsyncStorage.clear(); });
afterEach(async () => { await cleanup(); });

const local = (variant: Direction | null, scenario: Scenario = 'fresh') =>
  <MotionProvider reduceMotion><Journeys launch={{ variant, scenario, local: true }} /></MotionProvider>;
const press = async (name: string) => fireEvent.press(await screen.findByLabelText(name));
async function read(key: string) {
  const raw = await AsyncStorage.getItem(key);
  expect(raw).toBeTruthy();
  return decode(raw!, key);
}

test('launch is opt-in and the sample query cannot switch a configured account into local mode', () => {
  const q = (value: string) => new URLSearchParams(value);
  expect(resolveLaunch(undefined, null, DISABLED_API_BASE)).toBeNull();
  expect(resolveLaunch('other', q('journey=dawn&sample=week'), DISABLED_API_BASE)).toBeNull();
  expect(resolveLaunch('form-journeys-v1', null, DISABLED_API_BASE)).toEqual({ variant: null, scenario: 'fresh', local: true });
  expect(resolveLaunch('', q('journey=compare'), DISABLED_API_BASE + '/')).toEqual({ variant: null, scenario: 'fresh', local: true });
  expect(resolveLaunch(undefined, q('journey=tempo&sample=week'), 'https://example.invalid')).toEqual({
    variant: 'tempo', scenario: 'week', local: false,
  });
});

async function mountWithoutKeychain(base: string) {
  const load = jest.fn<() => Promise<string | null>>().mockRejectedValueOnce(new Error('Keychain unavailable'))
    .mockResolvedValue(null);
  const save = jest.fn(async () => {});
  const clear = jest.fn(async () => {});
  const request = jest.fn<typeof fetch>(async () => { throw new Error('No server'); });
  const resources = new FormResources(new FormTransport(base, { load, save, clear }, request));
  await render(<MotionProvider reduceMotion>
    <FormRuntime resources={resources} renderHome={() => null} renderSettings={() => null} />
  </MotionProvider>);
  return { load, save, clear, request };
}

test('an unsigned offline launch offers both samples before sign-in and can retry session storage', async () => {
  const api = await mountWithoutKeychain(DISABLED_API_BASE);
  expect(await screen.findByLabelText('Open Harbor')).toBeTruthy();
  expect(screen.getByLabelText('Open Tempo')).toBeTruthy();
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
  await press('Open Harbor');
  expect(await screen.findByLabelText('Preview my plan')).toBeTruthy();
  await press('Return to comparison');
  await press('Open Tempo');
  expect(await screen.findByLabelText('Quick plan')).toBeTruthy();
  await press('Back to comparison');
  expect(api.load).toHaveBeenCalledTimes(1);
  expect(api.request).not.toHaveBeenCalled();
  expect(api.save).not.toHaveBeenCalled();
  expect(api.clear).not.toHaveBeenCalled();
  await press('Retry sign-in');
  expect(await screen.findByTestId('explore-journeys')).toBeTruthy();
  expect(api.load).toHaveBeenCalledTimes(2);
});

test.each(['https://form.renderer.invalid', 'http://127.0.0.1:47621'])(
  'a configured service at %s keeps account recovery when storage is unavailable', async base => {
    const api = await mountWithoutKeychain(base);
    expect(await screen.findByTestId('screen-error')).toBeTruthy();
    expect(screen.queryByLabelText('Open Harbor')).toBeNull();
    expect(screen.queryByLabelText('Open Tempo')).toBeNull();
    await fireEvent.press(screen.getByText('Try again'));
    expect(await screen.findByTestId('screen-sign-in')).toBeTruthy();
    expect(api.load).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('explore-journeys')).toBeNull();
  },
);

test('sample scopes reject mismatched or damaged journals without overwriting the original', async () => {
  const key = journalKey('harbor', 'week');
  const original = createJournal('week', new Date(2026, 11, 12));
  const raw = encode(original, key);
  expect(decode(raw, key).history[0].sets).toEqual(original.history[0].sets);
  expect(() => decode(raw, journalKey('tempo', 'week'))).toThrow();
  expect(() => decode(raw, journalKey('harbor', 'fresh'))).toThrow();
  original.history[0].sets.push(original.history[0].sets[0]);
  const corrupt = encode(original, key);
  await AsyncStorage.setItem(key, corrupt);
  await render(local('harbor', 'week'));
  await press('Open temporary copy');
  await press('Start workout');
  await press('Confirm set');
  expect(await screen.findByLabelText('Skip rest')).toBeTruthy();
  expect(await AsyncStorage.getItem(key)).toBe(corrupt);
});

test('a booked date requires the chosen resolution, skips survive hydration and history wins over plans', () => {
  const date = '2026-12-07';
  const meta = { id: 'change', createdAt: '2026-12-07T16:00:00Z', fromDate: date };
  const move = { ...meta, kind: 'move' as const, toDate: '2026-12-09' };
  const planned = calendar(initialSetup, [], [move], date).days;
  expect(planned.find(d => d.date === date)?.status).toBe('planned');
  const shifted = calendar(initialSetup, [], [{ ...move, onConflict: 'shift' }], date).days;
  expect(shifted.find(d => d.date === date)).toBeUndefined();
  expect(shifted.find(d => d.date === '2026-12-10')?.movedFrom).toBe('2026-12-09');
  expect(shifted.find(d => d.date === '2026-12-11')).toBeUndefined();
  expect(shifted.find(d => d.date === '2026-12-12')?.movedFrom).toBe('2026-12-11');
  expect(shifted.find(d => d.date === '2026-12-15')?.movedFrom).toBe('2026-12-14');
  const swapped = calendar(initialSetup, [], [{ ...move, onConflict: 'swap' }], date).days;
  expect(swapped.find(d => d.date === date)?.movedFrom).toBe(move.toDate);
  expect(swapped.find(d => d.date === move.toDate)?.movedFrom).toBe(date);
  expect(swapped.find(d => d.date === '2026-12-14')?.status).toBe('planned');
  const journal = createJournal('week', new Date(2026, 11, 12));
  journal.changes = [{ ...meta, kind: 'skip' }];
  const resumed = decode(encode(journal, 'k'), 'k');
  expect(calendar(initialSetup, [], resumed.changes, date).days.find(d => d.date === date)?.status).toBe('skipped');
  expect(calendar(initialSetup, resumed.history, resumed.changes, '2026-12-12').days.find(d => d.date === date)?.status).toBe('done');
});

test('a moved workout keeps only its own time of day, and stored times must belong to a move', () => {
  const date = '2026-12-07';
  const first = { id: 'first', createdAt: '2026-12-07T16:00:00Z', kind: 'move' as const, fromDate: date, toDate: '2026-12-08' };
  const second = { id: 'second', createdAt: '2026-12-07T16:01:00Z', kind: 'move' as const, fromDate: '2026-12-08', toDate: '2026-12-10' };
  const timed = calendar(initialSetup, [], [first], date, { first: { kind: 'exact', at: '18:15' } }).days;
  expect(timed.find(d => d.date === '2026-12-08')?.time).toEqual({ kind: 'exact', at: '18:15' });
  // Moving the same workout again without a time leaves it at any time.
  const again = calendar(initialSetup, [], [first, second], date, { first: { kind: 'evening' } }).days;
  expect(again.find(d => d.date === '2026-12-10')?.time).toBeUndefined();
  expect(again.find(d => d.date === '2026-12-10')?.movedFrom).toBe('2026-12-08');
  expect(['18:15', '00:00', '12:30', '07:05'].map(at => timeText({ kind: 'exact', at }))).toEqual(['6:15 PM', '12:00 AM', '12:30 PM', '7:05 AM']);
  expect(timeText({ kind: 'morning' })).toBe('Morning');
  expect(timeText({ kind: 'any' })).toBe('Any time');
  const journal = createJournal('week', new Date(2026, 11, 12));
  journal.changes = [first, { id: 'rest', createdAt: '2026-12-07T16:02:00Z', kind: 'skip', fromDate: '2026-12-09' }];
  journal.times = { first: { kind: 'evening' } };
  expect(decode(encode(journal, 'k'), 'k').times).toEqual({ first: { kind: 'evening' } });
  expect(() => decode(encode({ ...journal, times: { rest: { kind: 'evening' } } }, 'k'), 'k')).toThrow();
  expect(() => decode(encode({ ...journal, times: { first: { kind: 'exact', at: '25:00' } } }, 'k'), 'k')).toThrow();
  // Journals saved before times existed still load.
  const older = JSON.parse(encode(journal, 'k'));
  delete older.times;
  expect(decode(JSON.stringify(older), 'k').times).toEqual({});
});

test('short blocks rotate through a plan using only confirmed work in this week', () => {
  const date = '2026-12-08';
  const original = routineFor(initialSetup);
  const first = shorter(original, [], date);
  const session = {
    id: 'block', startedAt: date + 'T12:00:00', completedAt: date + 'T12:05:00', routine: first,
    sets: first.moves.map(move => ({ id: move.key, key: move.key, number: 1, kg: move.kg, reps: move.reps })),
  };
  const next = routineFor({ ...initialSetup, minutes: 5 }, 60, [session], date);
  expect([...first.moves, ...next.moves].map(m => m.id)).toEqual(original.moves.map(m => m.id));
  expect(next.moves.every(m => m.sets === 1)).toBe(true);
  expect(shorter(original, [{ ...session, completedAt: null }], date)).toEqual(first);
  expect(shorter(original, [session], '2026-12-14')).toEqual(first);
  expect(shorter(original, [{ ...session, sets: session.sets.slice(0, 1) }], date).moves[0].id).toBe(first.moves[1].id);
  expect(original.moves.every(m => m.sets === 2)).toBe(true);
});

test('an embedded first visit can try the evidence example and start a short block without writing a set', async () => {
  await render(<MotionProvider reduceMotion><Journeys launch={{
    variant: 'harbor', scenario: 'fresh', local: true, embedded: true,
  }} /></MotionProvider>);
  expect(screen.queryByLabelText('Return to comparison')).toBeNull();
  await press('How your week adds up');
  expect(await screen.findByText('25 minutes in all')).toBeTruthy();
  await press('3 blocks');
  expect(screen.getByText('15 minutes in all')).toBeTruthy();
  await press('Try 5 min on my selected days');
  await press('Preview my plan');
  await press('Start now');
  await press('Hide timer');
  expect(screen.queryByLabelText('Hide timer')).toBeNull();
  const value = await read(journalKey('harbor', 'fresh'));
  expect(value.open?.routine.minutes).toBe(5);
  expect(value.open?.sets).toHaveLength(0);
  expect(value.setup.days).toEqual([1, 3, 5]);
  expect(value.history).toHaveLength(0);
});

test('harbor intro previews the week live, changes days by tap and carries the week into review', async () => {
  // A 390-point phone at standard text size; the test renderer otherwise reports doubled text.
  const before = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  const phone = { width: 390, height: 844, scale: 3, fontScale: 1 };
  Dimensions.set({ window: phone, screen: phone });
  try {
    await render(local('harbor'));
    expect(await screen.findByTestId('harbor-tide')).toBeTruthy();
    const day = (name: string) => screen.getByRole('checkbox', { name: new RegExp('^' + name) });
    expect(day('Monday').props.accessibilityValue.text).toBe('20 minutes');
    expect(day('Tuesday').props.accessibilityValue.text).toBe('Rest day');
    await fireEvent.press(day('Tuesday'));
    expect(day('Tuesday').props.accessibilityState.checked).toBe(true);
    expect(screen.getByText('20 min × 4 days = 80 planned minutes')).toBeTruthy();
    for (const name of ['Monday', 'Tuesday', 'Wednesday']) await fireEvent.press(day(name));
    await fireEvent.press(day('Friday'));
    expect(await screen.findByText('Keep at least one day in your week.')).toBeTruthy();
    expect(day('Friday').props.accessibilityState.checked).toBe(true);
    await press('Preview my plan');
    expect(await screen.findByLabelText('Your week: Friday, 20 minutes each')).toBeTruthy();
    await press('Use this plan');
    expect((await read(journalKey('harbor', 'fresh'))).setup.days).toEqual([5]);
  } finally {
    // The tree is still mounted: restoring the window re-renders it.
    await act(async () => { Dimensions.set(before); });
  }
});

test('tempo setup leads with the week, shows minutes on each training day and fills a three-step rail', async () => {
  await render(local('tempo'));
  const rail = async () => (await screen.findByRole('progressbar', { name: 'Setup progress' })).props.accessibilityValue.text;
  expect(await rail()).toBe('Step 1 of 3');
  const day = (name: string) => screen.getByRole('checkbox', { name });
  expect(day('Monday').props.accessibilityValue.text).toBe('20 minutes');
  expect(day('Tuesday').props.accessibilityValue.text).toBe('Rest day');
  expect(screen.getByText('Your week · 3 training days')).toBeTruthy();
  await fireEvent.press(screen.getByText('30 min'));
  expect(day('Monday').props.accessibilityValue.text).toBe('30 minutes');
  await fireEvent.press(day('Tuesday'));
  expect(screen.getByText('Your week · 4 training days')).toBeTruthy();
  await press('Continue');
  expect(await rail()).toBe('Step 2 of 3');
  await press('Preview plan');
  expect(await rail()).toBe('Step 3 of 3');
});

for (const variant of ['harbor', 'tempo'] as const) {
  test(variant + ' takes a fresh visitor from setup to a confirmed set, resumes from storage and saves a partial workout', async () => {
    const harbor = variant === 'harbor';
    const key = journalKey(variant, 'fresh');
    const log = harbor ? 'Confirm set' : 'Log set 1';
    const view = await render(local(null));
    await press(harbor ? 'Open Harbor' : 'Open Tempo');
    await press(harbor ? 'Preview my plan' : 'Quick plan');
    await press('Start now');
    const loadLabel = harbor ? 'One dumbbell' : 'Weight · One dumbbell';
    await press(loadLabel);
    await fireEvent.press(screen.getByRole('button', { name: 'Enter exact value' }));
    await fireEvent.changeText(screen.getByLabelText('Exact ' + loadLabel + ', lb'), '50');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await press(log);
    // Harbor names the next set; Tempo's rest clock reads as one time, however its colon is set.
    expect(await screen.findByText(harbor ? '8 reps with 50 lb' : /^[01]:\d\d$/)).toBeTruthy();
    await press('Pause rest');
    await press(harbor ? 'Undo set' : 'Undo');
    expect((await read(key)).open?.sets).toHaveLength(0);
    await press(log);
    await press('Skip rest');
    await press(harbor ? 'Leave and resume later' : 'Return to Today and keep workout');
    expect(await screen.findByLabelText('Resume workout')).toBeTruthy();
    // The dissolve above the tab bar is decoration: it takes no touches and stays out of the accessibility tree.
    const edges = screen.getAllByTestId('scroll-edge', { includeHiddenElements: true });
    expect(edges.every(edge => edge.props.pointerEvents === 'none')).toBe(true);
    expect(screen.queryByTestId('scroll-edge')).toBeNull();
    if (!harbor) expect(await screen.findByText('Set 2 of 2 · 8 reps · 50 lb')).toBeTruthy();
    const paused = await read(key);
    expect(paused.open?.sets).toHaveLength(1);
    expect(paused.history).toHaveLength(0);
    await view.unmount();

    await render(local(variant));
    if (!harbor) expect(await screen.findByText('Set 2 of 2 · 8 reps · 50 lb')).toBeTruthy();
    await press('Resume workout');
    // Tempo ends a workout from Pause, so the exercise screen has no button that could be read as "finish this exercise".
    if (harbor) await press('Review & finish');
    else { await press('Pause workout'); await press('End workout'); }
    await press('Finish workout');
    expect(await screen.findByLabelText('View workout')).toBeTruthy();
    expect(screen.getByLabelText('This week')).toBeTruthy();
    // The finish names only saved numbers: one set of 8 reps at 50 lb.
    expect(screen.getByText(harbor ? 'You lifted 400 lb' : '400')).toBeTruthy();
    expect(screen.getByText(harbor ? 'Heaviest set · Goblet squat · 50 lb × 8'
      : 'First saved workout · Goblet squat · 50 lb × 8')).toBeTruthy();
    if (harbor) expect(screen.getByText('Your first saved workout. Next time, Form shows how it compares.')).toBeTruthy();
    const completed = await read(key);
    expect(completed.open).toBeNull();
    expect(completed.history).toHaveLength(1);
    expect(completed.history[0].sets).toEqual(paused.open?.sets);
    expect(completed.history[0].id).toBe(paused.open?.id);
    expect(await AsyncStorage.getAllKeys()).toEqual([key]);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test(variant + ' reschedules a workout to another day with a time of day, and undo removes both', async () => {
    const key = journalKey(variant, 'week');
    await render(local(variant, 'week'));
    fireEvent.press(await screen.findByLabelText(variant === 'harbor' ? 'This week' : /^View week/));
    await press('Next week');
    await press('Reschedule');
    expect(screen.getByRole('button', { name: 'Any time' }).props.accessibilityState.selected).toBe(true);
    await press('Evening');
    await press('Move workout');
    expect(await screen.findByText(/^Moved to \w+day, \w+ \d+ · Evening\.$/)).toBeTruthy();
    expect(await screen.findByText(/^\w+day, \w+ \d+ · Evening$/)).toBeTruthy();
    let saved = await read(key);
    expect(saved.changes).toHaveLength(1);
    expect(saved.times).toEqual({ [saved.changes[0].id]: { kind: 'evening' } });
    await press('Undo last schedule change');
    saved = await read(key);
    expect(saved.changes).toHaveLength(0);
    expect(saved.times).toEqual({});
    fireEvent.press(screen.getAllByLabelText(/, Planned$/)[0]);
    await press('Reschedule');
    await press('Exact time');
    expect(screen.getByText('7:00 AM')).toBeTruthy();
    await press('15 minutes later');
    await press('1 hour later');
    expect(screen.getByText('8:15 AM')).toBeTruthy();
    await press('Move workout');
    expect(await screen.findByText(/^Moved to \w+day, \w+ \d+ · 8:15 AM\.$/)).toBeTruthy();
    saved = await read(key);
    expect(Object.values(saved.times ?? {})).toEqual([{ kind: 'exact', at: '08:15' }]);
  });

  test(variant + ' keeps logged sets of a paused workout when its day moves', async () => {
    const harbor = variant === 'harbor';
    const key = journalKey(variant, 'fresh');
    await render(local(variant));
    await press(harbor ? 'Preview my plan' : 'Quick plan');
    await press('Start now');
    await press(harbor ? 'Confirm set' : 'Log set 1');
    await press('Skip rest');
    await press(harbor ? 'Leave and resume later' : 'Return to Today and keep workout');
    const paused = (await read(key)).open;
    expect(paused?.sets).toHaveLength(1);
    fireEvent.press(await screen.findByLabelText(harbor ? 'This week' : /^View week/));
    await press('Next week');
    await press('Reschedule');
    expect(screen.getByText('Your 1 logged set stays saved. Resume from Today whenever you’re ready.')).toBeTruthy();
    await press('Move workout');
    expect(await screen.findByText(/^Moved to /)).toBeTruthy();
    const moved = await read(key);
    expect(moved.changes).toHaveLength(1);
    expect(moved.open).toEqual(paused);
  });
}

test('harbor demo transport slows, steps key poses and replays, and the cue card marks and changes the active cue', async () => {
  const noun = 'demonstration';
  await render(<MotionProvider reduceMotion={false}><Journeys launch={{ variant: 'harbor', scenario: 'fresh', local: true }} /></MotionProvider>);
  await press('Preview my plan');
  await press('Start now');
  expect(await screen.findByLabelText('Pause ' + noun)).toBeTruthy();
  const key = (name: string) => screen.getByRole('button', { name });
  expect(key('Half speed').props.accessibilityState.selected).toBe(false);
  await fireEvent.press(key('Half speed'));
  expect(key('Half speed').props.accessibilityState.selected).toBe(true);
  await fireEvent.press(key('Next key pose'));
  expect(key('Next key pose').props.accessibilityValue.text).toBe('Start, 1 of 4');
  expect(screen.getByLabelText('Play ' + noun)).toBeTruthy();
  await fireEvent.press(key('Next key pose'));
  expect(key('Next key pose').props.accessibilityValue.text).toBe('Middle, 2 of 4');
  await fireEvent.press(key('Replay ' + noun));
  expect(screen.getByLabelText('Pause ' + noun)).toBeTruthy();
  expect(key('Next key pose').props.accessibilityValue?.text).toBeUndefined();
  expect(key('Half speed').props.accessibilityState.selected).toBe(true);

  await press('Cue · 1 of 3. Sit back as if you’re finding a chair.');
  await fireEvent.press(await screen.findByText('Keep your heels on the floor.'));
  await press('Back to workout');
  expect(await screen.findByLabelText('Your cue · 2 of 3. Keep your heels on the floor.')).toBeTruthy();
});

test('tempo keeps the turning figure in view, pauses it, has no speed control, and the cue marks and changes the active cue', async () => {
  await render(<MotionProvider reduceMotion={false}><Journeys launch={{ variant: 'tempo', scenario: 'fresh', local: true }} /></MotionProvider>);
  await press('Quick plan');
  await press('Start now');
  expect(await screen.findByLabelText(/^Goblet squat figure\. Drag sideways to turn it/)).toBeTruthy();
  expect(screen.queryByLabelText(/speed/i)).toBeNull();
  await press('Pause movement');
  expect(await screen.findByLabelText('Play movement')).toBeTruthy();
  await press('Cue · 1 of 3. Sit back as if you’re finding a chair.');
  // The cues take the centre without leaving the workout, and one tap makes another cue lead.
  expect(await screen.findByLabelText('Goblet squat, cues view')).toBeTruthy();
  expect(screen.queryByLabelText('Play movement')).toBeNull();
  await act(async () => { await new Promise(done => setTimeout(done, cueSwap.settle)); });
  await fireEvent.press(await screen.findByText('Keep your heels on the floor.'));
  expect(await screen.findByLabelText('Your cue · 2 of 3. Keep your heels on the floor.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Sit back as if you’re finding a chair.' })).toBeTruthy();
  expect(screen.getByLabelText('Log set 1')).toBeTruthy();
  // The small figure brings the large one back, moving again, with the way to the cues beside it.
  await press('Show Goblet squat larger');
  expect(await screen.findByLabelText('Pause movement')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Show cues' })).toBeTruthy();
});

test('tempo names a personal record and pace only against earlier saved workouts', async () => {
  await render(local('tempo', 'week'));
  // Starting always asks first, and nothing is running until it is confirmed.
  await press('Start workout');
  expect(screen.queryByLabelText('Log set 1')).toBeNull();
  await press('Start now');
  await press('Weight · One dumbbell');
  await fireEvent.press(screen.getByRole('button', { name: 'Enter exact value' }));
  await fireEvent.changeText(screen.getByLabelText('Exact Weight · One dumbbell, lb'), '50');
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
  await press('Log set 1');
  await press('Skip rest');
  await press('Pause workout');
  await press('End workout');
  await press('Finish workout');
  expect(await screen.findByLabelText('Personal record, Goblet squat, 50 lb × 8')).toBeTruthy();
  expect(screen.getByText(/^Pace · .+ per set, rests included$/)).toBeTruthy();
  expect(screen.getByText(/^Last time · .+ per set$/)).toBeTruthy();
});

test('reduced motion holds a still portrait that steps through key poses without playback keys', async () => {
  await render(local('harbor'));
  await press('Preview my plan');
  await press('Start now');
  const step = await screen.findByRole('button', { name: 'Next key pose' });
  expect(step.props.accessibilityValue.text).toBe('Hold, 3 of 4');
  expect(screen.queryByLabelText('Pause demonstration')).toBeNull();
  expect(screen.queryByLabelText('Half speed')).toBeNull();
  await fireEvent.press(step);
  expect(screen.getByRole('button', { name: 'Next key pose' }).props.accessibilityValue.text).toBe('Return, 4 of 4');
  expect(screen.getByText('Return · still pose')).toBeTruthy();
});
