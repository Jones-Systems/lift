// Comes alive: every screen opens, a workout runs from Start to the finish, the week reshapes and goes back, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { alive } from '../../src/daylight/alive';
import { risesOf } from '../../src/daylight/alive/Steps';
import { lengthen, reshape, weekOfPlan } from '../../src/daylight/alive/week';
import { Host } from '../../src/daylight/shared/Host';
import { movements } from '../../src/movements/data/movements';
import { screens } from '../../src/whole/areas';
import { storyOf } from '../../src/whole/areas/learn/numbers';
import { addDays, monday, TODAY, weekday } from '../../src/whole/core/dates';
import { countSets, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
const mockMade: string[] = [];
jest.mock('../../src/movements/figure/Mover', () => { const { useEffect } = jest.requireActual<typeof import('react')>('react'); return { Mover: ({ item, hero }: { item: { id: string }; hero?: boolean }) => { useEffect(() => { if (hero) mockMade.push(item.id); }, []); return null; } }; }); // eslint-disable-line react-hooks/exhaustive-deps
beforeEach(() => { Object.assign(screens, alive.screens); });
afterEach(async () => { await cleanup(); });
const open = (at?: string, state?: string) => render(<Host version={alive} start={() => launch(at, state)} />);
const press = async (id: string) => { await fireEvent.press(screen.getAllByTestId(id).at(-1)!); };
const has = (id: string) => screen.queryAllByTestId(id).length > 0;

describe('screens', () => {
  test.each(Object.entries(alive.screens).flatMap(([name, def]) => ['', ...Object.keys(def.states ?? {})].map((state) => [name, state])))('%s %s opens', async (name, state) => {
    await open(name, state || undefined); expect(has('form-app')).toBe(true); expect(has('placeholder-screen')).toBe(false); expect(has('coach-button') || has('sheet')).toBe(true);
  });
});

describe('a workout', () => {
  test('goes from Start straight into the workout and on to the finish, and keeps every set', async () => {
    await open(); await press('start'); expect(has('workout')).toBe(true);
    const sets = countSets(todays(sample())!.moves); for (let i = 0; i < sets; i += 1) { if (has('skip-rest')) await press('skip-rest'); if (has('hold-start')) { await press('hold-start'); await press('hold-stop'); } await press('log'); }
    expect(has('finish')).toBe(true); await press('finish-done'); expect(has('today')).toBe(true); expect(screen.getByText('Done today')).toBeTruthy(); expect(has('start')).toBe(false);
  }, 20_000);
  test('a tap on the person brings the cues, and a tap on the small one brings them back', async () => { await open('workout', 'move'); await press('stage-person-tap'); expect(has('cue-list')).toBe(true); await new Promise((go) => { setTimeout(go, 400); }); await press('person-small'); expect(has('cue-list')).toBe(false); await press('log'); expect(has('skip-rest')).toBe(true); });
  test('pausing keeps the place', async () => { await open('workout', 'cues'); await press('pause'); expect(has('sheet')).toBe(true); await press('resume'); expect(has('log')).toBe(true); });
});

test('one person goes through the whole workout', async () => {
  await open('workout', 'move'); mockMade.length = 0; for (let i = 0; i < 8; i += 1) { if (has('skip-rest')) await press('skip-rest'); else if (has('hold-start')) { await press('hold-start'); await press('hold-stop'); } else if (has('log')) await press('log'); } expect(mockMade).toEqual([]);
});
test('each new movement starts with the person large', async () => {
  await open('workout', 'cues'); expect(has('cue-list')).toBe(true);
  for (let i = 0; i < 12 && has('cue-list'); i += 1) { if (has('skip-rest')) await press('skip-rest'); else if (has('hold-start')) { await press('hold-start'); await press('hold-stop'); } else await press('log'); } expect(has('cue-list')).toBe(false);
});
test('the rest keeps the next set and its weight, with one cue', async () => { await open('workout', 'rest'); expect(has('rest-cue')).toBe(true); expect(has('load-up')).toBe(true); expect(screen.getByText(/^Set \d of \d$/)).toBeTruthy(); });
test('a few minutes: the part, the time and the place someone picks', async () => {
  await open(); await press('short-part-back'); await press('short-where-floor'); await press('short-long-2'); await press('start-short'); expect(has('workout')).toBe(true);
});

describe('today', () => {
  const shown = () => screen.getAllByTestId(/^move-\d$/).map((x) => String(x.props.accessibilityLabel).split('.')[0]);
  test('another length changes the workout at once, and back again is the same', async () => { await open(); const was = shown(), own = todays(sample())!.minutes; await press('length-20'); expect(screen.getAllByText('20 min').length).toBe(1); expect(screen.queryAllByText(/done by /i).length).toBeGreaterThan(0); await press(`length-${own}`); expect(shown()).toEqual(was); });
  test('a swap keeps the part of the body, never goes straight back, and can be undone', async () => {
    await open(); const was = shown(), part = (x: string) => movements.find((m) => m.name === x)!.family; mockMade.length = 0; await press('swap-it'); const one = shown(); expect(one[0]).not.toBe(was[0]); expect(part(one[0])).toBe(part(was[0])); expect(one.slice(1)).toEqual(was.slice(1)); await press('swap-it'); expect(shown()[0]).not.toBe(was[0]); await press('undo'); expect(shown()).toEqual(one); expect(mockMade).toEqual([]);
  });
  test('a tap on a free day can take today’s workout', async () => { await open(); const name = todays(sample())!.name; await press(`day-${addDays(TODAY, 1)}`); await press('move-here'); expect(screen.getAllByText(name).length).toBeGreaterThan(0); expect(has('swap-it')).toBe(true); await press('undo'); expect(has('move-here')).toBe(true); });
});

describe('the week', () => {
  const names = (f: Facts, from: string) => f.workouts.filter((w) => w.date >= from && w.date < addDays(from, 7)).map((w) => weekday(w.date)).sort(), next = addDays(monday(TODAY), 7);
  test('its days, length and effort come from the plan, and a change reaches every workout still to come', () => {
    const f = sample(), week = weekOfPlan(f); expect(week.days).toEqual([0, 2, 4]);
    const more = reshape(f, { ...week, days: [0, 1, 3, 5] }); expect(names(more, next)).toEqual([0, 1, 3, 5]); expect(more.workouts.find((w) => w.done)).toEqual(f.workouts.find((w) => w.done)); expect(new Set(more.workouts.map((w) => w.date)).size).toBe(more.workouts.length);
    const fewer = reshape(f, { ...week, days: [2] }); expect(names(fewer, next)).toEqual([2]);
  });
  test('longer, heavier and back again gives the same workouts', () => {
    const f = sample(), week = weekOfPlan(f), other = reshape(reshape(f, { ...week, minutes: 50 }), { ...week, minutes: 50, hard: { 2: 'heavy' } }), w = todays(other)!; expect(w.minutes).toBe(50); expect(countSets(w.moves)).toBeGreaterThan(countSets(todays(f)!.moves)); expect(w.moves[0].sets[0].load!).toBeGreaterThan(todays(f)!.moves[0].sets[0].load!);
    const back = reshape(other, { ...week }); expect(todays(back)!.moves).toEqual(todays(f)!.moves);
  });
  test('something changed by hand since is kept', () => {
    const f = sample(), week = weekOfPlan(f), long = reshape(f, { ...week, minutes: 50 }), id = todays(f)!.id, own = { ...long, workouts: long.workouts.map((w) => (w.id === id ? { ...w, moves: w.moves.slice(1) } : w)) };
    expect(todays(reshape(own, { ...week, minutes: 50, time: '6:00 PM' }))!.moves.map((m) => m.id)).toEqual(todays(own)!.moves.map((m) => m.id));
  });
  test('shorter takes sets before it takes movements', () => { const m = todays(sample())!.moves; expect(lengthen(m, 35, 20)).toHaveLength(m.length); expect(countSets(lengthen(m, 35, 20))).toBeLessThan(countSets(m)); expect(lengthen(m, 35, 10).length).toBeGreaterThanOrEqual(2); });
  test('the panel changes it with Undo', async () => { await open('plan'); await press('change-week'); await press('on-1'); expect(screen.getByText('4 days a week')).toBeTruthy(); await press('undo'); expect(screen.getByText('3 days a week')).toBeTruthy(); });
});

describe('plan', () => {
  test('shows one week, and a month only when asked', async () => {
    await open('plan'); const days = () => within(screen.getAllByTestId('plan').at(-1)!).getAllByTestId(/^day-\d{4}/); expect(days()).toHaveLength(7); expect(has('month')).toBe(false);
    await press('month-open'); expect(has('month')).toBe(true); await press(`month-${addDays(TODAY, 2)}`); expect(has('month')).toBe(false); expect(days()).toHaveLength(7);
  });
  test('a tapped day unfolds, a movement opens, and its set changes with Undo', async () => {
    await open('plan'); await press(`day-${addDays(TODAY, 2)}`); expect(has('day-today')).toBe(true); await press('move-step-up'); await press('set-1'); await press('edit-reps-up'); expect(screen.getByText(/Step-up, set 1: 9 reps/)).toBeTruthy(); await press('undo'); expect(screen.getByText('Put back.')).toBeTruthy();
  });
  test('only what suits someone is offered in place of a movement', async () => {
    await render(<Host version={alive} start={() => { const f = launch('add-move'); return { ...f, profile: { ...f.profile, limits: ['floor'] } }; }} />); await press('part-middle'); expect(has('pick-forearm-plank')).toBe(false); expect(has('left-out')).toBe(true);
  });
  test('a workout moves to another day', async () => { await open('move-day'); await press(`to-${addDays(TODAY, 3)}`); await press('move-save'); expect(screen.getByText(/Full body moved to Saturday/)).toBeTruthy(); });
});

describe('progress', () => {
  test('the total changes with what it counts, and a column says what was in it', async () => {
    await open('progress'); expect(screen.getByText(/lb lifted/)).toBeTruthy(); await press('measure-minutes'); expect(screen.queryByText(/lb lifted/)).toBeNull(); await press('column-2'); expect(has('in-it')).toBe(true);
  });
  test('offers a check-in on goals, and every movement is one tap away', async () => { await open('progress'); expect(has('all-movements')).toBe(true); await press('check-in'); expect(has('progress')).toBe(true); expect(screen.queryAllByText(/feel/i).length).toBeGreaterThan(0); });
  test('steps only ever go up', () => { const tops = risesOf(storyOf(sample(), 'goblet-squat')).map((x) => x.top); expect(tops.length).toBeGreaterThan(2); expect([...tops].sort((a, b) => a - b)).toEqual(tops); });
  test('nothing logged yet has a page of its own', async () => { await open('progress', 'empty'); expect(has('chart')).toBe(false); await press('to-today'); expect(has('today')).toBe(true); });
});

test('Coach is there on top of a workout, and help comes first for a warning sign', async () => {
  await open('workout', 'cues'); await press('coach-button'); await fireEvent.changeText(screen.getAllByTestId('coach-input').at(-1)!, 'my chest hurts'); await press('coach-send'); expect(has('coach-link-get-help')).toBe(true);
});

describe('the bar', () => {
  test('always shows all five places by name', async () => {
    await open(); for (const name of ['Today', 'Plan', 'Workout', 'Coach', 'Progress']) expect(within(screen.getByTestId('tabs')).getByText(name)).toBeTruthy();
    await press('tab-plan'); expect(has('tab-progress')).toBe(true); await press('coach-button'); expect(has('coach')).toBe(true);
  });
  test('Workout opens a page to choose from, and never starts one by itself', async () => {
    await open(); await press('tab-ready'); expect(has('ready')).toBe(true); expect(has('workout')).toBe(false);
    await press('do-short'); expect(has('workout')).toBe(false); await press('do-today'); await press('start'); expect(has('workout')).toBe(true);
  });
});
test('the week by body part says only what is done and what is planned', async () => { await open(); expect(within(screen.getByTestId('parts-band')).queryByText(/reached/)).toBeNull(); expect(within(screen.getByTestId('parts-band')).getAllByText(/^\d+ of \d+$/).length).toBeGreaterThan(3); });
test('two ways to hear the cues are in view, and the rest are one tap away', async () => { await open('workout', 'cues'); expect(has('talk-me')).toBe(true); expect(has('pace')).toBe(true); expect(has('how-to')).toBe(false); await press('cue-more'); expect(has('how-to')).toBe(true); });
