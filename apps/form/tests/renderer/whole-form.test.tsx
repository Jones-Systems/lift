// Form review, credits and the one membership: what is shown when, what it costs, and that filming never gets in the way of a workout.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { screens } from '../../src/whole/areas';
import { changed, readingOf, repsOf, rules, whereIs, worthTrying } from '../../src/whole/areas/form/judge';
import { addFilm, chargeTalk, keptOf, leftOf, settle, spend, START, withKept } from '../../src/whole/areas/form/keep';
import { times } from '../../src/whole/areas/form/tokens';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
const real = Date.now.bind(Date); let ahead = 0, now: jest.SpiedFunction<typeof Date.now>;
beforeEach(() => { ahead = 0; now = jest.spyOn(Date, 'now').mockImplementation(() => real() + ahead); Dimensions.set({ window: { width: 402, height: 874, scale: 3, fontScale: 1 } }); });
afterEach(async () => { await cleanup(); now.mockRestore(); jest.useRealTimers(); });
const open = (at: string, state?: string, p?: Record<string, string>) => render(<WholeApp start={() => launch(at, state, false, p)} />);
const tap = async (id: string) => { ahead += 1000; await fireEvent.press(screen.getByTestId(id)); }, /** In small steps, so each thing that follows another gets its turn. */ pass = async (ms: number) => { for (let at = 0; at < ms; at += 100) await act(async () => { await jest.advanceTimersByTimeAsync(100); }); };

describe('every moment opens', () => {
  const mine = ['form-reviews', 'form-review', 'form-judged', 'film', 'film-first', 'credits', 'add-credits', 'coach-cost', 'measurements'], all = mine.flatMap((name) => ['start', ...Object.keys(screens[name].states ?? {}).filter((x) => x !== 'start')].map((state) => [name, state] as const));
  test.each(all)('%s, %s', async (name, state) => { await open(name, state); expect(screen.getByTestId(screens[name].place === 'sheet' ? 'sheet' : name, { includeHiddenElements: true })).toBeTruthy(); });
  test.each(['film', 'filming', 'filmed', 'film-looking', 'film-ready', 'film-try', 'film-next', 'film-two', 'film-none', 'film-bad'])('the workout, %s', async (state) => { await open('workout', state); expect(screen.getByTestId('workout')).toBeTruthy(); });
});

describe('judging', () => {
  const one = repsOf(1, 'all'), two = repsOf(2, 'all'), high = repsOf(3, 'all'), at = (list: typeof one, rep: number, id: string) => list[rep].moments.flatMap((m) => m.readings).find((r) => r.id === id)!;
  test('the same rules give the same answer every time, from the measured points', () => {
    expect(repsOf(1, 'all')).toEqual(one); expect([one.length, two.length, high.length]).toEqual([4, 4, 1]); expect(high[0].moments[1].readings.map((r) => [r.id, r.value, r.words])).toEqual([['depth', '19° high', 'Too high'], ['lean', '34°', 'Too close to call'], ['hip', '75°', ''], ['knee', '67°', '']]);
  });
  test('a number the film can’t settle is never called good or bad', () => {
    for (const rep of [...one, ...two]) { const depth = readingOf(rep, 'depth'); expect(Math.abs(depth.n)).toBeLessThan(rules.above.near); expect([depth.look, depth.value, depth.words]).toEqual(['close', 'About level', 'Too close to call']); }
  });
  test('the hip and knee angles and the time up are shown and never judged', () => { for (const rep of [...one, ...high]) for (const id of ['hip', 'knee', 'up']) expect(rep.moments.flatMap((m) => m.readings).find((r) => r.id === id)!.look).toBe('plain'); });
  test('a rep can have two problems, and each knows its moment', () => { expect(high[0].off.map((x) => [x.at, x.reading.look])).toEqual([['down', 'bit'], ['low', 'far']]); expect(one[1].off).toHaveLength(1); expect(whereIs(high, 'depth')).toEqual({ rep: 0, at: 'low' }); });
  test('what was out of view is never judged', () => { for (const id of ['knee', 'lean']) { const r = at(repsOf(1, 'some'), 0, id); expect([r.look, r.words]).toEqual(['unseen', 'Couldn’t see']); } });
  test('going lower is not suggested when it may not suit someone', () => { expect(worthTrying(high)).toEqual(['depth', 'down']); expect(worthTrying(high, false)).toEqual(['down']); });
  test('only a difference bigger than the film’s own error is called a change', () => { expect(changed(high, one, 'depth')).toMatchObject({ better: true, title: 'That helped', was: '19° above level', is: 'about level' }); expect(changed(one, high, 'depth').title).toBe('Not this time'); expect(changed(one, two, 'depth').title).toBe('About the same'); expect(changed(one, two, 'down').title).toBe('No change yet'); });
});

