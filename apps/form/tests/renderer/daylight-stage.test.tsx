// On the mat: every screen of this version opens on its own stage, a workout goes from Start to Finish, changes can be undone,
// and what someone can't do is kept out.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { stage } from '../../src/daylight/stage';
import { boundsOf, centerIn, standIn } from '../../src/daylight/stage/fit';
import { movements } from '../../src/movements/data/movements';
import { screens } from '../../src/whole/areas';
import { fits } from '../../src/whole/core/care';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); Object.assign(screens, stage.screens); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (at?: string, state?: string, change?: (f: Facts) => Facts) => { await render(<Host version={stage} start={() => { const s = launch(at, state); return change ? { ...s, ...change(s) } : s; }} />); await wait(50); };
/** The one in front when the same control stands on more than one layer. */
const top = (id: string) => screen.getAllByTestId(id).at(-1)!;
const press = async (id: string) => { await fireEvent.press(top(id)); await wait(400); };
const has = (id: string) => screen.queryAllByTestId(id).length > 0;
const says = (id: string) => top(id).props.accessibilityLabel as string;
const title = () => screen.getByTestId('stage-title', { includeHiddenElements: true }).props.children as string;

describe('every screen of this version', () => {
  const all = Object.keys(stage.screens).flatMap((name) => Object.keys({ start: 0, ...stage.screens[name].states }).map((state) => [name, state] as const));
  test.each(all)('%s (%s) opens on its own stage with a person, Coach and a way on', async (name, state) => {
    await open(name, state);
    expect(has('placeholder-screen')).toBe(false); expect(has('panel')).toBe(true); expect(has('coach-button')).toBe(true); expect(title()).toBeTruthy();
    expect(has('place-today') || has('back') || has('sheet-close') || name === 'workout' || name === 'finish').toBe(true);
  });
});

describe('a workout', () => {
  test('goes from Start to Finish, with the log kept', async () => {
    await open('today'); expect(says('start')).toBe('Start Full body, 35 minutes'); await press('start'); expect(title()).toBe('Goblet squat');
    await press('reps-up'); await press('log'); expect(has('skip-rest')).toBe(true); expect(says('fix-set')).toMatch(/^Logged 11 reps, 25 lb/);
    for (let i = 0; i < 60 && !has('finish'); i += 1) await press(has('skip-rest') ? 'skip-rest' : 'log');
    await wait(5000); expect(screen.getByText('You did it, Alex')).toBeTruthy(); expect(screen.getByText('13 sets in 1 minute')).toBeTruthy();
    await press('finish-done'); expect(screen.getByText('Done for today')).toBeTruthy(); expect(has('see-done')).toBe(true);
  });
  test('the cues take over by themselves after two full plays, and a tap brings the person back', async () => {
    await open('today'); await press('start'); expect(has('person-small')).toBe(false); await wait(30_000); expect(has('person-small')).toBe(true); await press('person-small'); expect(has('person-small')).toBe(false); expect(has('log')).toBe(true);
  });
  test('looking ahead in a rest leaves the place alone', async () => {
    await open('workout', 'rest'); await press('trail-2'); expect(title()).toBe('Incline push-up'); await press('back-to-set'); expect(says('skip-rest')).toBe('Start set 2');
  });
  test('a pause keeps the place, and the way back stands on every screen', async () => {
    await open('today'); await press('start'); await press('pause'); await press('leave'); expect(has('live-strip')).toBe(true); await press('place-progress'); await press('live-strip'); expect(has('log')).toBe(true);
  });
});

describe('the panel', () => {
  test('has a plain tap for every height, and the words on its edge change the place', async () => {
    await open('today'); expect(says('panel-height')).toBe('Show more'); await press('panel-height'); await press('panel-height'); expect(says('panel-height')).toBe('Show the person large'); await press('person-small'); expect(says('panel-height')).toBe('Show more');
    await press('place-plan'); expect(title()).toBe('Today'); await press('place-progress'); expect(title()).toBe('30 lb');
  });
  test('something opened leads back to the same spot', async () => {
    await open('today'); await press('panel-height'); await press('how'); expect(has('back')).toBe(true); await press('back'); expect(has('back')).toBe(false); expect(says('start')).toBe('Start Full body, 35 minutes'); expect(has('how')).toBe(true);
  });
});

