// A color for each body part, two ways: every screen opens, the numbers come from real sets and the week's own plan, nothing is
// shown for a part nobody trains, no target is made up, and a sore spot gets its own view only for someone who named one.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { bars, tiles } from '../../src/body-colors';
import { issuesOf } from '../../src/body-colors/issues';
import { answerFor, count, musclesIn, partsOf, shortBy, trained, weeksOf } from '../../src/body-colors/parts';
import { part } from '../../src/body-colors/tokens';
import { Host } from '../../src/daylight/shared/Host';
import type { Version } from '../../src/daylight/shared/version';
import { versions } from '../../src/daylight/versions';
import { screens } from '../../src/whole/areas';
import { countSets } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (version: Version, at?: string, state?: string, p?: Record<string, string>) => { Object.assign(screens, version.screens); await render(<Host version={version} start={() => launch(at, state, false, p)} />); await wait(1100); };
const top = (id: string) => screen.getAllByTestId(id).at(-1)!, has = (id: string) => screen.queryAllByTestId(id).length > 0, says = (id: string) => String(top(id).props.accessibilityLabel);
const press = async (id: string) => { await fireEvent.press(top(id)); await wait(450); };
const of = (state: string): Facts => bars.screens.today.states![state](sample());
const week = (f: Facts) => Object.fromEntries(partsOf(f).map((p) => [p.id, [p.done, p.planned, p.aim]]));

test('both are registered beside the other versions', () => { expect(versions).toMatchObject({ bars, tiles }); });

describe('counting', () => {
  test('sets done and still planned add up to the week’s own workouts', () => {
    expect(week(sample())).toEqual({ legs: [8, 10, 18], chest: [3, 3, 6], back: [0, 6, 6], arms: [0, 3, 3], core: [2, 4, 6] });
    const f = sample(), x = f.sessions[0]; expect(Object.values(count(x.moves)).reduce((a, b) => a + b, 0)).toBe(countSets(x.moves));
  });
  test('a workout under way counts set by set, once', () => { const now = week(of('live')); expect(now.legs[0] + now.back[0]).toBe(12); for (const [done, planned, aim] of Object.values(now)) expect(done + planned).toBe(aim); });
  test('a skipped workout leaves sets that no day has', () => { const f = of('missed'); expect(partsOf(f).map((p) => [p.id, shortBy(p)])).toEqual([['legs', 8], ['chest', 3], ['back', 0], ['arms', 0], ['core', 2]]); });
  test('no target is made up for a part with nothing planned, and a part nobody trains is left out', () => {
    expect(week(of('gap')).arms).toEqual([0, 0, 0]);
    const f = sample(), no: Facts = { ...f, workouts: f.workouts.map((w) => ({ ...w, moves: w.moves.filter((m) => m.id !== 'overhead-press') })), sessions: f.sessions.map((x) => ({ ...x, moves: x.moves.filter((m) => m.id !== 'overhead-press') })) };
    expect(trained(no)).toEqual(['legs', 'chest', 'back', 'core']); expect(trained({ ...f, workouts: [], sessions: [] })).toEqual([]);
  });
  test('muscles inside a part, and the weeks before', () => { expect(musclesIn(sample(), 'legs').find((m) => m.id === 'calves')).toEqual({ id: 'calves', done: 2, aim: 2 }); expect(weeksOf(sample()).filter((w) => !w.done.arms).map((w) => w.from)).toEqual(['2026-12-14', '2027-01-04']); });
});

test('the answer names what was missed, and what takes care of it', () => {
  expect(answerFor(partsOf(sample()))).toEqual({ main: 'Nothing for back or arms yet.', more: 'Back is in today’s workout. Arms are on Friday.' });
  expect(answerFor(partsOf(of('gap'))).more).toBe('Back is in today’s workout. Nothing is planned for arms.');
  expect(answerFor(partsOf(of('all'))).main).toBe('Every part got its sets this week.'); expect(answerFor(partsOf(of('empty'))).main).toBe('Nothing planned yet.');
});
test('no part has the red or blue of the muscles on the person, and none is gray', () => {
  for (const { full } of Object.values(part)) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16)), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, hue = ((hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360; expect(d).toBeGreaterThan(50); expect(hue).toBeGreaterThan(18); expect(hue).toBeLessThan(290); expect(hue > 190 && hue < 260).toBe(false); }
});

describe.each(['bars', 'tiles'])('%s', (name0) => {
  const version = versions[name0];
  const mine = ['today', 'week-body', 'progress', 'trend', 'session'].flatMap((name) => ['', ...Object.keys(version.screens[name].states ?? {})].map((state) => [name, state] as const));
  test.each(mine)('%s (%s) opens', async (name, state) => { await open(version, name, state || undefined); expect(has('form-app')).toBe(true); expect(has('placeholder-screen')).toBe(false); });
  test('Today shows every part by name and number, and a part opens', async () => {
    await open(version); expect(says('part-legs')).toContain('Legs, 8 of 18 sets this week, 10 still planned'); expect(says('part-back')).toContain('Back, 0 of 6 sets'); expect(has('views')).toBe(false);
    await press('part-arms'); expect(has('week-body')).toBe(true); expect(screen.getAllByText('0 of 3 sets').length).toBe(1);
  });
  test('two sets start from a part that was missed', async () => { await open(version, 'week-body', 'missed', { part: 'chest' }); expect(has('quick')).toBe(true); await press('quick-wall-push-up'); expect(screen.getAllByText(/Wall push-up/).length).toBeGreaterThan(0); });
  test('nothing to start for someone told to check with a doctor first', async () => { await open(version, 'week-body', 'hold'); expect(has('quick')).toBe(false); });
  test('a past workout names the parts it worked', async () => { await open(version, 'session'); expect(has('gave')).toBe(true); expect(screen.getAllByText('3 sets').length).toBeGreaterThanOrEqual(2); });
  test('sore spots have their own view, only for someone who named one', async () => { await open(version, 'today', 'issues'); expect(has('issues')).toBe(true); expect(screen.getAllByLabelText('Knee, 5 of 10 sets this week').length).toBe(1); await press('view-1'); expect(top('view-1').props.accessibilityState.selected).toBe(true); });
});
test('a spot that waits for a doctor asks for nothing', () => { const f = of('issues'), sore = f.areas.body!.sore as { feel: string }[]; expect(issuesOf({ ...f, areas: { ...f.areas, body: { ...f.areas.body, sore: sore.map((x) => ({ ...x, feel: 'wait' })) } } })).toEqual([]); });
