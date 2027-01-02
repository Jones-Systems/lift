// A map of you: every step opens, places fill in, in any order, stopping keeps what was done, and the plan changes only when asked.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { checks } from '../../src/assess/checks';
import { moments as shared, sampleSaid } from '../../src/assess/moments';
import { three } from '../../src/assess/three';
import { spotsAt, spread, STANDS, turnedAway } from '../../src/assess/three/body';
import { wayOf } from '../../src/assess/three/Do';
import { marksOf } from '../../src/assess/three/marks';
import { k } from '../../src/assess/three/tokens';
import { takeUp } from '../../src/assess/three/useMap';
import { changesFor } from '../../src/assess/results';
import { keptOf } from '../../src/assess/useCheck';
import { movementById } from '../../src/movements/data/movements';
import { screens } from '../../src/whole/areas';
import { sample } from '../../src/whole/core/sample';
import { launch, useForm } from '../../src/whole/core/store';
import type { Facts, State } from '../../src/whole/core/types';
import { extras } from '../../src/whole/extras';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
const moments: Record<string, (f: Facts) => Facts> = { ...shared, ...three.moments };
let now: Facts;
const Watch = () => { now = useForm().s; return null; };
beforeEach(() => { jest.useFakeTimers(); three.before?.(); Object.assign(screens, three.screens); Object.assign(extras, { ...three.extras, progress: () => <Watch />, today: () => <><Watch />{React.createElement(three.extras.today!)}</>, plan: () => <><Watch />{React.createElement(three.extras.plan!)}</> }); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (at: string, state = 'start', p: Record<string, string> = {}) => { await render(<WholeApp start={() => { const s: State = launch(at, null, false, p), f = moments[state](s); return { ...s, ...f, prefs: { ...f.prefs, calm: true } }; }} />); await wait(600); };
const has = (id: string) => screen.queryAllByTestId(id).length > 0;
const press = async (id: string) => { await fireEvent.press(screen.getAllByTestId(id).at(-1)!); await wait(700); };
const through = async (...ids: string[]) => { for (const id of ids) await press(id); };
const kept = () => keptOf(now);

describe('every step has an address', () => {
  const steps: [string, string, Record<string, string>, string][] = [
    ['check-start', 'start', {}, 'door-check'], ['check-before', 'start', {}, 'well-yes'], ['check-before', 'start', { step: 'steady' }, 'steady-no'], ['check-before', 'start', { step: 'hurts' }, 'before-go'],
    ...['ready', 'part', 'half', 'done', 'unsure', 'unseen', 'hurt', 'unwell', 'none', 'limits', 'gentle', 'then'].map((m): [string, string, Record<string, string>, string] => ['check-map', m, {}, 'place-ankles']),
    ...checks.map((c): [string, string, Record<string, string>, string] => ['check-do', 'ready', { id: c.id }, 'do-how']),
    ...['try', 'answer', 'more', 'after', 'where', 'ways', 'easier', 'camera', 'unseen'].map((step): [string, string, Record<string, string>, string] => ['check-do', 'ready', { id: 'chair', step }, 'check-do']),
    ['check-do', 'ready', { id: 'ankles', step: 'tape' }, 'amount'], ['check-map', 'unsteady', {}, 'place-balance'], ['check-map', 'measured', {}, 'place-ankles'], ['check-map', 'warned', {}, 'check-held'],
    ['check-list', 'unsure', {}, 'list-change'], ['check-change', 'done', {}, 'agree'], ['check-change', 'applied', {}, 'change-undo'], ['check-agreed', 'applied', {}, 'again'], ['check-again', 'applied', {}, 'again-5'], ...['ask', 'height', 'wall', 'look', 'found', 'nothing'].map((step): [string, string, Record<string, string>, string] => ['check-scan', 'done', { step }, 'check-scan']),
  ];
  test.each(steps)('%s, %s, %j', async (at, state, p, id) => { await open(at, state, p); expect(has(id)).toBe(true); expect(has('placeholder-screen')).toBe(false); });
});

describe('the way through', () => {
  test('from the two choices to a place that is filled in', async () => {
    await open('check-start'); await through('door-check', 'well-yes', 'steady-no', 'before-go'); expect(kept().ready).toBe(true);
    await through('place-shoulders', 'do-how', 'do-try', 'tried', 'answer-touch', 'answer-near', 'after-fine');
    expect(kept().said.shoulders).toEqual(sampleSaid.shoulders); expect(has('check-map')).toBe(true); expect(has('map-enough')).toBe(true);
  });
  test('stopping halfway keeps the first side, and goes on with the second', async () => {
    await open('check-map', 'ready'); await through('place-hips', 'do-how', 'do-try', 'tried', 'answer-level', 'stop-here');
    expect(kept().said.hips).toBeUndefined(); expect(has('check-do')).toBe(false); await press('map-next'); expect(screen.getByTestId('call').props.children).toBe('Lift your right knee');
    await through('tried', 'answer-unsure', 'after-fine'); expect(kept().said.hips).toEqual({ state: 'done', left: 'level', right: 'unsure' });
  });
  test('a count starts by tap, counts down, and one stop keeps the seconds', async () => {
    await open('check-do', 'ready', { id: 'balance', step: 'try' }); await press('start-count'); await wait(5000); await wait(4000); await press('stop'); await press('answer-next');
    expect((kept().more.drafts as Record<string, { left: number }>).balance.left).toBeGreaterThanOrEqual(4); expect((kept().more.drafts as Record<string, { left: number }>).balance.left).toBeLessThan(7);
  });
  test('pain leaves that part alone, and nothing asks for it again', async () => {
    await open('check-do', 'ready', { id: 'ankles', step: 'try' }); await through('ways', 'way-hurt', 'where-knee');
    expect(kept().said.ankles).toEqual({ state: 'hurt', where: 'knee' }); expect(kept().hurts).toEqual(['knee']); await press('place-ankles'); expect(has('place-again')).toBe(false); await press('place-close'); await press('place-chair'); expect(has('place-again')).toBe(false);
  });
  test('each way out is kept as not known', async () => {
    await open('check-do', 'camera', { id: 'side', step: 'try' }); await through('ways', 'way-skipped'); expect(kept().said.side).toEqual({ state: 'skipped' }); await cleanup();
    await open('check-do', 'camera', { id: 'side', step: 'try' }); await through('ways', 'way-cant', 'easier-leave'); expect(kept().said.side).toEqual({ state: 'cant' }); await cleanup();
    await open('check-do', 'camera', { id: 'side', step: 'try' }); await through('ways', 'way-unseen', 'unseen-leave'); expect(kept().said.side).toEqual({ state: 'unseen' });
  });
  test('feeling unwell ends it, before or after a check', async () => {
    await open('check-before'); await press('well-no'); expect(kept().unwell).toBe(true); expect(now.profile.onHold).toBe(false); await cleanup();
    await open('check-do', 'ready', { id: 'hips', step: 'after' }); await press('after-unwell'); expect(kept().unwell).toBe(true); expect(has('unwell')).toBe(true);
  });
  test('a warning sign puts everything away, and nothing is offered after it', async () => {
    await open('check-before'); await press('sign-heart'); expect(now.profile.onHold).toBe(true); expect(has('get-help')).toBe(true); await cleanup();
    for (const at of ['check-start', 'check-before', 'check-map', 'check-do', 'check-list', 'check-change', 'check-agreed', 'check-scan']) { await open(at, 'warned'); expect(has('check-held')).toBe(true); expect(has(at)).toBe(false); await cleanup(); }
    await open('check-map', 'warned'); await press('hold-today'); expect(has('today-check')).toBe(false);
  });
  test('the chair check has no clock, and asks how many more they could have done', async () => {
    await open('check-do', 'ready', { id: 'chair', step: 'try' }); expect(has('start-count')).toBe(false); await through('tried', 'amount-up', 'answer-next'); expect(screen.getByText('How many more could you have done?')).toBeTruthy();
    await through('hands-no', 'effort-okay', 'more-next', 'after-fine'); expect(kept().said.chair).toEqual({ state: 'done', count: 9, hands: false, effort: 'okay' });
  });
  test('a tape measure gives inches for both sides', async () => {
    await open('check-do', 'ready', { id: 'ankles', step: 'answer' }); await through('tape', 'amount-up', 'answer-next', 'tried'); expect(has('amount')).toBe(true); await through('amount-down', 'answer-next', 'after-fine'); expect(kept().said.ankles).toEqual({ state: 'done', left: 5, right: 3 });
  });
  test('something hurts is in view while moving, and one tap skips', async () => {
    for (const id of ['shoulders', 'hips', 'ankles', 'balance', 'chair', 'pushup', 'side']) { await open('check-do', 'ready', { id, step: 'try' }); expect(has('hurts')).toBe(true); expect(has('skip')).toBe(true); await cleanup(); }
    await open('check-do', 'ready', { id: 'side', step: 'count' }); await press('hurts'); expect(has('where-other')).toBe(true); await press('step-back'); expect(has('start-count')).toBe(true); await press('skip'); expect(kept().said.side).toEqual({ state: 'skipped' });
  });
  test('a height comes before the picture', async () => { await open('check-scan', 'done'); await through('scan-yes', 'tall-up', 'scan-wall', 'marked-next', 'scan-take'); expect(kept().more).toMatchObject({ tall: 68, marked: 67, scan: 'found' }); });
  test('the muscles at work are named while someone moves, and never on the map or with an answer', async () => {
    for (const step of ['about', 'how', 'try']) { await open('check-do', 'ready', { id: 'pushup', step }); expect(has('muscles')).toBe(true); await cleanup(); }
    await open('check-do', 'ready', { id: 'pushup', step: 'answer' }); expect(has('muscles')).toBe(false); await cleanup(); await open('check-map', 'part'); expect(has('muscles')).toBe(false);
  });
  test('the standing person works no muscle, so none is colored', () => { expect(movementById[STANDS].main).toEqual([]); expect(movementById[STANDS].also).toEqual([]); });
  test('someone not steady is never asked to stand on one leg', async () => {
    await open('check-before', 'start', { step: 'steady' }); await through('steady-yes', 'before-go', 'place-balance'); expect(has('place-again')).toBe(false); expect(has('check-do')).toBe(false);
  });
});

describe('the plan', () => {
  test('changes only when they agree, and Undo puts it back', async () => {
    await open('check-change', 'done'); const old = JSON.stringify(now.workouts); await press('agree'); expect(kept().applied).toBe(true); expect(JSON.stringify(now.workouts)).not.toBe(old); expect(has('check-agreed')).toBe(true);
    await press('agreed-undo'); expect(kept().applied).toBe(false); expect(JSON.stringify(now.workouts)).toBe(old); expect(has('agree')).toBe(true);
  });
  test('leaves one movement as it was when asked', () => {
    const f = moments.done(sample()), list = changesFor(f, keptOf(f).said), press_ = list.find((c) => c.check === 'shoulders')!, next = takeUp(f, list, [press_.from.key]), first = next.workouts.find((w) => !w.done)!;
    expect(first.moves.map((m) => m.id)).toEqual(['sit-to-stand', 'check-pushup', 'supported-row', 'step-up', 'overhead-press', 'check-side-left']);
  });
  test('the next check can move', async () => { await open('check-again', 'applied'); await press('again-4'); expect(kept().again).toBe('2027-02-03'); });
});

describe('the map', () => {
  test('shows their own right on the left of the screen until they turn', () => {
    const front = spotsAt(390, 500, k.front).shoulders, back = spotsAt(390, 500, k.back).shoulders; expect(front.right[0]).toBeLessThan(front.left[0]); expect(back.left[0]).toBeLessThan(back.right[0]); expect(turnedAway(k.front)).toBe(false); expect(turnedAway(k.back)).toBe(true);
  });
  test('words never touch', () => { const at = spread([10, 12, 14, 200, 380, 390, 395], 50, 20, 400); at.slice(1).forEach((y, i) => expect(y - at[i]).toBeGreaterThanOrEqual(50)); });
  test('says what is open, left out or unsure, and never grades', () => {
    for (const m of Object.values(moments)) { const f = m(sample()), x = keptOf(f), marks = marksOf({ said: x.said, out: {} as never, more: x.more }); expect(marks).toHaveLength(7); expect(JSON.stringify(marks)).not.toMatch(/weak|tight|imbalance|score|percent|grade|—/i); }
  });
  test('every way ends with how it went', () => { for (const c of checks) expect(wayOf(c.id, c.sided, false, false).at(-1)!.step).toBe('after'); });
});
