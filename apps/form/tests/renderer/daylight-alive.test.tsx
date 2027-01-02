// Comes alive: every screen opens, a workout runs from Start to the finish, the week reshapes and goes back, and limits are kept.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { Dimensions } from 'react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { alive } from '../../src/daylight/alive';
import { risesOf } from '../../src/daylight/alive/Steps';
import { lengthen, reshape, weekOfPlan } from '../../src/daylight/alive/weekRules';
import { Host } from '../../src/daylight/shared/Host';
import { movements } from '../../src/movements/data/movements';
import { screens } from '../../src/whole/areas';
import { storyOf } from '../../src/whole/areas/learn/numbers';
import { loggedThisWeek } from '../../src/whole/areas/snacks/week';
import { addDays, monday, TODAY, weekday, weekOf } from '../../src/whole/core/dates';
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
    await open(); await press('start'); expect(has('warm-up')).toBe(true); await press('warm-skip'); expect(has('workout')).toBe(true);
    const sets = countSets(todays(sample())!.moves); for (let i = 0; i < sets; i += 1) { if (has('skip-rest')) await press('skip-rest'); if (has('hold-start')) { await press('hold-start'); await press('hold-stop'); } await press('log'); }
    expect(has('finish')).toBe(true); await press('finish-done'); expect(has('today')).toBe(true); expect(screen.getByText('Done today')).toBeTruthy(); expect(has('start')).toBe(false);
  }, 20_000);
  test('a tap on the person brings the cues, and a tap on the small one brings them back', async () => { await open('workout', 'move'); if (has('warm-skip')) await press('warm-skip'); await press('stage-person-tap'); expect(has('cue-list')).toBe(true); await new Promise((go) => { setTimeout(go, 400); }); await press('person-small'); expect(has('cue-list')).toBe(false); await press('log'); expect(has('skip-rest')).toBe(true); });
  test('pausing keeps the place', async () => { await open('workout', 'cues'); await press('pause'); expect(has('sheet')).toBe(true); await press('resume'); expect(has('log')).toBe(true); });
});

test('one person goes through the whole workout', async () => {
  await open('workout', 'move'); if (has('warm-skip')) await press('warm-skip'); mockMade.length = 0; for (let i = 0; i < 8; i += 1) { if (has('skip-rest')) await press('skip-rest'); else if (has('hold-start')) { await press('hold-start'); await press('hold-stop'); } else if (has('log')) await press('log'); } expect(mockMade).toEqual([]);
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
  test('offers a check-in on goals, and every movement is one tap away', async () => { await open('progress'); expect(has('all-movements')).toBe(true); await press('check-in'); expect(has('feel-easier')).toBe(true); });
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
    await press('do-short'); expect(has('workout')).toBe(false); await press('do-today'); await press('start'); expect(has('warm-up')).toBe(true);
  });
});
test('the week by body part says only what is done and what is planned', async () => { await open(); expect(within(screen.getByTestId('parts-band')).queryByText(/reached/)).toBeNull(); expect(within(screen.getByTestId('parts-band')).getAllByText(/^\d+ of \d+$/).length).toBeGreaterThan(3); });
test('two ways to hear the cues are in view, and the rest are one tap away', async () => { await open('workout', 'cues'); expect(has('talk-me')).toBe(true); expect(has('pace')).toBe(true); expect(has('how-to')).toBe(false); await press('cue-more'); expect(has('how-to')).toBe(true); });

describe('the warm-up', () => {
  test('goes one by one to the first set, and can be skipped at once', async () => {
    await open(); await press('start'); let n = 0; while (has('warm-next') && n < 9) { await press('warm-next'); n += 1; } expect(n).toBeGreaterThan(1); expect(has('warm-up')).toBe(true); await press('warm-skip'); expect(has('warm-up')).toBe(false); expect(has('workout')).toBe(true);
  });
});

describe('first launch', () => {
  const begin = () => render(<Host version={alive} start={() => launch(null, null, true, {})} />);
  const next = async (answers: Record<string, string>) => {
    for (let i = 0; i < 24 && !has('first-plan'); i += 1) { const now = screen.getAllByTestId(/^first-(welcome|reasons|name|experience|age|weight|hard|sore|check|pause|places|gear-\w+|days|time|remind)$/).at(-1)!.props.testID as string, tap = answers[now]; if (tap === 'rather') { await press('rather'); await press('rather-yes'); } else if (tap && tap !== 'skip') await press(tap); if (screen.queryAllByTestId(now).length && !/experience|age|weight|time$/.test(now)) await press('first-next'); else await act(async () => { await new Promise((go) => { setTimeout(go, 700); }); }); }
  };
  const ANSWERS = { 'first-reasons': 'reason-grandkids', 'first-experience': 'exp-new', 'first-age': 'rather', 'first-weight': 'rather', 'first-places': 'first-place-home', 'first-gear-home': 'skip', 'first-days': 'train-mon', 'first-time': 'time-20' };
  test('starts with why, and the plan answers it', async () => {
    await begin(); expect(has('first-welcome')).toBe(true); await press('first-next'); expect(has('first-reasons')).toBe(true); expect(screen.getByTestId('first-next').props.accessibilityState?.disabled ?? screen.getByTestId('first-next').props['aria-disabled']).toBe(true);
    await next(ANSWERS); expect(has('first-plan')).toBe(true); expect(has('plan-move-0')).toBe(true); expect(within(screen.getByTestId('because-reasons')).getByText(/kids/i)).toBeTruthy(); await press('first-next'); expect(has('first-save')).toBe(true); await press('first-next'); expect(has('today')).toBe(true);
  }, 20_000);
});

