// FPL-14: the movement detail page's figure suspends its demo once it is scrolled out of view inside its sheet. The page
// is hosted in the shared Sheet, which reports no scroll, so the figure measures its own bounds in the window while a demo
// can be playing. Here the measurement is synthetic (the test decides where the figure is); the demo's frames, the real
// sheet's coordinates and native scrolling are not judged. Also the tags and cue presentation on the page.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { View } from 'react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { Cue, CuePreferences, Exercise } from '../../src/api/domain';
import { MovementDetailBody } from '../../src/features/movements/MovementDetail';
import { figureCycleMs, figureMovementFor } from '../../src/features/shared/illustration';
import { FIGURE_POLL_MS } from '../../src/features/movements/useFigureVisibility';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { TextScaleOverride } from '../../src/variants/a/theme';

const cue = (id: string, text: string): Cue => ({ id, text, required: false });
const movement = (id: string, name: string, extra: Partial<Exercise> = {}): Exercise => ({
  id, name, loadLabel: 'One dumbbell', retired: false, provenance: {}, requiredConstraints: [], cues: [], ...extra,
});
const SQUAT = movement('goblet-squat', 'Goblet squat', { requiredConstraints: [{ id: 'req', text: 'Use a range you control.', required: true }] });
const BENCH = movement('bench-press', 'Bench press', { loadLabel: 'Barbell' });
const PREFS = (exerciseId: string): CuePreferences => ({
  revision: 1, exerciseId, kept: ['c1', 'c2'], rejected: [], order: ['c2', 'c1'], replacementRequested: [], requiredConstraints: [],
  availableCues: [cue('c1', 'Brace before you lift.'), cue('c2', 'Push the floor away.')],
} as CuePreferences);

/** Where the figure frame is in the window; the test moves it to stand in for the sheet scrolling. */
let figureAt = { y: 120, height: 200 };
type Measurable = { props: { testID?: string }; };
type MeasureInWindow = (this: Measurable, callback: (x: number, y: number, width: number, height: number) => void) => void;
const viewPrototype = (View as unknown as { prototype: { measureInWindow: MeasureInWindow } }).prototype;
let measured: jest.SpiedFunction<MeasureInWindow>;

const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };
const replayShown = () => screen.queryByTestId('a-workout-demo-replay') !== null;
const figureMeasures = () => measured.mock.contexts.filter((node) => (node as Measurable).props.testID === 'a-movement-figure-frame').length;

type Props = Partial<React.ComponentProps<typeof MovementDetailBody>>;
function tree(props: Props, reduceMotion: boolean) {
  return (
    <MotionProvider reduceMotion={reduceMotion}>
      <TextScaleOverride fontScale={1}>
        <MovementDetailBody exercise={SQUAT} presented arrivalSeq={1} {...props} />
      </TextScaleOverride>
    </MotionProvider>
  );
}
async function mount(props: Props = {}, reduceMotion = false) {
  const view = await render(tree(props, reduceMotion));
  await flush();
  return { again: async (next: Props) => { await view.rerender(tree({ ...props, ...next }, reduceMotion)); await flush(); } };
}

const consoleCalls: unknown[][] = [];
beforeEach(() => {
  figureAt = { y: 120, height: 200 };
  measured = jest.spyOn(viewPrototype, 'measureInWindow').mockImplementation(function measure(this: Measurable, callback) {
    if (this.props.testID === 'a-movement-figure-frame') callback(0, figureAt.y, 200, figureAt.height);
  });
  // The React Native mock's measureInWindow is one shared mock on the prototype, so its calls outlive a test.
  measured.mockClear();
  consoleCalls.length = 0;
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
});
afterEach(() => { expect(consoleCalls).toEqual([]); });

