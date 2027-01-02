// The checks inside the first workout: every screen opens, one line changes and goes back, the rest is fitted, and the plan waits for a yes.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { checks } from '../../src/assess/checks';
import { moments } from '../../src/assess/moments';
import { changesFor, sayPlanned } from '../../src/assess/results';
import { keptOf } from '../../src/assess/useCheck';
import { two } from '../../src/assess/two';
import { carry, enough, firstSet, fitRest, linesFor, moreOf, takeUp } from '../../src/assess/two/flow';
import { screens } from '../../src/whole/areas';
import { beginWorkout } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';
import { extras } from '../../src/whole/extras';
import { WholeApp } from '../../src/whole/Shell';
import { Lesson } from '../../src/assess/Lesson';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
jest.mock('../../src/movements/figure/Mover', () => ({ Mover: () => null }));
beforeEach(() => { Object.assign(screens, two.screens, { lesson: { title: 'Lesson', Component: Lesson, place: 'page', tab: 'today' } }); Object.assign(extras, two.extras); two.before!(); });
afterEach(async () => { await cleanup(); });
const all: Record<string, (f: Facts) => Facts> = { ...moments, ...two.moments };
const open = (at: string, state = 'start', p: Record<string, string> = {}) => render(<WholeApp start={() => { const s = launch(at, null, false, p), f = all[state](s); return { ...s, ...f, prefs: { ...f.prefs, calm: true } }; }} />);
const has = (id: string) => screen.queryAllByTestId(id).length > 0;
/** A list someone has to scroll is still one press here. */
const press = async (...ids: string[]) => { for (const id of ids) await fireEvent.press(screen.getAllByTestId(id).at(-1)!); };
const begin = ['door-check', 'well-yes', 'steady-no', 'hurts-on', 'near-start'];
/** Answers both checks the way the sample person did. */
const answerAll = async () => {
  await press('check-done', 'answer-up', 'answer-up', 'answer-up', 'answer-hands-no', 'check-log', 'feel-okay', 'check-next');
  await press('check-done', 'answer-up', 'answer-up', 'answer-up', 'check-log', 'feel-okay', 'check-next');
};

describe('screens', () => {
  const own = Object.keys(two.screens).filter((x) => x.startsWith('check'));
  test.each(own.flatMap((name) => ['start', 'part', 'done', 'applied', 'unsure', 'unseen', 'hurt', 'unwell', 'none', 'limits', 'gentle', 'warned', 'extra', 'measured'].map((state) => [name, state])))('%s with %s opens', async (name, state) => {
    await open(name, state); expect(screen.getByTestId('form-app')).toBeTruthy(); expect(has('placeholder-screen')).toBe(false);
  });
  test.each(checks.flatMap((c) => ['show', 'count', 'answer', 'feel', 'where', 'easier', 'unseen', 'changed'].map((step) => [c.id, step])))('%s at %s opens', async (id, step) => {
    await open('check-do', step === 'changed' ? 'extra' : 'ready', { id, step, sec: '4' }); expect(has('check-do') || has('check-counting')).toBe(true);
  });
  test.each(['today', 'plan', 'progress'].flatMap((name) => ['start', 'part', 'spread', 'done', 'applied', 'unwell', 'warned'].map((state) => [name, state])))('%s with %s opens', async (name, state) => { await open(name, state); expect(screen.getByTestId(name)).toBeTruthy(); });
});

/** The workout lets go of a tap meant for the button that was just there, so time moves on between two. */
let ahead = 0; const real = Date.now.bind(Date); beforeEach(() => { ahead = 0; jest.spyOn(Date, 'now').mockImplementation(() => real() + ahead); }); afterEach(() => { jest.restoreAllMocks(); });
const set = async (id: string) => { ahead += 1000; await press(id); };

