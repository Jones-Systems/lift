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
    for (const f of [at('start'), at('limits')]) for (const c of checks) for (const easy of [false, true]) { const take = takeFor(f, c.id, easy); expect(take.length).toBeGreaterThan(1); for (const b of take) { expect(clips[figureOf(f, c.id, b.side)]).toBeTruthy(); expect(`${b.say}${b.more}`).not.toMatch(/—/); expect(b.secs).toBeGreaterThan(2); } }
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
    await open('check-do', 'ready', { id: 'balance', step: 'hold', side: 'right' }); await pass(6.3); await press('check-end'); await press('count-yes'); expect(Number(screen.getByTestId('count').props.children)).toBe(6); await press('count-up', 'count-yes'); expect(keptOf(now).said.balance?.right).toBe(7);
  });
  it('keeps every way out, and never as a number', async () => {
    await open('check-do', 'ready', { id: 'hips', step: 'stop' }); await press('way-skipped'); expect(keptOf(now).said.hips).toEqual({ state: 'skipped' });
    await screen.unmount(); await open('check-do', 'ready', { id: 'hips', step: 'stop' }); await press('way-hurt', 'hurt-hip'); expect(keptOf(now).said.hips).toEqual({ state: 'hurt', where: 'hip' }); expect(keptOf(now).hurts).toEqual(['hip']);
    await screen.unmount(); await open('check-do', 'ready', { id: 'hips', step: 'stop' }); await press('way-cant', 'move-on'); expect(keptOf(now).said.hips).toEqual({ state: 'cant' });
    await screen.unmount(); await open('check-do', 'camera', { id: 'hips', step: 'stop' }); await press('way-unseen', 'check-main'); expect(keptOf(now).camera).toBe(false);
  });
  it('ends for today when someone feels unwell, and holds every workout after a warning sign', async () => {
    await open('check-do', 'part', { id: 'chair', step: 'stop' }); await press('way-unwell'); expect(keptOf(now).unwell).toBe(true); expect(now.profile.onHold).toBe(false); expect(line()).toBe('That’s enough for today');
    await press('ended-sign'); expect(now.profile.onHold).toBe(true); expect(line()).toBe('Your workouts are on hold');
    await screen.unmount(); await open('check-before', 'start', { step: 'well' }); await press('well-sign'); expect(now.profile.onHold).toBe(true); expect(keptOf(now).unwell).toBe(true);
  });
  it('shows no exercise and no way back in on any screen while workouts are on hold', async () => { for (const name of Object.keys(one.screens)) { await open(name, 'warned', { step: 'all' }); expect(line()).toBe('Your workouts are on hold'); expect(screen.queryByTestId('well-again')).toBeNull(); await screen.unmount(); } });
  it('has no clock for getting up from a chair', async () => { await open('check-do', 'ready', { id: 'chair', step: 'hold' }); await pass(120); expect(line()).toBe('Up and down'); await press('check-end'); expect(line()).toMatch(/How many times/); await press('count-yes', 'pick-no'); expect(line()).toBe('How many more could you have done?'); });
  it('keeps hurt and skip in view while someone moves, one tap each', async () => {
    for (const c of checks) for (let i = 0; i < takeFor(at('ready'), c.id).length; i += 1) { await open('check-do', 'ready', { id: c.id, step: takeFor(at('ready'), c.id)[i].part, side: takeFor(at('ready'), c.id)[i].side ?? '' }); expect(screen.getByTestId('take-hurts')).toBeTruthy(); expect(screen.getByTestId('check-skip')).toBeTruthy(); await screen.unmount(); }
    await open('check-do', 'ready', { id: 'balance', step: 'hold', side: 'left' }); await press('take-hurts'); expect(line()).toMatch(/Where does it hurt/); await screen.unmount();
    await open('check-do', 'ready', { id: 'balance', step: 'hold', side: 'left' }); await press('check-skip'); expect(keptOf(now).said.balance).toEqual({ state: 'skipped' });
  });
  it('takes inches from their own tape', async () => { await open('check-do', 'ready', { id: 'ankles', step: 'answer' }); await press('tape-on', 'count-up', 'count-yes', 'count-down', 'count-yes'); expect(keptOf(now).said.ankles).toEqual({ state: 'done', left: 5, right: 3 }); });
  it('never counts an easier way as the check itself', () => { expect(noAnswer('pushup', true)).toBe(true); expect(noAnswer('pushup', false)).toBe(false); expect(noAnswer('hips', true)).toBe(false); });
  it('keeps standing on one leg only for No, and never lists it as a result', async () => {
    for (const fell of ['yes', 'unsure'] as const) { await open('check-before', 'start', { step: 'steady' }); await press(`steady-${fell}`); expect(keptOf(now).fell).toBe(fell); expect(keptOf(now).said.balance).toBeUndefined(); expect(screen.getByText(/Then we leave out standing on one leg/)).toBeTruthy(); await press('steady-next'); await screen.unmount(); }
    await open('check-before', 'start', { step: 'steady' }); await press('steady-no'); expect(keptOf(now).fell).toBe('no'); expect(screen.getByTestId('hurts-next')).toBeTruthy(); await screen.unmount();
    await open('check-results', 'unsteady', { step: 'all' }); expect(screen.getByTestId('out-balance')).toBeTruthy(); expect(screen.queryByTestId('result-balance')).toBeNull();
  });
  it('changes the plan only when agreed, leaves one as it was, and puts it all back', async () => {
    const f = at('done'); await open('check-plan', 'done'); expect(now.workouts).toEqual(f.workouts); await press('change-overhead-press', 'keep-overhead-press', 'plan-apply');
    const moves = now.workouts.find((w) => !w.done)!.moves.map((m) => m.id); expect(moves).toContain('overhead-press'); expect(moves).toContain('sit-to-stand'); await press('plan-undo'); expect(now.workouts).toEqual(f.workouts);
  });
  it('offers the plan again when an answer is put right later', () => {
    const f: Facts = agreed(at('done'), []); expect(answersMoved(f)).toBe(false); expect(answersMoved(withSaid(f, 'chair', { state: 'done', count: 5, hands: true, effort: 'hard' }))).toBe(true); expect(putBack(f).workouts).toEqual(at('done').workouts);
  });
  it('shows a knee lower when someone said it stopped lower', () => { expect(poseFor('hips', 'below')!).toBeLessThan(poseFor('hips', 'level')!); expect(poseFor('ankles', 'close')).toBeUndefined(); });
  it('shows each result’s picture once', async () => { await open('check-results', 'done', { id: 'balance' }); expect(screen.getAllByTestId('result-picture')).toHaveLength(1); await press('result-next'); expect(screen.getAllByTestId('result-picture')).toHaveLength(1); });
  it('names the working muscles while someone exercises, and not while they wait or answer', async () => {
    for (const c of checks) { await open('check-do', 'ready', { id: c.id }); expect(screen.getByTestId('muscles')).toBeTruthy(); await press('check-main'); expect(screen.queryByTestId('muscles')).toBeNull(); await screen.unmount(); await open('check-do', 'ready', { id: c.id, step: 'answer' }); expect(screen.queryByTestId('muscles')).toBeNull(); await screen.unmount(); }
    await open('check-do', 'ready', { id: 'balance', step: 'hold', side: 'left' }); expect(screen.getByTestId('muscles')).toBeTruthy();
  });
  it('puts its own part on Today, Plan and Progress', () => { expect(Object.keys(one.extras).sort()).toEqual(['plan', 'progress', 'today']); expect(Follow).toBeTruthy(); });
});