describe('the figure suspends when scrolled out of view', () => {
  test('a demo keeps playing while the figure is in view', async () => {
    await mount();
    expect(replayShown()).toBe(false);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, FIGURE_POLL_MS * 2 + 50)); });
    expect(figureMeasures()).toBeGreaterThanOrEqual(2);
    expect(replayShown()).toBe(false);
  });

  test('scrolled above the sheet, the demo ends and holds its still pose; Replay is offered once it is back', async () => {
    // The wait below is far shorter than one demo loop, so only the suspension can end the demo in time.
    const squat = figureMovementFor({ exerciseId: SQUAT.id, name: SQUAT.name });
    expect(squat && figureCycleMs(squat)).toBeGreaterThan(FIGURE_POLL_MS * 4);
    await mount();
    expect(replayShown()).toBe(false);
    figureAt = { y: -190, height: 200 };
    await waitFor(() => { expect(replayShown()).toBe(true); }, { timeout: FIGURE_POLL_MS * 4 });
  });

  test('a figure only partly scrolled away keeps playing', async () => {
    await mount();
    figureAt = { y: -120, height: 200 };
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, FIGURE_POLL_MS * 2 + 50)); });
    expect(replayShown()).toBe(false);
  });

  test('a touch on the figure proves it is in view, so Replay plays again after it came back', async () => {
    await mount();
    figureAt = { y: -400, height: 200 };
    await waitFor(() => { expect(replayShown()).toBe(true); }, { timeout: FIGURE_POLL_MS * 4 });
    figureAt = { y: 120, height: 200 };
    await fireEvent(screen.getByTestId('a-movement-figure-frame'), 'touchStart');
    await fireEvent.press(screen.getByTestId('a-workout-demo-replay'));
    await flush();
    expect(replayShown()).toBe(false);
  });

  test('a layout change is measured at once', async () => {
    await mount();
    const before = figureMeasures();
    await fireEvent(screen.getByTestId('a-movement-figure-frame'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 200 } } });
    expect(figureMeasures()).toBe(before + 1);
  });

  test('nothing is measured while the page is not presented', async () => {
    const view = await mount({ presented: false });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, FIGURE_POLL_MS * 2 + 50)); });
    expect(figureMeasures()).toBe(0);
    await view.again({ presented: true });
    expect(figureMeasures()).toBeGreaterThan(0);
  });

  test('nothing is measured under Reduce Motion or for a movement with no demo: nothing can play', async () => {
    await mount({}, true);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, FIGURE_POLL_MS * 2 + 50)); });
    expect(figureMeasures()).toBe(0);
    await mount({ exercise: BENCH });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, FIGURE_POLL_MS * 2 + 50)); });
    expect(figureMeasures()).toBe(0);
  });
});

describe('the page presents the movement clearly', () => {
  test('tags name the equipment, the drawn pattern and plan membership', async () => {
    await mount({ planNote: 'In this plan' }, true);
    const tags = within(screen.getByTestId('a-movement-tags'));
    expect(tags.getByText('One dumbbell')).toBeTruthy();
    expect(screen.getByTestId('a-movement-tag-equipment').props.accessibilityLabel).toBe('Equipment: One dumbbell');
    expect(tags.getByText('Squat pattern')).toBeTruthy();
    expect(tags.getByText('In this plan')).toBeTruthy();
  });

  test('a movement with no demo shows no pattern tag', async () => {
    await mount({ exercise: BENCH }, true);
    expect(screen.queryByTestId('a-movement-tag-pattern')).toBeNull();
    expect(within(screen.getByTestId('a-movement-tags')).getByText('Barbell')).toBeTruthy();
  });

  test('your cues are numbered in your order and the first says it shows first in a workout', async () => {
    await mount({ loadCues: async (id) => PREFS(id) }, true);
    const cues = within(screen.getByTestId('a-movement-cues'));
    const first = cues.getByText('1. Push the floor away.');
    expect(first.props.accessibilityLabel).toBe('1. Push the floor away. Shown first in a workout.');
    expect(cues.getByText('2. Brace before you lift.').props.accessibilityLabel).toBeUndefined();
    expect(within(screen.getByTestId('a-movement-required')).getByText('Use a range you control.')).toBeTruthy();
  });
});