describe('credits', () => {
  test('this month’s go first, then added ones', () => { expect(spend({ ...START, month: 1, extra: 5 }, 3, 'x')).toMatchObject({ month: 0, extra: 3 }); });
  test('only a film that can be judged uses one', () => {
    for (const [sees, cost, is] of [['all', 1, 'ready'], ['some', 0, 'ready'], ['none', 0, 'no']] as const) { const k = { ...START, next: sees }, made = addFilm(k, 'goblet-squat', 1, 3), f = withKept(sample(), { ...made.patch, films: [{ ...made.film, is: 'looking', at: 0 }] }), after = keptOf(settle(f, times.look + 1)); expect([leftOf(after), after.films[0].is]).toEqual([12 - cost, is]); }
  });
  test('talking uses one at the start of every five minutes', () => { let f = chargeTalk(sample(), 1); expect(leftOf(keptOf(f))).toBe(11); f = chargeTalk(f, 290); expect(leftOf(keptOf(f))).toBe(11); f = chargeTalk(f, 301); expect(leftOf(keptOf(f))).toBe(10); });
  test('the total is shown before adding, and the new balance after', async () => {
    await open('add-credits', 'none'); expect(screen.getByTestId('add-total').props.accessibilityLabel).toBe('You have 0. Adding 25. You will have 25. Total $5.99, paid once'); await tap('pack-10'); await tap('add-pay'); await tap('phone-yes');
    expect(within(screen.getByTestId('notice')).getByText('10 credits added. You have 10.')).toBeTruthy(); expect(screen.getByTestId('balance').props.accessibilityLabel).toMatch(/^10 credits left/); await tap('undo'); expect(screen.getByTestId('balance').props.accessibilityLabel).toMatch(/^0 credits left/);
  });
  test('saying no adds nothing', async () => { await open('add-credits'); await tap('add-pay'); await tap('phone-no'); expect(screen.getByText('Nothing was charged')).toBeTruthy(); });
  test('the coach says what talking costs before it starts', async () => { await open('workout', 'film'); await tap('live-start'); expect(screen.getByText(/1 credit for every 5 minutes/)).toBeTruthy(); expect(screen.queryByTestId('live-band')).toBeNull(); await tap('coach-go'); expect(screen.getByTestId('live-more', { includeHiddenElements: true })).toBeTruthy(); });
  test('with none left the coach can’t start, and the set can still be logged', async () => { await open('coach-cost', 'none'); expect(screen.queryByTestId('coach-go')).toBeNull(); await tap('sheet-close'); await tap('log'); expect(screen.getByTestId('stage-rest')).toBeTruthy(); });
});

describe('in a workout', () => {
  test('the first film asks first, and no means the set is simply logged', async () => {
    await open('workout', 'film-new'); await tap('film-set'); expect(screen.getByText('Your film stays on this phone. Nobody else can see it')).toBeTruthy(); await tap('film-agree'); await tap('phone-no'); expect(screen.getByText(/The camera stays off/)).toBeTruthy(); await tap('sheet-close'); expect(screen.queryByTestId('camera')).toBeNull(); await tap('log'); expect(screen.getByTestId('stage-rest')).toBeTruthy();
  });
  test('filming logs the set, keeps the film and starts the rest, and Undo takes back all of it', async () => {
    jest.useFakeTimers(); now.mockRestore(); now = jest.spyOn(Date, 'now');
    await open('workout', 'film'); await fireEvent.press(screen.getByTestId('film-set')); await fireEvent(screen.getByTestId('camera'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: 380 } } }); await pass(3500); expect(screen.getByText('Finish and log set 1')).toBeTruthy();
    await pass(9000); expect(screen.queryByTestId('camera')).toBeNull(); expect(within(screen.getByTestId('filmed')).getByText('Set 1 is filmed')).toBeTruthy(); expect(screen.getByTestId('rest-clock')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('undo')); expect(screen.queryByTestId('filmed')).toBeNull(); expect(screen.getByTestId('film-set')).toBeTruthy();
  });
  test('looking during the rest, then starting the next set with one thing in mind', async () => {
    jest.useFakeTimers(); now.mockRestore(); now = jest.spyOn(Date, 'now');
    await open('workout', 'filmed'); await fireEvent.press(screen.getByTestId('filmed-go')); expect(screen.getByTestId('looking')).toBeTruthy(); await pass(times.look + 200); expect(screen.getByTestId('answers')).toBeTruthy(); expect(screen.getByTestId('meanwhile')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('use-it')); await pass(500); expect(screen.queryByTestId('form-review')).toBeNull(); expect(screen.getByTestId('trying')).toBeTruthy(); expect(screen.getByText('Log set 2')).toBeTruthy();
  });
  test('doing nothing keeps the film for later', async () => { await open('workout', 'filmed'); await tap('skip-rest'); expect(screen.getByText('Log set 2')).toBeTruthy(); });
  test('the finish and a past workout list what was filmed', async () => { await open('finish', 'filmed'); expect(within(screen.getByTestId('filmed-sets')).getByText('Bodyweight squat, set 2')).toBeTruthy(); await cleanup(); await open('session', 'filmed', { id: 's-film' }); expect(screen.getByTestId('film-row-p-1')).toBeTruthy(); });
});

