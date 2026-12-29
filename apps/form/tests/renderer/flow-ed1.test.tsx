// Swap this exercise (flow-ed1): one tap says why, the replacements fit it, a swap lasts for today or from now on, and
// undo puts the exercise back. The live person needs WebGL and is not drawn here.
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SwapFlow } from '../../src/features/flows/ed1/SwapFlow';
import { changes, matches, nextTime, reduce, slotOf, start, stateNamed, STATES, type Action, type Reason } from '../../src/features/flows/ed1/model';
import { compareMuscles, figureFile, MOVES, moveOf } from '../../src/features/flows/ed1/moves';
import { parseExercise } from '../../src/features/shared/figure3d/exercise';

afterEach(async () => { await cleanup(); });
const tap = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const title = () => screen.getByTestId('ed1-title').props.children as unknown;
const taken: Action[] = [{ type: 'why' }, { type: 'reason', reason: { kind: 'taken' } }];
const run = (...a: Action[]) => a.reduce(reduce, start());

describe('swapping an exercise', () => {
  test('swap, why, just today, and undo', async () => {
    await render(<SwapFlow initial="exercise" scale={1} />);
    await tap('ed1-swap'); await tap('ed1-why-taken');
    expect(screen.getByTestId('ed1-option-dumbbell-squat').props.accessibilityState).toMatchObject({ checked: true });
    await tap('ed1-option-reverse-lunge'); await tap('ed1-today');
    expect(title()).toBe('Reverse lunge');
    expect(screen.getByTestId('ed1-note-0').props.children).toBe('In for back squat, just today.');
    await tap('ed1-undo-0');
    expect(title()).toBe('Back squat');
    expect(screen.queryByTestId('ed1-note-0')).toBeNull();
  });

  test('only a swap from now on reaches next time, and that can still change', () => {
    const today = run(...taken, { type: 'swap', span: 'today' });
    expect(nextTime(today)[0]).toBe('back-squat');
    const always = reduce(today, { type: 'span', span: 'always' });
    expect(nextTime(always)[0]).toBe('dumbbell-squat');
    expect(nextTime(reduce(always, { type: 'span', span: 'today' }))[0]).toBe('back-squat');
    expect(slotOf(reduce(always, { type: 'undo' }))).toMatchObject({ move: 'back-squat', plan: 'back-squat', undo: [] });
  });

  test('a logged set stays what it was through a swap and its undo', () => {
    const first = { move: 'back-squat', reps: 8, lb: 95 }, s = run({ type: 'log' }, ...taken, { type: 'swap', span: 'today' });
    expect(slotOf(s).sets).toEqual([first, null, null]);
    const more = [{ type: 'log' }, { type: 'undo' }, { type: 'log' }].reduce((x, a) => reduce(x, a as Action), s);
    expect(slotOf(more).sets.map((x) => x?.move)).toEqual(['back-squat', 'dumbbell-squat', 'back-squat']);
  });

  test('every replacement shares a main muscle and suits the reason', () => {
    const reasons: Reason[] = [{ kind: 'taken' }, { kind: 'dislike' }, { kind: 'only', have: 'dumbbells' }, { kind: 'only', have: 'nothing' }, { kind: 'sore', where: 'knee' }, { kind: 'sore', where: 'lower back' }];
    for (const from of MOVES) for (const r of reasons) for (const to of matches(from, r, [from.id])) {
      expect(compareMuscles(from, to).same.length).toBeGreaterThan(0);
      if (r.kind === 'taken') expect(to.needs).not.toContain(from.needs[0]);
      if (r.kind === 'only') expect(to.needs.filter((k) => r.have === 'nothing' || k !== 'dumbbells')).toEqual([]);
      if (r.kind === 'sore') expect(to.loads).not.toContain(r.where);
      expect(changes(from, to, r, 3).fit).toBeTruthy();
    }
    expect(matches(moveOf('back-squat'), { kind: 'taken' }, ['back-squat', 'bench-press', 'bent-over-row'])).toHaveLength(3);
  });

  test('every figure file is one the engine accepts, and every named state opens', async () => {
    for (const m of MOVES) expect(parseExercise(figureFile(m, moveOf('back-squat')))).toMatchObject({ ok: true });
    for (const name of STATES) { await render(<SwapFlow initial={name} scale={1} />); expect(screen.getByTestId('ed1-title')).toBeTruthy(); expect(stateNamed(name)).toBeTruthy(); await cleanup(); }
  });
});
