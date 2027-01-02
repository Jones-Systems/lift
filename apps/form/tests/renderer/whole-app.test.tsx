// The whole app: every screen opens with the shared navigation, and one plan, one workout and one history run through all of them.
import 'react-native-gesture-handler/jestSetup';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { screens } from '../../src/whole/areas';
import { AREAS } from '../../src/features/onboarding/model';
import { movementById, movements } from '../../src/movements/data/movements';
import { fits, helpFor, insteadOf, limitIds, limits, mayChoose, soreNames, spotsFrom, suitable, type LimitId } from '../../src/whole/core/care';
import type { Facts } from '../../src/whole/core/types';
import { resultOf, SAMPLE, type Answers } from '../../src/whole/first/why/model';
import { addDays, TODAY } from '../../src/whole/core/dates';
import { beginWorkout, endRest, finishWorkout, fromFirst, heaviest, lastTime, logSet, moveWorkout, pause, resume, sayLast, sayMove, swapNow, todays, totalLifted, workoutOn } from '../../src/whole/core/facts';
import { standIns } from '../../src/whole/core/standIns';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import { WholeApp } from '../../src/whole/Shell';

// The small moving pictures need a frame clock the test runtime does not have.
jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
afterEach(async () => { await cleanup(); });
const open = (at: string, state?: string) => render(<WholeApp start={() => launch(at, state)} />), T0 = Date.UTC(2027, 0, 6, 12);

