// The person leads: every page opens, a day opens where you are, a workout goes from Start to Finish, the week changes on its
// panel and goes back, and what someone can't do is pointed out.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { Dimensions } from 'react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { open as version } from '../../src/daylight/open';
import { Host } from '../../src/daylight/shared/Host';
import { screens } from '../../src/whole/areas';
import { spotsFrom } from '../../src/whole/core/care';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); Object.assign(screens, version.screens); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (at?: string, state?: string, change?: (f: Facts) => Facts) => { await render(<Host version={version} start={() => { const s = launch(at, state); return change ? { ...s, ...change(s) } : s; }} />); await wait(50); };
const top = (id: string) => screen.getAllByTestId(id).at(-1)!;
const press = async (id: string) => { await fireEvent.press(top(id)); await wait(450); };
const has = (id: string) => screen.queryAllByTestId(id).length > 0;
const says = (id: string) => top(id).props.accessibilityLabel as string;

describe('every page of this version', () => {
  const all = Object.keys(version.screens).flatMap((name) => Object.keys({ start: 0, ...version.screens[name].states }).map((state) => [name, state] as const));
  test.each(all)('%s (%s) opens with a way on', async (name, state) => {
    await open(name, state);
    expect(has('placeholder-screen')).toBe(false);
    expect(['tab-today', 'back', 'sheet-close', 'pause', 'finish', 'finish-done', 'to-today', 'to-hold'].some(has)).toBe(true);
  });
});

describe('today', () => {
  test('lists the movements with the body parts they work, and a tap shows one', async () => {
    await open('today');
    expect(says('show-0')).toContain('Front thighs, glutes'); expect(top('show-0').props.accessibilityState.checked ?? top('show-0').props.accessibilityState.selected).toBe(true);
    await press('show-2'); expect(says('show-2')).toContain('Incline push-up'); expect(top('show-2').props.accessibilityState.checked ?? top('show-2').props.accessibilityState.selected).toBe(true);
  });
  test('a tapped day opens its workout here, and Do it today brings it over', async () => {
    await open('today'); await press('day-2027-01-08');
    expect(screen.getAllByText('Hips and back').length).toBeGreaterThan(0); expect(has('back-today')).toBe(true); expect(has('start')).toBe(false);
    await press('bring'); expect(has('start')).toBe(true); expect(screen.getAllByText('Hips and back').length).toBeGreaterThan(0);
    await press('undo'); expect(screen.getAllByText('Full body').length).toBeGreaterThan(0);
  });
  test('the Workout tab never starts anything by itself', async () => {
    await open('today'); await press('tab-ready'); expect(has('ready')).toBe(true); expect(has('log')).toBe(false);
    await press('do-short'); expect(says('start')).toMatch(/^Start /);
  });
});

describe('a few ideas for Today', () => {
  test('a free day takes today’s workout, and it can go back', async () => {
    await open('today'); await press('day-2027-01-07'); expect(has('add')).toBe(true); await press('move-here'); expect(has('add')).toBe(false); expect(has('bring')).toBe(true);
    await press('undo'); expect(has('move-here')).toBe(true);
  });
  test('a line says which exercise is showing', async () => {
    await open('today'); expect(says('where-in-it')).toBe('Exercise 1 of 5'); await press('show-3'); expect(says('where-in-it')).toBe('Exercise 4 of 5');
  });
  test('five minutes for a part of the body opens a session that works it, with what is around', async () => {
    await open('today'); await press('few-arms'); expect(has('snacks')).toBe(true); expect(screen.getAllByText('Five minutes for your arms').length).toBeGreaterThan(0); expect(has('where-weights')).toBe(true);
    await press('part-legs'); await press('where-chair'); expect(says('show-0')).toMatch(/thighs|Calves/); await press('minutes-3'); expect(says('short-start')).toBe('Start Three minutes for your legs');
  });
});

describe('a workout', () => {
  test('starts from Today with a warm-up, and goes to the finish with the real numbers', async () => {
    await open('today'); await press('start'); expect(has('warm-up')).toBe(true); await press('warm-skip'); expect(has('log')).toBe(true);
    for (let i = 0; i < 13; i += 1) { await press('log'); if (has('skip-rest')) await press('skip-rest'); }
    expect(has('finish')).toBe(true); expect(screen.getAllByText(/13 sets of 5 movements/).length).toBe(1);
    await press('feel-right'); await press('finish-done'); expect(has('see-log')).toBe(true);
  });
  test('the cues take over after two showings, and a tap goes back and forth', async () => {
    await open('workout', 'movement'); expect(has('cues')).toBe(false); await wait(20_000); expect(has('cues')).toBe(true);
    await press('person'); expect(has('cues')).toBe(false); await press('mat-tap'); expect(has('cues')).toBe(true);
  });
  test('a rest shows the time and what comes next, and can be made longer or shorter', async () => {
    await open('workout', 'rest'); expect(has('between')).toBe(true); const before = screen.getByRole('timer').props.accessibilityLabel as string;
    await press('more-rest'); expect(screen.getByRole('timer').props.accessibilityLabel).not.toBe(before); await press('skip-rest'); expect(has('log')).toBe(true);
  });
});

