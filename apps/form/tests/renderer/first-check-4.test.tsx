// Version 4 of the first check: left beside right, from the hand-over to a changed plan, with the camera and without it.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { four } from '../../src/assess/four';
import { seen } from '../../src/assess/four/moves';
import { checks } from '../../src/assess/checks';
import { Lesson } from '../../src/assess/Lesson';
import { moments, sampleSaid } from '../../src/assess/moments';
import { keptOf } from '../../src/assess/useCheck';
import { clips } from '../../src/movements/figure/clips';
import { screens } from '../../src/whole/areas';
import { launch, useForm } from '../../src/whole/core/store';
import type { State } from '../../src/whole/core/types';
import { extras } from '../../src/whole/extras';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); Object.assign(screens, { lesson: { title: 'Lesson', Component: Lesson, place: 'page', tab: 'today' } }, four.screens); Object.assign(extras, four.extras); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });

let now: State;
function Watch() { now = useForm().s; return null; }
const Today = screens.today.Component;
screens.today = { ...screens.today, Component: (props) => <><Watch /><Today {...props} /></> };
const all = { ...moments, ...four.moments };
const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const open = async (at: string, state = 'start', p: Record<string, string> = {}) => { await render(<WholeApp start={() => { const s = launch(at, null, false, p); return { ...s, ...all[state as 'start'](s) }; }} />); await wait(400); };
const top = (id: string) => screen.getAllByTestId(id).at(-1)!;
const has = (id: string) => screen.queryAllByTestId(id).length > 0;
const press = async (...ids: string[]) => { for (const id of ids) { await fireEvent.press(top(id)); await wait(400); } };
const to = async (id: string, n: number) => { while (Number(top(id).props.children) > n) await press(`${id}-down`); while (Number(top(id).props.children) < n) await press(`${id}-up`); };
const kept = () => keptOf(now);
const bodies = (): string[] => now.workouts.filter((w) => !w.done)[0].moves.map((m) => m.id);

describe('from the hand-over to the plan', () => {
  test('the whole way without a camera gives the sample results, and Undo puts the plan back', async () => {
    await open('check-start'); const old = bodies();
    await press('start-check', 'well-yes', 'steady-no', 'hurts-next', 'near-next', 'way-none');
    await press('show-next', 'do-next', 'answer-touch', 'answer-near', 'answer-next', 'after-fine');
    await press('show-next', 'do-next', 'do-next', 'answer-level', 'answer-level', 'answer-next', 'after-fine');
    await press('show-next', 'do-next', 'do-next', 'answer-fist', 'answer-fingers', 'answer-next', 'after-fine');
    await press('show-next', 'do-next'); for (let i = 0; i < 17; i += 1) await wait(1000); expect(has('hold-next')).toBe(true); await press('hold-next', 'do-next'); for (let i = 0; i < 11; i += 1) await wait(1000); await press('hold-stop', 'hold-next');
    await to('sec-right', 6); await press('answer-next', 'after-fine');
    await press('show-next', 'do-next', 'count-up', 'count-up', 'count-up', 'answer-next', 'hands-no', 'effort-okay', 'after-fine');
    await press('show-next', 'do-next', 'count-up', 'count-up', 'count-up', 'answer-next', 'effort-okay', 'after-fine');
    await press('show-next', 'do-next'); for (let i = 0; i < 27; i += 1) await wait(1000); await press('hold-next', 'do-next'); for (let i = 0; i < 27; i += 1) await wait(1000); await press('hold-next'); await to('sec-right', 16); await press('answer-next', 'after-fine');
    expect(has('check-seen')).toBe(true); expect(kept().said).toEqual(sampleSaid); expect(bodies()).toEqual(old);
    await press('seen-next'); expect(bodies()).toEqual(old); await press('plan-use'); expect(bodies()).not.toEqual(old); expect(kept().applied).toBe(true); expect(has('check-next')).toBe(true);
    await press('undo'); expect(bodies()).toEqual(old); expect(kept().applied).toBe(false);
  }, 30_000);
  test('starting easy is an equal way in, and does not nag', async () => { await open('check-start'); await press('start-easy'); expect(has('tab-today')).toBe(true); expect(has('today-check')).toBe(false); await press('tab-progress'); expect(has('progress-check')).toBe(true); });
  test('someone who has to be seen first is not asked to do anything', async () => { await open('check-start', 'hold'); expect(has('start-check')).toBe(false); await press('start-home'); expect(has('today-check')).toBe(false); });
  test('a changed answer waits for a yes again before it reaches the plan', async () => { await open('check-one', 'applied', { id: 'chair' }); const before = bodies(); await press('one-change', 'count-down', 'answer-next', 'hands-yes', 'effort-hard', 'after-fine'); expect(has('check-one')).toBe(true); expect(kept().said.chair).toMatchObject({ count: 10, hands: true, effort: 'hard' }); expect(kept().applied).toBe(false); expect(bodies()).toEqual(before); });
});