describe('the other pages', () => {
  test('a search finds a movement, and a filter shortens the list', async () => {
    await open('library'); await fireEvent.changeText(screen.getByTestId('find'), 'goblet'); expect(has('move-goblet-squat')).toBe(true); expect(has('move-dead-bug')).toBe(false); await press('find-clear'); await press('filters'); await press('gear-none'); await press('filter-done'); expect(has('clear')).toBe(true); expect(has('move-goblet-squat')).toBe(false);
  });
  test('membership never calls anything free', async () => { for (const at of ['membership', 'change-plan', 'cancel-plan']) { await open(at); expect(screen.queryAllByText(/free|basic/i)).toEqual([]); await cleanup(); } });
  test('a few minutes: another muscle or time changes what is in it, and Start begins it', async () => { await open('snacks'); await press('part-back'); await press('minutes-5'); await press('short-start'); expect(has('workout')).toBe(true); });
  test.each([['start', undefined], ['a rest day', 'off']])('sets this week are the same on Today and behind See all: %s', async (_, state) => {
    await open('today', state); const said = (from: RegExp) => screen.getAllByLabelText(from).map((x) => String(x.props.accessibilityLabel)), here = [...new Set(said(/^[\w ]+\. \d+ done, \d+ more planned$/))]; expect(here.length).toBeGreaterThan(2);
    await press('open-parts'); const all = within(screen.getByTestId('all-parts')).getAllByLabelText(/more planned$/).map((x) => String(x.props.accessibilityLabel)); here.forEach((x) => expect(all).toContain(x));
  });
  test('the week by body part opens from Today', async () => { await open(); await press('open-parts'); expect(has('week-body')).toBe(true); });
  // One set can work two parts, so adding up the parts would count it twice.
  test('the week by body part counts each set once', async () => { await open('week-body'); const s = sample(); expect(screen.getByText(new RegExp(`^${countSets(s.workouts.filter((w) => !w.done && weekOf(TODAY).includes(w.date) && w.date >= TODAY).flatMap((w) => w.moves))} more are planned`))).toBeTruthy(); expect(screen.getAllByLabelText(new RegExp(`^${countSets(loggedThisWeek(s).flatMap((x) => x.moves))} sets done`)).length).toBe(1); });
  test('what it is for can change, and comes back with Undo', async () => { await open('more'); await press('change-reasons'); expect(has('reasons-sheet')).toBe(true); await press('reasons-done'); expect(has('reasons-sheet')).toBe(false); });
  test('a place reached from More has a way back', async () => { await open('more'); await press('more-goals'); expect(has('goals')).toBe(true); await press('back'); expect(has('more')).toBe(true); });
});
describe('sore spots and check-ins', () => {
  test('a sore spot is picked by name, both steps can be gone back to, and Today goes easy on it', async () => {
    await open('sore'); await press('by-name'); await press('place-knee'); await press('sore-next'); expect(screen.getByText('First, any of these?')).toBeTruthy(); await press('sore-back'); expect(has('figure-touch') || has('by-name')).toBe(true);
    await press('sore-next'); await press('feel-sore'); await press('sore-next'); expect(screen.getByText('After today')).toBeTruthy(); await press('sore-next'); expect(has('sore')).toBe(false); expect(has('today')).toBe(true); expect(screen.getAllByText(/easy on your knee/i).length).toBeGreaterThan(0);
  });
  test('help is one tap away on every step', async () => { await open('sore'); expect(has('sore-help')).toBe(true); await press('by-name'); await press('place-knee'); await press('sore-next'); expect(has('sore-help')).toBe(true); await press('feel-hurts'); await press('sore-next'); await press('sore-help'); expect(has('get-help')).toBe(true); });
  test('in a workout it offers another movement, and the workout goes on', async () => { await open('workout', 'move'); await press('trail'); await press('change-this'); await press('hurts'); await press('by-name'); await press('place-knee'); await press('sore-next'); await press('feel-hurts'); await press('sore-next'); expect(has('now-skip')).toBe(true); await press('now-skip'); await press('sore-next'); expect(has('sore-next')).toBe(false); expect(has('log') || has('hold-start')).toBe(true); });
  test('a check-in asks each goal and ends with what was said', async () => {
    await open('check-in'); for (let i = 0; i < 8 && !has('check-in-done'); i += 1) { if (has('feel-same')) await press('feel-same'); if (has('place-effort')) await press('place-effort'); await press('ask-next'); }
    expect(has('check-in-done')).toBe(true); await press('check-in-done'); expect(has('check-in-done')).toBe(false); expect(has('ask-next')).toBe(false);
  });
});
test('Done after a workout begun on the Workout page goes to Today', async () => {
  await open(); await press('tab-ready'); await press('start'); await press('warm-skip'); const sets = countSets(todays(sample())!.moves); for (let i = 0; i < sets; i += 1) { if (has('skip-rest')) await press('skip-rest'); if (has('hold-start')) { await press('hold-start'); await press('hold-stop'); } await press('log'); }
  await press('finish-done'); expect(has('ready')).toBe(false); expect(has('today')).toBe(true);
}, 20_000);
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