describe('plan and progress', () => {
  test('the week changes as you choose, and goes back in one tap', async () => {
    await open('plan'); const sat = () => screen.getByTestId('day-2027-01-09', { includeHiddenElements: true }).props.accessibilityLabel as string; expect(sat()).toContain('nothing planned');
    await press('edit-week'); await press('train-sat'); expect(sat()).toContain('planned'); expect(sat()).not.toContain('nothing planned');
    await press('put-back'); expect(sat()).toContain('nothing planned');
    await press('train-sat'); await press('week-done'); expect(has('sheet')).toBe(false); expect(sat()).not.toContain('nothing planned'); await press('undo'); expect(sat()).toContain('nothing planned');
  });
  test('Plan shows one week, and a month only when asked', async () => {
    await open('plan'); expect(screen.queryAllByTestId(/^day-2027-/).length).toBe(7); expect(has('month')).toBe(false);
    await press('week-next'); expect(screen.queryAllByTestId(/^day-2027-/).length).toBe(7); expect(screen.getAllByText('Next week').length).toBe(1);
    await press('see-month'); expect(has('month')).toBe(true); expect(screen.queryAllByTestId(/^day-2027-/).length).toBe(0); await press('month-2027-01-08'); await press('see-month'); expect(screen.getAllByText('This week').length).toBe(1);
  });
  test('a movement opens to its sets and cues, and one set can change', async () => {
    await open('plan'); await press('move-goblet-squat'); expect(has('cue-0')).toBe(true); const was = says('set-0'); await press('set-0'); await press('edit-reps-up'); expect(says('set-0')).not.toBe(was);
  });
  test('Progress switches what it counts, how far back, and to one movement', async () => {
    await open('progress'); const first = says('bar-0'); await press('what-minutes'); expect(says('bar-0')).not.toBe(first); await press('span-year'); expect(has('bar-11')).toBe(true);
    await press('only-goblet-squat'); expect(has('rise')).toBe(true); expect(has('what-minutes')).toBe(false); await press('bar-11'); expect(has('inside')).toBe(true);
  });
});

test('a sore knee is pointed out on Today and can be worked around on Plan', async () => {
  await open('plan', undefined, (f) => ({ ...f, areas: { ...f.areas, body: { ...f.areas.body, sore: spotsFrom(['knee'], false) } } }));
  expect(has('work-around')).toBe(true); await press('work-around'); expect(has('work-around')).toBe(false); expect(has('undo')).toBe(true);
});

describe('the first launch', () => {
  const ids = (name: string) => screen.queryAllByTestId(name).length;
  const begin = async () => { await render(<Host version={version} start={() => launch('today', null, true)} />); await wait(50); };
  const next = () => press('first-next');
  test('reasons are picked in order, and “Not sure yet” stands alone', async () => {
    await begin(); await next(); await press('reason-grandkids'); await press('reason-travel');
    expect(says('reason-grandkids')).toContain('picked 1'); expect(says('reason-travel')).toContain('picked 2');
    await press('reason-unsure'); expect(says('reason-grandkids')).not.toContain('picked'); await press('reason-travel'); expect(says('reason-travel')).toContain('picked 1');
  });
  test('one answer moves on by itself, several wait for Next, and the reasons reach the app in the order picked', async () => {
    await begin(); await next(); await press('reason-grandkids'); await press('reason-travel'); expect(ids('first-reasons')).toBe(1); await next();
    await fireEvent.changeText(top('first-name-words'), 'Robin'); await next(); await press('exp-some'); expect(ids('first-age')).toBe(1); await press('age-55'); expect(ids('first-weight')).toBe(1);
    await press('rather'); await press('rather-yes'); await press('limit-floor'); await next(); await next(); expect(ids('first-places')).toBe(1); await press('first-place-home'); await next(); await next();
    await press('train-mon'); await press('train-wed'); await next(); await press('time-30'); expect(ids('first-remind')).toBe(1); expect(says('remind-on')).toContain(', on'); await press('remind-on'); await next();
    expect(ids('first-plan')).toBe(1); await next(); await next();
    expect(has('today')).toBe(true); await press('tab-more'); expect(screen.getAllByText('Robin').length).toBe(1); expect(says('change-reasons')).toBe('Training for keeping up with the kids and long days out. Change it'); expect(says('more-reminders')).toContain('Off');
  });
  test('changing one answer from the plan comes straight back to it', async () => {
    await begin(); await next(); await press('reason-stronger'); await next(); await press('name-later'); await press('exp-new'); await press('age-45'); await press('rather'); await press('rather-yes'); await next(); await next(); await press('first-place-gym'); await next(); await next(); await press('train-tue'); await next(); await press('time-20'); await next();
    await press('because-time'); expect(ids('first-time')).toBe(1); await press('time-45'); expect(ids('first-plan')).toBe(1);
  });
});

