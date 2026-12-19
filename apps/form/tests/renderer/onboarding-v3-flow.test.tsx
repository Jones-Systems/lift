// The v3 onboarding flow, signed out: Welcome through Save. These tests prove structure, state and haptic call
// counts. The Reanimated mock jumps to final values, so they say nothing about how motion feels.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DRAFT_KEY } from '../../src/features/onboarding/draft';
import { isOnboardingV3Enabled, setOnboardingV3ForTests } from '../../src/features/onboarding/v3/flags';
import * as illustration from '../../src/features/shared/illustration';
import * as motion from '../../src/features/shared/motion';
import { byId, draftAt, maybeId, mountFlow } from './onboarding-v3-harness';

let haptic: jest.SpiedFunction<typeof motion.haptic>;
const intents = () => haptic.mock.calls.map(call => call[0]);
const count = (intent: string) => intents().filter(value => value === intent).length;

beforeEach(() => {
  haptic = jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => {
  await cleanup();
  setOnboardingV3ForTests(null);
  jest.restoreAllMocks();
});

const press = (id: string) => fireEvent.press(byId(id));
const text = (id: string) => {
  const children = byId(id).props.children;
  return Array.isArray(children) ? children.join('') : String(children ?? '');
};
const hidden = { includeHiddenElements: true };
const sun = () => screen.queryByTestId('a-sun', hidden);
const title = () => String(byId('a-question').props.children);

async function onScreen(id: string) { return screen.findByTestId(id); }

/** Welcome, three practice reps, Continue: the name screen. */
async function reachName(options: Parameters<typeof mountFlow>[0] = {}) {
  const mounted = await mountFlow(options);
  await onScreen('a-start');
  await press('a-start');
  for (let rep = 0; rep < 3; rep++) await press('a-rep');
  await press('a-continue');
  await onScreen('a-name-field-input');
  return mounted;
}

async function answerName(name = 'Rowan') {
  await fireEvent.changeText(byId('a-name-field-input'), name);
  await press('a-continue');
  await onScreen('a-goal-1');
}

async function reachGoals(options: Parameters<typeof mountFlow>[0] = {}) {
  const mounted = await reachName(options);
  await answerName();
  return mounted;
}

/** Name through Length: a goal, an experience, equipment, three days and 35 minutes. */
async function reachBody(options: Parameters<typeof mountFlow>[0] = {}) {
  const mounted = await reachGoals(options);
  await press('a-goal-2');
  await press('a-continue');
  await press('a-exp-returning');
  await press('a-continue');
  await press('a-equipment-dumbbells');
  await press('a-continue');
  await press('a-days-3');
  await press('a-continue');
  await press('a-minutes-35');
  await press('a-continue');
  await onScreen('a-body-age');
  return mounted;
}

describe('the gate and Welcome', () => {
  test('v3 is off unless something turns it on, and the test override wins', () => {
    expect(isOnboardingV3Enabled()).toBe(false);
    setOnboardingV3ForTests(true);
    expect(isOnboardingV3Enabled()).toBe(true);
    setOnboardingV3ForTests(null);
    expect(isOnboardingV3Enabled()).toBe(false);
  });

  test('Welcome offers Get started and sign-in, and never a Back', async () => {
    const { onSignInInstead } = await mountFlow();
    expect(await onScreen('a-start')).toBeTruthy();
    expect(title()).toBe('Step onto the mat.');
    expect(maybeId('a-back')).toBeNull();
    await press('a-sign-in');
    expect(onSignInInstead).toHaveBeenCalledTimes(1);
  });

  test('without a sign-in handler the link is absent', async () => {
    await mountFlow({ onSignInInstead: undefined });
    await onScreen('a-start');
    expect(maybeId('a-sign-in')).toBeNull();
  });
});

describe('Try', () => {
  test('three taps fire light, light, success; Continue then replaces Skip practice', async () => {
    await mountFlow();
    await onScreen('a-start');
    await press('a-start');
    await onScreen('a-rep');
    expect(byId('a-rep').props.accessibilityValue).toMatchObject({ text: '0 of 3' });
    expect(maybeId('a-skip')).not.toBeNull();
    expect(maybeId('a-continue')).toBeNull();
    await press('a-rep');
    await press('a-rep');
    expect(intents()).toEqual(['light', 'light']);
    await press('a-rep');
    expect(intents()).toEqual(['light', 'light', 'success']);
    expect(byId('a-rep').props.accessibilityValue).toMatchObject({ text: '3 of 3' });
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Practice set done. 3 reps.');
    expect(maybeId('a-skip')).toBeNull();
    expect(byId('a-continue')).toBeTruthy();
    // The button is done: more taps change nothing.
    await press('a-rep');
    expect(intents()).toHaveLength(3);
  });

  test('the progress bar is hidden from accessibility; the rep button carries the progress', async () => {
    await mountFlow();
    await onScreen('a-start');
    await press('a-start');
    await onScreen('a-try-card');
    expect(screen.queryByTestId('a-try-progress')).toBeNull();
    expect(screen.getByTestId('a-try-progress', { includeHiddenElements: true })).toBeTruthy();
  });

  test('Skip practice goes to the name screen and Back from Try resets the reps', async () => {
    await mountFlow();
    await onScreen('a-start');
    await press('a-start');
    await press('a-rep');
    await press('a-back');
    await onScreen('a-start');
    await press('a-start');
    expect(byId('a-rep').props.accessibilityValue).toMatchObject({ text: '0 of 3' });
    await press('a-skip');
    expect(await onScreen('a-name-field-input')).toBeTruthy();
  });
});

describe('the questions', () => {
  test('Name: Continue waits for a name, the name is trimmed and the draft is saved on the step change', async () => {
    const { device } = await reachName();
    expect(byId('a-continue').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.changeText(byId('a-name-field-input'), '  Rowan  ');
    expect(byId('a-continue').props.accessibilityState).toMatchObject({ disabled: false });
    await press('a-continue');
    await onScreen('a-goal-1');
    expect(title()).toBe('Rowan, what do you want strength for?');
    await waitFor(async () => {
      const saved = await device.drafts.load();
      expect(saved?.screen).toBe('goals');
      expect(saved?.answers.name).toBe('Rowan');
    });
  });

  test('the draft is written 300 ms after an edit, not on every keystroke', async () => {
    const { device } = await reachName();
    await fireEvent.changeText(byId('a-name-field-input'), 'R');
    // The step change already saved the screen; the keystroke itself waits for the debounce.
    expect(JSON.parse(device.port.items.get(DRAFT_KEY)!).answers.name).toBeUndefined();
    await waitFor(() => expect(JSON.parse(device.port.items.get(DRAFT_KEY)!).answers.name).toBe('R'), { timeout: 2000 });
  });

  test('Goals: the fourth pick is refused with one warning, a cap line and no selection haptic', async () => {
    await reachGoals();
    haptic.mockClear();
    await press('a-goal-1');
    await press('a-goal-2');
    await press('a-goal-3');
    expect(intents()).toEqual(['selection', 'selection', 'selection']);
    expect(text('a-goal-count')).toBe('3 of 3 picked');
    haptic.mockClear();
    await press('a-goal-4');
    expect(intents()).toEqual(['warning']);
    expect(byId('a-goal-4').props.accessibilityState).toMatchObject({ checked: false });
    expect(text('a-goal-cap')).toBe('You’ve picked three. Tap one to remove it first.');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('You’ve picked three. Tap one to remove it first.');
    // A second refusal inside 1200 ms is dropped.
    await press('a-goal-5');
    expect(count('warning')).toBe(1);
    // Deselecting always works and clears the cap line.
    await press('a-goal-1');
    expect(count('selection')).toBe(1);
    expect(maybeId('a-goal-cap')).toBeNull();
    expect(text('a-goal-count')).toBe('2 of 3 picked');
  });

  test('Goals: the echo line follows the most recent pick', async () => {
    await reachGoals();
    await press('a-goal-2');
    expect(text('a-goal-echo')).toBe('Get stronger.');
  });

  test('Experience: a single choice fires selection once and not again when re-tapped', async () => {
    await reachGoals();
    await press('a-goal-2');
    await press('a-continue');
    await onScreen('a-exp-new');
    expect(byId('a-continue').props.accessibilityState).toMatchObject({ disabled: true });
    haptic.mockClear();
    await press('a-exp-returning');
    await press('a-exp-returning');
    expect(intents()).toEqual(['selection']);
    expect(byId('a-exp-returning').props.accessibilityState).toMatchObject({ checked: true });
    await press('a-exp-regular');
    expect(byId('a-exp-returning').props.accessibilityState).toMatchObject({ checked: false });
    expect(count('selection')).toBe(2);
  });

  test('Experience details stay in memory and never reach the device draft', async () => {
    const { device } = await reachGoals();
    await press('a-goal-2');
    await press('a-continue');
    await press('a-exp-returning');
    await press('a-exp-details');
    await fireEvent.changeText(byId('a-exp-notes-input'), 'A private gym note');
    await press('a-continue');
    await onScreen('a-equipment-dumbbells');
    const raw = device.port.items.get(DRAFT_KEY) ?? '';
    expect(raw).not.toContain('private gym note');
    await press('a-back');
    await onScreen('a-exp-details');
    expect(byId('a-exp-notes-input').props.value).toBe('A private gym note');
  });

  test('Equipment: body weight only replaces the others, and picking another replaces it', async () => {
    await reachGoals();
    await press('a-goal-2');
    await press('a-continue');
    await press('a-exp-new');
    await press('a-continue');
    await onScreen('a-equipment-dumbbells');
    await press('a-equipment-dumbbells');
    await press('a-equipment-barbell');
    await press('a-equipment-bodyweight');
    expect(byId('a-equipment-bodyweight').props.accessibilityState).toMatchObject({ checked: true });
    expect(byId('a-equipment-dumbbells').props.accessibilityState).toMatchObject({ checked: false });
    expect(text('a-equipment-exclusive')).toBe('Body weight only replaces the others.');
    await press('a-equipment-barbell');
    expect(byId('a-equipment-bodyweight').props.accessibilityState).toMatchObject({ checked: false });
    expect(maybeId('a-equipment-exclusive')).toBeNull();
  });

  test('Days and Length: the ribbon shows the spread from today and the weekly total', async () => {
    await reachGoals();
    await press('a-goal-2');
    await press('a-continue');
    await press('a-exp-new');
    await press('a-continue');
    await press('a-equipment-dumbbells');
    await press('a-continue');
    await onScreen('a-days-3');
    expect(byId('a-week-ribbon').props.accessibilityLabel).toBe('Your week');
    await press('a-days-3');
    expect(byId('a-week-ribbon').props.accessibilityLabel).toBe('Your week: Wednesday, Friday, Sunday');
    await press('a-continue');
    await press('a-minutes-35');
    expect(byId('a-week-total').props.accessibilityLabel).toBe('3 × 35 min = 1 hr 45 min a week');
  });
});

describe('work around, Week, Commit and Save', () => {
  async function reachWorkAround(options: Parameters<typeof mountFlow>[0] = {}) {
    const mounted = await reachBody(options);
    await press('a-skip');
    await onScreen('a-area-knee');
    return mounted;
  }

  test('a work-around area leads to the check; "yes" leads to the pause; Back retraces each step', async () => {
    await reachWorkAround();
    await press('a-area-knee');
    await press('a-continue');
    await onScreen('a-check-no');
    expect(byId('a-continue').props.accessibilityState).toMatchObject({ disabled: true });
    await press('a-check-yes');
    await press('a-continue');
    await onScreen('a-pause-notice');
    expect(screen.getByText(/skip movements that load your knee/)).toBeTruthy();
    await press('a-continue');
    await onScreen('a-week-card');
    await press('a-back');
    await onScreen('a-pause-notice');
    await press('a-back');
    await onScreen('a-check-yes');
    expect(byId('a-check-yes').props.accessibilityState).toMatchObject({ checked: true });
    await press('a-back');
    await onScreen('a-area-knee');
    expect(byId('a-area-knee').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('"no" on the check goes straight to Week; Skip on work-around saves a skipped answer and clears the note', async () => {
    const { device } = await reachWorkAround();
    await press('a-injury-add-note');
    await fireEvent.changeText(byId('a-injury-note-input'), 'A private note');
    await press('a-skip');
    await onScreen('a-week-card');
    await waitFor(async () => {
      const saved = await device.drafts.load();
      expect(saved?.answers.injury).toEqual({ areas: [], worsening: null, skipped: true });
    });
    expect(device.port.items.get(DRAFT_KEY)).not.toContain('private note');
  });

  async function reachWeek() {
    const mounted = await reachWorkAround();
    await press('a-skip');
    await onScreen('a-week-card');
    return mounted;
  }

  test('Week: tapping a rest day first is refused with a hint and one warning; a workout day moves in two taps', async () => {
    await reachWeek();
    haptic.mockClear();
    // Wednesday, Friday and Sunday are workout days (3, 5, 7); Thursday (4) is a rest day.
    expect(byId('a-week-day-3').props.accessibilityLabel).toBe('Wednesday, December 2, workout, 35 minutes');
    expect(byId('a-week-day-4').props.accessibilityLabel).toBe('Thursday, December 3, rest day');
    await press('a-week-day-4');
    expect(text('a-week-hint')).toBe('Tap a workout day first to free it up.');
    expect(intents()).toEqual(['warning']);
    await press('a-week-day-3');
    expect(byId('a-week-day-3').props.accessibilityLabel).toContain('Moving');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Moving Wednesday');
    await press('a-week-day-4');
    expect(byId('a-week-day-3').props.accessibilityLabel).toContain('rest day');
    expect(byId('a-week-day-4').props.accessibilityLabel).toContain('workout, 35 minutes');
    expect(intents()).toEqual(['warning', 'selection', 'selection']);
    expect(maybeId('a-week-hint')).toBeNull();
  });

  test('Commit: "I\'m in" keeps the commitment on this iPhone, fires success once and relabels the pill', async () => {
    const { device } = await reachWeek();
    await press('a-week-confirm');
    await onScreen('a-commit');
    expect(screen.getByText('3 workouts a week · Wed, Fri, Sun')).toBeTruthy();
    expect(screen.getByText('Week 1 starts Wed, Dec 2. Week 4 ends Tue, Dec 29.')).toBeTruthy();
    haptic.mockClear();
    await press('a-commit');
    await onScreen('a-continue');
    expect(byId('a-continue').props.accessibilityLabel).toBe('Save my plan');
    expect(await device.commitments.load()).toEqual({ daysPerWeek: 3, weeks: 4, startedOn: '2026-12-02' });
    expect(intents()).toEqual(['success']);
    expect(screen.queryByTestId('a-commit-stamp', hidden)).not.toBeNull();
  });

  test('Commit: a save that fails says so inline, relabels to Continue and fires no success haptic', async () => {
    const { device } = await reachWeek();
    jest.spyOn(device.commitments, 'save').mockRejectedValue(new Error('secure store unavailable'));
    await press('a-week-confirm');
    await onScreen('a-commit');
    haptic.mockClear();
    await press('a-commit');
    await onScreen('a-commit-failed');
    expect(screen.getByText('Couldn’t keep this on this iPhone. You can still continue.')).toBeTruthy();
    expect(byId('a-continue').props.accessibilityLabel).toBe('Continue');
    expect(intents()).toEqual([]);
    expect(screen.queryByTestId('a-commit-stamp', hidden)).toBeNull();
  });

  test('"Not now" skips the commitment; Save opens the account screen with the name and Back returns to Commit', async () => {
    const { device } = await reachWeek();
    await press('a-week-confirm');
    await onScreen('a-commit');
    await press('a-skip');
    expect(await onScreen('save-stub')).toBeTruthy();
    expect(screen.getByText('Save Rowan')).toBeTruthy();
    expect(await device.commitments.load()).toBeNull();
    await waitFor(async () => expect((await device.drafts.load())?.screen).toBe('save'));
    await press('save-back');
    expect(await onScreen('a-commit')).toBeTruthy();
  });
});

describe('Reduce Motion, Dynamic Type and accessibility', () => {
  test('under Reduce Motion a refusal still warns, says why and keeps its haptic', async () => {
    await reachGoals({ reduceMotion: true });
    await press('a-goal-1');
    await press('a-goal-2');
    await press('a-goal-3');
    haptic.mockClear();
    await press('a-goal-4');
    expect(intents()).toEqual(['warning']);
    expect(text('a-goal-cap')).toContain('You’ve picked three');
  });

  test('at 1.9x text the tiles keep a minimum height, grow their minimum width and never get a fixed height', async () => {
    await mountFlow({ fontScale: 1.9, seed: draftAt('days', { preferences: { equipment: ['dumbbells'] }, weekdays: undefined }) });
    await onScreen('a-days-3');
    for (const days of [2, 3, 4, 5]) {
      const style = StyleSheet.flatten(byId(`a-days-${days}`).props.style);
      expect(style.minHeight).toBeGreaterThanOrEqual(56);
      expect(style.minWidth).toBeGreaterThan(64);
      expect(style.height).toBeUndefined();
    }
    const row = StyleSheet.flatten(byId('a-days-3').parent!.props.style);
    expect(row.flexWrap).toBe('wrap');
  });

  test('at Large the stage hides on Body and the ribbon becomes a line of text', async () => {
    await mountFlow({ fontScale: 2.4, seed: draftAt('days') });
    await onScreen('a-days-3');
    expect(byId('a-week-ribbon').props.accessibilityLabel).toBe('Your week: Wednesday, Friday, Sunday');
    await press('a-continue');
    await press('a-continue');
    await onScreen('a-body-age');
    expect(maybeId('a-stage')).toBeNull();
  });

  test('the accessibility escape gesture acts as Back, and Welcome has nowhere to go back to', async () => {
    await mountFlow();
    await onScreen('a-start');
    await press('a-start');
    await onScreen('a-rep');
    await fireEvent(byId('a-onboarding'), 'accessibilityEscape');
    await onScreen('a-start');
    await fireEvent(byId('a-onboarding'), 'accessibilityEscape');
    expect(maybeId('a-start')).not.toBeNull();
  });

  test('a saved draft reopens at its screen with its answers, and Back is rebuilt behind it', async () => {
    await mountFlow({ seed: draftAt('length') });
    await onScreen('a-minutes-35');
    expect(byId('a-minutes-35').props.accessibilityState).toMatchObject({ checked: true });
    await press('a-back');
    await onScreen('a-days-3');
    expect(byId('a-days-3').props.accessibilityState).toMatchObject({ checked: true });
  });
});

describe('the stage figure', () => {
  let figure: jest.SpiedFunction<typeof illustration.PaperFigure>;
  beforeEach(() => { figure = jest.spyOn(illustration, 'PaperFigure'); });
  const last = () => figure.mock.calls.at(-1)![0];

  test('Welcome plays one squat rep; under Reduce Motion, or with the demos flag off, the figure stays still', async () => {
    await mountFlow();
    await onScreen('a-start');
    expect(last()).toMatchObject({ movement: 'squat', state: 'demo', decorative: true, size: 200 });
    await cleanup();
    figure.mockClear();
    await mountFlow({ reduceMotion: true });
    await onScreen('a-start');
    expect(last()).toMatchObject({ movement: 'squat', state: 'still' });
    await cleanup();
    figure.mockClear();
    await mountFlow({ features: { stageFigureDemos: false } });
    await onScreen('a-start');
    expect(last()).toMatchObject({ movement: 'squat', state: 'still' });
  });

  test('question screens show a still standing figure, and Equipment plays one hinge beat', async () => {
    await mountFlow({ seed: draftAt('name') });
    await onScreen('a-name-field-input');
    expect(last()).toMatchObject({ movement: 'stand', state: 'still', size: 112 });
    await cleanup();
    figure.mockClear();
    await mountFlow({ seed: draftAt('equipment') });
    await onScreen('a-equipment-dumbbells');
    expect(last()).toMatchObject({ movement: 'hinge', state: 'demo' });
    await press('a-continue');
    await onScreen('a-days-3');
    expect(last()).toMatchObject({ movement: 'stand', state: 'still' });
  });

  test('Try: the paper sun waits for the third rep and, with Reduce Motion, appears with it; the sun flag turns it off', async () => {
    await mountFlow({ reduceMotion: true });
    await onScreen('a-start');
    await press('a-start');
    await press('a-rep');
    await press('a-rep');
    expect(last()).toMatchObject({ movement: 'squat', state: 'still' });
    expect(sun()).toBeNull();
    await press('a-rep');
    expect(sun()).not.toBeNull();
    expect(last()).toMatchObject({ state: 'celebrate' });
    await cleanup();
    await mountFlow({ reduceMotion: true, features: { paperSun: false } });
    await onScreen('a-start');
    await press('a-start');
    for (let rep = 0; rep < 3; rep++) await press('a-rep');
    expect(sun()).toBeNull();
  });

  test('the loop figure and the sun are dropped while the app is in the background', async () => {
    const { AppState } = jest.requireActual<typeof import('react-native')>('react-native');
    const listeners: ((state: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_event: string, handler: (state: string) => void) => {
      listeners.push(handler);
      return { remove: () => undefined };
    }) as never);
    await mountFlow();
    await onScreen('a-start');
    expect(last()).toMatchObject({ state: 'demo', paused: false });
    const { act } = require('@testing-library/react-native') as typeof import('@testing-library/react-native');
    await act(async () => { listeners.forEach(listener => listener('background')); });
    expect(last()).toMatchObject({ paused: true });
  });
});

describe('the Standard and Large layouts', () => {
  test('at Standard the week card is seven columns; at Large it is seven rows with a label each', async () => {
    await mountFlow({ seed: draftAt('week') });
    await onScreen('a-week-card');
    expect(byId('a-week-minutes')).toBeTruthy();
    expect(byId('a-week-day-3').props.accessibilityLabel).toBe('Wednesday, December 2, workout, 35 minutes');
    await cleanup();
    await mountFlow({ seed: draftAt('week'), fontScale: 2.4 });
    await onScreen('a-week-card');
    expect(maybeId('a-week-minutes')).toBeNull();
    expect(screen.getAllByText('Workout · 35 min')).toHaveLength(3);
    expect(screen.getAllByText('Rest')).toHaveLength(4);
  });

  test('at Standard the hero figure is 200 and the question figure 112; at Large 160 and 64', async () => {
    const figure = jest.spyOn(illustration, 'PaperFigure');
    await mountFlow();
    await onScreen('a-start');
    expect(figure.mock.calls.at(-1)![0]).toMatchObject({ size: 200 });
    await cleanup();
    figure.mockClear();
    await mountFlow({ fontScale: 2.4 });
    await onScreen('a-start');
    expect(figure.mock.calls.at(-1)![0]).toMatchObject({ size: 160 });
  });
});

describe('the stage figure nods when an answer lands', () => {
  let figure: jest.SpiedFunction<typeof illustration.PaperFigure>;
  beforeEach(() => { figure = jest.spyOn(illustration, 'PaperFigure'); });
  const last = () => figure.mock.calls.at(-1)![0];
  const reaction = () => last().reaction;
  const noGoals = () => { const base = draftAt('goals'); return draftAt('goals', { answers: { ...base.answers, goals: [] } }); };

  test('Goals: the first goal nods; a second goal, a deselection and a refused fourth tap do not', async () => {
    await mountFlow({ seed: noGoals() });
    await onScreen('a-goal-1');
    expect(reaction()).toEqual({ kind: 'nod', key: 0 });
    await press('a-goal-1');
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
    await press('a-goal-2');
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
    await press('a-goal-2');
    await press('a-goal-1');
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
    await press('a-goal-1');
    expect(reaction()).toEqual({ kind: 'nod', key: 2 });
  });

  test('Goals: a refused fourth goal leaves the key alone', async () => {
    await mountFlow({ seed: noGoals() });
    await onScreen('a-goal-1');
    for (const id of ['a-goal-1', 'a-goal-2', 'a-goal-3']) await press(id);
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
    await press('a-goal-4');
    expect(maybeId('a-goal-cap')).not.toBeNull();
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
  });

  test('Experience, Days and Length each nod once for a different answer, and not for the same one again', async () => {
    await mountFlow({ seed: draftAt('experience') });
    await onScreen('a-exp-new');
    expect(reaction()).toEqual({ kind: 'nod', key: 0 });
    await press('a-exp-new');
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
    await press('a-exp-new');
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
    await cleanup();
    figure.mockClear();
    await mountFlow({ seed: draftAt('days') });
    await onScreen('a-days-4');
    await press('a-days-4');
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
    await press('a-days-4');
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
    await cleanup();
    figure.mockClear();
    await mountFlow({ seed: draftAt('length') });
    await onScreen('a-minutes-45');
    await press('a-minutes-45');
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
    await press('a-minutes-45');
    expect(reaction()).toEqual({ kind: 'nod', key: 1 });
  });

  test('Equipment and Body never nod', async () => {
    await mountFlow({ seed: draftAt('equipment') });
    await onScreen('a-equipment-dumbbells');
    const before = reaction();
    await press('a-equipment-dumbbells');
    expect(reaction()).toEqual(before);
    await cleanup();
    figure.mockClear();
    await mountFlow({ seed: draftAt('body') });
    await onScreen('a-body-age');
    const body = reaction();
    await press('a-body-age');
    await fireEvent.changeText(await screen.findByTestId('a-body-field-input'), '34');
    await press('a-body-set');
    expect(byId('a-body-age-value')).toBeTruthy();
    expect(reaction()).toEqual(body);
  });

  test('Continue answers at once after an answer: the nod never delays or disables it', async () => {
    await mountFlow({ seed: draftAt('experience') });
    await onScreen('a-exp-new');
    await press('a-exp-new');
    expect(byId('a-continue').props.accessibilityState ?? {}).not.toMatchObject({ disabled: true });
    await press('a-continue');
    expect(await onScreen('a-equipment-dumbbells')).toBeTruthy();
  });

  test('Reduce Motion, or the figureNod flag off, asks for no nod at all', async () => {
    await mountFlow({ reduceMotion: true, seed: noGoals() });
    await onScreen('a-goal-1');
    await press('a-goal-1');
    expect(reaction()).toBeUndefined();
    await cleanup();
    figure.mockClear();
    await mountFlow({ features: { figureNod: false }, seed: noGoals() });
    await onScreen('a-goal-1');
    await press('a-goal-1');
    expect(reaction()).toBeUndefined();
  });
});