describe('the whole way', () => {
  test('from the two choices to a changed plan, and Undo', async () => {
    await open('check-start'); await press(...begin); await answerAll(); expect(has('check-carry')).toBe(true);
    await press('carry-on'); expect(screen.getByTestId('workout')).toBeTruthy();
    await set('log'); expect(screen.getByText('How many more could you have done?')).toBeTruthy(); await press('first-hard'); expect(screen.getByText('Fewer next time')).toBeTruthy(); await press('first-back'); expect(screen.queryByText('Fewer next time')).toBeNull(); await press('first-okay', 'first-on');
    for (let i = 0; i < 40 && !has('check-finish'); i += 1) { if (has('skip-rest')) await set('skip-rest'); await set('log'); }
    expect(has('check-finish')).toBe(true); expect(screen.getByText('Your first workout is done')).toBeTruthy();
    await press('finish-next', 'finish-next', 'plan-use'); expect(screen.getByText('Your plan starts where you are')).toBeTruthy();
    await press('plan-undo'); expect(has('plan-use')).toBe(true); await press('plan-use', 'finish-next', 'finish-done'); expect(has('check-finish')).toBe(false); expect(screen.getByTestId('today')).toBeTruthy();
  }, 30000);
  test('starting easy is the same workout without checks', async () => { await open('check-start'); await press('door-easy'); expect(screen.getByTestId('workout')).toBeTruthy(); expect(has('check-do')).toBe(false); });
  test('a line goes back on the spot, and only that one', async () => {
    await open('check-do', 'part', { id: 'chair', step: 'changed' }); await press('line-back-bodyweight-squat'); expect(screen.getByText('Back to what was planned')).toBeTruthy(); await press('line-use-bodyweight-squat'); expect(screen.queryByText('Back to what was planned')).toBeNull();
  });
  test('an answer can be corrected', async () => { await open('check-do', 'part', { id: 'chair', step: 'changed' }); await press('check-edit', 'answer-up', 'check-log', 'feel-okay'); expect(screen.getByText(/You stood up 12 times without/)).toBeTruthy(); });
  test('stopping keeps the place, and Today goes on from there', async () => { await open('check-do', 'part', { id: 'pushup' }); await press('check-done', 'check-pause', 'stop-later', 'today-check-go'); expect(screen.getByText('How many push-ups did you do?')).toBeTruthy(); });
  test('only two are asked, and one more is there once', async () => {
    await open('check-carry', 'checked'); await press('carry-more', 'more-shoulders', 'check-done', 'answer-touch', 'check-log', 'answer-near', 'check-log', 'feel-fine'); expect(screen.getByText('One line changed')).toBeTruthy(); await press('check-next'); expect(has('check-carry')).toBe(true); expect(has('carry-more')).toBe(false);
  });
  test('another day, one more check ends by asking about the plan', async () => { await open('today', 'spread'); await press('today-check-go', 'check-skip', 'check-next'); expect(has('plan-use')).toBe(true); });
  test('the knee to the wall takes inches from a tape', async () => { await open('check-do', 'ready', { id: 'ankles', step: 'answer' }); await press('answer-tape', 'answer-up', 'check-log', 'check-done'); expect(screen.getByText('How many inches from your right toes to the wall?')).toBeTruthy(); });
});

describe('afterwards', () => {
  test('Start on Today after some checks opens the fitted sets', async () => { await open('today', 'part'); await press('start'); expect(screen.getByTestId('movement-link').props.accessibilityLabel).toMatch(/^Sit to stand/); });
  test('a plan they kept as it was stays that way in the next workout', async () => {
    all.nextOne = (x) => { const f = two.moments!.done(x), w = f.workouts.find((y) => !y.done)!; return beginWorkout({ ...f, areas: { ...f.areas, check: { ...f.areas.check, more: {} } } }, w, 1e12); };
    await open('workout', 'nextOne'); expect(screen.getByTestId('movement-link').props.accessibilityLabel).toMatch(/^Bodyweight squat/);
  });
  test('Start leads to rest on a day someone felt unwell', async () => { await open('today', 'unwell'); await press('start'); expect(has('check-rested')).toBe(true); expect(has('panel')).toBe(false); });
});

