import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions, Platform } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { CoreLab } from '../../src/coreLab';
import { launchOptions } from '../../src/coreLab/launch';
import * as motion from '../../src/features/shared/motion';

const open = (at: string, fault?: 'save') => render(<CoreLab launch={{ edition: 'dawn', at: 'today', screen: at, still: true, fault }} />);
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name, disabled: false }));
const pick = (name: string | RegExp) => fireEvent.press(screen.getByRole('radio', { name }));
const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const advance = (seconds: number) => act(async () => { jest.advanceTimersByTime(seconds * 1000); });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const noButton = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).toBeNull();
const expectSets = (now: number, max: number) =>
  expect(screen.getByRole('progressbar', { name: 'Confirmed sets', value: { min: 0, now, max } })).toBeTruthy();
const log = async (times = 1) => {
  for (let i = 0; i < times; i++) {
    await press('Confirm set');
    await advance(1);
    await press('Skip rest');
    await advance(1);
  }
};

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 7, 12) }); // Monday noon
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Dawn getting to a workout', () => {
  test('the Workout tab names the workout and lists it, and only Start begins one', async () => {
    await open('today');
    await tab('Workout');
    const ready = within(screen.getByTestId('dawn-ready'));
    expect(ready.getByText(/Full-body strength/)).toBeTruthy();
    for (const name of ['Squat', 'Supported row', 'Glute bridge']) expect(ready.getByText(name)).toBeTruthy();
    noButton('Confirm set');
    await tab('Today');
    expect(button('Start workout')).toBeTruthy();
    noButton('Resume workout');
    await tab('Workout');
    await press('Start workout');
    expectSets(0, 7);
    // Once one is open, the tab goes straight back to it.
    await press('Back');
    await tab('Workout');
    expectSets(0, 7);
  });

  test('Edit workout edits the workout, and Settings and Schedule have their own ways in', async () => {
    await open('today');
    await press('Edit workout');
    expect(screen.getByTestId('dawn-edit-workout')).toBeTruthy();
    expect(screen.queryByText('Working toward')).toBeNull();
    await press(/^Squat/);
    await press('Swap exercise');
    const choices = within(screen.getByTestId('dawn-pick'));
    const first = choices.getAllByRole('button', { name: /sets? of|bodyweight|reps/ })[0];
    const chosen = String(first.props.accessibilityLabel).split(/[.,]/)[0];
    await fireEvent.press(first);
    expect(screen.queryByTestId('dawn-pick')).toBeNull();
    await press('Done');
    expect(screen.getAllByText(chosen).length).toBeGreaterThan(0);
    await press('Settings');
    expect(screen.getByText('Working toward')).toBeTruthy();
    await press('Back');
    await press('Schedule');
    expect(screen.getByText('Your week')).toBeTruthy();
  });

  test('Today keeps the group’s check-ins whole and opens the group', async () => {
    await open('today');
    const row = button(/Morning Crew.*4 of 5 group check-ins/);
    // A word joiner after the hyphen stops a wrap inside check-ins. The label stays plain text.
    expect(row.props.accessibilityLabel).not.toContain('\u2060');
    expect(screen.getByText(/4 of 5 group check-\u2060ins$/)).toBeTruthy();
    await fireEvent.press(row);
    expect(button('Open Morning Crew. Joined. 4 posts.')).toBeTruthy();
  });
});