describe('with the camera', () => {
  test('after one failed set-up the way without it comes first, and trying again works', async () => {
    await open('check-camera', 'ready'); await press('camera-on', 'camera-look'); expect(screen.getByText('We can’t see your feet')).toBeTruthy(); expect(screen.getAllByRole('button').map((x) => x.props.testID).filter((x) => /^camera-/.test(x ?? ''))).toEqual(['camera-none', 'camera-again']);
    await press('camera-again', 'camera-look', 'camera-start'); expect(kept().camera).toBe(true); expect(has('check-show')).toBe(true);
  });
  test('it never answers where a knee got to, and offers a count to check', async () => {
    await open('check-do', 'camera', { id: 'hips', step: 'look' }); expect(screen.getByText('We can’t tell how high your knee is. You say.')).toBeTruthy(); await press('look-next'); expect(has('answer-next')).toBe(false); await cleanup();
    await open('check-do', 'camera', { id: 'chair', step: 'answer' }); expect(screen.getByText('Estimated. Check it before you save.')).toBeTruthy(); expect(String(top('count').props.children)).toBe('11'); await cleanup();
    for (const id of ['pushup', 'balance', 'side']) { await open('check-do', 'camera', { id, step: 'answer' }); expect(screen.queryByText('Estimated. Check it before you save.')).toBeNull(); expect(screen.getByText(/^The camera doesn’t/)).toBeTruthy(); await cleanup(); }
  });
  test('the switch turns it off at any step', async () => { await open('check-do', 'camera', { id: 'hips' }); await press('camera-switch'); expect(kept().camera).toBe(false); });
  test('clips can be deleted, and nothing else changes', async () => { await open('check-clips', 'filmed'); const said = kept().said; await press('clips-drop'); expect(kept().more.dropped).toBe(true); expect(kept().said).toEqual(said); });
});

describe('leaving', () => {
  test('stopping halfway keeps the side that was said', async () => {
    await open('check-do', 'part', { id: 'balance' }); await press('check-stop'); expect(has('today-check')).toBe(true); await cleanup();
    await open('check-do', 'ready', { id: 'hips' }); await press('show-next', 'do-next', 'do-next', 'answer-above', 'check-stop', 'today-check'); expect(Object.keys(kept().said)).toEqual([]); await cleanup();
  });
  test('a hurt part is left alone, with the other checks that use it', async () => { await open('check-do', 'ready', { id: 'ankles', step: 'do' }); await press('way-hurt', 'where-knee', 'where-next', 'alone-next'); expect(kept().said.ankles).toEqual({ state: 'hurt', where: 'knee' }); expect(kept().hurts).toEqual(['knee']); });
  test('an easier way is offered once before a check is left', async () => { await open('check-do', 'ready', { id: 'hips', step: 'do' }); await press('way-cant', 'easier-try', 'way-cant'); expect(kept().said.hips).toEqual({ state: 'cant' }); });
  test('feeling unwell ends it', async () => { await open('check-do', 'ready', { id: 'hips', step: 'after' }); await press('after-unwell'); expect(kept().unwell).toBe(true); await press('signs-no'); expect(has('check-do')).toBe(false); expect(now.profile.onHold).toBe(false); });
  test('a warning sign, before or during a check, makes workouts wait and offers nothing easier', async () => {
    await open('check-before'); await press('well-sign'); expect(now.profile.onHold).toBe(true); expect(kept().ready).toBe(false); await cleanup();
    await open('check-do', 'ready', { id: 'chair', step: 'after' }); await press('after-unwell', 'signs-yes'); expect(now.profile.onHold).toBe(true); await cleanup();
    for (const at of ['check-start', 'check-before', 'check-do', 'check-plan']) { await open(at, 'warned'); expect(screen.getByText('Your checks can wait')).toBeTruthy(); for (const id of ['start-again', 'start-check', 'start-easy', 'show-next', 'plan-use']) expect(has(id)).toBe(false); await cleanup(); }
  });
  test('one tap skips a check, and something hurts is there while the count runs', async () => {
    await open('check-do', 'ready', { id: 'hips', step: 'do' }); await press('way-skip'); expect(kept().said.hips).toEqual({ state: 'skipped' }); await cleanup();
    await open('check-do', 'ready', { id: 'balance', step: 'hold', sec: '4' }); await press('hold-hurt'); expect(has('check-where')).toBe(true);
  });
});

