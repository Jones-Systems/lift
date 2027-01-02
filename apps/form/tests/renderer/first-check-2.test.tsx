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
import { carry, enough, linesFor, moreOf, takeUp } from '../../src/assess/two/flow';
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
beforeEach(() => { Object.assign(screens, two.screens, { lesson: { title: 'Lesson', Component: Lesson, place: 'page', tab: 'today' } }); Object.assign(extras, two.extras); });
afterEach(async () => { await cleanup(); });
const all: Record<string, (f: Facts) => Facts> = { ...moments, ...two.moments };
const open = (at: string, state = 'start', p: Record<string, string> = {}) => render(<WholeApp start={() => { const s = launch(at, null, false, p), f = all[state](s); return { ...s, ...f, prefs: { ...f.prefs, calm: true } }; }} />);
const has = (id: string) => screen.queryAllByTestId(id).length > 0;
/** A list someone has to scroll is still one press here. */
const press = async (...ids: string[]) => { for (const id of ids) await fireEvent.press(screen.getAllByTestId(id).at(-1)!); };
const begin = ['door-check', 'well-yes', 'steady-yes', 'hurts-on', 'near-start'];
/** Answers every check the way the sample person did. */
const answerAll = async () => {
  await press('check-done', 'answer-touch', 'check-log', 'answer-near', 'check-log', 'feel-fine', 'check-next');
  for (const [a, b] of [['level', 'level'], ['fist', 'fingers']]) await press('check-done', `answer-${a}`, 'check-log', 'check-done', `answer-${b}`, 'check-log', 'feel-fine', 'check-next');
  await press('check-done', ...Array<string>(5).fill('answer-up'), 'check-log', 'check-done', 'answer-up', 'check-log', 'feel-fine', 'check-next');
  await press('check-done', 'answer-up', 'answer-up', 'answer-up', 'answer-hands-no', 'check-log', 'feel-okay', 'check-next');
  await press('check-done', 'answer-up', 'answer-up', 'answer-up', 'check-log', 'feel-okay', 'check-next');
  await press('check-done', ...Array<string>(10).fill('answer-up'), 'check-log', 'check-done', ...Array<string>(6).fill('answer-up'), 'check-log', 'feel-fine', 'check-next');
};

describe('screens', () => {
  const own = Object.keys(two.screens).filter((x) => x.startsWith('check'));
  test.each(own.flatMap((name) => ['start', 'part', 'done', 'applied', 'unsure', 'unseen', 'hurt', 'unwell', 'none', 'limits', 'gentle'].map((state) => [name, state])))('%s with %s opens', async (name, state) => {
    await open(name, state); expect(screen.getByTestId('form-app')).toBeTruthy(); expect(has('placeholder-screen')).toBe(false);
  });
  test.each(checks.flatMap((c) => ['show', 'count', 'answer', 'feel', 'where', 'easier', 'changed'].map((step) => [c.id, step])))('%s at %s opens', async (id, step) => {
    await open('check-do', step === 'changed' ? 'done' : 'ready', { id, step, sec: '4' }); expect(has('check-do') || has('check-counting')).toBe(true);
  });
  test.each(['today', 'plan', 'progress'].flatMap((name) => ['start', 'part', 'spread', 'done', 'applied', 'unwell'].map((state) => [name, state])))('%s with %s opens', async (name, state) => { await open(name, state); expect(screen.getByTestId(name)).toBeTruthy(); });
});

/** The workout lets go of a tap meant for the button that was just there, so time moves on between two. */
let ahead = 0; const real = Date.now.bind(Date); beforeEach(() => { ahead = 0; jest.spyOn(Date, 'now').mockImplementation(() => real() + ahead); }); afterEach(() => { jest.restoreAllMocks(); });
const set = async (id: string) => { ahead += 1000; await press(id); };

