// Today, the plan and the calendar: what someone sees on each kind of day, and that every change does what it says and can be put back.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { movementById } from '../../src/movements/data/movements';
import { addWeeks, addWorkout, canGo, dayIs, dayWord, edit, keepAnyway, kinds, modeOf, near, nextFree, place, sayOver, sayShifts, setMode, setOrder, shiftsFor, swapsFor, unfit, waiting, workAround } from '../../src/whole/areas/today/changes';
import { screens } from '../../src/whole/areas';
import { addDays, TODAY } from '../../src/whole/core/dates';
import { beginWorkout, countSets, nameOf, setSets, todays, workoutOn } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';
import { TextScaleOverride } from '../../src/variants/a/theme';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const open = (at: string, state?: string, text = 1) => render(<TextScaleOverride fontScale={text}><WholeApp start={() => launch(at, state)} /></TextScaleOverride>), tap = (id: string) => fireEvent.press(screen.getByTestId(id)), label = (id: string) => screen.getByTestId(id, { includeHiddenElements: true }).props.accessibilityLabel as string;
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const TOMORROW = addDays(TODAY, 1), FRIDAY = addDays(TODAY, 2), MONDAY = addDays(TODAY, -2), by = (f: Facts, id: string) => f.workouts.find((w) => w.id === id)!;

describe('moving', () => {
  test('a free day takes the workout and nothing else changes', () => {
    const f = sample(), shifts = shiftsFor(f, 'w1-full', TOMORROW); expect(shifts).toEqual([{ id: 'w1-full', name: 'Full body', from: TODAY, to: TOMORROW }]);
    const after = place(f, shifts); expect(workoutOn(after, TODAY)).toBeUndefined(); expect(by(after, 'w1-hips').date).toBe(FRIDAY); expect(sayShifts(shifts)).toBe('Full body moved to tomorrow.');
  });
  test('a busy day changes places, or the other one goes along', () => {
    const f = sample(); expect(shiftsFor(f, 'w1-full', FRIDAY).map((x) => [x.id, x.to])).toEqual([['w1-full', FRIDAY], ['w1-hips', TODAY]]);
    const along = place(f, shiftsFor(f, 'w1-full', FRIDAY, 'along')), to = by(along, 'w1-hips').date; expect(to > FRIDAY).toBe(true); expect(along.workouts.filter((w) => w.date === to)).toHaveLength(1);
  });
  test('a workout from a day gone by never sends another one back there', () => {
    const f = { ...sample(), ...screens.today.states!.missed(sample()) }; expect(waiting(f)!.id).toBe('w1-legs');
    const [first, other] = shiftsFor(f, 'w1-legs', TODAY, 'swap'); expect(first.to).toBe(TODAY); expect(other.id).toBe('w1-full'); expect(other.to > TODAY).toBe(true);
  });
  test('past days, done days and a workout under way stay as they are', () => {
    const f = sample(); expect(canGo(f, 'w1-full', addDays(TODAY, -1))).toBe(false); expect(canGo(f, 'w1-legs', TOMORROW)).toBe(false); expect(dayIs(f, MONDAY)).toBe('done');
    const done = screens.today.states!.done(f); expect(canGo(done, 'w1-hips', TODAY)).toBe(false); expect(shiftsFor(done, 'w1-hips', TODAY)).toEqual([]);
    const live = beginWorkout(f, todays(f)!, 0); expect(canGo(live, 'w1-full', TOMORROW)).toBe(false); expect(canGo(live, 'w1-hips', TODAY)).toBe(false);
  });
  test('two workouts side by side are noticed, with a day that leaves a rest between', () => {
    const f = place(sample(), shiftsFor(sample(), 'w1-full', TOMORROW)), close = near(f, 'w1-full')!; expect(close.other.id).toBe('w1-hips'); expect(close.ease!.to).toBe(addDays(TODAY, 3)); expect(near(sample(), 'w1-full')).toBeNull();
  });
  test('the next free day is free, and says its date outside this week', () => { const f = sample(); expect(workoutOn(f, nextFree(f, FRIDAY, 'w1-full'))).toBeUndefined(); expect(dayWord(addDays(TODAY, 5))).toBe('Monday, Jan 11'); expect(dayWord(FRIDAY)).toBe('Friday'); });
  test('a held workout says what letting go would do', () => { const f = sample(); expect(sayOver(f, 'w1-full', FRIDAY)).toBe('To Friday. Hips and back goes to today'); expect(sayOver(f, 'w1-full', MONDAY)).toBe('That day has passed'); expect(sayOver(f, 'w1-full', null)).toBe('Moving Full body'); });
});

