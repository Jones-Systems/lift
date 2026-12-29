// Help from a real trainer, ten takes: nothing is booked before the price is agreed, every change can be undone, and each of the
// ten versions opens on each of its named moments.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SetMth, versions } from '../../src/features/sets/mth';
import { CHECKS, fresh, MOVE, missing, planNow, reducer, type Act, type Ask } from '../../src/features/sets/mth/data';
import { findGalleryPage } from '../../src/gallery/registry';

afterEach(async () => { await cleanup(); });
const run = (a: Ask, ...acts: Act[]) => acts.reduce(reducer, a);
const ready = run(fresh(), { type: 'set', patch: { need: 'back', who: 'a' } });

describe('asking a trainer', () => {
  test('nothing is booked until need, person and price are settled', () => {
    expect(missing(fresh())).toEqual(['what you need', 'who helps', 'the price']);
    expect(run(ready, { type: 'book' }).status).toBe('draft');
    expect(run(ready, { type: 'agree' }, { type: 'book' })).toMatchObject({ status: 'booked', agreed: 6 });
  });

  test('changing how, who or when asks for a new yes to the price', () => {
    const agreed = run(ready, { type: 'agree' });
    for (const patch of [{ way: 'call' as const }, { who: 'b' as const }, { slot: 'sat' as const }]) {
      const next = run(agreed, { type: 'set', patch });
      expect(next.agreed).toBeNull();
      expect(run(next, { type: 'book' }).status).toBe('draft');
    }
    expect(run(agreed, { type: 'swap' })).toMatchObject({ agreed: null, status: 'draft', who: 'b' });
  });

  test('advice changes the plan only when it is accepted, says who it came from, and can be undone', () => {
    const answered = run(ready, { type: 'agree' }, { type: 'book' }, { type: 'answer' });
    expect(planNow(answered)).toMatchObject({ cue: MOVE.appCue, kg: MOVE.kg, pace: null });
    const kept = run(answered, { type: 'keep', id: 'kg' });
    expect(planNow(kept)).toMatchObject({ kg: 20, cue: MOVE.appCue, from: { kg: 'a', cue: null } });
    expect(planNow(run(kept, { type: 'undo' })).kg).toBe(MOVE.kg);
    expect(run(run(ready, { type: 'agree' }, { type: 'book' }), { type: 'cancel' }, { type: 'undo' }).status).toBe('booked');
  });
});

describe('the ten versions', () => {
  test('are registered, in order, each with what it assumes about checks', () => {
    expect(findGalleryPage('set-mth')?.Component).toBe(SetMth);
    expect(versions.map((v) => v.title.split('.')[0])).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(versions.map((v) => v.skin)).toEqual([...Array(4).fill('standard'), ...Array(3).fill('refined'), ...Array(3).fill('clinical')]);
    for (let v = 1; v <= 10; v += 1) expect(CHECKS[v].length).toBeGreaterThan(1);
  });

  test.each(versions.map((v, i) => [v.title, i + 1, v.states] as const))('%s opens on every named moment', async (_title, v, states) => {
    for (const state of states) {
      await render(<SetMth v={v} state={state} />);
      expect(screen.getByTestId('set-mth')).toBeTruthy();
      await cleanup();
    }
  });

  test('version 1: the cue on the set screen changes only after the answer is used', async () => {
    await render(<SetMth v={1} />);
    for (const id of ['ask', 'need-back', 'send', 'later']) await act(async () => { await fireEvent.press(screen.getByTestId(id)); });
    expect(screen.getByTestId('cue').props.children).toBe(MOVE.appCue);
    await act(async () => { await fireEvent.press(screen.getByTestId('use-as-my-cue')); });
    expect(screen.getByTestId('cue').props.children).toBe('Stop before your back rounds.');
  });
});
