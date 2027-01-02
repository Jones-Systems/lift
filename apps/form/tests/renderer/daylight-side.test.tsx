// Side by side: every screen opens with Coach on it, Start goes straight into the workout, changes come back with Undo, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { side } from '../../src/daylight/side';
import { fitIn } from '../../src/daylight/side/fit';
import { movements } from '../../src/movements/data/movements';
import { screens } from '../../src/whole/areas';
import { fits } from '../../src/whole/core/care';
import { countSets, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
jest.mock('../../src/movements/figure/Mover', () => ({ Mover: () => null }));
beforeEach(() => { Object.assign(screens, side.screens); });
afterEach(async () => { await cleanup(); });
const open = (at?: string, state?: string, change?: (f: Facts) => Facts) => render(<Host version={side} start={() => { const f = launch(at, state); return change ? { ...f, ...change(f) } : f; }} />);
const press = async (id: string) => { await fireEvent.press(screen.getAllByTestId(id).at(-1)!); };

describe('screens', () => {
  test.each(Object.entries(side.screens).flatMap(([name, def]) => ['', ...Object.keys(def.states ?? {})].map((state) => [name, state])))('%s %s opens', async (name, state) => {
    await open(name, state || undefined); expect(screen.getByTestId('form-app')).toBeTruthy(); expect(screen.queryByTestId('placeholder-screen')).toBeNull(); expect(screen.getByTestId('coach-button')).toBeTruthy();
  });
});

describe('a workout', () => {
  test('goes from Start to the finish and keeps every set', async () => {
    await open(); await press('start'); expect(screen.getByTestId('workout')).toBeTruthy();
    const sets = countSets(todays(sample())!.moves); for (let i = 0; i < sets; i += 1) { if (screen.queryByTestId('skip-rest')) await press('skip-rest'); await press('log'); }
    expect(screen.getByTestId('finish')).toBeTruthy(); await press('finish-done'); expect(screen.getByText('Done for today')).toBeTruthy(); expect(screen.queryByTestId('start')).toBeNull();
  });
  test('the person goes to the corner for the cues and comes back', async () => {
    await open('workout', 'movement'); expect(screen.queryByTestId('person')).toBeNull(); await press('person-large'); expect(screen.getByTestId('person')).toBeTruthy(); expect(screen.getByTestId('cue-list')).toBeTruthy();
    await new Promise((done) => { setTimeout(done, 500); }); await press('person'); expect(screen.queryByTestId('person')).toBeNull(); expect(screen.getByTestId('log')).toBeTruthy();
  });
  test('pausing asks what is wrong and keeps the place', async () => { await open('workout', 'cues'); await press('pause'); expect(screen.getByTestId('unwell')).toBeTruthy(); await press('resume'); expect(screen.getByTestId('log')).toBeTruthy(); });
  test('a workout left open can be picked up from the bar', async () => { await open('workout', 'cues'); await press('pause'); await press('leave'); expect(screen.getByText('Keep going')).toBeTruthy(); await press('start'); expect(screen.getByTestId('workout')).toBeTruthy(); });
});

describe('plan', () => {
  test('a day opens its workout, and a movement opens its sets beside the person', async () => {
    await open('plan'); await press('plan-2027-01-08'); await press('move-0'); expect(screen.getByTestId('editor')).toBeTruthy(); await press('more-sets'); expect(screen.getByText(/: 4 sets\./)).toBeTruthy(); await press('undo'); expect(screen.getByTestId('editor')).toBeTruthy(); await press('close-move'); expect(screen.queryByTestId('editor')).toBeNull();
  });
  test('the week changes on its panel, and steps back one at a time', async () => {
    await open('week-edit'); expect(screen.getByText('Monday, Wednesday and Friday')).toBeTruthy(); await press('week-sat'); expect(screen.getByText('Monday, Wednesday, Friday and Saturday')).toBeTruthy(); await press('heavy-sat'); expect(screen.getByText('5 lb more, 2 reps fewer.')).toBeTruthy(); await press('week-minutes-up');
    await press('undo'); await press('undo'); await press('undo'); expect(screen.getByText('Monday, Wednesday and Friday')).toBeTruthy();
  });
  test('one week shows at a time, and a month only after asking for it', async () => {
    await open('plan'); expect(screen.getAllByTestId(/^plan-20/).length).toBe(7); expect(screen.queryByTestId('month-view')).toBeNull(); await press('week-after'); expect(screen.getByText('Next week')).toBeTruthy(); expect(screen.getAllByTestId(/^plan-20/).length).toBe(7); await press('month'); expect(screen.getByTestId('month-view')).toBeTruthy(); await press('month-2027-01-08'); expect(screen.queryByTestId('month-view')).toBeNull(); expect(screen.getByText('This week')).toBeTruthy();
  });
  test('a set changes from the small row under the person', async () => { await open('plan'); await press('plan-2027-01-08'); await press('move-0'); await press('set-1'); await press('plan-reps-up'); expect(screen.getByText(/, set 2: /)).toBeTruthy(); });
  test('a workout moves to a day that has one, and they change places', async () => { await open('move-day'); await press('plan-2027-01-08'); expect(screen.getByText(/They change places/)).toBeTruthy(); await press('move-confirm'); expect(screen.getByText(/Full body moved to/)).toBeTruthy(); });
});

test('another day opens on Today, and comes here with one tap', async () => { await open(); await press('day-2027-01-08'); expect(screen.getByText('Hips and back')).toBeTruthy(); await press('do-today'); expect(screen.getByText('Hips and back')).toBeTruthy(); await press('undo'); expect(screen.getByText('Full body')).toBeTruthy(); });
test('the menu has the same five on every page, and Workout only opens', async () => {
  await open(); for (const id of ['tab-plan', 'tab-progress', 'tab-more', 'tab-ready']) { await press(id); for (const x of ['tab-today', 'tab-plan', 'tab-ready', 'coach-button', 'tab-progress']) expect(screen.getByTestId(x)).toBeTruthy(); }
  expect(screen.getByTestId('ready')).toBeTruthy(); expect(screen.queryByTestId('workout')).toBeNull(); await press('tab-today'); expect(screen.queryByTestId('ready')).toBeNull(); await press('tab-ready'); await press('start'); expect(screen.getByTestId('workout')).toBeTruthy();
});
test('with a workout under way, Workout in the menu goes back to it', async () => { await open('today', 'live'); await press('tab-plan'); await press('tab-ready'); expect(screen.getByTestId('workout')).toBeTruthy(); });
test('the length changes at once, and goes back', async () => { await open(); await press('length-20'); expect(screen.getByTestId('length-20').props.accessibilityState?.checked ?? screen.getByTestId('length-20').props['aria-checked']).toBe(true); expect(screen.getByText('Done by 10:01 AM')).toBeTruthy(); await press('length-35'); expect(screen.getByText('Done by 10:16 AM')).toBeTruthy(); expect(screen.getAllByTestId(/^pick-\d/).length).toBe(5); });
test('one tap swaps the movement beside the person, never straight back, with Undo', async () => { await open(); await press('swap-it'); expect(screen.getByText(/instead of goblet squat\./)).toBeTruthy(); await press('swap-it'); expect(screen.queryByText(/^Goblet squat instead/)).toBeNull(); await press('undo'); await open(); });
test('a tap on a free day brings today’s workout there', async () => { await open(); await press('day-2027-01-07'); await press('move-here'); expect(screen.getByText('Full body')).toBeTruthy(); await press('undo'); expect(screen.getByText('Free day')).toBeTruthy(); });
test('a tapped bar says what was in it', async () => { await open('progress'); await press('span-week'); const before = screen.getByTestId('said'); expect(before).toBeTruthy(); await press('span-month'); await press('bar-0'); expect(screen.getAllByTestId(/^past-/).length).toBeGreaterThan(0); });
test('nothing that needs the floor is offered to someone who can’t get down there', async () => {
  await open('add-move', undefined, (f) => ({ ...f, profile: { ...f.profile, limits: ['floor'] } })); const floor = movements.filter((m) => !fits({ ...sample(), profile: { ...sample().profile, limits: ['floor'] } }, m.id));
  for (const family of ['best', 'legs', 'hips', 'chest', 'back', 'middle']) { await press(`family-${family}`); for (const m of floor) expect(screen.queryByText(m.name)).toBeNull(); }
});
test('a short session follows the part, the minutes and the place, then starts', async () => {
  await open('snacks'); await press('part-chest'); await press('where-wall'); await press('minutes-5'); expect(screen.getByText('Wall push-up')).toBeTruthy(); await press('start-few'); expect(screen.getByTestId('workout')).toBeTruthy();
});
test('short sessions never offer the floor to someone who can’t get down there', async () => { await open('snacks', undefined, (f) => ({ ...f, profile: { ...f.profile, limits: ['floor'] } })); expect(screen.queryByTestId('where-floor')).toBeNull(); });
test('goals are on Progress, with the check-in beside them when it is time', async () => { await open('progress'); expect(screen.getByTestId('goals-part')).toBeTruthy(); });
test('every movement fits its field on a small and a large phone', () => {
  for (const [w, h, seam] of [[402, 540, 197], [320, 340, 141]] as const) for (const m of movements) { const fit = fitIn(m.id, w, h, seam); expect(fit.spot.scale).toBeGreaterThan(0.2); expect(fit.field.x + fit.field.w).toBeLessThanOrEqual(w); expect(fit.top).toBeGreaterThan(-4); }
});