describe('changing a workout', () => {
  test('lighter and shorter both go back, and keep what was added since', () => {
    const f = sample(), light = setMode(f, 'w1-full', 'light'); expect(todays(light)!.moves[0].sets.map((x) => x.load)).toEqual([20, 25, 25]); expect(todays(light)!.moves[2].sets[0].reps).toBe(6);
    const short = setMode(light, 'w1-full', 'short'); expect(modeOf(short, 'w1-full')).toBe('short'); expect(todays(short)!.moves).toHaveLength(3); expect(todays(short)!.moves[0].sets[0].load).toBe(25);
    const back = setMode(short, 'w1-full', 'plan'); expect(todays(back)!.moves).toEqual(todays(f)!.moves); expect(todays(back)!.minutes).toBe(35); expect(modeOf(back, 'w1-full')).toBe('plan');
  });
  test('minutes follow the sets', () => { const f = sample(), m = todays(f)!.moves[0], less = edit(f, 'w1-full', (x) => setSets(x, 'w1-full', m.key, m.sets.slice(0, 1))); expect(todays(less)!.minutes).toBe(30); });
  test('a new order keeps every movement', () => { const f = sample(), keys = todays(f)!.moves.map((m) => m.key).reverse(); expect(todays(setOrder(f, 'w1-full', keys))!.moves.map((m) => m.key)).toEqual(keys); });
  test('what they would rather skip can stay in the plan, and then it is not asked again', () => {
    const f = screens.today.states!.rather(sample()), w = todays(f)!, out = unfit(f, w).map((m) => m.id); expect(out.length).toBeGreaterThan(0); expect(unfit(keepAnyway(f, out), w)).toEqual([]);
    expect(unfit({ ...keepAnyway(f, out), profile: { ...f.profile, limits: ['lie'] } }, w).length).toBeGreaterThan(0);
  });
  test('floor movements give way to standing ones, and a sore knee is left alone', () => {
    const floor = screens.today.states!.floor(sample()); expect(unfit(floor, todays(floor)!).map((m) => m.id)).toEqual(['dead-bug']); const after = workAround(floor, 'w1-full'); expect(unfit(after, todays(after)!)).toEqual([]); expect(todays(after)!.moves).toHaveLength(5); expect(todays(after)!.moves[4].why).toBe('In place of dead bug: starts on the floor.');
    const sore = screens.today.states!.sore(sample()), eased = workAround(sore, 'w1-full'); expect(unfit(eased, todays(eased)!)).toEqual([]); expect(new Set(todays(eased)!.moves.map((m) => m.id)).size).toBe(5);
    for (const x of [...swapsFor(floor, todays(floor)!), ...swapsFor(sore, todays(sore)!)]) { expect(x.why).not.toBe(''); if (x.to) expect(movementById[x.to].level).toBeLessThanOrEqual(movementById[x.m.id].level); }
  });
  test('an added workout is its own copy, and two more weeks repeat the last one', () => {
    const f = sample(), more = addWorkout(f, kinds(f)[0], TOMORROW), w = workoutOn(more, TOMORROW)!; expect(w.done).toBeUndefined(); expect(w.moves[0].sets).not.toBe(f.workouts[0].moves[0].sets); expect(new Set(more.workouts.flatMap((x) => x.moves.map((m) => m.key))).size).toBe(countSets(more.workouts.map((x) => ({ sets: x.moves }))));
    expect(addWeeks(f).workouts.slice(6).map((x) => x.date)).toEqual([7, 9, 11, 14, 16, 18].map((n) => addDays(MONDAY, n + 7)));
    expect(kinds({ ...f, workouts: [], sessions: [] })).toHaveLength(1);
  });
});

