// At a glance: every screen opens, a workout runs on one page from Start to the finish, changes can be undone, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { tally } from '../../src/daylight/tally';
import { liveSet, near, planSet } from '../../src/daylight/tally/edits';
import { byMovement, changed, columns } from '../../src/daylight/tally/sums';
import { reply } from '../../src/daylight/tally/talk';
import { screens } from '../../src/whole/areas';
import { fits } from '../../src/whole/core/care';
import { countSets, todays, totalLifted } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
jest.mock('../../src/movements/figure/Mover', () => ({ Mover: () => null }));
beforeEach(() => { Object.assign(screens, tally.screens); });
afterEach(async () => { await cleanup(); });
const open = (at?: string, state?: string) => render(<Host version={tally} start={() => launch(at, state)} />);
const press = async (id: string) => { await fireEvent.press(screen.getAllByTestId(id).at(-1)!); };

describe('screens', () => {
  test.each(Object.entries(tally.screens).flatMap(([name, def]) => ['', ...Object.keys(def.states ?? {})].map((state) => [name, state])))('%s %s opens', async (name, state) => {
    await open(name, state || undefined); expect(screen.getByTestId('form-app')).toBeTruthy(); expect(screen.queryByTestId('placeholder-screen')).toBeNull(); expect(screen.getByTestId('coach-button')).toBeTruthy();
  });
});

describe('a workout', () => {
  test('goes from Start to the finish on one page, and keeps every set', async () => {
    await open(); expect(screen.queryByTestId('workout')).toBeNull(); await press('start'); expect(screen.getByTestId('workout')).toBeTruthy();
    const sets = countSets(todays(sample())!.moves); for (let i = 0; i < sets; i += 1) { if (screen.queryByTestId('skip-rest')) await press('skip-rest'); await press('log'); }
    expect(screen.getByTestId('finish')).toBeTruthy(); await press('finish-done'); expect(screen.getByText('Done for today')).toBeTruthy(); expect(screen.queryByTestId('start')).toBeNull();
  });
  test('another movement can go first, and a logged set can be corrected and put back', async () => {
    await open('workout', 'cues'); await press('fold-dumbbell-hinge'); await press('log'); await press('skip-rest'); await press('fold-goblet-squat');
    await press('set-goblet-squat-0'); await press('reps-up'); await press('fix-keep'); expect(screen.getByText(/set 1: 11 reps/)).toBeTruthy(); await press('undo'); expect(screen.getByText('Put back.')).toBeTruthy();
  });
  test('pausing asks what is wrong and keeps the place', async () => { await open('workout', 'cues'); await press('pause'); expect(screen.getByTestId('unwell')).toBeTruthy(); await press('resume'); expect(screen.getByTestId('log')).toBeTruthy(); });
});

describe('changing things', () => {
  test('a tapped mark is changed in the bar, and Undo puts it back', async () => {
    await open(); await press('set-incline-push-up-1'); await press('reps-up'); await press('pick-done'); expect(screen.getByText(/Incline push-up, set 2: 9 reps/)).toBeTruthy();
    await press('undo'); expect(screen.getByText('Put back.')).toBeTruthy();
  });
  test('Coach changes the page under it and offers Undo', async () => {
    await open(); await press('coach-button'); await press('say-0'); expect(screen.getByText(/20 min, 6 sets/)).toBeTruthy(); await press('undo'); expect(screen.getByText(/35 min, 13 sets/)).toBeTruthy();
  });
  test('one planned set changes and the others stay; nothing changes when it is the same', () => {
    const f = sample(), w = todays(f)!, m = w.moves[0], next = planSet(f, w.id, m.key, 1, { reps: 6, load: 35 }); expect(todays(next)!.moves[0].sets).toEqual([m.sets[0], { reps: 6, load: 35 }, m.sets[2]]);
    expect(planSet(f, w.id, m.key, 0, { ...m.sets[0] })).toBe(f); expect(liveSet(f, m.key, 0, { reps: 1, load: null })).toBe(f);
  });
});

test('nothing someone can’t do is offered, by a row or by Coach', () => {
  const f: Facts = { ...sample(), profile: { ...sample().profile, limits: ['floor'] } };
  for (const m of todays(f)!.moves) for (const id of near(f, m.id, [], 8)) expect(fits(f, id)).toBe(true);
  expect(reply(f, 'Add dead bug').change).toBeUndefined(); expect(reply(f, 'Swap incline push-up for push-up').change).toBeUndefined();
});
test('the numbers add up to what was logged', () => {
  const { sessions } = sample(), all = columns('all', 'weight', sessions, 'lb').reduce((n, x) => n + x.value, 0); expect(all).toBe(sessions.reduce((n, x) => n + totalLifted(x.moves), 0));
  const squat = byMovement(sessions).find((x) => x.id === 'goblet-squat')!; expect(squat.times[0].best).toEqual({ reps: 8, load: 30 }); expect(changed('goblet-squat', squat.times, 'lb')).toMatchObject({ up: true });
});
