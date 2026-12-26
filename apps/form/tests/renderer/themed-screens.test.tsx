// Every screen and workout state of the themes that are whole apps of their own mounts, and the promises that must hold
// in each of them do: the Workout tab only offers a start, and logging, pausing and finishing are all within reach.
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import MotionColor from '../../src/themes/t07';
import TrainingJournal from '../../src/themes/t08';
import type { ScreenId, VariantProps } from '../../src/types';

const THEMES: [string, ComponentType<VariantProps>][] = [['07 Motion Color', MotionColor], ['08 Training Journal', TrainingJournal]];
const STATES: [ScreenId, string | undefined][] = [
  ['today', undefined], ['today', 'active'], ['plan', undefined], ['plan', 'open'], ['plan', 'edit'], ['workout', undefined], ['workout', 'active'],
  ['workout', 'resting'], ['workout', 'paused'], ['workout', 'finished'], ['progress', undefined], ['progress', 'history'], ['coach', undefined], ['coach', 'unwell'],
];

beforeEach(() => { jest.useFakeTimers(); });
afterEach(async () => {
  await cleanup();
  jest.clearAllTimers();
  jest.useRealTimers();
});

const settle = async (ms = 1200) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

describe.each(THEMES)('theme %s', (_name, App) => {
  test.each(STATES)('%s (%s) mounts', async (tab, state) => {
    await render(<App initialScreen={tab} initialState={state} />);
    await settle();
    expect(screen.toJSON()).not.toBeNull();
  });

  test('the Workout tab names the workout and waits for a start', async () => {
    await render(<App initialScreen="today" />);
    await settle();
    await fireEvent.press(screen.getByRole('tab', { name: /^Workout/ }));
    await settle();
    expect(screen.queryByRole('button', { name: /^Log/ })).toBeNull();
    expect(screen.getAllByText(/Full-body strength/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Goblet squat/).length).toBeGreaterThan(0);
    await fireEvent.press(screen.getAllByRole('button', { name: /^Start/ })[0]);
    await settle();
    expect(screen.getByRole('button', { name: /^Log/ })).toBeTruthy();
  });

  test('a pause offers help and a way back', async () => {
    await render(<App initialScreen="workout" initialState="paused" />);
    await settle();
    expect(screen.getByText(/not feeling well/i)).toBeTruthy();
    expect(screen.getByText(/isn.t working for me/i)).toBeTruthy();
  });
});