describe('standing on one leg', () => {
  const ready = async (answer: string) => { await open('check-start'); await press('start-check', 'well-yes', `steady-${answer}`, 'hurts-next', 'near-next', 'way-none'); };
  test('only a clear no keeps it in', async () => {
    await ready('no'); expect(kept().fell).toBe('no'); await press('way-skip', 'way-skip', 'way-skip'); expect(screen.getByText('Stand on one leg')).toBeTruthy(); await cleanup();
    for (const answer of ['yes', 'unsure']) { await ready(answer); expect(kept().fell).toBe(answer); expect(screen.getByText('1 of 6')).toBeTruthy(); await press('way-skip', 'way-skip', 'way-skip'); expect(screen.getByText('Up from a chair')).toBeTruthy(); expect(screen.queryByText('Stand on one leg')).toBeNull(); expect(kept().said.balance).toBeUndefined(); await cleanup(); }
  }, 20_000);
  test('opening it anyway goes on to the next one, and the results say why without calling it a result', async () => {
    await open('check-do', 'unsteady', { id: 'balance' }); expect(screen.getByText('We’ll leave this one out')).toBeTruthy(); expect(has('do-next')).toBe(false); await press('out-next'); expect(has('check-show')).toBe(true); expect(kept().said).toEqual({}); await cleanup();
    await open('check-seen', 'unsteady', { id: 'balance' }); expect(screen.getByText('You’ve fallen or felt unsteady, so we left it out.')).toBeTruthy(); expect(has('seen-do')).toBe(false);
  });
});

describe('a tape measure', () => { test('inches are kept as the answer, and the pictures and the plan still work', async () => {
  await open('check-do', 'ready', { id: 'ankles', step: 'answer' }); await press('answer-tape'); await to('sec-left', 5); await to('sec-right', 3); await press('answer-next', 'after-fine'); expect(kept().said.ankles).toMatchObject({ state: 'done', left: 5, right: 3 }); await cleanup();
  await open('check-seen', 'measured', { id: 'ankles' }); expect(screen.getByText('5 inches from the wall')).toBeTruthy();
}); });

describe('the pictures', () => {
  test('every answer has its own pose, left and right, and each one holds together', () => {
    const f = moments.start(launch());
    for (const c of checks) for (const side of ['left', 'right'] as const) for (const answer of c.choices?.map((x) => x.id) ?? [3, c.count!.max]) for (const who of ['guide', 'you'] as const) {
      const clip = clips[seen(f, who, c.id, side, answer, answer)]; expect(clip).toBeTruthy();
      for (let i = 0; i < 12; i += 1) { const pose = clip.pose(i / 12); for (const p of [pose.pelvis, pose.left.grip, pose.right.grip, pose.left.ankle, pose.right.knee]) expect(p.every(Number.isFinite)).toBe(true); }
    }
    const knee = (a: string) => clips[seen(f, 'you', 'hips', 'left', a)].pose(0.5).left.knee[1]; expect(knee('above')).toBeGreaterThan(knee('level')); expect(knee('level')).toBeGreaterThan(knee('below'));
    const hand = (a: string) => clips[seen(f, 'you', 'shoulders', 'right', a)].pose(0.5).right.grip[1]; expect(hand('touch')).toBeGreaterThan(hand('near')); expect(hand('near')).toBeGreaterThan(hand('far'));
    const wall = (a: string) => { const p = clips[seen(f, 'you', 'ankles', 'left', a)].pose(0.5); return p.support!.center[0] - p.left.toe[0]; }; expect(wall('fist')).toBeGreaterThan(wall('fingers')); expect(wall('fingers')).toBeGreaterThan(wall('close'));
  });
});