describe('changing the plan', () => {
  test('a shorter day can be put back', async () => {
    await open('today'); await press('panel-height'); await press('shorter'); expect(says('start')).toBe('Start Full body, 20 minutes'); await press('undo'); expect(says('start')).toBe('Start Full body, 35 minutes');
  });
  test('a workout moves to another day, and back', async () => {
    await open('plan'); await press('day-move'); await press('day-2027-01-07'); await press('move-confirm'); expect(screen.getByText('Full body is now on Thursday.')).toBeTruthy(); expect(title()).toBe('Tomorrow');
    await press('undo'); await press('day-2027-01-07'); expect(title()).toBe('A day off');
  });
  test('sets, reps, order and movements all change on the day', async () => {
    await open('day'); await press('set-0'); await press('plan-reps-up'); expect(says('set-0')).toBe('Set 1, 11 reps, 25 lb'); await press('more-sets'); expect(has('set-3')).toBe(true); await press('undo'); expect(has('set-3')).toBe(false);
    await press('later'); expect(title()).toBe('Goblet squat'); await press('swap'); const named = says('use-move').replace('Use ', ''); await press('use-move'); expect(title()).toBe(named);
  });
  test('Coach changes the day behind it', async () => {
    await open('today'); await press('coach-button'); await fireEvent.press(screen.getByLabelText('Make today shorter')); await wait(2000); expect(screen.getByTestId('start', { includeHiddenElements: true }).props.accessibilityLabel).toBe('Start Full body, 20 minutes');
  });
});

test('what someone can’t do is never offered, and it says so', async () => {
  const f = (s: Facts): Facts => ({ ...s, profile: { ...s.profile, limits: ['floor'], helped: ['balance'] } }), who = f(launch());
  await open('add-move', 'start', f); const offered = screen.getAllByTestId(/^pick-/).map((x) => (x.props.testID as string).slice(5)); expect(offered.length).toBeGreaterThan(3); expect(offered.filter((id) => !fits(who, id))).toEqual([]); expect(screen.getByText(/left out because of what you told us/)).toBeTruthy();
});
test('a sore knee is said on the stage and in the list, with a way to swap', async () => {
  await open('today', 'sore'); expect(screen.getByText('Leans on your knee. Swap it below.')).toBeTruthy(); await press('panel-height'); await press('swap-now'); const id = screen.getAllByTestId(/^pick-/)[0].props.testID.slice(5); expect(fits({ ...launch('today', 'sore') }, id)).toBe(true);
  await press('use-move'); expect(screen.queryByText(/Leans on your knee/)).toBeNull();
});
test('on hold, nothing can be started', async () => {
  await open('today', 'start', (s) => ({ ...s, profile: { ...s.profile, onHold: true } })); expect(has('start')).toBe(false); await press('place-plan'); expect(has('day-start')).toBe(false);
});
test('the person always stands on the panel and stays out of the words', () => {
  for (const { id } of movements) for (const [w, h, ceiling, floor] of [[402, 874, 180, 520], [402, 874, 110, 370], [320, 568, 104, 240]]) {
    const wide = w * 1.24, high = h * 0.6, box = boundsOf(id, wide, high), at = standIn(box, wide, high, { left: 16, right: w - 16, ceiling, floor }), x = (n: number) => wide / 2 + (n - wide / 2) * at.scale + at.x, y = (n: number) => high / 2 + (n - high / 2) * at.scale + at.y;
    expect(y(box.bottom)).toBeCloseTo(floor); expect(y(box.top)).toBeGreaterThanOrEqual(ceiling - 0.01); expect(x(box.left)).toBeGreaterThanOrEqual(15.99); expect(x(box.right)).toBeLessThanOrEqual(w - 15.99); expect(centerIn(box, wide, high, { left: 20, top: 100, side: 96 }).scale).toBeGreaterThan(0.05);
  }
});

// Shared Coach first asks how bad it is, so the way to help is added here.
test('something that hurts during a workout comes with a red way to get help', async () => {
  await open('workout', 'cues'); await press('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'my knee hurts'); await press('coach-send'); expect(screen.getByTestId('coach-link-get-help')).toBeTruthy();
});
