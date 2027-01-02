// Quiet pages: every screen opens, a workout runs from Start through the page before it to the finish, changes can be undone, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { quiet } from '../../src/daylight/quiet';
import { fewFor } from '../../src/daylight/quiet/Few';
import { toHave } from '../../src/daylight/quiet/Ready';
import { doneBy } from '../../src/daylight/quiet/Tune';
import { against } from '../../src/daylight/quiet/Workout';
import { screens } from '../../src/whole/areas';
import { addDays, TODAY } from '../../src/whole/core/dates';
import { countSets, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
jest.mock('../../src/movements/figure/Mover', () => ({ Mover: () => null }));
beforeEach(() => { Object.assign(screens, quiet.screens); });
afterEach(async () => { await cleanup(); });
const open = (at?: string, state?: string) => render(<Host version={quiet} start={() => launch(at, state)} />);
const press = async (id: string) => { await fireEvent.press(screen.getAllByTestId(id).at(-1)!); };

describe('screens', () => {
  test.each(Object.entries(quiet.screens).flatMap(([name, def]) => ['', ...Object.keys(def.states ?? {})].map((state) => [name, state])))('%s %s opens, with Coach in reach', async (name, state) => {
    await open(name, state || undefined); expect(screen.getByTestId('form-app')).toBeTruthy(); expect(screen.getByTestId('coach-button')).toBeTruthy();
  });
  test('the words at the foot lead to every place', async () => { await open(); for (const id of ['plan', 'progress', 'more', 'today']) { await press(`tab-${id}`); expect(screen.getByTestId(id)).toBeTruthy(); } });
});

describe('a workout', () => {
  test('shows itself first, then goes from Begin to the finish and keeps every set', async () => {
    await open(); await press('start'); expect(screen.getByTestId('ready')).toBeTruthy(); expect(screen.queryByTestId('workout')).toBeNull(); await press('begin'); expect(screen.getByTestId('warm-up')).toBeTruthy(); await press('warm-next'); await press('warm-skip'); expect(screen.queryByTestId('warm-up')).toBeNull(); expect(screen.getByTestId('workout')).toBeTruthy();
    const sets = countSets(todays(sample())!.moves); for (let i = 0; i < sets; i += 1) { if (screen.queryByTestId('skip-rest')) await press('skip-rest'); await press('log'); }
    expect(screen.getByTestId('finish')).toBeTruthy(); await press('finish-done'); expect(screen.getByText('Done for today')).toBeTruthy(); expect(screen.queryByTestId('start')).toBeNull();
  });
  test('the cues open from the person, and the person from the corner', async () => { await open('workout', 'movement'); expect(screen.getByTestId('page-movement').props.accessibilityState.selected).toBe(true); await press('person'); expect(screen.getByTestId('page-cues').props.accessibilityState.selected).toBe(true); });
  test('pausing asks what would help and keeps the place', async () => { await open('workout', 'cues'); await press('pause'); expect(screen.getByTestId('hurts')).toBeTruthy(); await press('resume'); expect(screen.getByTestId('log')).toBeTruthy(); });
  test('a later movement can go first, and a logged set can be corrected and put back', async () => {
    await open('workout', 'cues'); await press('all'); await press('whole-3'); await press('now-3'); expect(screen.getByText('Dumbbell deadlift is next.')).toBeTruthy(); await press('undo');
    await press('all'); await press('whole-0'); await press('fix-goblet-squat-1'); await press('fix-reps-up'); expect(screen.getByText(/set 1: 11 reps/)).toBeTruthy(); await press('undo'); expect(screen.getByText('Put back.')).toBeTruthy();
  });
  test('a rest can be made longer, and the numbers are already the next set', async () => { await open('workout', 'rest'); expect(screen.getByTestId('rest-clock')).toBeTruthy(); await press('more-rest'); expect(screen.getByTestId('reps')).toBeTruthy(); await press('skip-rest'); expect(screen.queryByTestId('rest-clock')).toBeNull(); });
});

describe('days and weeks', () => {
  test('another day opens on Today, comes to today, and goes back with Undo', async () => { const friday = addDays(TODAY, 2); await open(); await press(`day-${friday}`); expect(screen.getByText('Friday')).toBeTruthy(); await press('do-today'); expect(screen.getByTestId('start')).toBeTruthy(); await press('undo'); expect(screen.getByText('Put back.')).toBeTruthy(); });
  test('the week changes in a sheet over the plan, one tap at a time', async () => { await open('plan'); await press('change-week'); expect(screen.getByTestId('plan', { includeHiddenElements: true })).toBeTruthy(); await press('train-sat'); expect(screen.getByText(/You train on .*Saturday now/)).toBeTruthy(); await press('undo'); await press('minutes-20'); expect(screen.getByText('About 20 minutes each time.')).toBeTruthy(); });
  test('the plan shows one week, and a month only when asked', async () => { await open('plan'); expect(screen.getByTestId(`plan-${TODAY}`)).toBeTruthy(); expect(screen.queryByTestId(`plan-${addDays(TODAY, 7)}`)).toBeNull(); expect(screen.queryByTestId(`month-${TODAY}`)).toBeNull(); await press('week-month'); expect(screen.queryByTestId(`plan-${TODAY}`)).toBeNull(); await press(`month-${addDays(TODAY, 7)}`); expect(screen.getByTestId(`plan-${addDays(TODAY, 7)}`).props.accessibilityState.expanded).toBe(true); });
  test('a planned set changes in place', async () => { await open('day'); await press('move-incline-push-up'); await press('plan-incline-push-up-2'); await press('plan-reps-up'); expect(screen.getByText(/Incline push-up, set 2: 9 reps/)).toBeTruthy(); await press('undo'); });
});

test('the length changes at once, before a workout and from Today, and says when it would be done', async () => {
  expect(doneBy(35)).toBe('10:16 AM'); expect(doneBy(20, 1430)).toBe('12:10 AM');
  await open('ready'); await press('length-20'); expect(screen.getByTestId('length-20').props.accessibilityState.selected).toBe(true); expect(screen.getByText('Done by 10:01\u00a0AM')).toBeTruthy(); await press('length-35'); await cleanup();
  await open(); expect(screen.queryByTestId('length-50')).toBeNull(); await press('length-open'); await press('length-50'); expect(screen.getAllByText(/50 min/).length).toBeTruthy();
});
test('one tap swaps a movement for another, with Undo', async () => {
  await open('ready'); await press('swap-goblet-squat'); expect(screen.getByText(/instead of goblet squat\.$/)).toBeTruthy(); expect(screen.queryByTestId('ready-goblet-squat')).toBeNull(); await press('undo'); expect(screen.getByTestId('ready-goblet-squat')).toBeTruthy(); await cleanup();
  await open(); await press('swap-it'); expect(screen.getByText(/instead of goblet squat\.$/)).toBeTruthy(); expect(screen.queryByTestId('show-goblet-squat')).toBeNull();
});
test('the swap is there on a small phone too, and Coach keeps its own way back', async () => {
  const was = Dimensions.get('window'), phone = { width: 320, height: 568, scale: 2, fontScale: 1 }; Dimensions.set({ window: phone, screen: phone });
  try { await open(); await press('swap-it'); expect(screen.getByText(/instead of goblet squat\.$/)).toBeTruthy(); expect(screen.queryByTestId('show-goblet-squat')).toBeNull(); await press('undo'); await press('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'make it 50 minutes'); await press('coach-send'); expect(screen.queryByTestId('undo')).toBeNull(); expect(screen.getByTestId('coach-undo')).toBeTruthy(); } finally { await cleanup(); Dimensions.set({ window: was, screen: was }); }
});
test('the large name stays right under the person, down to the last movement', async () => {
  const was = Dimensions.get('window'), phone = { width: 402, height: 874, scale: 3, fontScale: 1 }; Dimensions.set({ window: phone, screen: phone }); const list = () => screen.getAllByTestId(/^(how|show-.*)$/).map((x) => x.props.testID);
  try { await open(); const all = list().length; expect(list()[0]).toBe('how'); for (const id of ['show-incline-push-up', 'show-dumbbell-hinge', 'show-dead-bug']) { await press(id); expect(list()[1]).toBe('how'); expect(list()).toHaveLength(all); } } finally { await cleanup(); Dimensions.set({ window: was, screen: was }); }
});
test('Workout in the menu opens the page before it, and starts nothing by itself', async () => { await open('plan'); await press('tab-ready'); expect(screen.getByTestId('ready')).toBeTruthy(); expect(screen.queryByTestId('workout')).toBeNull(); await press('tab-progress'); await press('tab-more'); expect(screen.getByTestId('more')).toBeTruthy(); });
test('today’s workout moves to a free day, and back', async () => { await open(); await press(`day-${addDays(TODAY, 1)}`); await press('move-here'); expect(screen.queryByTestId('move-here')).toBeNull(); expect(screen.getByTestId('do-today')).toBeTruthy(); await press('undo'); expect(screen.getByTestId('move-here')).toBeTruthy(); });
test('Coach changes the length too', async () => { await open(); await press('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'make it 50 minutes'); await press('coach-send'); await press('coach-undo'); expect(screen.getByText('Put back as it was')).toBeTruthy(); });
test('a few minutes are chosen by place, part and length, and start at once', async () => {
  for (const where of ['chair', 'wall', 'standing', 'floor'] as const) for (const part of ['any', 'legs', 'upper', 'core'] as const) { const one = fewFor(sample(), where, 3, part); if (one) { expect(one.moves.length).toBeGreaterThan(0); expect(countSets(one.moves)).toBe(3); } }
  await open(); await press('few-where-wall'); await press('few-part-legs'); await press('few-minutes-5'); await press('short-start'); expect(screen.getByTestId('workout')).toBeTruthy();
});
test('the next set keeps its numbers while resting, and the cues take turns', async () => { const was = Dimensions.get('window'), phone = { width: 402, height: 874, scale: 3, fontScale: 1 }; Dimensions.set({ window: phone, screen: phone }); await open('workout', 'rest'); const first = screen.getByTestId('rest-cue').props.children; await press('rest-cue-2'); expect(screen.getByTestId('rest-cue').props.children).not.toBe(first); expect(screen.getByTestId('load')).toBeTruthy(); await cleanup(); Dimensions.set({ window: was, screen: was }); });
test('Progress opens with something in it, and with nothing', async () => { await open('progress'); expect(screen.getByTestId('total')).toBeTruthy(); await press('measure-minutes'); await press('span-year'); if (!screen.queryByTestId('only')) await press('climb-goblet-squat'); await press('only'); expect(screen.getByTestId('everything')).toBeTruthy(); await cleanup(); await open('progress', 'empty'); expect(screen.queryByTestId('total')).toBeNull(); });
test('Coach changes the workout from any page and can put it back', async () => { await open(); await press('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'make today shorter'); await press('coach-send'); await press('coach-undo'); expect(screen.getByText('Put back as it was')).toBeTruthy(); });
test('something that hurts during a workout comes with a way to get help', async () => { await open('workout', 'cues'); await press('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'my knee hurts'); await press('coach-send'); expect(screen.getByTestId('coach-link-get-help')).toBeTruthy(); });
test('what to have ready, and how a set compares, are said in plain words', () => {
  expect(toHave(todays(sample())!.moves, 'lb')).toMatch(/bench/); expect(toHave([], 'lb')).toBe('Nothing but some space');
  expect(against({ reps: 9, load: 25 }, { reps: 8, load: 25 })).toBe('1 rep more than last time'); expect(against({ reps: 8, load: 30 }, { reps: 8, load: 25 })).toBe('5 lb more than last time'); expect(against({ reps: 6, load: 25 }, { reps: 8, load: 25 })).toBe('');
});

describe('the first questions', () => {
  const pause = () => act(async () => { await new Promise((done) => setTimeout(done, 420)); }), next = () => press('first-next'), at = (id: string) => expect(screen.getByTestId(id)).toBeTruthy(), pick = async (id: string) => { await press(id); await pause(); };
  test('begin with why, take one answer at a time, and end on Today with that plan', async () => {
    await render(<Host version={quiet} start={() => launch('today', null, true)} />); at('first-welcome'); await next(); await press('reason-grandkids'); await press('reason-travel'); await next();
    await fireEvent.changeText(screen.getByTestId('first-name-words'), 'Robin'); await next(); await pick('exp-some'); at('first-age'); await pick('age-55'); at('first-weight'); await press('first-weight-slide-up'); await next(); at('first-hard'); await press('limit-floor'); await next(); at('first-sore'); await pick('first-next'); at('first-places');
    await press('first-place-home'); await next(); await next(); at('first-days'); await press('train-mon'); await press('train-wed'); await next(); await pick('time-30'); at('first-remind'); await next(); at('first-plan'); await next(); at('first-save'); await next(); at('today');
  }, 20_000);
});
describe('the other pages', () => {
  test('the minutes of the week add up to the days under them', async () => { await open('plan'); const total = Number(/(\d+) minutes/.exec(screen.getByText(/^Jan 4 to Jan 10/).props.children as string)?.[1]); expect(total).toBe(29 + 35 + 34); });
  test('a short session follows the minutes and the part of the body, and starts', async () => { await open('snacks'); await press('minutes-2'); await press('part-legs'); expect(screen.getByTestId('short-moves')).toBeTruthy(); await press('short-start'); expect(screen.getByTestId('workout')).toBeTruthy(); });
  test('a movement is found by part, by what it needs and by name', async () => { await open('library'); await press('family-back'); await press('gear-none'); expect(screen.queryByTestId('move-supported-row')).toBeNull(); await fireEvent.changeText(screen.getByTestId('find'), 'squat'); await press('move-goblet-squat'); expect(screen.getByTestId('movement')).toBeTruthy(); });
  test('pain in the search leads to help, never to a movement', async () => { await open('library'); await fireEvent.changeText(screen.getByTestId('find'), 'knee pain'); expect(screen.getByTestId('find-sore')).toBeTruthy(); expect(screen.queryByTestId('move-goblet-squat')).toBeNull(); });
  test('a check-in takes two taps for each goal and moves the goal', async () => { await open('goal'); await press('goal-check'); await press('feel-easier'); await press('place-easy'); expect(screen.getByText('You can do this now')).toBeTruthy(); await press('check-in-done'); expect(screen.getByText(/Easy since/)).toBeTruthy(); });
  test('the week by body part opens what was done and starts two sets', async () => { await open('week-body'); await press('part-glutes'); expect(screen.getByTestId('see-glutes')).toBeTruthy(); });
  test('a message, a reply and a cheer go to the group', async () => { await open('people'); await press('cheer-jo'); expect(screen.getByLabelText('Cheer sent to Jo')).toBeTruthy(); await press('chat-movers'); await fireEvent.changeText(screen.getByTestId('group-input'), 'On my way'); await press('group-send'); expect(screen.getByText('On my way')).toBeTruthy(); await press('reply-m3'); await fireEvent.changeText(screen.getByTestId('group-input'), 'Have fun'); await press('group-send'); expect(screen.getByText('Have fun')).toBeTruthy(); await press('like-m3'); expect(screen.getByTestId('like-m3').props.accessibilityState.selected).toBe(true); });
  test('reading one leads to the next', async () => { await open('learn'); await press('read-start'); await press('article-next'); expect(screen.getByTestId('article')).toBeTruthy(); });
  test('a reminder moves, and turns off with one tap', async () => { quiet.before?.(); await open('reminders'); expect(screen.getByTestId('workout-time')).toBeTruthy(); await press('workout-slide-up'); expect(screen.getByLabelText('7:45 AM')).toBeTruthy(); await press('workout-on'); expect(screen.queryByTestId('workout-time')).toBeNull(); });
  test('the membership changes how it is paid, ends, and comes back', async () => { await open('membership'); await press('pay-month'); await press('change-plan-yes'); await press('cancel'); await press('cancel-yes'); await press('keep-plus'); expect(screen.getByTestId('cancel')).toBeTruthy(); });
  test('settings change in place and go back', async () => { await open('settings'); await press('rest-up'); expect(screen.getByLabelText('90 seconds')).toBeTruthy(); await press('units-kg'); await press('settings-reset'); expect(screen.getByLabelText('75 seconds')).toBeTruthy(); });
  test('body and health says what is sore and where help is', async () => { await open('body', 'knee'); expect(screen.getByText(/Going easy on/)).toBeTruthy(); await press('go-help'); expect(screen.getByTestId('coach-button')).toBeTruthy(); });
  test('your movements show one large, and another with a tap', async () => { await open('movements-done'); await press('climb-supported-row'); expect(screen.getByTestId('climb-supported-row').props.accessibilityState.selected).toBe(true); });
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
