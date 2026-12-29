// Snacks that count: dividing the workout, doing part of a part, and finding every logged set still counted. The 3D person
// is web only and is not drawn here.
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SnacksThatCount } from '../../src/features/flows/sn3';
import { doneSets, fresh, inPart, reducer, remaining, stateFor, STATES, type Action, type State } from '../../src/features/flows/sn3/plan';

afterEach(async () => { await cleanup(); });
const run = (st: State, ...actions: Action[]): State => actions.reduce(reducer, st);
const log: Action = { type: 'log', at: '8:00 am', now: 0 };

describe('Snacks that count', () => {
  test('a part stopped half way keeps its sets, and the rest can move or come back', async () => {
    await render(<SnacksThatCount state="today" />);
    await fireEvent.press(screen.getByTestId('sn3-split-3'));
    await fireEvent.press(screen.getByTestId('sn3-start'));
    await fireEvent.press(screen.getByTestId('sn3-reps-less'));
    await fireEvent.press(screen.getByTestId('sn3-main'));
    expect(screen.getByTestId('sn3-main')).toHaveTextContent('Start set 2');
    expect(screen.getByTestId('sn3-set-1')).toHaveTextContent('7 reps');
    await fireEvent.press(screen.getByTestId('sn3-stop'));
    expect(screen.getByTestId('sn3-left')).toHaveTextContent('14 sets to go');
    expect(screen.getByTestId('sn3-note')).toHaveTextContent('You stopped after 1 set. It counts.');
    await fireEvent.press(screen.getByTestId('sn3-Move 4 to Push'));
    expect(screen.getByTestId('sn3-left')).toHaveTextContent('14 sets to go');
    expect(screen.getByTestId('sn3-start')).toHaveTextContent('Start Push · 19 min');
    await fireEvent.press(screen.getByTestId('sn3-undo'));
    expect(screen.getByTestId('sn3-start')).toHaveTextContent('Carry on with Legs · 9 min');
    // The first render also loads React Native, which a busy machine may not do in Jest's usual five seconds.
  }, 30_000);

  test('dividing again never loses, repeats or moves a set that was done', () => {
    let st = run(fresh(), { type: 'split', into: 3 }, { type: 'start' }, log, log, { type: 'stop' });
    const done = doneSets(st).map((r) => `${r.key} ${r.part}`);
    for (const into of [1, 2, 3, 6]) {
      st = run(st, { type: 'split', into });
      expect(doneSets(st).map((r) => `${r.key} ${r.part}`)).toEqual(done);
      expect(new Set(st.sets.map((r) => r.key)).size).toBe(15);
      expect(st.parts.flatMap((p) => inPart(st, p.id))).toHaveLength(15);
    }
  });

  test('every state a link opens accounts for all 15 sets', () => {
    for (const name of STATES) {
      const st = stateFor(name, 0);
      expect(doneSets(st).length + remaining(st).length + st.sets.filter((r) => r.out).length).toBe(15);
    }
    expect(remaining(stateFor('finished', 0))).toEqual([]);
  });
});