describe('what surrounds it', () => {
  test('there is one membership, and it never says free', async () => {
    for (const at of ['more', 'membership', 'cancel-plan', 'change-plan']) { await open(at); expect(JSON.stringify(screen.toJSON())).not.toMatch(/free plan|form is free|membership, free|"Free"|basic/i); await cleanup(); }
  });
  test('the library narrows by part, equipment and favorites', async () => {
    await open('library'); await press('family-arms'); expect(has('move-bicep-curl')).toBe(true); expect(has('move-goblet-squat')).toBe(false);
    await press('filters'); await press('gear-none'); expect(has('move-bicep-curl')).toBe(false); await press('filter-clear'); await press('filter-done'); expect(has('move-bicep-curl')).toBe(true);
  });
  test('what someone trains for can change later, and go back', async () => {
    await open('more'); await press('change-reasons'); await press('reason-travel'); await press('reasons-done'); expect(says('change-reasons')).toBe('Training for keeping up with the kids. Change it'); await press('undo'); expect(says('change-reasons')).toContain('long days out');
  });
});

describe('changing today without leaving it', () => {
  const firstName = () => says('show-0').split('.')[0];
  test('one button swaps the exercise that shows for another that works the same muscles, never straight back, with Undo', async () => {
    await open('today'); const seen = [firstName()];
    for (let i = 0; i < 6; i += 1) { await press('swap-it'); const now = firstName(); expect(now).not.toBe(seen.at(-1)); expect(now).not.toBe(seen.at(-2)); expect(says('show-0')).toMatch(/thighs|glutes/i); seen.push(now); }
    await press('undo'); expect(firstName()).toBe(seen.at(-2));
  });
  test('the length changes at once, says when it is done, and goes back to just what it was', async () => {
    await open('today'); const was = says('show-0'); expect(screen.getAllByText('Done by 8:05 AM · 13 sets').length).toBe(1);
    await press('length-20'); expect(screen.getAllByText(/Done by 7:50 AM/).length).toBe(1); await press('length-50'); expect(screen.getAllByText(/Done by 8:20 AM · 19 sets/).length).toBe(1); await press('length-35'); expect(says('show-0')).toBe(was); expect(screen.getAllByText('Done by 8:05 AM · 13 sets').length).toBe(1);
  });
});

test('Coach changes the length to what someone asks for', async () => {
  await open('today'); await press('coach-button'); await fireEvent.changeText(top('coach-input'), 'Make it 50 minutes'); await press('coach-send'); await wait(2500);
  expect(screen.getAllByText(/Done by 8:20 AM/, { includeHiddenElements: true }).length).toBe(1);
});

test('the sample reminder is about the day it comes, and live coaching keeps Coach and the cues together', async () => {
  await open('reminders'); await press('workout-on'); expect(screen.getAllByText('Hips and back is today').length).toBe(1);
  await open('workout', 'live'); expect(screen.getAllByTestId('live-line').length).toBe(1); expect(screen.getAllByTestId('cue-0').length).toBe(1); expect(screen.queryByTestId('swap')).toBeNull();
});
test('Coach opens the page for the warning sign it hears, and back to every sign from there', async () => {
  await open(); await fireEvent.press(screen.getAllByTestId('coach-button').at(-1)!); await fireEvent.changeText(screen.getByTestId('coach-input'), 'my ankle is swollen'); await fireEvent.press(screen.getByTestId('coach-send'));
  expect(screen.getAllByText(/Call 911 if you also have chills/).length).toBeGreaterThan(0); await fireEvent.press(screen.getAllByTestId('coach-link-get-help').at(-1)!);
  expect(screen.getByTestId('help-now')).toBeTruthy(); expect(screen.getByTestId('call')).toBeTruthy(); await fireEvent.press(screen.getByTestId('all-signs')); expect(screen.getByTestId('happening')).toBeTruthy();
});

test('Coach asks about one sore calf before it stays calm, and takes a typed answer', async () => {
  const was = Dimensions.get('window'), phone = { width: 402, height: 874, scale: 3, fontScale: 1 }; Dimensions.set({ window: phone, screen: phone });
  const send = async (words: string) => { await fireEvent.changeText(screen.getByTestId('coach-input'), words); await fireEvent.press(screen.getByTestId('coach-send')); };
  await open(); await fireEvent.press(screen.getAllByTestId('coach-button').at(-1)!); await send('my calf is sore'); expect(screen.getAllByText('Not sure').length).toBeGreaterThan(0); await send('no'); expect(screen.getAllByText(/If it swells, throbs/).length).toBeGreaterThan(0);
  await send('my calf is sore'); await send('yes'); Dimensions.set({ window: was, screen: was }); await fireEvent.press(screen.getAllByTestId('coach-link-get-help').at(-1)!); expect(screen.getAllByText(/Call 911 if you also have chills/).length).toBeGreaterThan(0);
});
