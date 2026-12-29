// Exercise snacks, standard style: the shared state, sets written in words, and the main path of all ten versions.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { LS3Version, VERSIONS } from '../../src/features/layouts/ls3';
import { didText, initial, moments, reducer, tonight, type Action, type State } from '../../src/features/layouts/ls3/model';
import { MOVE_FILES } from '../../src/features/layouts/ls3/moves';
import { readSet } from '../../src/features/layouts/ls3/readSets';
import { parseExercise } from '../../src/features/shared/figure3d/exercise';

afterEach(async () => { await cleanup(); });
const run = (...actions: Action[]): State => actions.reduce(reducer, initial);

describe('the snack', () => {
  test('logged sets come off tonight, and Undo puts the last one back', () => {
    const done = run({ type: 'start' }, { type: 'log' }, { type: 'log', reps: 9, weight: 15 });
    expect([done.view, didText(done), tonight(done).minutes]).toEqual(['done', '19 squats', 27]);
    expect(reducer(done, { type: 'log' })).toBe(done);
    const back = reducer(done, { type: 'undo' });
    expect([back.view, back.done.length, tonight(back).minutes]).toEqual(['doing', 1, 30]);
    expect(tonight(reducer(done, { type: 'set', patch: { counts: false } })).minutes).toBe(33);
  });
  test('stopping early keeps the finished set and can be taken up again', () => {
    const early = run({ type: 'start' }, { type: 'log' }, { type: 'stop' });
    expect([early.view, early.stoppedEarly]).toEqual(['done', true]);
    expect(reducer(reducer(early, { type: 'resume' }), { type: 'log' }).done).toHaveLength(2);
    const none = run({ type: 'start' }, { type: 'stop' });
    expect([none.view, none.done.length, reducer(none, { type: 'undo' }).view]).toEqual(['offer', 0, 'doing']);
  });
  test('borrowed sets change movement as they are logged', () => {
    const s = run({ type: 'queue', moves: ['squat', 'pushup'] }, { type: 'start' }, { type: 'log', weight: 10 });
    expect([s.snack, s.reps, s.weight]).toEqual(['pushup', 8, 0]);
    expect(didText(reducer(s, { type: 'log' }))).toBe('10 squats and 8 push-ups');
  });
  test('reminders keep to the rules', () => {
    expect(moments(initial)).toEqual([755, 870]);
    expect(moments(run({ type: 'remind', patch: { free: 30 } }))).toEqual([870]);
    expect(moments(run({ type: 'remind', patch: { paused: 'today' } }))).toEqual([]);
  });
  test('sets are read from plain words', () => {
    expect(readSet('ten push ups with 15 lb')).toEqual({ move: 'pushup', reps: 10, weight: 15, at: null });
    expect(readSet('12 squats at 9:30')).toEqual({ move: 'squat', reps: 12, weight: 0, at: '9:30' });
    expect(readSet('felt good')).toBeNull();
  });
  test('the 3D engine accepts every movement', () => { for (const file of Object.values(MOVE_FILES)) expect(() => parseExercise(file)).not.toThrow(); });
});

describe('the ten versions', () => {
  test.each(VERSIONS.map((v, i) => [v.title, i] as const))('%s opens in every main state', async (_title, index) => {
    for (const state of ['offer', 'doing', 'timed', 'second', 'done', 'later', 'notice', 'reminders']) {
      await render(<LS3Version index={index} state={state} motion="reduced" />);
      expect(screen.getByTestId(`ls3-v${index + 1}`)).toBeTruthy(); await cleanup();
    }
  });
  test.each<[number, string]>([[0, 'Start now'], [1, 'Start now'], [3, 'Start these 2 sets'], [4, 'Start'], [7, 'Start now'], [8, 'Start now'], [9, 'Start 2 sets']])('version %i goes from offer to done and back', async (index, start) => {
    await render(<LS3Version index={index} motion="reduced" />);
    await fireEvent.press(screen.getByLabelText(start));
    await fireEvent.press(screen.getByLabelText('Log set 1'));
    await fireEvent.press(screen.getByLabelText('Log set 2'));
    expect(screen.queryByLabelText('Log set 2')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(screen.getByLabelText('Log set 2')).toBeTruthy();
  });
});