describe('Dawn during a workout', () => {
  test('a burst of taps across Confirm, Skip rest and the next movement logs each set once', async () => {
    await open('workout');
    await log(2);
    await press('Finish');
    await press('Keep going');
    expectSets(2, 7);
    await press('Confirm set');
    // A triple tap lands on whichever action is occupying the same position.
    for (let i = 0; i < 2; i++) {
      await advance(0.08);
      await fireEvent.press(button(/^(Skip rest|Confirm set)$/));
    }
    expectSets(3, 7);
    expect(screen.getByLabelText('Rest, 90 seconds left')).toBeTruthy();
    await advance(1);
    await press('Skip rest');
    await fireEvent.press(button('Confirm set')); // a double tap on Skip must not log a set either
    expectSets(3, 7);
    await press('Finish');
    await press('Save workout');
    await press('See it in your history');
    expect(screen.getByText('Workout history')).toBeTruthy();
    expect(screen.getByRole('button', { name: /, Full-body strength, Partial, 3 sets, /, expanded: true })).toBeTruthy();
  });

  test('a set can be changed and undone, rest holds through a pause, and the numbers carry to the next set', async () => {
    await open('today');
    await press('Start workout');
    await press('Finish');
    expect(screen.getByRole('button', { name: 'Save workout', disabled: true })).toBeTruthy();
    await press('Keep going');
    await press('Increase reps');
    await press('Confirm set');
    expectSets(1, 7);
    await press('Undo');
    expectSets(0, 7);
    noButton('Skip rest');
    expect(screen.getByLabelText('Squat demonstration')).toBeTruthy();
    expect(screen.getByText('Set 1 of 3')).toBeTruthy();
    expect(screen.getByLabelText('How to do it')).toBeTruthy();
    expect(screen.getByText('bodyweight')).toBeTruthy();
    await press('9 reps');
    await fireEvent.changeText(screen.getByLabelText('Reps'), '0');
    expect(screen.getByRole('button', { name: 'Done', disabled: true })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Reps'), '10');
    await press('Done');
    expectSets(0, 7); // typing a number never logs the set
    await press('Confirm set');

    expect(screen.getByLabelText('Rest, 90 seconds left')).toBeTruthy();
    await advance(5);
    await press('Pause rest');
    await press('Subtract 15 seconds');
    await advance(10);
    expect(screen.getByLabelText('Rest paused, 70 seconds left')).toBeTruthy();
    await press('Resume rest');
    await press('Pause workout');
    for (const help of [/^I’m not feeling well/, /^This isn’t working for me/, /^Ask the coach/]) expect(button(help)).toBeTruthy();
    await advance(20);
    await press('Resume workout');
    expect(screen.getByLabelText('Rest, 70 seconds left')).toBeTruthy();
    await advance(70);
    await press('Start next set');
    expect(screen.getByText('Set 2 of 3')).toBeTruthy();
    expect(button('10 reps')).toBeTruthy();

    await press('Pause workout');
    await press('Leave for now');
    // Today shows where the workout stands.
    expect(screen.getByText(/1 of 7 sets/)).toBeTruthy();
    await press('Resume workout');
    expectSets(1, 7);
    await press('Decrease reps');
    await press('Confirm set');
    await press('Finish');
    await press('Save workout');
    expect(screen.getByLabelText(/19 reps/)).toBeTruthy();
  });

  test('the chosen unit survives a partial save and a direct resume', async () => {
    await open('workout');
    await log(3);
    await press('Weight in lb. Switch to kg');
    await press('Increase weight');
    await press('Confirm set');
    await press('Finish');
    await press('Save workout');
    await press('Resume workout');
    expectSets(4, 7);
    // The 15 lb row reads 7 kg after the switch, and one step up is 7.5 kg.
    expect(button('Weight, 7.5 kg')).toBeTruthy();
  });

  test('a failed save keeps every set and Retry saves once', async () => {
    await open('workout', 'save');
    await press('Confirm set');
    await press('Finish');
    await press('Save workout');
    expect(screen.getByTestId('workout-save-failed')).toBeTruthy();
    noButton('Save workout');
    await press('Retry save');
    await press('See it in your history');
    expect(screen.getAllByRole('button', { name: /^Monday, December 7, 2026, .*Full-body strength/ })).toHaveLength(1);
  });

  test('Coach opens over a paused workout, keeps the unfinished set, and leads with safety', async () => {
    await open('workout');
    await log();
    await press('Increase reps');
    await press('Coach');
    expect(screen.queryByRole('tab', { name: 'Plan' })).toBeNull();
    await press('I have pain or feel unwell');
    expect(screen.getByText('Stop exercising now.')).toBeTruthy();
    expect(screen.getByText(/nothing you logged is lost/)).toBeTruthy();
    await press('Close Coach');
    await press('Resume workout');
    expect(screen.getByText('Set 2 of 3')).toBeTruthy();
    expect(button('9 reps')).toBeTruthy();
    expectSets(1, 7);
  });

  test('double text on a small phone keeps the movement and its numbers together to the last set', async () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 320, height: 520, scale: 2, fontScale: 2 } as never);
    await open('partial');
    await press('Resume workout');
    await log(2);
    const exercise = () => within(screen.getByTestId('workout-exercise'));
    expect(exercise().getByText('Supported row')).toBeTruthy();
    expect(exercise().getByRole('button', { name: '8 reps' })).toBeTruthy();
    expect(exercise().getByRole('button', { name: 'Weight, 15 lb' })).toBeTruthy();
    await log(2);
    expect(exercise().getByText('Glute bridge')).toBeTruthy();
    expect(exercise().getByText('Set 2 of 2')).toBeTruthy();
    expect(exercise().getByText('bodyweight')).toBeTruthy();
    await press('Confirm set');
    // The last set leads straight to the look before saving.
    expect(screen.getByTestId('workout-review')).toBeTruthy();
    expect(button('Save workout')).toBeTruthy();
  });
});