describe('the whole way', () => {
  test('from the two choices to a changed plan, and Undo', async () => {
    await open('check-start'); await press(...begin); await answerAll(); expect(has('check-carry')).toBe(true);
    await press('carry-on'); expect(screen.getByTestId('workout')).toBeTruthy();
    for (let i = 0; i < 40 && !has('check-finish'); i += 1) { if (has('skip-rest')) await set('skip-rest'); await set('log'); }
    expect(has('check-finish')).toBe(true); expect(screen.getByText('Your first workout is done')).toBeTruthy();
    await press('finish-next', 'finish-next', 'plan-use'); expect(screen.getByText('Your plan starts where you are')).toBeTruthy();
    await press('plan-undo'); expect(has('plan-use')).toBe(true); await press('plan-use', 'finish-next', 'finish-done'); expect(has('check-finish')).toBe(false); expect(screen.getByTestId('today')).toBeTruthy();
  }, 30000);
  test('starting easy is the same workout without checks', async () => { await open('check-start'); await press('door-easy'); expect(screen.getByTestId('workout')).toBeTruthy(); expect(has('check-do')).toBe(false); });
  test('a line goes back on the spot, and only that one', async () => {
    await open('check-do', 'part', { id: 'shoulders', step: 'changed' }); await press('line-back-overhead-press'); expect(screen.getByText('Back to what was planned')).toBeTruthy(); await press('line-use-overhead-press'); expect(screen.queryByText('Back to what was planned')).toBeNull();
  });
  test('an answer can be corrected', async () => { await open('check-do', 'part', { id: 'shoulders', step: 'changed' }); await press('check-edit', 'check-log', 'answer-touch', 'check-log'); expect(screen.getByText('Stays as planned')).toBeTruthy(); });
  test('stopping half way keeps the left side, and Today goes on from there', async () => {
    await open('check-do', 'part', { id: 'balance' }); await press('check-done', 'check-log', 'check-pause', 'stop-later', 'today-check-go'); expect(screen.getByText('Now your right side')).toBeTruthy();
  });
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
  test('the easier way shows once, then it moves on', async () => { await open('check-do', 'ready', { id: 'pushup' }); await press('check-ways', 'way-cant'); expect(screen.getByText('An easier way')).toBeTruthy(); await press('easier-cant'); expect(screen.getByText('That’s fine')).toBeTruthy(); });
  test('pain asks where, and leaves out every check that uses it', async () => { await open('check-do', 'ready', { id: 'ankles' }); await press('check-ways', 'way-hurt', 'where-knee', 'where-done'); expect(screen.getByText('Good that you stopped')).toBeTruthy(); await press('check-next', 'check-sets'); expect(has('sets-chair')).toBe(false); });
  test('feeling unwell ends it, before and during', async () => {
    await open('check-before'); await press('well-help'); expect(has('get-help')).toBe(true); await cleanup();
    await open('check-do', 'ready', { id: 'chair', step: 'feel' }); await press('feel-unwell'); expect(has('get-help')).toBe(true); await cleanup();
    await open('check-do', 'unwell'); expect(has('check-rested')).toBe(true); expect(has('check-done')).toBe(false);
  });
  test('not feeling steady leaves out standing on one leg', async () => { await open('check-before'); await press('well-yes', 'steady-no', 'hurts-on', 'near-start', 'check-sets'); expect(has('sets-balance')).toBe(false); });
});

describe('the sets', () => {
  const done = () => two.moments!.checked(sample());
  test('are the shared changes, whatever this version shows', () => { const f = done(); expect(linesFor(f, true).map((x) => sayPlanned(x.now))).toEqual(changesFor(f, keptOf(f).said).map((c) => sayPlanned(c.to))); });
  test('stay as planned until their own check is answered', () => { expect(linesFor(moments.part(sample())).map((x) => x.state)).toEqual(['waiting', 'waiting', 'same', 'waiting', 'changed', 'waiting']); });
  test('get lighter by what the checks already did, and the log keeps it', () => {
    const live = carry(done(), 1e12).live!; expect(live.moves.map((m) => m.sets.length)).toEqual([1, 1, 1, 2, 1, 2, 2, 2, 2]); expect(live.at).toBe(3); expect(live.done['check-chair']).toEqual([{ reps: 11, load: null }]);
    expect(enough(done(), 1e12).sessions[0].moves.map((m) => m.id)).toEqual(['sit-to-stand', 'check-pushup', 'check-side-left']);
  });
  test('leave alone what hurts today', () => { expect(linesFor(moments.hurt(sample()), true).filter((x) => x.state === 'out').map((x) => x.key)).toContain('bodyweight-squat'); });
  test('a line someone kept stays in every later workout', () => {
    const f = two.moments!.back(sample()), next = takeUp(f); expect(moreOf(keptOf(f)).back).toEqual(['overhead-press']);
    for (const w of next.workouts.filter((x) => !x.done)) { expect(w.moves.map((m) => m.id)).toContain('overhead-press'); expect(w.moves.map((m) => m.id)).toContain('sit-to-stand'); }
  });
});