describe('the review', () => {
  test('a rep’s problem is one tap from its moment', async () => {
    await open('form-review', 'high'); expect(screen.queryByTestId('rep-1')).toBeNull(); await tap('see-depth'); const answers = within(screen.getByTestId('answers')); for (const id of ['reading-depth', 'reading-lean', 'reading-hip', 'reading-knee']) expect(answers.getByTestId(id)).toBeTruthy();
    expect(screen.getByTestId('reading-depth').props.accessibilityLabel).toBe('Depth, thighs 19 degrees above level. Too high'); await tap('see-down'); expect(screen.getByTestId('reading-down').props.accessibilityLabel).toMatch(/A bit fast$/);
  });
  test('it plays by itself the first time and shows every moment in turn', async () => {
    jest.useFakeTimers(); now.mockRestore(); now = jest.spyOn(Date, 'now');
    await open('form-review', 'play'); expect(screen.getByLabelText('Pause')).toBeTruthy(); await pass(times.hold.down + 1200); expect(screen.getByTestId('reading-depth')).toBeTruthy(); await pass(times.hold.low + 700); expect(screen.getByTestId('reading-hips')).toBeTruthy(); await pass(times.hold.up + 1500); expect(screen.getByLabelText('Play rep 1')).toBeTruthy();
  });
  test('deleting a film is one tap, with Undo', async () => { await open('form-reviews'); await tap('films-delete'); expect(screen.getByText(/Nothing filmed yet/)).toBeTruthy(); await tap('undo'); expect(screen.getByTestId('film-row-f-1')).toBeTruthy(); });
});

describe('every way in', () => {
  test.each<[string, string, string[], string]>([['progress', '', ['open-form'], 'form-reviews'], ['progress', '', ['open-measurements'], 'measurements'], ['learn', '', ['learn-form'], 'form-reviews'], ['more', '', ['credits-row'], 'credits'], ['membership', '', ['membership-add'], 'add-credits'], ['membership', '', ['membership-credits'], 'credits'], ['movement', '', ['move-film'], 'film'], ['form-reviews', '', ['film-new'], 'film'], ['credits', '', ['add-more'], 'add-credits'], ['form-review', '', ['how-judged'], 'judged']])('%s %s %p', async (at, state, taps, to) => {
    await open(at, state || undefined, at === 'movement' ? { id: 'goblet-squat' } : undefined); for (const id of taps) await tap(id); await waitFor(() => expect(screen.getByTestId(to)).toBeTruthy());
  });
});
test('there is one membership: nothing in the app is called free or on trial', async () => {
  for (const [at, state] of [['membership', undefined], ['membership', 'choose'], ['membership', 'ended'], ['membership', 'ending'], ['more', undefined], ['help', undefined], ['cancel-plan', undefined], ['pay', undefined], ['credits', undefined]] as const) { await open(at, state); expect(screen.queryAllByText(/\bfree\b|\btrial\b/i)).toEqual([]); await cleanup(); }
});
test('measurements save to today and say how they changed', async () => { await open('measurements'); await tap('tape-more'); expect(screen.getByText('0.1 in more than Dec 9')).toBeTruthy(); await tap('measure-save'); expect(screen.getByText('Waist, saved today')).toBeTruthy(); });

