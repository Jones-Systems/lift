// Saying yes or no to AI and to photos: the rules all ten takes share, and that each take opens in every state it lists.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { readAddress, TAKES } from '../../src/features/sets/aic/Gallery';
import { EnvProvider } from '../../src/features/sets/aic/kit';
import { hasEnded, initial, KINDS, mayLeave, needsNewAnswer, run, type Package } from '../../src/features/sets/aic/model';
import { k, phone, skins } from '../../src/features/sets/aic/tokens';

afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const pack = (kind: Package['kind']): Package => ({ kind, title: 'A question', lines: ['A question'], use: 'one answer' });
const show = (i: number, start: string) => { const { style, Take } = TAKES[i]; return render(<EnvProvider value={{ style, skin: skins[style], scale: 1, calm: true, ...phone, top: k.safeTop, bottom: k.safeBottom }}><Take start={start} /></EnvProvider>); };

describe('what may leave the phone', () => {
  test('nothing is on beforehand, and nothing goes without a yes', () => {
    for (const kind of KINDS) { expect(mayLeave(initial, kind)).toBe(false); expect(run(initial, { type: 'send', pack: pack(kind) }).log).toEqual([]); }
  });
  test('a yes covers one kind only, and a lift video never gets one', () => {
    const s = run(initial, { type: 'answer', kind: 'typed', answer: 'yes' }, { type: 'answer', kind: 'video', answer: 'yes' });
    expect(KINDS.filter((kind) => mayLeave(s, kind))).toEqual(['typed']);
    expect(run(s, { type: 'send', pack: pack('video'), approved: true }).log).toEqual([]);
  });
  test('a yes for one message is not a yes for the next', () => {
    const s = run(initial, { type: 'send', pack: pack('photo'), approved: true });
    expect(s.log).toHaveLength(1);
    expect(run(s, { type: 'send', pack: pack('photo') }).log).toHaveLength(1);
  });
  test('a yes with an end stops by itself', () => {
    const s = run(initial, { type: 'answer', kind: 'typed', answer: 'yes', days: 6 });
    expect(mayLeave(run(s, { type: 'days', days: 6 }), 'typed')).toBe(true);
    const later = run(s, { type: 'days', days: 7 });
    expect([mayLeave(later, 'typed'), hasEnded(later, 'typed')]).toEqual([false, true]);
  });
  test('an old yes does not cover a new purpose, and turning it down keeps the old one', () => {
    const s = run(initial, { type: 'answer', kind: 'typed', answer: 'yes' }, { type: 'new-purpose', kind: 'typed' });
    expect([mayLeave(s, 'typed', 'new'), needsNewAnswer(s, 'typed')]).toEqual([false, true]);
    const kept = run(s, { type: 'keep-purpose', kind: 'typed' });
    expect([mayLeave(kept, 'typed'), needsNewAnswer(kept, 'typed')]).toEqual([true, false]);
  });
  test('a choice and a delete can be undone', () => {
    const s = run(initial, { type: 'send', pack: pack('typed'), approved: true });
    expect(run(s, { type: 'delete', id: 1 }, { type: 'undo' }).log[0].status).toBe('sent');
    expect(run(initial, { type: 'answer', kind: 'typed', answer: 'yes' }, { type: 'undo' })).toEqual(initial);
  });
});

describe('the ten takes', () => {
  test('the address picks a take, and a wrong one opens the first', () => {
    expect(TAKES).toHaveLength(10);
    expect(readAddress('?page=set-aic&v=10&state=month')).toMatchObject({ v: 10, state: 'month' });
    expect(readAddress('?v=99').v).toBe(1);
  });
  test.each(TAKES.map((t, i) => [t.title, i] as const))('%s opens in every state', async (_, i) => {
    for (const state of TAKES[i].states) { await show(i, state); expect(screen.toJSON()).not.toBeNull(); expect(screen.queryByText(/!/)).toBeNull(); await cleanup(); }
  });
  test('in the first take, Send only opens the message; its own yes sends it', async () => {
    await show(0, 'start');
    await fireEvent.press(screen.getByTestId('read'));
    expect(screen.getByTestId('v1-preview')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('line-age'));
    await fireEvent.press(screen.getByTestId('approve'));
    expect(screen.getByText(/Sent 4 lines to AI/)).toBeTruthy();
  });
});
