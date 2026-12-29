// Between sets, version RE2: an answer changes the next set and can be undone, and the choices after pain or a wish to stop.
import React from 'react';
import { afterEach, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Flow } from '../../src/features/flows/re2/Flow';
import { blockOf, doneSets, leftOut, open, reduce, rowOf, screenOf, STATES, type Action, type State } from '../../src/features/flows/re2/model';

afterEach(async () => { await cleanup(); });
const run = (s: State, ...actions: Action[]) => actions.reduce(reduce, s), press = (id: string) => fireEvent.press(screen.getByTestId(id));
const shows = (id: string, text: string) => expect(screen.getByTestId(id)).toHaveTextContent(text);

test('the main path: finish a set, say it was easy, undo, say it was hard, start', async () => {
  await render(<Flow />);
  await press('re2-done');
  expect(screen.getByText('How did that feel?')).toBeTruthy();
  shows('re2-weight-value', '95');
  await press('re2-easy');
  shows('re2-weight-value', '100'); shows('re2-reason', 'Set 2 felt easy, so 5 lb more.');
  await press('re2-other');
  shows('re2-weight-value', '95'); shows('re2-reps-value', '10');
  await press('re2-undo');
  shows('re2-weight-value', '95'); shows('re2-reps-value', '8');
  await press('re2-hard');
  shows('re2-weight-value', '90');
  await press('re2-start');
  expect(screen.queryByText('How did that feel?')).toBeNull();
  shows('re2-reason', '5 lb less than set 2');
});

test('changing the answer starts again from the plan, never from the last answer', () => {
  const s = run(open('question'), { type: 'felt', felt: 'easy' }, { type: 'felt', felt: 'easy' }, { type: 'felt', felt: 'hard' });
  expect(rowOf(s)).toMatchObject({ reps: 8, weight: 90 });
  expect(rowOf(run(s, { type: 'felt', felt: 'right' }))).toMatchObject({ reps: 8, weight: 95 });
});

test('a set that fell short never makes the next one heavier', () => {
  const s = run(open('set'), { type: 'step', field: 'reps', by: -1 }, { type: 'done' }, { type: 'felt', felt: 'easy' });
  expect(s.blocks[0].rows[1]).toMatchObject({ reps: 7, done: true });
  expect(run(open('question'), { type: 'fix', row: 1 }, { type: 'step', field: 'reps', by: -1 }, { type: 'fix', row: null }, { type: 'felt', felt: 'easy' }).change?.text).toBe('You did 7 of 8 reps, so the weight stays.');
  expect(rowOf(s).weight).toBe(95);
  // Correcting a set after answering judges it again.
  const corrected = run(open('easy'), { type: 'fix', row: 1 }, { type: 'step', field: 'reps', by: -1 }, { type: 'fix', row: null });
  expect(corrected.blocks[0].rows[1].reps).toBe(7); expect(rowOf(corrected).weight).toBe(95);
});

test('something hurts: the swap follows the place, Undo brings the set back, and pain is asked about next', () => {
  const swapped = open('swapped');
  expect(blockOf(swapped)).toMatchObject({ move: 'romanian-deadlift', insteadOf: 'back-squat' });
  expect(rowOf(run(swapped, { type: 'undo' }))).toMatchObject({ reps: 8, weight: 95 });
  expect(rowOf(open('lighter'))).toMatchObject({ reps: 6, weight: 65 });
  const check = open('check');
  expect(screenOf(check)).toBe('check');
  expect(screenOf(run(check, { type: 'pain', pain: 'worse' }))).toBe('hurts');
  // Once it is fine again the usual question returns, but nothing gets heavier here today.
  const easier = run(swapped, { type: 'start' }, { type: 'done' }, { type: 'pain', pain: 'fine' }, { type: 'start' });
  expect(easier.checking).toBe(false);
  expect(run(easier, { type: 'done' }, { type: 'felt', felt: 'easy' }).change?.text).toContain('It hurt earlier, so the weight stays.');
});

test('stopping keeps every set, and a pause or an early finish can be taken back', () => {
  expect(screenOf(run(open('paused'), { type: 'resume' }))).toBe('question');
  const finish = open('finish');
  expect(doneSets(finish)).toBe(2);
  expect(leftOut(finish)).toEqual([{ move: 'back-squat', sets: 2 }, { move: 'bench-press', sets: 3 }, { move: 'bent-over-row', sets: 3 }]);
  expect(rowOf(run(finish, { type: 'back' }))).toMatchObject({ weight: 100, done: false });
  expect(screenOf(run(open('last'), { type: 'start' }, { type: 'done' }))).toBe('finish');
});

test('the whole workout can be done without answering anything', () => {
  let s = open('set');
  for (let i = 0; i < 30 && s.phase !== 'finish'; i += 1) s = reduce(s, { type: s.phase === 'set' ? 'done' : 'start' });
  expect(doneSets(s)).toBe(10); expect(leftOut(s)).toEqual([]);
});

test.each(Object.keys(STATES))('the address state %s opens', async (name) => {
  await render(<Flow initial={name} />);
  expect(screen.getByTestId(`re2-screen-${screenOf(open(name))}`)).toBeTruthy();
});
