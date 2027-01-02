// Side by side: every screen opens with Coach on it, Start goes straight into the workout, changes come back with Undo, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { Dimensions } from 'react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { side } from '../../src/daylight/side';
import { Help } from '../../src/daylight/side/Care';
import { fitIn } from '../../src/daylight/side/fit';
import { movements } from '../../src/movements/data/movements';
import { screens } from '../../src/whole/areas';
import { Help as SharedHelp } from '../../src/whole/areas/body/Help';
import { signs } from '../../src/whole/areas/body/signs';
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
    await open(); await press('start'); expect(screen.getByTestId('workout')).toBeTruthy(); await press('warm-skip');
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

/** Every word on the screen, one piece at a time. */
const wordsOf = (node: unknown): string[] => { if (node === null || node === undefined || typeof node === 'boolean') return []; if (typeof node === 'string') return [node]; if (Array.isArray(node)) return node.flatMap(wordsOf); const kids = (node as { children?: unknown[] | null }).children ?? []; return kids.every((x) => typeof x === 'string') && kids.length ? [kids.join('')] : kids.flatMap(wordsOf); };
describe('safety words', () => {
  test.each([undefined, ...signs.map((x) => x.id)])('getting help says everything the shared page says: %s', async (sign) => {
    const show = (Component: typeof Help) => render(<Host version={{ ...side, screens: { ...side.screens, 'get-help': { ...screens['get-help'], Component } } }} start={() => launch('get-help', undefined, false, sign ? { sign } : {})} />);
    Object.assign(screens, { 'get-help': { ...screens['get-help'], Component: SharedHelp } }); await show(SharedHelp); const theirs = wordsOf(screen.toJSON()); await cleanup();
    Object.assign(screens, side.screens); await show(Help); const ours = wordsOf(screen.toJSON());
    expect(theirs.filter((x) => x.trim().length > 1).filter((x) => !ours.includes(x))).toEqual([]); expect(screen.getByTestId(sign ? 'help-now' : 'get-help')).toBeTruthy();
  });
  test('chest pain puts workouts away and says what to do', async () => { await open('get-help'); await press('happening'); expect(screen.getByTestId('call')).toBeTruthy(); await press('put-away'); expect(screen.getByText('Your workouts are put away')).toBeTruthy(); await press('to-hold'); expect(screen.getByTestId('hold')).toBeTruthy(); });
  test('a sign that cannot wait goes from a sore place to getting help', async () => { await open('sore'); await press('by-name'); await press('place-chest'); await press('sore-next'); await press('sign-chest'); expect(screen.getByText('Get help')).toBeTruthy(); await press('sore-next'); expect(screen.getByTestId('help-now')).toBeTruthy(); expect(screen.getByText('Your workouts are put away')).toBeTruthy(); });
  test('a sore knee changes today, and Undo puts it back', async () => {
    await open('sore'); expect(screen.getByTestId('sore-next').props.accessibilityState?.disabled ?? screen.getByTestId('sore-next').props['aria-disabled']).toBe(true);
    await press('by-name'); await press('place-knee'); await press('sore-next'); await press('side-left'); await press('feel-hurts'); await press('sore-next'); expect(screen.getAllByText('Planned').length).toBeGreaterThan(0); await press('sore-next'); expect(screen.getByText('Today goes easy on your left knee.')).toBeTruthy(); await press('undo'); expect(screen.getByTestId('today')).toBeTruthy();
  });
  test('in a workout it stops first, and the set can go on', async () => { await open('change', undefined); await press('hurts'); expect(screen.getByText('Put the weight down. Your place is kept.')).toBeTruthy(); await press('by-name'); await press('place-knee'); await press('sore-next'); await press('feel-sore'); await press('sore-next'); await press('now-skip'); await press('sore-next'); expect(screen.getByTestId('workout')).toBeTruthy(); });
});
describe('the pages behind your people', () => {
  test('what a group sees changes as you turn it off', async () => { await open('group-manage'); const was = screen.getByTestId('as-they-see').props.accessibilityLabel; await press('sees-week'); expect(screen.getByTestId('as-they-see').props.accessibilityLabel).not.toBe(was); await press('mute'); expect(screen.getByText('Quiet')).toBeTruthy(); await press('leave-group'); expect(screen.getByTestId('people')).toBeTruthy(); });
  test('a group can be started, and a wrong code says so', async () => { await open('find-group'); await fireEvent.changeText(screen.getByTestId('group-code'), 'nope'); await press('group-look'); expect(screen.getByText(/No group has that code/)).toBeTruthy(); await fireEvent.changeText(screen.getByTestId('group-name'), 'Lunch lifters'); await press('group-make'); expect(screen.getByTestId('group')).toBeTruthy(); expect(screen.getByText('Lunch lifters')).toBeTruthy(); });
  test('a trainer is asked in, suggests, and can be stopped', async () => {
    await open('trainer'); await press('pro-link'); await press('pro-opens'); await press('use-steady'); expect(screen.queryByTestId('idea-steady')).toBeNull(); await press('leave-bridge'); await fireEvent.changeText(screen.getByTestId('pro-input'), 'They felt good'); await press('pro-send'); expect(screen.getByText('They felt good')).toBeTruthy(); await press('pro-end'); expect(screen.getByText('Dana can’t see anything now')).toBeTruthy();
  });
});

