// Full-screen colour, refined: the shared session behind the ten versions, and that every version can be walked from today to
// saved with its main buttons alone. The live person needs WebGL and is not drawn here.
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Text, View } from 'react-native';
import { opening, PLAN, reducer, setsDone, summary, words, type Action, type State } from '../../src/features/layouts/lg2/model';
import { DAY, FULL } from '../../src/features/layouts/lg2/palette';
import { VERSIONS } from '../../src/features/layouts/lg2/LayoutsLg2Page';
import { Session, useSession } from '../../src/features/layouts/lg2/session';

afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);
const bright = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [hi, lo] = [bright(a), bright(b)].sort((p, q) => q - p); return (hi + 0.05) / (lo + 0.05); };

describe('the session', () => {
  test('nothing starts by itself: a rest that runs out only gets you ready', () => {
    let s = run(opening('ready'), { type: 'start' }, { type: 'log' });
    expect(s).toMatchObject({ phase: 'rest', at: 1, left: 60 });
    for (let i = 0; i < 60; i += 1) s = reducer(s, { type: 'tick' });
    expect(s.phase).toBe('ready');
  });
  test('Undo after saving a set returns to that set with its numbers', () => {
    const work = run(opening('work'), { type: 'reps', by: -1 }, { type: 'weight', by: 5 }), rest = reducer(work, { type: 'log' });
    expect(rest.sets[1]).toEqual({ reps: 7, weight: 20 });
    expect(reducer(rest, { type: 'undo' })).toMatchObject({ phase: 'work', at: 1, reps: 7, weight: 20 });
  });
  test('a session on hold keeps its rest, and finishing early can be taken back', () => {
    const held = run(opening('rest'), { type: 'hold' }, { type: 'tick' }, { type: 'tick' });
    expect(held.left).toBe(38);
    expect(run(held, { type: 'resume' }, { type: 'finish' })).toMatchObject({ phase: 'done', said: 'You finished early.' });
    expect(run(held, { type: 'finish' }, { type: 'undo' })).toMatchObject({ phase: 'rest', left: 38 });
  });
  test('the last set finishes the session and the summary counts both legs', () => {
    const s = opening('done');
    expect(setsDone(s)).toBe(PLAN.length);
    expect(summary(s)).toBe('You did forty-eight lunges and twenty-four calf raises.');
    expect(words(35)).toBe('thirty-five');
  });
});

test('every state is light, and its words stand out from it', () => {
  for (const palette of [FULL, DAY]) for (const tone of Object.values(palette)) {
    expect(bright(tone.bg)).toBeGreaterThan(0.55);
    expect(contrast(tone.ink, tone.bg)).toBeGreaterThan(7);
    expect(contrast(tone.soft, tone.bg)).toBeGreaterThan(4.5);
    expect(contrast(tone.onButton, tone.button)).toBeGreaterThan(4.5);
  }
});

function Walk({ View: Version }: { View: React.ComponentType }) {
  const x = useSession({ w: 402, h: 874 }, 'test');
  return <Session.Provider value={x}><View><Text testID="phase">{`${x.s.phase} ${setsDone(x.s)}`}</Text><Version /></View></Session.Provider>;
}
describe('every version', () => {
  test('there are ten', () => { expect(VERSIONS).toHaveLength(10); });
  test.each(VERSIONS.map((v) => [v.title, v.View] as const))('%s can be walked from today to saved', async (_, Version) => {
    await render(<Walk View={Version} />);
    const phase = () => String(screen.getByTestId('phase').props.children);
    for (let i = 0; i < 60 && !(i > 0 && phase().startsWith('today')); i += 1) {
      const friend = screen.queryByTestId('friend');
      await fireEvent.press(friend ?? screen.getByTestId('main'));
    }
    expect(phase()).toBe('today 5');
    await fireEvent.press(screen.getByTestId('undo'));
    expect(phase()).toBe('done 5');
  });
});
