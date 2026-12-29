import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, AppState, Dimensions } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import anatomy from '../../assets/figure/anatomy.json';
import { CoreLab } from '../../src/coreLab';
import { createMovement, type MoveId } from '../../src/coreLab/athlete3d/moves';
import type { Launch } from '../../src/coreLab/launch';
import { edit, library, planFor, suits, toneOf, upcoming } from '../../src/coreLab/pace/model';
import { turnsFor } from '../../src/coreLab/pace/TurnFigure';
import { starter } from '../../src/coreLab/demoStore';
import { createBody, type AnatomyHeader } from '../../src/features/shared/figure3d/body';
import { sampleTrack, STRIDE } from '../../src/features/shared/figure3d/track';
import * as motion from '../../src/features/shared/motion';

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const tap = (id: string) => fireEvent.press(screen.getByTestId(id));
const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const advance = (seconds: number) => act(async () => { jest.advanceTimersByTime(seconds * 1000); });
const open = (launch: Partial<Launch>, still = true) => render(<CoreLab launch={{ edition: 'pace', at: 'today', still, ...launch } as Launch} />);
const restLeft = () => screen.getByTestId('rest-clock').props.accessibilityLabel;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 7, 12) });
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});

afterEach(async () => {
  await cleanup();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('the fact on Today turns by itself, waits once tapped, and only turns on tap with Reduce Motion', async () => {
  AppState.currentState = 'active';
  await open({}, false);
  expect(screen.getByRole('button', { name: '20 minutes' })).toBeTruthy();
  await advance(6);
  expect(screen.getByRole('button', { name: '7 sets' })).toBeTruthy();
  await press('7 sets');
  expect(screen.getByRole('button', { name: '3 exercises' })).toBeTruthy();
  await advance(30);
  expect(screen.getByRole('button', { name: '3 exercises' })).toBeTruthy();
  await cleanup();

  await open({});
  await advance(30);
  await press('20 minutes');
  expect(screen.getByRole('button', { name: '7 sets' })).toBeTruthy();
});

test('the Workout tab names the workout, lists what is in it and starts nothing until asked', async () => {
  await open({});
  await tab('Workout');
  expect(screen.queryByTestId('workout')).toBeNull();
  expect(screen.getByText('Full-body strength')).toBeTruthy();
  for (const name of ['Squat', 'Supported row', 'Glute bridge']) expect(screen.getAllByText(name).length).toBeGreaterThan(0);
  await tab('Today');
  expect(screen.getByRole('button', { name: 'Start workout' })).toBeTruthy();
  await tab('Workout');
  await press('Start workout');
  expect(screen.getByTestId('workout')).toBeTruthy();
  expect(screen.getByText('Set 1 of 3')).toBeTruthy();
});

test('one burst of taps does one thing across logging, resting and the next exercise', async () => {
  await open({ at: 'workout' });
  for (let i = 0; i < 2; i++) {
    await tap('set-done');
    await advance(1);
    await tap('rest-next');
    await advance(1);
  }
  await tap('set-done');
  // A triple tap lands on whichever button now sits in the same place.
  for (let i = 0; i < 2; i++) {
    await advance(0.08);
    await fireEvent.press(screen.getByTestId(/^(set-done|rest-next)$/));
  }
  expect(screen.getByText('That’s squat done')).toBeTruthy();
  await advance(1);
  await tap('rest-next');
  await tap('set-done');
  expect(screen.getByText('Supported row')).toBeTruthy();
  expect(screen.getByText('Set 1 of 2')).toBeTruthy();
  await advance(1);
  await press('Finish');
  await press('Save and finish');
  await press('See it in my history');
  expect(screen.getByRole('button', { name: /^Mon.*, Dec 7\. Full-body strength\..* 3 sets\.$/, expanded: true })).toBeTruthy();
});

test('rest can be lengthened, held and left, and an earlier set can be changed without losing it', async () => {
  await open({ at: 'workout' });
  await press('More reps');
  await tap('set-done');
  expect(restLeft()).toBe('90 seconds of rest left');
  await advance(5);
  await press('Hold the rest');
  await press('15 seconds less');
  await advance(10);
  expect(restLeft()).toBe('70 seconds of rest left');
  await press('Carry on resting');
  await advance(3);
  expect(restLeft()).toBe('67 seconds of rest left');
  await press('Back to set 1');
  expect(screen.getByRole('button', { name: '9 reps' })).toBeTruthy();
  await press('Less reps');
  await press('Keep set 1 like this');
  await advance(1);
  expect(screen.getByText('Squat · 8 reps, bodyweight')).toBeTruthy();
  await press('Start next set');
  expect(screen.getByText('Set 2 of 3')).toBeTruthy();
});

test('a paused workout offers help, and leaving it shows the set number on Today', async () => {
  await open({ at: 'workout' });
  await tap('set-done');
  await press('Pause workout');
  expect(screen.getByRole('button', { name: 'I’m not feeling well' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'This isn’t working for me' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Ask the coach' })).toBeTruthy();
  await press('Leave it for now');
  expect(screen.getByRole('button', { name: '2 of 7 sets' })).toBeTruthy();
  expect(screen.getByText('You’re on set 2 of 7')).toBeTruthy();
  await press('Keep going');
  expect(screen.getByTestId('workout')).toBeTruthy();
});

test('swapping an exercise during a workout keeps the sets already done', async () => {
  await open({ at: 'workout' });
  await tap('set-done');
  await press('Pause workout');
  await press('This isn’t working for me');
  await fireEvent.press(screen.getAllByTestId(/^swap-/)[0]);
  await press('Finish');
  await press('Go back to a set');
  expect(screen.getByRole('button', { name: 'Set 1, 8 reps, bodyweight' })).toBeTruthy();
});

test('every set is kept when saving does not work, and trying again saves once', async () => {
  await open({ at: 'workout', fault: 'save' });
  await tap('set-done');
  await advance(1);
  await press('Finish');
  await press('Save and finish');
  expect(screen.getByTestId('workout-save-failed')).toBeTruthy();
  await press('Go back to a set');
  expect(screen.getByRole('button', { name: 'Set 1, 8 reps, bodyweight' })).toBeTruthy();
  await press('Close');
  expect(screen.queryByRole('button', { name: 'Save and finish' })).toBeNull();
  await advance(1);
  await press('Try again');
  await press('See it in my history');
  // One save, not two.
  expect(screen.getAllByRole('button', { name: /^Mon.*, Dec 7\. Full-body strength\./ })).toHaveLength(1);
  await tab('Today');
  expect(screen.getByRole('button', { name: /^Progress\. 1 workout this week$/ })).toBeTruthy();
});

test('a shorter workout can be picked up again from Today and still counts once', async () => {
  await open({ at: 'partial' });
  await press('Done');
  expect(screen.getByRole('button', { name: /^Progress\. 1 workout this week$/ })).toBeTruthy();
  await press('Do a little more');
  await tap('set-done');
  await advance(1);
  await press('Finish');
  await press('Save and finish');
  await press('Done');
  expect(screen.getByRole('button', { name: /^Progress\. 1 workout this week$/ })).toBeTruthy();
  await press(/^\d+ minutes done$/);
  expect(screen.getByRole('button', { name: '3 sets done' })).toBeTruthy();
});

test('moving a workout says where it went, and an unsaved move keeps the choice to try again', async () => {
  await open({ fault: 'save' });
  await press('Move it');
  await fireEvent.press(screen.getByRole('radio', { name: 'Tuesday, December 8' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Evening' }));
  await fireEvent.press(screen.getByRole('radio', { name: '6:30 PM' }));
  await press('Move to Tomorrow · 6:30 PM');
  expect(screen.getByTestId('pace-move-failed')).toBeTruthy();
  expect(screen.getByRole('radio', { name: '6:30 PM', checked: true })).toBeTruthy();
  await press('Try again');
  expect(screen.queryByTestId('pace-move')).toBeNull();
  expect(within(screen.getByTestId('studio-notice')).getByText('Moved to Tomorrow · 6:30 PM')).toBeTruthy();
});

test('at double text size a workout can still be started, logged and rested', async () => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 375, height: 580, scale: 2, fontScale: 2 } as never);
  await open({});
  await press('Start workout');
  await tap('set-done');
  await advance(4);
  expect(restLeft()).toBe('86 seconds of rest left');
  await press('Start next set');
  expect(screen.getByText('Set 2 of 3')).toBeTruthy();
});

test('the crew row says how many have checked in and opens the groups', async () => {
  await open({});
  await press('Morning Crew. 4 of 5 checked in');
  expect(screen.getByText('Your groups')).toBeTruthy();
});

test('a snack adds its minutes to Progress and can be taken back', async () => {
  await open({ at: 'progress' });
  const snacks = () => screen.getByLabelText(/^snacks, /).props.accessibilityLabel;
  const before = snacks();
  await press('Add a snack');
  await tap('snack-0');
  expect(snacks()).not.toBe(before);
  await press('Undo');
  expect(snacks()).toBe(before);
});

test('changing pounds to kilograms keeps an edited workout', async () => {
  await open({ at: 'plan', view: 'edit' });
  await press('Add a set');
  await press('Save changes');
  await tab('Today');
  await tap('pace-profile');
  await fireEvent.press(screen.getByRole('radio', { name: 'Kilograms' }));
  await press('Back');
  await press(/^\d+ minutes$/);
  expect(screen.getByRole('button', { name: '8 sets' })).toBeTruthy();
});

test('during a workout the set number stays put until someone taps it', async () => {
  AppState.currentState = 'active';
  await open({ view: 'active' }, false);
  expect(screen.getByRole('button', { name: '4 of 7 sets' })).toBeTruthy();
  await advance(30);
  await press('4 of 7 sets');
  expect(screen.getByRole('button', { name: /to go$/ })).toBeTruthy();
});

test('an exercise keeps its colour and the minutes stay steady while a workout is edited', () => {
  const plan = planFor({ ...starter, minutes: 20 });
  expect(plan.minutes).toBe(20);
  const [first, second, third] = plan.moves;
  const tones = (moves: typeof plan.moves) => Object.fromEntries(moves.map(move => [move.id, toneOf(move)]));
  const before = tones(plan.moves);
  expect(new Set(Object.values(before)).size).toBe(3);
  expect(tones(edit.move(plan, second.id, -1).moves)).toEqual(before);
  expect(tones(edit.remove(plan, first.id).moves)).toEqual({ [second.id]: before[second.id], [third.id]: before[third.id] });
  // A new exercise that shares a home colour takes a free one, and nobody else changes.
  const added = tones(edit.add(plan, 'goblet', 'lb').moves);
  expect(added).toMatchObject(before);
  expect(new Set(Object.values(added)).size).toBe(4);
  // The same sets take about as long, and going back gives the same minutes again.
  const longer = edit.addSet(plan, first.id);
  expect(longer.minutes).toBeGreaterThan(20);
  expect(edit.removeSet(longer, first.id).minutes).toBe(20);
  expect(Math.abs(edit.swap(plan, first.id, 'goblet', 'lb').minutes - 20)).toBeLessThanOrEqual(1);
});

test('every exercise the athlete can show from all sides ends where it began', () => {
  const body = createBody(anatomy as unknown as AnatomyHeader);
  const shown = [...new Set(Object.entries(library).flatMap(([id, drill]) => turnsFor({ id, movement: drill.movement, kg: drill.kg ?? 0 }) ?? []))] as MoveId[];
  expect(shown.length).toBeGreaterThan(9);
  for (const id of shown) {
    const { track } = createMovement(body, id);
    const [first, last] = [0, 0.9999].map(at => { const row = new Float32Array(track.row); sampleTrack(track, at, row); return row; });
    let furthest = 0;
    for (let bone = 0; bone < track.bones; bone++) for (let axis = 4; axis < STRIDE; axis++) furthest = Math.max(furthest, Math.abs(first[bone * STRIDE + axis] - last[bone * STRIDE + axis]));
    expect({ id, smooth: furthest < 0.01 }).toEqual({ id, smooth: true });
  }
});

test('feeling unwell saves quietly, with nothing to cheer about and no nudge to do more', async () => {
  await open({ at: 'workout' });
  await tap('set-done');
  await advance(1);
  await tap('workout-pause');
  await advance(1);
  await tap('pause-unwell');
  await advance(1);
  await tap('unwell-save');
  expect(screen.getByText('Saved. Take care of yourself.')).toBeTruthy();
  for (const nudge of [/do a little more/i, /tell the crew/i, /well done/i]) expect(screen.queryByText(nudge)).toBeNull();
  await press('Done');
  expect(screen.getByTestId('today')).toBeTruthy();
});

test('going easy on an area holds for today and every upcoming workout', () => {
  const now = new Date(2026, 11, 7, 12).getTime();
  for (const avoid of ['knees', 'back'] as const) {
    for (const equipment of ['bodyweight', 'dumbbells'] as const) {
      const profile = { ...starter, avoid, equipment };
      const plans = [planFor(profile), ...upcoming(profile, now).map(item => item.plan)];
      expect(plans.length).toBeGreaterThan(1);
      for (const plan of plans) {
        expect(plan.moves.length).toBeGreaterThan(0);
        expect(plan.moves.filter(move => !suits(move.id, profile))).toEqual([]);
      }
    }
  }
});

test('the coach never brings back an exercise it took out for sore knees', async () => {
  await open({ at: 'coach' });
  const say = async (words: string) => {
    await fireEvent.changeText(screen.getByTestId('coach-input'), words);
    await tap('coach-send');
    await advance(4);
  };
  const apply = async () => { await fireEvent.press(screen.getAllByTestId(/-apply$/).at(-1)!); await advance(1); };
  await say('My knees are sore');
  await apply();
  await say('I’m short on time today');
  await apply();
  await tab('Plan');
  expect(screen.queryByText('Squat')).toBeNull();
  expect(screen.queryByText('Split squat')).toBeNull();
});

test('asking the coach to swap an exercise offers others, and Undo puts it back', async () => {
  await open({ at: 'coach' });
  await fireEvent.changeText(screen.getByTestId('coach-input'), 'Can I swap the squat?');
  await tap('coach-send');
  await advance(4);
  expect(screen.getByTestId('coach-choice-1')).toBeTruthy();
  await fireEvent.press(screen.getAllByTestId(/-apply$/).at(-1)!);
  await advance(1);
  await tab('Plan');
  expect(screen.queryByText('Squat')).toBeNull();
  await tab('Coach');
  await fireEvent.press(screen.getAllByTestId(/-undo$/).at(-1)!);
  await tab('Plan');
  expect(screen.getAllByText('Squat').length).toBeGreaterThan(0);
});

test('a change to an earlier set is kept when someone finishes without confirming it, and can be undone', async () => {
  await open({ at: 'workout' });
  await tap('set-done');
  await advance(1);
  await press('Back to set 1');
  await advance(1);
  await press('More reps');
  await press('More reps');
  await press('Finish');
  await advance(1);
  expect(screen.getByTestId('workout-review')).toBeTruthy();
  expect(screen.getAllByText(/10 reps/).length).toBeGreaterThan(0);
  await tap('changed-undo');
  await advance(1);
  expect(screen.queryByText(/^10 reps, bodyweight/)).toBeNull();
});

test('after finishing, Go again shows the workout first and starts nothing', async () => {
  await open({ at: 'recap' });
  await tap('recap-done');
  await tab('Workout');
  await tap('ready-another');
  expect(screen.getByTestId('ready')).toBeTruthy();
  expect(screen.queryByTestId('workout')).toBeNull();
  expect(screen.getByRole('button', { name: 'Start workout' })).toBeTruthy();
});
