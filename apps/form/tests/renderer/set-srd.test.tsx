// Reading that fits what you do: every version opens at every main state, a change is only made by a tap and can be undone,
// and anything about pain leads to one answer.
import React from 'react';
import { afterEach, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { VERSIONS } from '../../src/features/sets/srd/GalleryPage';
import { CHANGES, changed, find, offered, PIECES, planMove, reduce, START } from '../../src/features/sets/srd/model';
import { follow, isPain } from '../../src/features/sets/srd/V03';
import { nextWeight } from '../../src/features/sets/srd/V09';

afterEach(async () => { await cleanup(); });
const press = (id: string) => fireEvent.press(screen.getByTestId(id));

test('a piece changes the plan only when asked, and Undo gives the plan back', () => {
  const row = planMove('row'), tried = reduce(START, { type: 'change', change: CHANGES.slowRow });
  expect(changed(row, START.changes)).toEqual(row);
  expect(changed(row, tried.changes)).toMatchObject({ weight: 50, note: 'Down over three counts' });
  expect(changed(row, reduce(tried, { type: 'undo', move: 'row' }).changes)).toEqual(row);
});

test('pain leads to seeing someone and cannot be turned off', () => {
  for (const q of ['My back hurts', 'is this pain normal with a heavy weight', 'chest feels tight']) expect(find(q)).toBe('sore');
  const s = reduce(reduce(START, { type: 'hide', id: 'sore' }), { type: 'fewer', topic: 'Looking after yourself', on: true });
  expect(offered(s, 'sore')).toBe(true);
  expect(offered(reduce(START, { type: 'fewer', topic: 'Technique', on: true }), 'hinge')).toBe(false);
});

test('two answers always lead to an end, and pain only to seeing someone', () => {
  for (const id of ['weight', 'hinge', 'rest', 'sore'] as const) for (const path of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) {
    const { end, pair } = follow(id, path); expect(end ?? null).not.toBeNull(); expect(pair).toBeUndefined();
  }
  for (const q of ['My shoulder hurts when I press', 'chest pain', 'I feel dizzy after squats', 'my knee is sore and swollen', 'sore and numb']) expect(isPain(q)).toBe(true);
  for (const q of ['I’m sore', 'Sore. Train anyway?', 'How long should I rest?']) expect(isPain(q)).toBe(false);
  expect(follow('hinge', [1, 1]).end?.see).toBe(true); expect(follow('sore', [1]).end?.see).toBe(true);
});

test('a source is named only with its address', () => { for (const p of PIECES) if (p.source) expect(p.source.url).toMatch(/^https:\/\//); });

test('the plan never moves a weight more than one step', () => {
  const at = (spare: number) => nextWeight({ weight: 85, reps: 8, spare, aim: 2 });
  expect([0, 1, 2, 3, 4, 10].map(at)).toEqual([80, 85, 85, 85, 90, 90]);
});

test.each(VERSIONS.map((v, i) => [v.title, i] as const))('%s opens', async (_title, i) => {
  const { Version } = VERSIONS[i];
  await render(<Version />);
  expect(screen.root).toBeTruthy();
});

test('beside the workout: open a note, try it, take it back', async () => {
  const { Version } = VERSIONS[0]; await render(<Version />);
  await press('srd-note-slow'); await press('srd-try');
  expect(screen.getByText('3 × 10 · 50 lb')).toBeTruthy();
  await press('srd-try-undo');
  expect(screen.getByText('3 × 10 · 55 lb')).toBeTruthy();
});
