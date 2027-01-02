// Version 1 of the first check: nothing runs before Start, answers wait, every way out works, and the plan changes only when agreed.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { one } from '../../src/assess/one';
import { Follow } from '../../src/assess/one/Follow';
import { agreed, answersMoved, poseFor } from '../../src/assess/one/plan';
import { noAnswer, takeFor } from '../../src/assess/one/script';
import { checks, figureOf } from '../../src/assess/checks';
import { moments } from '../../src/assess/moments';
import { keptOf, putBack, withSaid } from '../../src/assess/useCheck';
import { clips } from '../../src/movements/figure/clips';
import { screens } from '../../src/whole/areas';
import { launch, FormProvider, useForm } from '../../src/whole/core/store';
import { sample } from '../../src/whole/core/sample';
import type { Facts, State } from '../../src/whole/core/types';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
jest.mock('../../src/movements/figure/Mover', () => ({ Mover: () => null }));
beforeEach(() => { jest.useFakeTimers(); });
const at = (name: keyof typeof moments) => moments[name](sample());
let now: State;
function Seen() { now = useForm().s; return null; }
const open = async (name: string, moment: keyof typeof moments, p: Record<string, string> = {}) => {
  Object.assign(screens, one.screens); const s = launch(name, null, false, p), { Component } = one.screens[name];
  await render(<FormProvider start={() => ({ ...s, ...moments[moment](s) })}><Seen /><Component p={p} /></FormProvider>);
};
const press = async (...ids: string[]) => { for (const id of ids) await fireEvent.press(screen.getByTestId(id)); };
const pass = (seconds: number) => (async () => { for (let i = 0; i < seconds * 2; i += 1) await act(async () => { jest.advanceTimersByTime(500); }); })();
const line = () => screen.getByTestId('check-say').props.children as string;

describe('follow along', () => {
  it('has a take for every check, with a person for every line, and no dashes', () => {
    for (const f of [at('start'), at('limits')]) for (const c of checks) for (const easy of [false, true]) { const take = takeFor(f, c.id, easy); expect(take.length).toBeGreaterThan(2); for (const b of take) { expect(clips[figureOf(f, c.id, b.side)]).toBeTruthy(); expect(`${b.say}${b.more}`).not.toMatch(/—/); expect(b.secs).toBeGreaterThan(2); } }
  });
  it('waits for Start, then leads by itself, and stands still while paused', async () => {
    await open('check-do', 'ready', { id: 'ankles' }); await pass(60); expect(line()).toBe('Knee to the wall'); await press('check-main'); expect(line()).toBe('Face the wall');
    await press('check-pause'); await pass(60); expect(line()).toBe('Face the wall'); await press('check-go'); await pass(9.5); expect(line()).toBe('Knee to the wall'); await pass(120); expect(line()).toMatch(/left toes/); await pass(120); expect(line()).toMatch(/left toes/);
  });
  it('never runs past the last line when the phone stalls', async () => { await open('check-do', 'ready', { id: 'shoulders', step: 'right', side: 'right' }); await act(async () => { jest.advanceTimersByTime(60000); }); expect(line()).toMatch(/left thumb get to/); });
  it('keeps left and right, and moves on when it was fine', async () => {
    await open('check-do', 'ready', { id: 'ankles', step: 'answer' }); await press('pick-fist', 'pick-unsure'); expect(keptOf(now).said.ankles).toEqual({ state: 'done', left: 'fist', right: 'unsure' }); await press('after-fine'); expect(line()).toBe('Arms overhead');
  });
  it('offers the seconds someone tapped at, to put right', async () => {
    await open('check-do', 'ready', { id: 'balance', step: 'hold', side: 'right' }); await pass(6.3); await press('check-end'); await press('count-yes'); expect(Number(screen.getByTestId('count-value').props.children)).toBe(6); await press('count-up', 'count-yes'); expect(keptOf(now).said.balance?.right).toBe(7);
  });
  it('keeps every way out, and never as a number', async () => {
    await open('check-do', 'ready', { id: 'hips', step: 'stop' }); await press('way-skipped'); expect(keptOf(now).said.hips).toEqual({ state: 'skipped' });
    await screen.unmount(); await open('check-do', 'ready', { id: 'hips', step: 'stop' }); await press('way-hurt', 'hurt-hip'); expect(keptOf(now).said.hips).toEqual({ state: 'hurt', where: 'hip' }); expect(keptOf(now).hurts).toEqual(['hip']);
    await screen.unmount(); await open('check-do', 'ready', { id: 'hips', step: 'stop' }); await press('way-cant', 'move-on'); expect(keptOf(now).said.hips).toEqual({ state: 'cant' });
    await screen.unmount(); await open('check-do', 'camera', { id: 'hips', step: 'stop' }); await press('way-unseen', 'check-main'); expect(keptOf(now).camera).toBe(false);
  });
  it('ends everything when someone feels unwell', async () => { await open('check-do', 'part', { id: 'chair', step: 'stop' }); await press('way-unwell'); expect(keptOf(now).unwell).toBe(true); expect(line()).toBe('That’s enough for today'); });
  it('never counts an easier way as the check itself', () => { expect(noAnswer('pushup', true)).toBe(true); expect(noAnswer('pushup', false)).toBe(false); expect(noAnswer('hips', true)).toBe(false); });
  it('leaves out standing on one leg when someone isn’t steady', async () => { await open('check-before', 'start', { step: 'steady' }); await press('steady-no'); expect(keptOf(now).said.balance).toEqual({ state: 'skipped' }); await press('check-back', 'steady-yes'); expect(keptOf(now).said.balance).toBeUndefined(); });
  it('changes the plan only when agreed, leaves one as it was, and puts it all back', async () => {
    const f = at('done'); await open('check-plan', 'done'); expect(now.workouts).toEqual(f.workouts); await press('change-overhead-press', 'keep-overhead-press', 'plan-apply');
    const moves = now.workouts.find((w) => !w.done)!.moves.map((m) => m.id); expect(moves).toContain('overhead-press'); expect(moves).toContain('sit-to-stand'); await press('plan-undo'); expect(now.workouts).toEqual(f.workouts);
  });
  it('offers the plan again when an answer is put right later', () => {
    const f: Facts = agreed(at('done'), []); expect(answersMoved(f)).toBe(false); expect(answersMoved(withSaid(f, 'chair', { state: 'done', count: 5, hands: true, effort: 'hard' }))).toBe(true); expect(putBack(f).workouts).toEqual(at('done').workouts);
  });
  it('shows a knee lower when someone said it stopped lower', () => { expect(poseFor('hips', 'below')!).toBeLessThan(poseFor('hips', 'level')!); expect(poseFor('ankles', 'close')).toBeUndefined(); });
  it('puts its own part on Today, Plan and Progress', () => { expect(Object.keys(one.extras).sort()).toEqual(['plan', 'progress', 'today']); expect(Follow).toBeTruthy(); });
});
