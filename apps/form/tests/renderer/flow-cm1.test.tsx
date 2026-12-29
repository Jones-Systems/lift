// A small crew: the main path through the flow, and the rule that the preview and the week show the same thing.
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FlowCm1 } from '../../src/features/flows/cm1';
import { launch, LEVELS, reducer, seen, seenWords, yourEntries, type Action, type State } from '../../src/features/flows/cm1/model';

afterEach(async () => { await cleanup(); });
const run = (s: State, ...actions: Action[]) => actions.reduce(reducer, s);
const today = (s: State) => yourEntries(s, 3)[0];

describe('a small crew', () => {
  test('one tap cheers or nudges, says so on that line, and can be taken back', async () => {
    await render(<FlowCm1 />);
    await fireEvent.press(screen.getByTestId('cm1-cheer-r-thu'));
    expect(screen.getByText('You and Imani cheered')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cm1-nudge-walter'));
    expect(screen.getByText('Sent “How’s your week?”')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cm1-uncheer-r-thu'));
    expect(screen.getByText('Imani cheered')).toBeTruthy();
    // Someone who is quiet cannot be nudged.
    expect(screen.queryByTestId('cm1-nudge-elena')).toBeNull();
  });

  test('what is hidden is hidden everywhere, and one workout can be kept private', () => {
    const s = launch('week'), [little, , all] = LEVELS, monday = yourEntries(s, 0)[0];
    expect(seenWords(seen(monday, s.share)!)).toBe('Lower body, 34 minutes, 5:45 PM');
    expect(seen(monday, little.share)).toEqual({ line: 'Moved', time: null, moves: [] });
    expect(seen(today(s), little.share)).toBeNull();
    expect(seen(monday, all.share)?.moves).toHaveLength(3);
    expect(seen(today(run(s, { type: 'only-me', id: 'y-thu' })), all.share)).toBeNull();
    // Hiding what you did hides the exercises that would give it away.
    expect(run({ ...s, share: all.share }, { type: 'share', key: 'what' }).share.moves).toBe(false);
  });

  test('what you do while quiet stays yours after you come back', () => {
    const s = run(launch('week'), { type: 'go-quiet', span: 'week' }, { type: 'done', id: 'y-thu' }, { type: 'come-back' });
    expect(s.quiet).toBeNull();
    expect(seen(today(s), s.share)).toBeNull();
  });

  test('an undo puts your day back and leaves a cheer sent since alone', () => {
    const s = run(launch('week'), { type: 'move', id: 'y-thu' }, { type: 'cheer', id: 'r-thu' }, { type: 'undo' });
    expect(today(s)?.id).toBe('y-thu');
    expect(s.mine['r-thu']).toBe('');
  });

  test('changing a yes to Ruth takes the walk off Saturday again', () => {
    const yes = run(launch('nudged'), { type: 'answer', answer: 'yes' });
    expect(yourEntries(yes, 5)).toHaveLength(1);
    expect(yourEntries(run(yes, { type: 'answer', answer: 'no' }), 5)).toHaveLength(0);
  });

  test('leaving can be undone, and a new crew starts with nobody else’s days', () => {
    const left = run(launch('week'), { type: 'leave' });
    expect(run(left, { type: 'rejoin' }).members).toHaveLength(4);
    const own = run(left, { type: 'pick', who: 'tom' }, { type: 'pick', who: 'nadia' }, { type: 'join' });
    expect(own.members.map((m) => m.status)).toEqual(['asked', 'asked']);
    expect(own.entries.every((x) => x.who === 'you')).toBe(true);
  });
});
