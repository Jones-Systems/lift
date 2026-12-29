// The ten layouts of the alignment check: every version opens in every state, one runs from the first question to the next
// date, and the shared answers can be changed, taken back and compared.
import React from 'react';
import { afterEach, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Layout } from '../../src/features/layouts/ly3/GalleryPage';
import { changeLine, compare, focusIn, LATER, open, picksIn, reduce, SAMPLE, STATES, type Action, type State } from '../../src/features/layouts/ly3/model';
import { ARRANGEMENTS, TITLES } from '../../src/features/layouts/ly3/versions';

afterEach(async () => { await cleanup(); });
const run = (s: State, ...actions: Action[]) => actions.reduce(reduce, s), press = (id: string) => fireEvent.press(screen.getByTestId(id));

test.each(TITLES.map((title, i) => [i + 1, title] as const))('version %i opens in every state: %s', async (v) => {
  for (const state of STATES) { await render(<Layout v={v} start={state} reduceMotion />); expect(screen.getByTestId('ly3')).toBeTruthy(); await cleanup(); }
});

test('ten different arrangements', () => { expect(new Set(TITLES).size).toBe(10); expect(new Set(ARRANGEMENTS).size).toBe(10); });

test('the main path of the body map: understand, change the place, take it back, do, choose a date', async () => {
  await render(<Layout v={2} reduceMotion />);
  await press('v2-next');
  expect(screen.getByText('Your feet and lower legs')).toBeTruthy();
  await press('v2-focus-hip');
  expect(screen.getByText('The side of your right hip')).toBeTruthy();
  await press('ly3-undo');
  expect(screen.getByText('Your feet and lower legs')).toBeTruthy();
  await press('v2-next'); await press('v2-start'); await press('v2-done'); await press('v2-skip'); await press('v2-hurts');
  expect(screen.getByText('Done for today')).toBeTruthy();
  await press('v2-weeks-2');
  expect(screen.getByText('Next check Tuesday, January 12.')).toBeTruthy();
});

test('answers lead to one place, and a change can be taken back', () => {
  const s = run(open('check'), ...Object.entries(SAMPLE).map(([id, value]) => ({ type: 'answer', id, value }) as Action));
  expect(focusIn(s)).toMatchObject({ id: 'hip', side: 'right' });
  const swapped = run(s, { type: 'swap', move: 'one-leg' });
  expect(picksIn(swapped)).not.toContain('one-leg'); expect(picksIn(swapped)).toHaveLength(3);
  expect(picksIn(run(swapped, { type: 'undo' }))).toContain('one-leg');
  expect(picksIn(run(s, { type: 'sore', move: 'side-leg' }))).not.toContain('side-leg');
});

test('checking again compares without a score', () => {
  const s = run(open('saved'), { type: 'again' }, ...Object.entries(LATER).map(([id, value]) => ({ type: 'answer', id, value }) as Action));
  expect(compare(s).filter((x) => !x.same).map((x) => x.id)).toEqual(['weight', 'knees']);
  expect(changeLine(s)).toBe('Two things look different from last time. The rest is about the same.');
});