describe('Dawn afterwards', () => {
  test('a saved partial resumes from Today and counts as one workout', async () => {
    await open('partial');
    await press('Done');
    expect(button('View recap')).toBeTruthy();
    await press('Resume workout');
    expectSets(2, 7);
    await press('Confirm set');
    await press('Finish');
    await press('Save workout');
    await press('See it in your history');
    expect(screen.getAllByRole('button', { name: /^Monday, December 7, 2026, .*Full-body strength/ })).toHaveLength(1);
    expect(button(/^Monday, December 7, 2026, .*Partial, 3 sets, /)).toBeTruthy();
  });

  test('a win can go to the group from the finish and comes back to the same workout', async () => {
    await open('recap');
    await press('Share with a group');
    await press('Choose Morning Crew. Post as Bluebird');
    await pick('I gave something new a try.');
    await press('Preview post');
    await press('Cancel');
    expect(screen.getByTestId('finish')).toBeTruthy();
    await press('Done');
    await press(/Morning Crew.*4 of 5 group check-ins/);
    expect(button('Open Morning Crew. Joined. 4 posts.')).toBeTruthy();
  });

  test('Reschedule moves the open workout with its logged set, and a failed change keeps the choice beside Retry', async () => {
    await open('today', 'save');
    await press('Start workout');
    await press('Confirm set');
    await press('Back');
    await press('Reschedule');
    expect(screen.getByText('Your logged set stays with this workout.')).toBeTruthy();
    await pick('Tuesday, December 8');
    await pick('Evening');
    await pick('6:30 PM');
    await press('Save');
    expect(screen.getByTestId('reschedule-failed')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Tuesday, December 8', checked: true })).toBeTruthy();
    await press('Retry');
    const notice = within(screen.getByTestId('dawn-slip'));
    expect(notice.getByText('Moved to Tomorrow · 6:30 PM')).toBeTruthy();
    expect(notice.getByText('1 logged set kept with this workout.')).toBeTruthy();
    expect(notice.getByRole('button', { name: 'Undo' })).toBeTruthy();
    await press('Dismiss');
    await press('Schedule');
    expect(screen.getByText('Today’s workout is moved to Tomorrow · 6:30 PM.')).toBeTruthy();
    await press('Back');
    await press('Resume workout');
    expectSets(1, 7);
  });

  test('Progress steps between weight and minutes, and week, month and lifetime', async () => {
    await open('progress');
    for (const period of ['Week', 'Month', 'Lifetime']) {
      await pick(period);
      expect(screen.getByRole('radio', { name: period, checked: true })).toBeTruthy();
      expect(screen.getByRole('radio', { name: /^Weight lifted/ })).toBeTruthy();
      expect(screen.getByRole('radio', { name: /^Minutes/ })).toBeTruthy();
    }
    await press('History');
    expect(screen.getByText('Workout history')).toBeTruthy();
    await pick('Snacks');
    noButton(/Full-body strength/);
  });
});

test('every named address opens its own screen and tells a surrounding frame which one', async () => {
  const names = ['today', 'ready', 'workout', 'rest', 'pause', 'finish', 'plan', 'edit', 'schedule', 'settings', 'progress', 'history', 'coach', 'snack'];
  for (const at of names) expect(launchOptions(new URLSearchParams(`studio=dawn&at=${at}`))).toMatchObject({ edition: 'dawn', screen: at });
  const post = jest.fn();
  const platform = jest.replaceProperty(Platform, 'OS', 'web');
  const host = globalThis as unknown as { window: { parent: unknown } };
  const before = host.window.parent;
  host.window.parent = { postMessage: post };
  try {
    await open('today');
    expect(post).toHaveBeenLastCalledWith({ type: 'form-preview:screen', screen: 'today' }, '*');
    await tab('Plan');
    expect(post).toHaveBeenLastCalledWith({ type: 'form-preview:screen', screen: 'plan' }, '*');
    await press('Edit workout');
    expect(post).toHaveBeenLastCalledWith({ type: 'form-preview:screen', screen: 'edit' }, '*');
  } finally {
    host.window.parent = before;
    platform.restore();
  }
});
