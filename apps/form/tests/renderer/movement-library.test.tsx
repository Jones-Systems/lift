// The movement picker (Add and Swap): search, the three filters, the About page inside the same sheet, the Current row in
// Swap, empty states and a fresh start on every opening. Rendered against a synthetic catalogue and a synthetic cue
// loader; nothing here reaches a network, a screen reader or a device, and the demo's motion is not judged.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Cue, CuePreferences, Exercise } from '../../src/api/domain';
import { MovementPicker } from '../../src/features/movements/MovementPicker';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { TextScaleOverride } from '../../src/variants/a/theme';

const cue = (id: string, text: string): Cue => ({ id, text, required: false });
const movement = (id: string, name: string, extra: Partial<Exercise> = {}): Exercise => ({
  id, name, loadLabel: 'Barbell', retired: false, provenance: {}, requiredConstraints: [], cues: [], ...extra,
});
const CATALOG: Exercise[] = [
  movement('romanian-deadlift', 'Romanian deadlift', { requiredConstraints: [{ id: 'req', text: 'Keep your back flat.', required: true }] }),
  movement('goblet-squat', 'Goblet squat', { loadLabel: 'Dumbbell' }),
  movement('bench-press', 'Bench press'),
  movement('barbell-row', 'Barbell row'),
  movement('push-up', 'Push-up', { loadLabel: 'Bodyweight' }),
  movement('old-lift', 'Old lift', { retired: true }),
];
const byId = (id: string) => CATALOG.find((exercise) => exercise.id === id)!;
const PREFS = (exerciseId: string): CuePreferences => ({
  revision: 1, exerciseId, kept: ['c1', 'c2'], rejected: [], order: ['c2', 'c1'], replacementRequested: [], requiredConstraints: [],
  availableCues: [cue('c1', 'Brace before you lift.'), cue('c2', 'Push the floor away.')],
} as CuePreferences);

type Props = Partial<React.ComponentProps<typeof MovementPicker>>;
const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };

function tree(props: Props = {}, fontScale = 1) {
  return (
    <MotionProvider reduceMotion>
      <TextScaleOverride fontScale={fontScale}>
        <MovementPicker visible mode="add" exercises={CATALOG} planExerciseIds={new Set(['goblet-squat'])} appMode="advanced"
          onPick={jest.fn()} onClose={jest.fn()} {...props} />
      </TextScaleOverride>
    </MotionProvider>
  );
}
async function mount(props: Props = {}, fontScale = 1) {
  const view = await render(tree(props, fontScale));
  await flush();
  return { ...view, again: async (next: Props = {}, scale = fontScale) => { await view.rerender(tree({ ...props, ...next }, scale)); await flush(); } };
}

const ROW = /^a-pick-(romanian-deadlift|goblet-squat|bench-press|barbell-row|push-up|old-lift)$/;
const listed = () => screen.queryAllByTestId(ROW).map((node) => String(node.props.testID).slice('a-pick-'.length));
const type = async (text: string) => { await fireEvent.changeText(screen.getByTestId('a-pick-search-input'), text); await flush(); };
// The info button is hidden from assistive technology on purpose (the row offers an About action instead), so look past that.
const press = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID, { includeHiddenElements: true })); await flush(); };
const label = (id: string) => String(screen.getByTestId(`a-pick-${id}`).props.accessibilityLabel);

// Any console warning or error is a failure. The suite's own afterEach restores every spy first, so the calls are kept here.
const consoleCalls: unknown[][] = [];
beforeEach(() => {
  consoleCalls.length = 0;
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
});
afterEach(() => { expect(consoleCalls).toEqual([]); });