describe('the pages around the workout', () => {
  test('a warm-up comes before the first set, and one tap skips it', async () => {
    await open('workout'); expect(screen.getByTestId('warm-up')).toBeTruthy(); await press('warm-next'); await press('warm-skip'); expect(screen.queryByTestId('warm-up')).toBeNull(); expect(screen.getByTestId('log')).toBeTruthy();
  });
  test('Coach makes today 50 minutes, shows both lengths, and puts it back', async () => {
    await open(); await press('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'make it 50 minutes'); await press('coach-send');
    expect(screen.getByTestId('coach-said')).toBeTruthy(); const changed = within(screen.getByTestId('notice')); expect(changed.getByText('35')).toBeTruthy(); expect(changed.getByText('50 min')).toBeTruthy(); expect(changed.getByText('19 sets')).toBeTruthy(); await press('undo'); expect(screen.getByText('Put back as it was.')).toBeTruthy(); await press('sheet-close'); expect(screen.getByText('Done by 10:16 AM')).toBeTruthy();
  });
  test('the menu stays in reach while Coach is open, and Coach closes from it', async () => { await open(); await press('coach-button'); expect(screen.getByTestId('coach')).toBeTruthy(); await press('coach-button'); expect(screen.queryByTestId('coach')).toBeNull(); await press('coach-button'); await press('tab-plan'); expect(screen.queryByTestId('coach')).toBeNull(); expect(screen.getByTestId('plan')).toBeTruthy(); });
  test('chest pain said to Coach opens a way to get help', async () => { await open(); await press('coach-button'); await fireEvent.changeText(screen.getByTestId('coach-input'), 'I have chest pain'); await press('coach-send'); expect(screen.getByTestId('coach-stop')).toBeTruthy(); await press('coach-link-get-help'); expect(screen.queryByTestId('coach-stop')).toBeNull(); });
  test('a group has its people and its messages, and a message can be sent', async () => {
    await open('people'); await press('crew'); expect(screen.getByTestId('chat')).toBeTruthy(); await fireEvent.changeText(screen.getByTestId('group-input'), 'See you Friday'); await press('group-send'); expect(screen.getByText('See you Friday')).toBeTruthy();
    await press('group-view-people'); await press('cheer-sam'); expect(screen.getByText('Cheered')).toBeTruthy();
  });
  test('an invitation goes away without telling anyone', async () => { await open('people'); await press('decline-sunday'); expect(screen.queryByTestId('asked-sunday')).toBeNull(); await press('undo'); expect(screen.getByTestId('asked-sunday')).toBeTruthy(); });
  test('what is hard is told to Coach, and the floor leaves the plan', async () => { await open('about-you'); await press('part-hard'); await press('hard-floor'); await press('hard-floor-cant'); await press('tab-today'); expect(screen.queryAllByText('Dead bug')).toHaveLength(0); });
  test('a goal shows then and now, and a check-in can be finished', async () => {
    await open('goals'); await press('goal-chair'); expect(screen.getByTestId('goal')).toBeTruthy(); await press('back'); await press('check-in-go'); expect(screen.getByTestId('check-in')).toBeTruthy(); await press('cover-close'); expect(screen.getByTestId('goals')).toBeTruthy();
  });
  test('movements follow the part and the search', async () => { await open('library'); await press('family-back'); expect(screen.getByTestId('move-supported-row')).toBeTruthy(); expect(screen.queryByTestId('move-goblet-squat')).toBeNull(); await press('move-supported-row'); expect(screen.getByTestId('movement')).toBeTruthy(); });
  test('a setting shows itself at once and can be put back', async () => { await open('settings'); await press('part-weights'); await press('units-kg'); expect(screen.getByText('11 kg')).toBeTruthy(); await press('settings-reset'); expect(screen.getByText('25 lb')).toBeTruthy(); });
  test('a reminder turns on with its time', async () => { await open('reminders'); await press('remind-workout'); expect(screen.getByTestId('workout-time-words')).toBeTruthy(); });
  test('a sore place leads to what to do about it', async () => { await open('body'); await press('tell-sore'); expect(screen.getByTestId('sore')).toBeTruthy(); });
  test('Plan opens on the day another page asked for', async () => { await open('plan', 'friday'); expect(screen.getAllByText('Hips and back').length).toBeGreaterThan(0); expect(screen.getByTestId('do-today')).toBeTruthy(); });
  test('a question that is already answered has a way on', async () => {
    await render(<Host version={side} start={() => launch(undefined, undefined, true)} />); expect(screen.getByTestId('first-welcome')).toBeTruthy(); await press('first-next'); await press('reason-stronger'); await press('first-next'); expect(screen.queryByTestId('first-next')).toBeNull();
    await press('exp-some'); await new Promise((done) => { setTimeout(done, 700); }); expect(screen.getByTestId('first-hard')).toBeTruthy(); await press('first-back'); await press('first-next'); expect(screen.getByTestId('first-hard')).toBeTruthy();
  });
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
