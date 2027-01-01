// Doing a workout: what opens first, what never moves, what can change on the way, and what the finish adds up.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { screens } from '../../src/whole/areas';
import { answerTry, canWarm, instead, laterNow, moreNow, notToday, warmAgain, warmNow, warmUpFor, yours } from '../../src/whole/areas/workout/moves';
import { resultsOf } from '../../src/whole/areas/workout/results';
import { answerFor } from '../../src/whole/core/care';
import { beginWorkout, endRest, finishWorkout, logSet, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';
import { WholeApp } from '../../src/whole/Shell';

// The moving pictures need a frame clock the test runtime does not have.
jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
// Real time, moved on by as much as a test asks, so animations still run.
const real = Date.now.bind(Date); let ahead = 0, now: jest.SpiedFunction<typeof Date.now>;
beforeEach(() => { ahead = 0; now = jest.spyOn(Date, 'now').mockImplementation(() => real() + ahead); });
afterEach(async () => { await cleanup(); now.mockRestore(); });
const open = (at: string, state?: string) => render(<WholeApp start={() => launch(at, state)} />);
/** A tap a second after the last one, as a person would. */
const tap = async (id: string) => { ahead += 1000; await fireEvent.press(screen.getByTestId(id)); };
const said = (x: { props: { children?: unknown } }) => [x.props.children].flat().join(''), words = (id: string) => within(screen.getByTestId(id)).getAllByText(/./).map(said), number = (id: string) => said(screen.getByTestId(id));
const started = (f: Facts = sample()) => beginWorkout(f, todays(f)!, Date.now()), did = (f: Facts, n: number) => { let x = f; for (let i = 0; i < n && x.live!.at < x.live!.moves.length; i += 1) x = endRest(logSet(x, Date.now())); return x; };

describe('every moment opens', () => {
  const mine = ['workout', 'change', 'weight', 'reps', 'seconds', 'hands-free', 'pause', 'cues', 'finish'], all = mine.map((name) => [name, screens[name]] as const).flatMap(([name, x]) => Object.keys(x.states ?? {}).map((state) => [name, state] as const));
  test.each(all)('%s, %s', async (name, state) => { await open(name, state); expect(screen.getByTestId(screens[name].place === 'sheet' ? 'sheet' : name)).toBeTruthy(); });
});

describe('during a set', () => {
  test('a new movement opens on the person, and one tap brings the cues', async () => {
    await open('workout', 'movement'); expect(screen.getByTestId('stage-person')).toBeTruthy();
    await tap('peek'); expect(screen.getByTestId('stage-cues')).toBeTruthy(); await tap('person'); expect(screen.getByTestId('stage-person')).toBeTruthy();
  });
  test('later sets open on the cues, and the log stays the same through a rest', async () => {
    await open('workout', 'movement'); await tap('log'); expect(screen.getByTestId('stage-rest')).toBeTruthy();
    for (const id of ['set-now', 'last-time', 'reps', 'load', 'skip-rest']) expect(within(screen.getByTestId('panel')).getByTestId(id)).toBeTruthy();
    await tap('skip-rest'); expect(screen.getByTestId('stage-cues')).toBeTruthy(); expect(number('set-now')).toBe('Set 2 of 3');
  });
  test('a second tap meant for Log does not end the rest', async () => { await open('workout', 'cues'); ahead += 1000; await fireEvent.press(screen.getByTestId('log')); ahead += 200; await fireEvent.press(screen.getByTestId('skip-rest')); expect(screen.getByTestId('stage-rest')).toBeTruthy(); });
  test('last time is a log of every set, and body weight is never zero pounds', async () => {
    await open('workout', 'cues'); expect(words('last-time').join(' ')).toMatch(/Last time, Dec 30, reps × lb 10 × 25 8 × 30 7 × 30/);
    await cleanup(); await open('workout', 'body'); expect(words('panel').join(' ')).toContain('Body weight'); expect(words('panel').join(' ')).not.toMatch(/\b0 lb/);
  });
  test('a cue changed here is the cue that shows', async () => {
    await open('workout', 'cues'); await tap('edit-cues'); await fireEvent.changeText(screen.getByTestId('cue-words-0'), 'Sit into the chair.'); await fireEvent.changeText(screen.getByTestId('cue-new'), 'Breathe out on the way up.'); await tap('cue-add'); await tap('cue-show-1'); await tap('cues-done');
    expect(words('cue-list')).toEqual(['Sit into the chair.', 'Keep the weight near your chest.', 'Breathe out on the way up.']);
    await tap('edit-cues'); await tap('original-cues'); await tap('cues-done'); expect(words('cue-list')).toHaveLength(3); expect(words('cue-list')[1]).toBe('Keep your heels on the floor.');
  });
  test('something the person cannot do today is asked about first', async () => { await open('workout', 'floor'); expect(screen.getByTestId('check')).toBeTruthy(); expect(screen.queryByTestId('check-keep')).toBeNull(); await cleanup(); await open('workout', 'rather'); await tap('check-keep'); expect(screen.getByTestId('stage-cues')).toBeTruthy(); });
  test('the movement’s name opens its page, and Back returns to the same set', async () => { await open('workout', 'cues'); await tap('reps-up'); await tap('movement-link'); expect(screen.getByLabelText('Back to your set')).toBeTruthy(); await tap('movement-back'); expect(number('set-now')).toBe('Set 2 of 3'); expect(number('reps')).toBe('9'); expect(screen.getByTestId('stage-cues')).toBeTruthy(); });
  test('help they asked for is said before the set, in both views', async () => { await open('workout', 'help'); expect(words('help')).toEqual(['With light weights with thicker handles.']); await tap('person'); expect(words('stage-help')).toEqual(['With light weights with thicker handles.']); });
  test('the last set opens the finish however it is logged, and skipping stops to check first', async () => {
    await open('workout', 'last'); await tap('log'); expect(screen.getByTestId('finish-total')).toBeTruthy(); await cleanup();
    await open('workout', 'last'); await tap('change'); await tap('hands-row'); await tap('listen'); await tap('say-done'); expect(screen.getByTestId('finish-total')).toBeTruthy(); expect(screen.queryByTestId('undo')).toBeNull(); await cleanup();
    await open('workout', 'last'); await tap('change'); await tap('skip'); expect(screen.queryByTestId('finish-total')).toBeNull(); await tap('finish'); expect(screen.getByTestId('finish-total')).toBeTruthy();
  });
  test('a lighter weight shows at once and can be undone', async () => { await open('workout', 'cues'); await tap('change'); await tap('lighter'); expect(number('load')).toBe('25'); await tap('undo'); expect(number('load')).toBe('30'); });
});

describe('the warm-up', () => {
  test('comes first, moves along, and logs nothing', async () => {
    await open('workout', 'start'); expect(screen.getByTestId('stage-person')).toBeTruthy(); expect(screen.queryByTestId('log')).toBeNull(); const first = words('warm-side');
    await tap('warm-next'); expect(words('warm-side')).not.toEqual(first); for (let i = 0; i < 3; i += 1) await tap('warm-next'); expect(screen.queryByTestId('warm-next')).toBeNull(); expect(number('set-now')).toBe('Set 1 of 3'); expect(screen.getByTestId('log')).toBeTruthy();
  });
  test('one tap skips it, and someone who always skips is not met by it again', async () => {
    await open('workout', 'start');
    for (let day = 0; day < 3; day += 1) { await tap('skip-warm-up'); expect(screen.getByTestId('log')).toBeTruthy(); await tap('pause'); await tap('end-drop'); await tap('start'); }
    expect(screen.queryByTestId('skip-warm-up')).toBeNull(); expect(screen.getByTestId('log')).toBeTruthy(); await tap('warm-offer'); expect(screen.getByTestId('skip-warm-up')).toBeTruthy();
  });
  test('can be turned back on under Change', async () => { await open('workout', 'warm-up-off'); expect(screen.getByTestId('log')).toBeTruthy(); await tap('change'); await tap('warm-first'); await tap('sheet-close'); expect(screen.getByTestId('skip-warm-up')).toBeTruthy(); });
  test('suits the person, never counts as sets, and is not part of a short session', () => {
    const f = sample(), careful: Facts = { ...f, profile: { ...f.profile, limits: ['floor', 'stand'], rather: ['bend'] } }; for (const x of warmUpFor(careful, todays(f)!.moves)) expect(answerFor(careful, x.id).is).toMatch(/yes|help/); expect(warmUpFor(careful, todays(f)!.moves).length).toBeGreaterThan(1);
    const live = started(); expect(warmNow(live, 0)).toMatchObject({ at: 0 }); expect(warmNow(live, 3)).toBeNull(); expect(warmNow(warmAgain(live), 3)).toMatchObject({ at: 0 }); expect(Object.values(live.live!.done).flat()).toHaveLength(0); expect(canWarm({ ...live.live!, snack: true })).toBe(false); expect(warmNow(logSet(live, Date.now()), 0)).toBeNull();
  });
});

describe('the steps behind it', () => {
  test('a first weight follows how the last one felt', () => {
    const f = screens.workout.states!['first-rest'](sample()), now = f.live!.draft.load!;
    expect(answerTry(f, 'light').live!.draft.load).toBeGreaterThan(now); expect(answerTry(f, 'right').live!.draft.load).toBe(now); expect(answerTry(f, 'heavy').live!.draft.load ?? 0).toBeLessThan(now);
  });
  test('doing it later keeps every set and every movement', () => { const f = did(started(), 1), next = laterNow(f).live!; expect(next.moves[next.at].id).toBe('supported-row'); expect(next.moves.map((m) => m.id).filter((id) => id === 'goblet-squat').length).toBeGreaterThan(0); expect(Object.values(next.done).flat()).toHaveLength(1); });
  test('one set more is one set more', () => { const f = started(); expect(moreNow(f).live!.moves[0].sets).toHaveLength(f.live!.moves[0].sets.length + 1); });
  test('floor work is named for someone who cannot get down, and never in the warm-up', () => { const f = sample(), low: Facts = { ...f, profile: { ...f.profile, limits: ['floor'] } }; expect(notToday(low, 'dead-bug')).toEqual({ why: 'Starts on the floor', choose: false }); expect(notToday(f, 'dead-bug')).toBeNull(); for (const x of warmUpFor(low, started(low).live!.moves)) expect(notToday(low, x.id)).toBeNull(); });
});

describe('swaps follow what they said', () => {
  const f = sample(), careful: Facts = { ...f, profile: { ...f.profile, limits: ['floor'], helped: ['balance'], rather: ['bend'] } };
  test('never, up to you, and with help', () => {
    for (const id of ['goblet-squat', 'dumbbell-hinge', 'incline-push-up', 'dead-bug']) { for (const x of instead(careful, id)) expect(answerFor(careful, x.id).is).toMatch(/yes|help/); for (const x of yours(careful, id)) expect(answerFor(careful, x.id).is).toBe('rather'); }
    expect(yours(careful, 'dumbbell-hinge').map((x) => x.why)).toContain('You’d rather skip bending forward.'); const help = instead(careful, 'split-squat').map((x) => answerFor(careful, x.id).is); expect(help).toContain('help');
    for (const id of ['split-squat', 'goblet-squat']) { const order = instead(careful, id).map((x) => Number(answerFor(careful, x.id).is === 'help')); expect(order).toEqual([...order].sort()); }
  });
});

describe('the finish', () => {
  test('the plates add up to the number', () => { const f = finishWorkout(did(started(), 40), Date.now() + 34 * 60_000), r = resultsOf(f, f.sessions[0]); expect(r.plates).toHaveLength(13); expect(Math.round(r.plates.reduce((n, p) => n + p.adds, 0))).toBe(r.total); expect(r.total).toBe(2680); expect(r.best).toMatchObject({ id: 'dumbbell-hinge', set: { load: 30 } }); });
  test('timed work counts seconds, and a short day still counts', () => { const held = screens.finish.states!.timed(sample()), less = screens.finish.states!.early(sample()); expect(resultsOf(held, held.sessions[0])).toMatchObject({ total: 60, of: 'seconds held' }); expect(resultsOf(less, less.sessions[0]).title).toMatch(/^That counts/); });
  test('a corrected set changes the total', async () => { await open('finish'); await fireEvent.press(within(screen.getByTestId('logged')).getAllByLabelText(/^Change set 1, 10 reps, 25 lb/)[0]); await tap('fix-load-up'); expect(within(screen.getByTestId('logged')).getAllByLabelText(/^Change set 1, 10 reps, 30 lb/)).toBeTruthy(); await tap('finish-done'); expect(screen.getByTestId('tab-today')).toBeTruthy(); });
});