describe('the list', () => {
  test('shows every active movement A to Z, hides retired ones, and marks demos and plan membership', async () => {
    await mount();
    expect(listed()).toEqual(['barbell-row', 'bench-press', 'goblet-squat', 'push-up', 'romanian-deadlift']);
    expect(label('goblet-squat')).toBe('Goblet squat, Dumbbell, In this plan, Demo');
    expect(label('push-up')).toBe('Push-up, Bodyweight, Demo');
    expect(label('bench-press')).toBe('Bench press, Barbell');
    expect(screen.getByText('Add a movement')).toBeTruthy();
  });

  test('a row reports the movement once; Close reports onClose', async () => {
    const onPick = jest.fn(); const onClose = jest.fn();
    await mount({ onPick, onClose });
    await press('a-pick-bench-press');
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick.mock.calls[0][0]).toBe(byId('bench-press'));
    await press('a-pick-close');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('the sheet reports when it has finished leaving', async () => {
    const onDismissed = jest.fn();
    await mount({ onDismissed });
    let node = screen.getByTestId('a-pick-sheet').parent;
    while (node && node.type !== 'Modal') node = node.parent;
    expect(node?.props.onDismiss).toBe(onDismissed);
  });
});

describe('search', () => {
  test('narrows the list as words begin, ignoring case and accents, and a longer query narrows further', async () => {
    await mount();
    await type('ROW');
    expect(listed()).toEqual(['barbell-row']);
    await type('rom dead');
    expect(listed()).toEqual(['romanian-deadlift']);
    await type('  PUSH up ');
    expect(listed()).toEqual(['push-up']);
    await type('');
    expect(listed()).toHaveLength(5);
  });

  test('a search with no match says so, and Clear search brings the list back', async () => {
    await mount();
    await type('zzz');
    expect(listed()).toEqual([]);
    expect(within(screen.getByTestId('a-pick-empty')).getByText('No movements match “zzz”.')).toBeTruthy();
    await press('a-pick-clear');
    expect(listed()).toHaveLength(5);
    expect(screen.getByTestId('a-pick-search-input').props.value).toBe('');
  });
});

describe('filters', () => {
  test('In this plan and Has a demo each narrow the list, and they combine with the search', async () => {
    await mount();
    expect(screen.getByTestId('a-pick-filter-all').props.accessibilityState.checked).toBe(true);
    await press('a-pick-filter-plan');
    expect(listed()).toEqual(['goblet-squat']);
    expect(screen.getByTestId('a-pick-filter-plan').props.accessibilityState.checked).toBe(true);
    await press('a-pick-filter-demo');
    expect(listed()).toEqual(['goblet-squat', 'push-up', 'romanian-deadlift']);
    await type('push');
    expect(listed()).toEqual(['push-up']);
    await press('a-pick-filter-all');
    expect(listed()).toEqual(['push-up']);
  });

  test('a filter with nothing in it says so and offers All', async () => {
    await mount({ planExerciseIds: new Set() });
    await press('a-pick-filter-plan');
    expect(within(screen.getByTestId('a-pick-empty')).getByText('No movements in this plan yet.')).toBeTruthy();
    await press('a-pick-show-all');
    expect(listed()).toHaveLength(5);
    expect(screen.getByTestId('a-pick-filter-all').props.accessibilityState.checked).toBe(true);
  });

  test('a demo filter with no demo in the catalogue says so', async () => {
    await mount({ exercises: [byId('bench-press'), byId('barbell-row')] });
    await press('a-pick-filter-demo');
    expect(within(screen.getByTestId('a-pick-empty')).getByText('None of these has a demo yet.')).toBeTruthy();
  });

  test('at standard text the filters are one segmented control; at large text they are separate choices', async () => {
    const standard = await mount({}, 1);
    expect(screen.getByTestId('a-pick-filter').props.accessibilityRole).toBe('radiogroup');
    expect(screen.getByTestId('a-pick-filter-demo').props.accessibilityRole).toBe('radio');
    await standard.again({}, 2);
    expect(screen.queryByTestId('a-pick-filter')).toBeNull();
    expect(screen.getByTestId('a-pick-filter-demo').props.accessibilityRole).toBe('checkbox');
    await press('a-pick-filter-demo');
    expect(listed()).toEqual(['goblet-squat', 'push-up', 'romanian-deadlift']);
  });
});

describe('About', () => {
  test('opens inside the same sheet with the demo, the cues that always show, and Back to the list with the search kept', async () => {
    await mount();
    await type('rom');
    await press('a-pick-about-romanian-deadlift');
    expect(screen.getByTestId('a-movement-detail')).toBeTruthy();
    expect(screen.getByTestId('a-movement-figure')).toBeTruthy();
    expect(within(screen.getByTestId('a-movement-required')).getByText('Keep your back flat.')).toBeTruthy();
    expect(screen.queryByTestId('a-pick-search')).toBeNull();
    expect(screen.getAllByText('Romanian deadlift').length).toBeGreaterThan(0);
    expect(screen.getByText('Add to plan')).toBeTruthy();
    await press('a-pick-back');
    expect(screen.getByTestId('a-pick-search-input').props.value).toBe('rom');
    expect(listed()).toEqual(['romanian-deadlift']);
    expect(screen.queryByTestId('a-movement-detail')).toBeNull();
  });

  test('Add to plan on the About page picks that movement', async () => {
    const onPick = jest.fn();
    await mount({ onPick });
    await press('a-pick-about-bench-press');
    expect(screen.getByText('No demo for this movement yet.')).toBeTruthy();
    await press('a-pick-confirm');
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick.mock.calls[0][0]).toBe(byId('bench-press'));
  });

  test('says when the movement is already in the plan', async () => {
    await mount();
    await press('a-pick-about-goblet-squat');
    expect(within(screen.getByTestId('a-movement-detail')).getByText(/In this plan/)).toBeTruthy();
  });

  test('your cues load once while the page is open, show in your order, and a failed read says so and can be retried', async () => {
    const loadCues = jest.fn(async (id: string) => PREFS(id));
    await mount({ loadCues });
    await press('a-pick-about-push-up');
    expect(loadCues).toHaveBeenCalledTimes(1);
    expect(loadCues).toHaveBeenCalledWith('push-up');
    const cues = within(screen.getByTestId('a-movement-cues'));
    expect(cues.getByText('1. Push the floor away.')).toBeTruthy();
    expect(cues.getByText('2. Brace before you lift.')).toBeTruthy();
    expect(screen.queryByTestId('a-movement-choose-cues')).toBeNull();

    let fail = true;
    const flaky = jest.fn(async (id: string) => { if (fail) throw new Error('offline'); return PREFS(id); });
    await mount({ loadCues: flaky });
    await press('a-pick-about-bench-press');
    expect(screen.getByTestId('a-movement-cues-error')).toBeTruthy();
    fail = false;
    await press('a-movement-cues-error-retry');
    expect(flaky).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('a-movement-cues-error')).toBeNull();
    expect(screen.getAllByText('1. Push the floor away.').length).toBeGreaterThan(0);
  });

  test('without a cue loader the page shows no cues section', async () => {
    await mount();
    await press('a-pick-about-bench-press');
    expect(screen.queryByTestId('a-movement-cues')).toBeNull();
  });
});