describe('Today', () => {
  test('says what is today, every movement in it, and the group', async () => {
    await open('today'); expect(label('start')).toBe('Start Full body, 35 minutes'); expect(screen.getByText('35 min, 5 movements, 13 sets')).toBeTruthy(); for (const m of todays(sample())!.moves) expect(screen.getByText(nameOf(m.id))).toBeTruthy(); expect(screen.getByTestId('crew')).toBeTruthy();
  });
  test.each([['done', 'Nicely done, Alex'], ['off', 'Rest day'], ['empty', 'Nothing planned yet'], ['first', 'Your first workout, Kai'], ['hold', 'Check with a doctor first'], ['missed', 'Legs and press is still here'], ['live', 'Under way'], ['floor', 'Dead bug may not suit you now'], ['sore', 'Goblet squat may not suit you now'], ['rather', 'Keep it']])('%s has its own words', async (state, words) => {
    await open('today', state); expect(screen.getByText(words)).toBeTruthy(); if (state === 'hold' || state === 'done' || state === 'off') expect(screen.queryByTestId('start')).toBeNull();
  });
  test('another day opens in place, and comes to today with one tap', async () => {
    await open('today'); await tap(`day-${FRIDAY}`); expect(screen.getByText('Hips and back')).toBeTruthy(); expect(screen.queryByTestId('start')).toBeNull();
    await tap('do-today'); expect(label('start')).toBe('Start Hips and back, 34 minutes'); expect(label(`day-${FRIDAY}`)).toContain('Full body'); await tap('undo'); expect(label('start')).toBe('Start Full body, 35 minutes');
  });
  test('large text lists every movement under the buttons', async () => { await open('today', undefined, 2); expect(screen.getByText("What you'll do")).toBeTruthy(); expect(screen.getByTestId('today-dead-bug')).toBeTruthy(); expect(label('start')).toBe('Start Full body, 35 minutes'); });
  test('shorter goes back to full length later, not only with Undo', async () => { await open('today'); await tap('shorter'); expect(label('start')).toBe('Start Full body, 20 minutes'); await tap('shorter'); expect(label('start')).toBe('Start Full body, 35 minutes'); });
  test('a day gone by can be let go', async () => { await open('today', 'missed'); await tap('waiting'); await tap('leave-out'); expect(screen.queryByTestId('waiting')).toBeNull(); expect(label('start')).toBe('Start Full body, 35 minutes'); });
  test('the person shows each movement in turn until one is picked', async () => {
    await open('today'); const shown = () => label('today-sets').split(',')[0]; expect(shown()).toBe('Goblet squat'); await wait(20_000); expect(shown()).not.toBe('Goblet squat');
    await tap('today-dead-bug'); expect(shown()).toBe('Dead bug'); await wait(60_000); expect(shown()).toBe('Dead bug');
  });
});

describe('moving from the sheet', () => {
  test('opens on a good day, shows the outcome, moves, and undoes', async () => {
    await open('today'); await tap('move'); await wait(600); expect(within(screen.getByTestId('move-save')).getByText('Move to tomorrow')).toBeTruthy(); await tap('move-save'); expect(screen.getByText('Full body moved to tomorrow.')).toBeTruthy(); expect(screen.getByText('Rest day')).toBeTruthy(); await tap('undo'); expect(label('start')).toBe('Start Full body, 35 minutes');
  });
  test('a busy day asks what happens to the other workout', async () => {
    await open('today'); await tap('move'); await tap(`to-${FRIDAY}`); expect(screen.getByText('Friday already has Hips and back.')).toBeTruthy(); expect(screen.getByText('Hips and back goes to today')).toBeTruthy();
    await tap('how-along'); await tap('move-save'); expect(label(`day-${FRIDAY}`)).toContain('Full body'); expect(label(`day-${TODAY}`)).toContain('No workout');
  });
  test('keeps a rest day between when asked', async () => { await open('today'); await tap('move'); await tap(`to-${TOMORROW}`); await tap('ease'); await tap('move-save'); expect(label(`day-${TOMORROW}`)).toContain('Full body'); expect(label(`day-${addDays(TODAY, 3)}`)).toContain('Hips and back'); });
  test('the time can change without the day', async () => { await open('today'); await tap('move'); await tap(`to-${TODAY}`); await tap('set-time'); await tap('move-save'); expect(screen.getByText('Full body has no set time.')).toBeTruthy(); expect(screen.queryByText('Today, 7:30 AM')).toBeNull(); expect(label('start')).toBe('Start Full body, 35 minutes'); });
});