describe('ways out', () => {
  test('the easier way comes first, then it moves on', async () => { await open('check-do', 'ready', { id: 'pushup' }); await press('check-easier'); expect(screen.getByText('An easier way')).toBeTruthy(); await press('easier-cant'); expect(screen.getByText('That’s fine')).toBeTruthy(); });
  test('one tap skips', async () => { await open('check-do', 'ready', { id: 'chair' }); await press('check-skip'); expect(screen.getByText('That’s fine')).toBeTruthy(); });
  test('pain is one tap away, asks where, and is left alone', async () => { await open('check-do', 'ready', { id: 'chair' }); await press('check-hurts', 'where-knee', 'where-done'); expect(screen.getByText('Good that you stopped')).toBeTruthy(); });
  test('something hurts stays in view during a count', async () => { await open('check-do', 'ready', { id: 'balance', step: 'count', sec: '4' }); expect(has('check-hurts')).toBe(true); });
  test('the camera not seeing it leads to doing it by hand', async () => { await open('check-do', 'camera', { id: 'chair' }); expect(has('check-mirror')).toBe(true); await press('check-unseen', 'unseen-hand'); expect(has('check-mirror')).toBe(false); await press('check-done'); expect(has('check-offer')).toBe(false); });
  test('the camera offers a count for the chair and nothing for the counter', async () => { await open('check-do', 'camera', { id: 'chair', step: 'answer' }); expect(screen.getByText(/counted 11/)).toBeTruthy(); await cleanup(); await open('check-do', 'camera', { id: 'pushup', step: 'answer' }); expect(screen.getByText(/doesn’t count these yet/)).toBeTruthy(); });
  test('a warning sign puts every workout on hold, with no way around it', async () => {
    await open('check-before'); await press('well-help'); expect(has('get-help')).toBe(true); await cleanup();
    for (const name of ['check-start', 'check-before', 'check-do', 'check-carry', 'check-rested', 'check-finish', 'check-scan', 'workout']) { await open(name, 'warned'); expect(has('check-held')).toBe(true); for (const id of ['door-easy', 'rested-again', 'check-done', 'carry-on']) expect(has(id)).toBe(false); await cleanup(); }
    for (const name of ['today', 'plan', 'progress']) { await open(name, 'warned'); expect(has(`${name}-check`)).toBe(false); await cleanup(); }
  }, 30000);
  test('feeling unwell ends it for today', async () => { await open('check-do', 'ready', { id: 'chair', step: 'feel' }); await press('feel-unwell'); expect(has('get-help')).toBe(true); await cleanup(); await open('check-do', 'unwell'); expect(has('check-rested')).toBe(true); expect(has('check-done')).toBe(false); });
  test('a fall, not being sure, or no answer leaves out standing on one leg', async () => {
    for (const id of ['yes', 'unsure']) { await open('check-before'); await press('well-yes', `steady-${id}`, 'hurts-on', 'near-start'); await answerAll(); await press('carry-more'); expect(has('more-shoulders')).toBe(true); expect(has('more-balance')).toBe(false); await cleanup(); }
    await open('check-more', 'checked'); expect(has('more-balance')).toBe(true);
  }, 30000);
});

describe('the sets', () => {
  const done = () => two.moments!.checked(sample());
  test('are the shared changes, whatever this version shows', () => { const f = done(); expect(linesFor(f, true).map((x) => sayPlanned(x.now))).toEqual(changesFor(f, keptOf(f).said).map((c) => sayPlanned(c.to))); });
  test('stay as planned until their own check is answered', () => { expect(linesFor(two.moments!.part(sample())).map((x) => x.state)).toEqual(['changed', 'waiting', 'same', 'waiting', 'waiting', 'waiting']); });
  test('get lighter by what the checks already did, and the log keeps it', () => {
    const live = carry(done(), 1e12).live!; expect(live.at).toBe(2); expect(live.moves.slice(0, 4).map((m) => m.sets.length)).toEqual([1, 1, 2, 1]); expect(live.done['check-chair']).toEqual([{ reps: 11, load: null }]);
    expect(enough(done(), 1e12).sessions[0].moves.map((m) => m.id)).toEqual(['sit-to-stand', 'check-pushup']);
  });
  test('follow the first real set, only for what is left of it, and go back', () => {
    const f = two.moments!.firstset(sample()), m = firstSet(f)!, at = (x: Facts) => x.live!.moves.find((y) => y.key === m.key)!.sets.map((y) => y.reps), was = at(f);
    expect(at(fitRest(f, 'hard'))).toEqual([was[0], was[1]! - 2]); expect(at(fitRest(f, 'okay'))).toEqual(was); expect(at(fitRest(fitRest(f, 'hard'), 'easy'))).toEqual([was[0], was[1]! + 2]); expect(at(fitRest(fitRest(f, 'easy'), null))).toEqual(was);
  });
  test('leave alone what hurts today', () => { expect(linesFor(two.moments!.hurt(sample()), true).filter((x) => x.state === 'out').map((x) => x.key)).toContain('bodyweight-squat'); });
  test('a line someone kept stays in every later workout', () => {
    const f = two.moments!.back(sample()), next = takeUp(f); expect(moreOf(keptOf(f)).back).toEqual(['wall-push-up']);
    for (const w of next.workouts.filter((x) => !x.done)) { expect(w.moves.map((m) => m.id)).toContain('wall-push-up'); expect(w.moves.map((m) => m.id)).toContain('sit-to-stand'); }
  });
});