describe('Swap', () => {
  test('names the movement being replaced, shows it as Current and does not let it be chosen', async () => {
    const onPick = jest.fn();
    await mount({ mode: 'swap', swapName: 'Goblet squat', currentExerciseId: 'goblet-squat', onPick });
    expect(screen.getByText('Swap Goblet squat')).toBeTruthy();
    expect(label('goblet-squat')).toBe('Goblet squat, Dumbbell, In this plan, Demo, Current');
    expect(screen.getByTestId('a-pick-goblet-squat').props.accessibilityState?.disabled).toBe(true);
    await press('a-pick-goblet-squat');
    expect(onPick).not.toHaveBeenCalled();
    await press('a-pick-barbell-row');
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick.mock.calls[0][0]).toBe(byId('barbell-row'));
  });

  test('the About page says Swap in, and for the current movement it cannot be pressed', async () => {
    const onPick = jest.fn();
    await mount({ mode: 'swap', swapName: 'Goblet squat', currentExerciseId: 'goblet-squat', onPick });
    await press('a-pick-about-push-up');
    expect(screen.getByText('Swap in')).toBeTruthy();
    await press('a-pick-back');
    await press('a-pick-about-goblet-squat');
    expect(screen.getByTestId('a-pick-confirm').props.accessibilityState.disabled).toBe(true);
    await press('a-pick-confirm');
    expect(onPick).not.toHaveBeenCalled();
  });
});

describe('empty catalogue', () => {
  test('says there is nothing yet', async () => {
    await mount({ exercises: [] });
    expect(within(screen.getByTestId('a-pick-empty')).getByText('No movements are available yet.')).toBeTruthy();
  });

  test('a catalogue that failed to load says why and retries', async () => {
    const onRetryCatalog = jest.fn();
    await mount({ exercises: [], catalogError: 'Couldn’t load movements.', onRetryCatalog });
    expect(screen.getByTestId('a-pick-catalog-error')).toBeTruthy();
    expect(screen.queryByText('No movements are available yet.')).toBeNull();
    await press('a-pick-catalog-error-retry');
    expect(onRetryCatalog).toHaveBeenCalledTimes(1);
  });
});

describe('opening', () => {
  test('every opening starts from the whole list, even after a search, a filter and the About page', async () => {
    const view = await mount();
    await type('push');
    await press('a-pick-filter-demo');
    await press('a-pick-about-push-up');
    await view.again({ visible: false });
    await view.again({ visible: true });
    expect(screen.queryByTestId('a-movement-detail')).toBeNull();
    expect(screen.getByTestId('a-pick-search-input').props.value).toBe('');
    expect(screen.getByTestId('a-pick-filter-all').props.accessibilityState.checked).toBe(true);
    expect(listed()).toHaveLength(5);
  });

  test('a closed picker draws nothing', async () => {
    await mount({ visible: false });
    expect(screen.queryByTestId('a-pick-sheet')).toBeNull();
  });
});
