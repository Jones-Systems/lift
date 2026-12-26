import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Platform } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { CoreLab, launchOptions, type Visit } from '../../src/coreLab';
import type { Edition } from '../../src/coreLab/contract';
import { reportScreen, reportWorkout } from '../../src/coreLab/previewScreen';
import * as motion from '../../src/features/shared/motion';

const open = (at: Visit, edition: Edition = 'grove') => render(<CoreLab launch={{ edition, at, still: true }} />);
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const wait = (seconds = 1) => act(async () => { jest.advanceTimersByTime(seconds * 1000); });
const working = () => screen.queryByRole('button', { name: 'Confirm set' }) !== null;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 7, 12) });
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

describe('Grove asks before a workout starts', () => {
  test('the Workout tab starts nothing: it names the workout and lists every exercise', async () => {
    await open('today');
    await tab('Workout');
    expect(working()).toBe(false);
    expect(screen.getByRole('header', { name: 'Full-body strength' })).toBeTruthy();
    expect(screen.getByLabelText('Squat, 3 sets of 8 reps, Body weight')).toBeTruthy();
    expect(screen.getByLabelText('Supported row, 2 sets of 8 reps, 15 lb')).toBeTruthy();
    expect(screen.getByLabelText('Glute bridge, 2 sets of 8 reps, Body weight')).toBeTruthy();
    expect(screen.getByText('20 min 3 exercises 7 sets')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Workout', selected: true })).toBeTruthy();

    // Looking and leaving opens nothing, so Today still offers a start.
    await press('Back');
    expect(screen.getByRole('button', { name: 'Start workout' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Resume workout' })).toBeNull();
  });

  test('a double tap never runs through the Ready page or onto the first set', async () => {
    await open('today');
    await press('Start workout');
    await press('Start workout');
    expect(working()).toBe(false);
    await wait();
    await press('Start workout');
    expect(working()).toBe(true);
    await press('Confirm set');
    expect(screen.getByText('0 of 7 sets done')).toBeTruthy();
    await wait();
    await press('Confirm set');
    expect(screen.getByText('1 of 7 sets done')).toBeTruthy();
  });

  test('Start on Plan opens the same page, and Back returns to where it was pressed', async () => {
    await open('plan');
    await press('Start workout');
    expect(screen.getByTestId('studio-ready')).toBeTruthy();
    expect(working()).toBe(false);
    await press('Back');
    expect(screen.getByTestId('studio-plan')).toBeTruthy();
  });

  test('a workout that is already open resumes directly from the tab', async () => {
    await open('ready');
    await wait();
    await press('Start workout');
    await wait();
    await press('Back');
    await tab('Workout');
    expect(screen.queryByTestId('studio-ready')).toBeNull();
    expect(working()).toBe(true);
  });

  test('the preview entries open the Ready page and the set screen', async () => {
    expect(launchOptions(new URLSearchParams('studio=grove&at=ready'))?.at).toBe('ready');
    await open('ready');
    expect(screen.getByTestId('studio-ready')).toBeTruthy();
    await cleanup();
    await open('workout');
    expect(working()).toBe(true);
  });

  test.each(['dawn', 'pace'] as const)('%s still opens the workout from its tab', async edition => {
    await open('today', edition);
    await tab('Workout');
    expect(working()).toBe(true);
  });
});

describe('the page around the walkthrough', () => {
  const frame = (parent: unknown) => {
    jest.replaceProperty(Platform, 'OS', 'web');
    Object.defineProperty(globalThis.window, 'parent', { configurable: true, value: parent });
  };
  afterEach(() => { delete (globalThis.window as { parent?: unknown }).parent; });

  test('hears each screen by its plain name, and the open workout keeps its own part', () => {
    const postMessage = jest.fn();
    frame({ postMessage });
    const told = () => postMessage.mock.calls.map(([message]) => (message as { screen: string }).screen);
    reportScreen('Today');
    expect(postMessage).toHaveBeenCalledWith({ type: 'form-preview:screen', screen: 'Today' }, '*');
    reportScreen('Workout');
    reportWorkout('Rest');
    reportScreen('Coach');
    reportWorkout('Paused');
    reportScreen('Workout');
    expect(told()).toEqual(['Today', 'Workout', 'Rest', 'Coach', 'Paused']);
    reportWorkout('Workout');
  });

  test('sends nothing when the walkthrough is not inside a frame', () => {
    const postMessage = jest.fn();
    const self = globalThis.window as unknown as { postMessage?: unknown };
    frame(self);
    self.postMessage = postMessage;
    reportScreen('Plan');
    delete self.postMessage;
    expect(postMessage).not.toHaveBeenCalled();
  });
});