describe('Plan', () => {
  test('a day shows its workout, and a movement opens with every set', async () => {
    await open('plan'); await tap('move-goblet-squat'); expect(label('set-1')).toBe('Set 1, 10 reps, 25 lb'); expect(label('set-3')).toBe('Set 3, 8 reps, 30 lb');
    await tap('set-2'); await tap('edit-load-up'); await tap('edit-amount-down'); await tap('save-set'); expect(label('set-2')).toBe('Set 2, 7 reps, 35 lb'); expect(label('set-3')).toBe('Set 3, 8 reps, 30 lb');
    await tap('sets-up'); expect(screen.getByTestId('set-4')).toBeTruthy(); await tap('undo'); expect(screen.queryByTestId('set-4')).toBeNull();
    await tap('out-goblet-squat'); expect(screen.queryByTestId('move-goblet-squat')).toBeNull();
  });
  test('swap offers what is close, and never what does not suit', async () => {
    await open('plan'); await tap('move-goblet-squat'); await tap('swap-goblet-squat'); expect(screen.getByText('Close to it')).toBeTruthy(); await tap('pick-bodyweight-squat'); expect(screen.getByTestId('move-bodyweight-squat')).toBeTruthy(); expect(screen.queryByTestId('move-goblet-squat')).toBeNull();
    await cleanup(); await open('add-move', 'floor'); expect(screen.queryByTestId('pick-glute-bridge')).toBeNull(); expect(screen.getByTestId('pick-sit-to-stand')).toBeTruthy();
  });
  test('the order changes with the arrows', async () => { await open('plan'); await fireEvent.press(screen.getAllByLabelText('Change order')[0]); await tap('down-goblet-squat'); await fireEvent.press(screen.getAllByLabelText('Done')[0]); expect(screen.getAllByTestId(/^move-/).map((x) => x.props.testID)[0]).toBe('move-supported-row'); });
  test('a free day takes a workout', async () => { await open('plan'); await tap(`plan-day-${TOMORROW}`); await tap('plan-add'); await tap('add-Legs and press'); expect(label(`plan-day-${TOMORROW}`)).toContain('Legs and press'); });
  test('adding says what is left out, and why', async () => {
    await open('add-move'); expect(screen.queryByTestId('left-out')).toBeNull(); await cleanup();
    await open('add-move', 'floor'); expect(screen.getByTestId('left-out')).toHaveTextContent(/movements left out: they ask for something you can't do/); await tap('part-hips'); expect(screen.queryByTestId('pick-glute-bridge')).toBeNull(); expect(screen.queryByText('Yours to choose')).toBeNull(); await cleanup();
    await open('add-move', 'rather'); expect(screen.getByTestId('left-out')).toHaveTextContent("To see ones you'd rather skip, search or pick a part of the body."); await cleanup();
    await open('add-move', 'hold'); expect(screen.getByText('On hold for now')).toBeTruthy(); expect(screen.queryByTestId('left-out')).toBeNull();
  });
  test('a movement they would rather skip shows only when looked for, and then stays', async () => {
    await open('add-move', 'rather'); expect(screen.queryByTestId('pick-glute-bridge')).toBeNull(); await tap('part-hips'); expect(screen.getByText('Yours to choose')).toBeTruthy(); await tap('pick-glute-bridge'); expect(screen.getByText('Dead bug may not suit you now')).toBeTruthy();
  });
  test('a done day shows the log, set by set', async () => { await open('plan'); await tap(`plan-day-${MONDAY}`); expect(screen.getByText('Dumbbell floor press')).toBeTruthy(); expect(screen.getAllByLabelText('Set 1, 10 reps, 20 lb each').length).toBeGreaterThan(0); });
});
