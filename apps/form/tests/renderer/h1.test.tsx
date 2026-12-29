import React from 'react';
import { afterEach, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { H1 } from '../../src/journeys/h1';
import { WORKOUTS } from '../../src/journeys/h1/data';
import { topic } from '../../src/journeys/h1/screens/workout/Coach';
import { open, reduce, type State } from '../../src/journeys/h1/store';

afterEach(async () => { await cleanup(); });

test('H1 opens every exercise in the plan where it stands, and can start and log a workout', async () => {
  await render(<H1 />);
  await fireEvent.press(screen.getByTestId('choose-start'));
  await fireEvent.press(screen.getByTestId('tab-plan'));
  for (const id of ['back-squat', 'bent-over-row', 'push-up', 'calf-raise']) {
    await fireEvent.press(screen.getByTestId(`row-${id}`));
    expect(screen.getByTestId('swap')).toBeTruthy();
  }
  await fireEvent.press(screen.getByTestId('tab-confirm'));
  expect(screen.queryByTestId('log')).toBeNull();
  await fireEvent.press(screen.getByTestId('start'));
  await fireEvent.press(screen.getByTestId('log'));
  expect(screen.getByTestId('rest-time')).toBeTruthy();
});

const part = (): State => open(new URLSearchParams('screen=set&sets=4'));

test('H1 keeps finished sets with their own exercise when the workout under way is edited', () => {
  const s = part(), [a, b, ...rest] = WORKOUTS.squat.items, first = s.live!.log['0.0'];
  const moved = reduce(s, { do: 'edit', workout: 'squat', items: [b, a, ...rest], from: [1, 0, 2, 3] });
  expect(Object.keys(moved.live!.log).sort()).toEqual(['0.0', '1.0', '1.1', '1.2']);
  expect(moved.live!.log['1.0']).toEqual(first);
  const back = reduce(moved, { do: 'edit', workout: 'squat', items: null, back: { log: s.live!.log, draft: {}, at: s.live!.at } });
  expect(back.live!.log).toEqual(s.live!.log);
});

test('H1 corrects a logged set without leaving the typed numbers behind or starting a new rest', () => {
  let s = reduce(part(), { do: 'draft', set: { reps: 9, lb: 100 } });
  s = reduce(s, { do: 'log', set: { reps: 9, lb: 100, move: 'bent-over-row' } });
  expect(s.live!.draft).toEqual({});
  const from = s.live!.restFrom;
  s = reduce(s, { do: 'correct', at: { item: 1, set: 1 }, set: { reps: 9, lb: 105, move: 'bent-over-row' } });
  expect(s.live!.log['1.1'].lb).toBe(105);
  s = reduce(reduce(s, { do: 'spot', at: { item: 0, set: 0 } }), { do: 'log', set: { reps: 7, lb: 95, move: 'back-squat' } });
  expect(s.live!.restFrom).toBe(from);
  expect(s.live!.log['0.0'].reps).toBe(7);
});

test('H1 answers pain with stopping, and lifting questions with lifting answers', () => {
  for (const words of ['My knee is sore', 'I pulled something in my back', 'My shoulder is killing me', 'I am exhausted', 'I feel tight in my hamstring', 'my knee during back squat']) expect(topic(words)).toBe('unwell');
  expect(topic('This weight is too heavy')).toBe('heavy');
  expect(topic('How do I keep my back straight?')).toBe('how');
  expect(topic('How long should I rest?')).toBe('rest');
  expect(topic('Can I swap the back squat?')).toBe('change');
});