describe('screens', () => {
  test.each(Object.keys(screens))('%s opens from its own address', async (name) => {
    await open(name); const { place } = screens[name];
    if (place === 'cover') expect(screen.getByTestId(name)).toBeTruthy(); else expect(screen.getByTestId('tab-today', { includeHiddenElements: true })).toBeTruthy();
    if (place === 'sheet') expect(screen.getByTestId('sheet')).toBeTruthy();
  });
  test('Start goes straight into the workout, and leaving keeps the place', async () => {
    await open('today'); await fireEvent.press(screen.getByTestId('start')); await fireEvent.press(screen.getByTestId('skip-warm-up')); expect(screen.getByTestId('log')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pause')); await fireEvent.press(screen.getByTestId('leave')); expect(screen.getByTestId('live-strip').props.accessibilityLabel).toBe('Back to your workout, Goblet squat, set 1 of 3');
    await fireEvent.press(screen.getByTestId('tab-plan')); await fireEvent.press(screen.getByTestId('live-strip')); expect(screen.getByTestId('log')).toBeTruthy();
  });
  test('Coach changes the screen under it, and Undo puts it back', async () => {
    await open('today'); await fireEvent.press(screen.getByTestId('coach-button')); await fireEvent.press(screen.getByLabelText('Make today shorter'));
    expect(screen.getByTestId('notice')).toBeTruthy(); expect(screen.getByTestId('start', { includeHiddenElements: true }).props.accessibilityLabel).toBe('Start Full body, 20 minutes');
    await fireEvent.press(screen.getByTestId('undo')); expect(screen.getByTestId('start', { includeHiddenElements: true }).props.accessibilityLabel).toBe('Start Full body, 35 minutes');
  });
});

test('every stand-in names a real screen', () => { expect(Object.values(standIns).flat().filter((name) => !screens[name] && name !== 'first')).toEqual([]); });

describe('what is hard or sore', () => {
  const who = (said: Partial<Facts['profile']>, sore: Facts['areas'][string] = {}): Facts => ({ ...sample(), profile: { ...sample().profile, ...said }, areas: { body: sore } });
  const asksFor: Record<LimitId, string> = { floor: 'push-up', kneel: 'bird-dog', lie: 'dead-bug', overhead: 'overhead-press', bend: 'hip-hinge', grip: 'bicep-curl', stand: 'standing-march', balance: 'side-leg-lift' };
  test.each(limitIds)('%s: can’t is never offered, rather not is theirs to choose, and help is said', (id) => {
    const move = asksFor[id], cant = who({ limits: [id] }), rather = who({ rather: [id] }), help = who({ helped: [id] });
    expect([fits(cant, move), mayChoose(cant, move)]).toEqual([false, false]); expect([fits(rather, move), mayChoose(rather, move)]).toEqual([false, true]); expect(fits(help, move)).toBe(true); expect(helpFor(help, move)).toBe(`With ${limits[id].help}.`);
    for (const f of [cant, rather]) { expect(suitable(f).some((m) => limits[id].out(m))).toBe(false); for (const m of movements) { const next = insteadOf(f, m.id); if (next) expect(limits[id].out(movementById[next])).toBe(false); } }
  });
  test('a sore spot leaves out what leans on it, and an old one keeps the gentlest', () => {
    const hurts = who({}, { sore: ['knee'] }), old = who({}, { sore: spotsFrom(['knee'], false) });
    expect([fits(hurts, 'sit-to-stand'), fits(old, 'sit-to-stand'), fits(old, 'goblet-squat'), mayChoose(old, 'goblet-squat')]).toEqual([false, true, false, true]); expect(soreNames(hurts)).toEqual(['knee']);
  });
  test('every first plan holds only what the rest of the app would offer', () => {
    const areas = AREAS.map((x) => x.key), one = (patch: Partial<Answers>) => resultOf({ ...SAMPLE, limits: {}, areas: [], experience: 'regular', minutes: 45, gear: { home: ['dumbbells', 'bench', 'chair'], gym: [], outdoors: ['stairs'] }, ...patch });
    for (const r of [...areas.map((x) => one({ areas: [x] })), ...limitIds.flatMap((id) => (['cant', 'help', 'rather'] as const).map((w) => one({ limits: { [id]: w } }))), one({ limits: { floor: 'cant', bend: 'rather' }, areas: ['knee', 'shoulder'] })]) {
      const f = fromFirst(sample(), r), moves = f.workouts[0].moves; expect(moves.length).toBeGreaterThanOrEqual(3); expect(moves.filter((m) => !fits(f, m.id)).map((m) => m.id)).toEqual([]);
    }
  });
});

describe('one set of facts', () => {
  test('a workout that is logged becomes history, the plan and the last time', () => {
    let f = beginWorkout(sample(), todays(sample())!, T0); for (let i = 0; i < 40 && f.live!.at < f.live!.moves.length; i += 1) f = endRest(logSet(f, T0));
    f = finishWorkout(f, T0 + 34 * 60_000); const [done] = f.sessions;
    expect(done).toMatchObject({ date: TODAY, minutes: 34, name: 'Full body' }); expect(todays(f)!.done).toBe(done.id); expect(lastTime(f, 'goblet-squat')!.session).toBe(done.id);
    expect(totalLifted(done.moves)).toBe(250 + 240 + 240 + 750 + 1200); expect(heaviest(done.moves)!.set.load).toBe(30);
    expect(sayLast(f, 'goblet-squat')).toBe('Goblet squat, Jan 6.\nSet 1: 10 reps, 25 lb\nSet 2: 8 reps, 30 lb\nSet 3: 8 reps, 30 lb');
  });
  test('nothing logged saves nothing', () => { const f = finishWorkout(beginWorkout(sample(), todays(sample())!, T0), T0); expect(f.live).toBeNull(); expect(f.sessions).toHaveLength(sample().sessions.length); });
  test('pausing stops both clocks', () => { const f = resume(pause(logSet(beginWorkout(sample(), todays(sample())!, T0), T0), T0 + 10_000), T0 + 70_000); expect(f.live!.startedAt).toBe(T0 + 60_000); expect(f.live!.restEnds).toBe(T0 + 75_000 + 60_000); });
  test('swapping keeps the sets already done', () => { let f = endRest(logSet(beginWorkout(sample(), todays(sample())!, T0), T0)); f = swapNow(f, 'sit-to-stand'); expect(f.live!.moves[1].id).toBe('sit-to-stand'); expect(f.live!.moves[1].sets).toHaveLength(2); expect(Object.values(f.live!.done)[0]).toHaveLength(1); });
  test('moving onto a busy day changes places', () => { const f = moveWorkout(sample(), 'w1-full', addDays(TODAY, 2)); expect(workoutOn(f, TODAY)!.id).toBe('w1-hips'); expect(workoutOn(f, addDays(TODAY, 2))!.id).toBe('w1-full'); });
  test('first launch starts with no history and no made-up weights', () => {
    const f = fromFirst(sample(), { name: 'Kai', planName: 'Full body', minutes: 20, days: ['wed', 'sat'], units: 'lb', moves: [{ id: 'goblet-squat', sets: 2, amount: 8, unit: 'reps' }], onHold: false });
    expect(f.sessions).toEqual([]); expect(todays(f)!.name).toBe('Full body'); expect(sayMove(todays(f)!.moves[0])).toBe('2 sets, 8 reps, weight found in your first workout');
  });
});

describe('the links handed to the review page', () => {
  const base = join(__dirname, '../../../../design/updated');
  test.each(['WA1', 'LC1', 'FR1'])('every one in %s opens a screen and a moment that exist', (code) => {
    const { screens: listed } = JSON.parse(readFileSync(join(base, `${code}.json`), 'utf8')) as { screens: { title: string; path: string }[] };
    const wrong = listed.filter(({ path }) => { const q = new URLSearchParams(path), at = q.get('at') ?? 'today', state = q.get('state'), found = (screens as Record<string, { states?: Record<string, unknown> } | undefined>)[at]; return !found || (!!state && !found.states?.[state]); });
    expect(wrong).toEqual([]);
    expect(new Set(listed.map((x) => x.path)).size).toBe(listed.length);
  });
});
