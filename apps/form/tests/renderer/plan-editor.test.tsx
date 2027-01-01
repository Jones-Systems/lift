// The plan editor: the name and length, reordering by buttons and VoiceOver actions, the Discard changes prompt, swapping a
// movement and the Demo and cues page in the movement sheet, and adding. It renders the real PlanEditScreen against a
// synthetic resources object; nothing here reaches a network, and the drag gesture, the motion and the haptics' feel are
// not judged. The rules behind each save are covered by plan-write.test.cjs.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Modal, Platform } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import type { Cue, CuePreferences, Exercise, Plan, PlanItem } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { PlanEditScreen } from '../../src/features/plans/PlansScreens';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { TextScaleOverride } from '../../src/variants/a/theme';

// Which rows are washed and when: the real Highlight runs, and what it was given is recorded.
const mockWashes: { trigger: unknown; mountedBefore: boolean }[] = [];
jest.mock('../../src/features/shared/motionFeedback', () => {
  const React = require('react') as typeof import('react');
  const actual = jest.requireActual<typeof import('../../src/features/shared/motionFeedback')>('../../src/features/shared/motionFeedback');
  return {
    ...actual,
    Highlight: (props: { trigger: unknown; children?: React.ReactNode }) => {
      const mounted = React.useRef(false);
      mockWashes.push({ trigger: props.trigger, mountedBefore: mounted.current });
      mounted.current = true;
      return React.createElement(actual.Highlight, props as never);
    },
  };
});

const cue = (id: string, text: string): Cue => ({ id, text, required: false });
const exercise = (id: string, name: string, extra: Partial<Exercise> = {}): Exercise => ({
  id, name, loadLabel: 'Barbell', retired: false, provenance: {}, requiredConstraints: [], cues: [], ...extra,
});
const CATALOG = [
  exercise('goblet-squat', 'Goblet squat', { loadLabel: 'Dumbbell' }),
  exercise('bench-press', 'Bench press'),
  exercise('barbell-row', 'Barbell row'),
  exercise('romanian-deadlift', 'Romanian deadlift', { requiredConstraints: [{ id: 'req', text: 'Keep your back flat.', required: true }] }),
];
const item = (id: string, exerciseId: string, targetKg: number, extra: Partial<PlanItem> = {}): PlanItem =>
  ({ id, exerciseId, setTarget: 3, repMin: 8, repMax: 10, targetKg, ...extra });
const plan = (changes: Partial<Plan> = {}): Plan => ({
  id: 'plan-1', revision: 4, name: 'My plan', minutes: 30, archived: false, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
  items: [item('item-1', 'goblet-squat', 20), item('item-2', 'bench-press', 40)], ...changes,
});
const PREFS = (exerciseId: string): CuePreferences => ({
  revision: 1, exerciseId, kept: ['c1'], rejected: [], order: ['c1'], replacementRequested: [], requiredConstraints: [],
  availableCues: [cue('c1', 'Brace before you lift.')],
} as CuePreferences);

const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };
const press = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID, { includeHiddenElements: true })); await flush(); };
const type = async (testID: string, text: string) => { await fireEvent.changeText(screen.getByTestId(testID), text); await flush(); };
/** The plus and minus buttons of a stepper field carry only their label. */
const step = async (label: string) => { await fireEvent.press(screen.getByLabelText(label)); await flush(); };
const field = (testID: string) => screen.getByTestId(testID).props.accessibilityLabel as string;
const present = (testID: string) => screen.queryByTestId(testID, { includeHiddenElements: true }) !== null;

/** The movement names in list order. */
const order = () => screen.queryAllByTestId(/^a-plan-move-\d+$/)
  .map((row) => CATALOG.map((e) => e.name).find((name) => within(row).queryByText(name)) as string);

function setup(options: {
  plan?: Plan | null; loadCues?: (id: string) => Promise<CuePreferences>; fontScale?: number;
  editPlan?: (base: Plan, body: Partial<Plan>) => Promise<Plan>;
} = {}) {
  const calls = { edit: [] as unknown[][], create: [] as unknown[][] };
  const resources = {
    api: { captureAuthContext: () => ({ isCurrent: () => true }) },
    editPlan: async (base: Plan, body: Partial<Plan>) => {
      calls.edit.push([base, body]);
      return options.editPlan ? options.editPlan(base, body) : { ...base, ...body, revision: base.revision + 1 };
    },
    createPlan: async (fields: Partial<Plan>, key: string) => { calls.create.push([fields, key]); return { ...plan(), ...fields, id: 'plan-new', revision: 1 }; },
  };
  const handlers = { onBack: jest.fn(), onSaved: jest.fn(), onUnauthenticated: jest.fn() };
  const initial = options.plan === undefined ? plan() : options.plan;
  const view = render(
    <MotionProvider reduceMotion>
      <TextScaleOverride fontScale={options.fontScale ?? 1}>
        <PlanEditScreen resources={resources as unknown as FormResources} plan={initial} exercises={CATALOG} appMode="advanced" loadUnit="kg"
          defaultMinutes={30} loadCues={options.loadCues as never} {...handlers} />
      </TextScaleOverride>
    </MotionProvider>,
  );
  return { view, calls, ...handlers };
}
async function mount(options: Parameters<typeof setup>[0] = {}) {
  const set = setup(options);
  await set.view;
  await flush();
  return set;
}

/** The sheets' own Modals tell the screen when they have finished leaving; the test renderer never does. */
// The jest Modal draws nothing while it is closed, so a closed sheet's callback cannot be reached through the tree. Every
// Modal's latest onDismiss is kept as it renders instead.
const dismissals = new Map<object, (() => void) | undefined>();
function watchModals() {
  dismissals.clear();
  const draw = Modal.prototype.render as (this: unknown) => unknown;
  jest.spyOn(Modal.prototype, 'render').mockImplementation(function (this: { props: { onDismiss?: () => void } }) {
    dismissals.set(this, this.props.onDismiss);
    return draw.call(this) as never;
  });
}
async function dismissed() {
  expect(dismissals.size).toBeGreaterThan(0);
  await act(async () => { [...dismissals.values()].forEach((dismiss) => dismiss?.()); });
  await flush();
}

const consoleCalls: unknown[][] = [];
beforeEach(() => {
  mockWashes.length = 0;
  consoleCalls.length = 0;
  watchModals();
  // The jest build of expo-crypto has no random source; each command and each new movement needs its own key.
  let uuids = 0;
  jest.spyOn(Crypto, 'randomUUID').mockImplementation(() => `uuid-${++uuids}` as ReturnType<typeof Crypto.randomUUID>);
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(() => { expect(consoleCalls).toEqual([]); });

describe('name and length', () => {
  test('shows the plan as saved: its name as the title, its length chosen, and its movements in order', async () => {
    await mount();
    expect(screen.getByTestId('a-plan-name-input').props.value).toBe('My plan');
    expect(screen.getByTestId('a-plan-length-30').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('a-plan-length-45').props.accessibilityState.checked).toBe(false);
    expect(screen.getByTestId('a-plan-length-value').props.children).toBe('30 min');
    expect(order()).toEqual(['Goblet squat', 'Bench press']);
  });

  test('renaming sends only the trimmed name', async () => {
    const { calls, onSaved } = await mount();
    await type('a-plan-name-input', '  Upper body ');
    await press('a-plan-done');
    expect(calls.edit).toHaveLength(1);
    expect(calls.edit[0][1]).toEqual({ name: 'Upper body' });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  test('a length chip and the stepper change the same value, five minutes at a time, and only the length is sent', async () => {
    const { calls } = await mount();
    await press('a-plan-length-45');
    expect(screen.getByTestId('a-plan-length-value').props.children).toBe('45 min');
    expect(screen.getByTestId('a-plan-length-45').props.accessibilityState.checked).toBe(true);
    await press('a-plan-length-inc');
    expect(screen.getByTestId('a-plan-length-value').props.children).toBe('50 min');
    expect(screen.getByTestId('a-plan-length-45').props.accessibilityState.checked).toBe(false);
    await press('a-plan-length-dec');
    await press('a-plan-length-dec');
    expect(screen.getByTestId('a-plan-length-value').props.children).toBe('40 min');
    await press('a-plan-done');
    expect(calls.edit[0][1]).toEqual({ minutes: 40 });
  });

  test('the stepper stops at 5 and at 180 minutes', async () => {
    await mount({ plan: plan({ minutes: 5 }) });
    expect(screen.getByTestId('a-plan-length-dec').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('a-plan-length-inc').props.accessibilityState.disabled).toBe(false);
  });

  test('a stepper at the top is off too', async () => {
    await mount({ plan: plan({ minutes: 180 }) });
    expect(screen.getByTestId('a-plan-length-inc').props.accessibilityState.disabled).toBe(true);
  });

  test('a blank name is refused with a message beside the field and clears when typed over', async () => {
    const { calls } = await mount();
    await type('a-plan-name-input', '   ');
    await press('a-plan-done');
    expect(calls.edit).toHaveLength(0);
    expect(within(screen.getByTestId('a-plan-name-error')).getByText('Give your plan a name.')).toBeTruthy();
    expect(screen.getByTestId('a-plan-name-input').props.accessibilityHint).toBe('Give your plan a name.');
    await type('a-plan-name-input', 'Legs');
    expect(screen.queryByTestId('a-plan-name-error')).toBeNull();
    await press('a-plan-done');
    expect(calls.edit[0][1]).toEqual({ name: 'Legs' });
  });

  test('the name is as long as a plan name can be and no longer', async () => {
    await mount();
    expect(screen.getByTestId('a-plan-name-input').props.maxLength).toBe(100);
  });
});

describe('reordering', () => {
  test('is offered from two movements and starts off', async () => {
    await mount({ plan: plan({ items: [item('item-1', 'goblet-squat', 20)] }) });
    expect(present('a-plan-reorder')).toBe(false);
  });

  test('the up and down buttons move a row, say where it went, and the new order is what Done sends', async () => {
    const { calls } = await mount();
    expect(present('a-plan-move-1-down')).toBe(false);
    await press('a-plan-reorder');
    expect(within(screen.getByTestId('a-plan-reorder')).getByText('Done')).toBeTruthy();
    expect(screen.getByTestId('a-plan-move-1-up').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('a-plan-move-2-down').props.accessibilityState.disabled).toBe(true);
    await press('a-plan-move-1-down');
    expect(order()).toEqual(['Bench press', 'Goblet squat']);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Goblet squat, position 2 of 2');
    expect(Haptics.selectionAsync).toHaveBeenCalled();
    await press('a-plan-reorder');
    expect(present('a-plan-move-1-down')).toBe(false);
    await press('a-plan-done');
    expect((calls.edit[0][1] as { items: PlanItem[] }).items.map((i) => i.id)).toEqual(['item-2', 'item-1']);
    expect(Object.keys(calls.edit[0][1] as object)).toEqual(['items']);
  });

  test('a row cannot be opened for editing while reordering', async () => {
    await mount();
    await press('a-plan-reorder');
    await press('a-plan-move-1');
    expect(present('a-move-sheet')).toBe(false);
  });

  test('VoiceOver can move a row at any time, with the actions that fit its place', async () => {
    const { calls } = await mount();
    const first = screen.getByTestId('a-plan-move-1');
    expect(first.props.accessibilityActions).toEqual([{ name: 'moveDown', label: 'Move down' }]);
    expect(screen.getByTestId('a-plan-move-2').props.accessibilityActions).toEqual([{ name: 'moveUp', label: 'Move up' }]);
    await fireEvent(first, 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
    await flush();
    expect(order()).toEqual(['Bench press', 'Goblet squat']);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Goblet squat, position 2 of 2');
    await fireEvent(screen.getByTestId('a-plan-move-2'), 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } });
    await flush();
    expect(order()).toEqual(['Goblet squat', 'Bench press']);
    expect(calls.edit).toHaveLength(0);
  });

  test('putting the rows back the way they were is no change', async () => {
    const { onBack } = await mount();
    await press('a-plan-reorder');
    await press('a-plan-move-1-down');
    await press('a-plan-move-1-down');
    expect(order()).toEqual(['Goblet squat', 'Bench press']);
    await press('a-back');
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(present('a-plan-discard-sheet')).toBe(false);
  });
});

describe('Discard changes', () => {
  test('Back with nothing changed goes straight back', async () => {
    const { onBack } = await mount();
    await press('a-back');
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(present('a-plan-discard-sheet')).toBe(false);
  });

  test('Back after a change asks first; Keep editing keeps the draft and Discard changes leaves without saving', async () => {
    const { onBack, calls } = await mount();
    await type('a-plan-name-input', 'Upper body');
    await press('a-back');
    expect(onBack).not.toHaveBeenCalled();
    expect(screen.getByText('Discard changes?')).toBeTruthy();
    expect(screen.getByText('Your edits to My plan haven’t been saved.')).toBeTruthy();
    await press('a-plan-discard-keep');
    expect(present('a-plan-discard-sheet')).toBe(false);
    expect(screen.getByTestId('a-plan-name-input').props.value).toBe('Upper body');
    await press('a-back');
    await press('a-plan-discard-confirm');
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(calls.edit).toHaveLength(0);
  });

  test('the sheet can also be closed, which keeps editing', async () => {
    const { onBack } = await mount();
    await press('a-plan-length-45');
    await press('a-back');
    await press('a-plan-discard-close');
    expect(onBack).not.toHaveBeenCalled();
    expect(present('a-plan-discard-sheet')).toBe(false);
  });

  test('a new plan with no movement leaves without asking', async () => {
    const empty = await mount({ plan: null });
    await press('a-pick-close');
    expect(empty.onBack).toHaveBeenCalledTimes(1);
    expect(present('a-plan-discard-sheet')).toBe(false);
  });

  test('a new plan with a movement asks, naming the plan as it is called now', async () => {
    const { onBack } = await mount({ plan: null });
    await press('a-pick-goblet-squat');
    await dismissed();
    await press('a-move-save');
    await press('a-back');
    expect(onBack).not.toHaveBeenCalled();
    expect(screen.getByText('Your edits to New plan haven’t been saved.')).toBeTruthy();
    await press('a-plan-discard-confirm');
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('the movement sheet', () => {
  test('opens for a movement with Demo and cues and Swap movement beside the fields', async () => {
    await mount();
    await press('a-plan-move-1');
    expect(screen.getByTestId('a-move-sheet')).toBeTruthy();
    expect(screen.getByText('Save changes')).toBeTruthy();
    expect(screen.getByText('Demo and cues')).toBeTruthy();
    expect(screen.getByText('Swap movement')).toBeTruthy();
    expect(screen.getByText('Remove from plan')).toBeTruthy();
  });

  test('Demo and cues swaps the sheet body for the demo and cues, and Back returns to the fields with edits kept', async () => {
    const loadCues = jest.fn(async (id: string) => PREFS(id));
    await mount({ loadCues });
    await press('a-plan-move-1');
    await step('Increase Weight, kg');
    expect(field('a-move-weight')).toBe('Weight, kg, 20.5');
    await press('a-move-about');
    expect(screen.getByText('About Goblet squat')).toBeTruthy();
    expect(screen.getByTestId('a-movement-detail')).toBeTruthy();
    expect(screen.getByTestId('a-movement-figure')).toBeTruthy();
    expect(screen.queryByTestId('a-move-save')).toBeNull();
    expect(screen.queryByTestId('a-movement-choose-cues')).toBeNull();
    expect(loadCues).toHaveBeenCalledTimes(1);
    expect(loadCues).toHaveBeenCalledWith('goblet-squat');
    expect(within(screen.getByTestId('a-movement-cues')).getByText('1. Brace before you lift.')).toBeTruthy();
    await press('a-move-about-back');
    expect(screen.queryByTestId('a-movement-detail')).toBeNull();
    expect(field('a-move-weight')).toBe('Weight, kg, 20.5');
    expect(screen.getByTestId('a-move-save')).toBeTruthy();
  });

  test('Save changes puts the edit in the draft and the row says so', async () => {
    const { calls } = await mount();
    await press('a-plan-move-1');
    await step('Increase Sets');
    await press('a-move-save');
    expect(within(screen.getByTestId('a-plan-move-1')).getByText(/4 sets/)).toBeTruthy();
    await press('a-plan-done');
    expect((calls.edit[0][1] as { items: PlanItem[] }).items[0].setTarget).toBe(4);
  });

  test('removing every movement says why the plan cannot be saved and turns Done off', async () => {
    await mount({ plan: plan({ items: [item('item-1', 'goblet-squat', 20)] }) });
    expect(present('a-plan-needs-movement')).toBe(false);
    await press('a-plan-move-1');
    await press('a-move-remove');
    expect(screen.getByTestId('a-plan-needs-movement').props.children).toBe('Add at least one movement to save this plan.');
    expect(screen.getByTestId('a-plan-done').props.accessibilityState.disabled).toBe(true);
  });
});

describe('swapping a movement', () => {
  async function toReplacement(replacement = 'barbell-row') {
    await press('a-plan-move-1');
    await press('a-move-swap');
    expect(present('a-move-sheet')).toBe(false);
    // On iOS the picker opens only once the movement sheet has finished leaving.
    expect(present('a-pick-sheet')).toBe(false);
    await dismissed();
    expect(screen.getByText('Swap Goblet squat')).toBeTruthy();
    await press(`a-pick-${replacement}`);
    expect(present('a-pick-sheet')).toBe(false);
    expect(present('a-move-sheet')).toBe(false);
    await dismissed();
  }

  test('asks for a replacement with the current movement marked, then confirms it in the movement sheet', async () => {
    await mount();
    await press('a-plan-move-1');
    await press('a-move-swap');
    await dismissed();
    expect(screen.getByTestId('a-pick-goblet-squat').props.accessibilityLabel).toMatch(/Current$/);
    expect(screen.getByTestId('a-pick-goblet-squat').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('a-pick-bench-press').props.accessibilityLabel).toMatch(/In this plan/);
    await press('a-pick-barbell-row');
    await dismissed();
    expect(screen.getByTestId('a-move-sheet')).toBeTruthy();
    expect(screen.getByText('Barbell row')).toBeTruthy();
    expect(screen.getByText('Swap in')).toBeTruthy();
    expect(screen.queryByTestId('a-move-swap')).toBeNull();
    expect(screen.queryByTestId('a-move-remove')).toBeNull();
    expect(field('a-move-sets')).toBe('Sets, 3');
    // 20 kg was for the goblet squat; it says nothing about a row.
    expect(field('a-move-weight')).toBe('Weight, kg, 0');
    expect(order()).toEqual(['Goblet squat', 'Bench press']);
  });

  test('Swap in replaces the movement where it was and Done sends the new list', async () => {
    const { calls } = await mount();
    await toReplacement();
    await step('Increase Sets');
    await press('a-move-save');
    expect(order()).toEqual(['Barbell row', 'Bench press']);
    expect(within(screen.getByTestId('a-plan-move-1')).getByText(/4 sets/)).toBeTruthy();
    await press('a-plan-done');
    const sent = (calls.edit[0][1] as { items: PlanItem[] }).items;
    expect(sent.map((i) => i.exerciseId)).toEqual(['barbell-row', 'bench-press']);
    expect(sent[0].id).toMatch(/^item-uuid-\d+$/);
    expect(sent[0].setTarget).toBe(4);
    expect(sent[1]).toEqual(plan().items[1]);
  });

  test('closing the sheet after choosing a replacement cancels the swap and leaves the plan as it was', async () => {
    const { onBack } = await mount();
    await toReplacement();
    await press('a-move-close');
    expect(order()).toEqual(['Goblet squat', 'Bench press']);
    await press('a-back');
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(present('a-plan-discard-sheet')).toBe(false);
  });

  test('closing the picker leaves the movement as it was', async () => {
    const { onBack } = await mount();
    await press('a-plan-move-1');
    await press('a-move-swap');
    await dismissed();
    await press('a-pick-close');
    expect(present('a-pick-sheet')).toBe(false);
    expect(order()).toEqual(['Goblet squat', 'Bench press']);
    await press('a-back');
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  test('on Android the next sheet opens at once', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await mount();
    await press('a-plan-move-1');
    await press('a-move-swap');
    expect(screen.getByText('Swap Goblet squat')).toBeTruthy();
    await press('a-pick-barbell-row');
    expect(screen.getByText('Swap in')).toBeTruthy();
  });
});

describe('adding a movement', () => {
  test('opens the picker, then the movement sheet with the usual starting sets, and Add to plan puts it last', async () => {
    const { calls } = await mount();
    await press('a-plan-add');
    expect(within(screen.getByTestId('a-pick-sheet')).getByText('Add a movement')).toBeTruthy();
    await press('a-pick-barbell-row');
    expect(present('a-move-sheet')).toBe(false);
    await dismissed();
    expect(screen.getByText('Add to plan')).toBeTruthy();
    expect(screen.queryByTestId('a-move-swap')).toBeNull();
    expect(screen.queryByTestId('a-move-remove')).toBeNull();
    expect(field('a-move-sets')).toBe('Sets, 3');
    await press('a-move-save');
    expect(order()).toEqual(['Goblet squat', 'Bench press', 'Barbell row']);
    await press('a-plan-done');
    const sent = (calls.edit[0][1] as { items: PlanItem[] }).items;
    expect(sent).toHaveLength(3);
    expect(sent[2]).toMatchObject({ exerciseId: 'barbell-row', setTarget: 3, repMin: 8, repMax: 10, targetKg: 0 });
  });

  test('tapping a row twice quickly adds one movement', async () => {
    await mount();
    await press('a-plan-add');
    const row = screen.getByTestId('a-pick-barbell-row');
    await fireEvent.press(row);
    await fireEvent.press(row);
    await flush();
    await dismissed();
    await press('a-move-save');
    expect(order()).toEqual(['Goblet squat', 'Bench press', 'Barbell row']);
  });

  test('a movement already in the plan can be added again, and is marked', async () => {
    await mount();
    await press('a-plan-add');
    expect(screen.getByTestId('a-pick-bench-press').props.accessibilityLabel).toMatch(/In this plan/);
    expect(screen.getByTestId('a-pick-bench-press').props.accessibilityState.disabled).toBe(false);
  });

  test('a new plan opens on the picker, creates with its name, length and movements, and names the new plan', async () => {
    const { calls, onSaved } = await mount({ plan: null });
    expect(within(screen.getByTestId('a-pick-sheet')).getByText('Add a movement')).toBeTruthy();
    expect(screen.getByTestId('a-plan-name-input').props.value).toBe('New plan');
    expect(screen.getByTestId('a-plan-length-30').props.accessibilityState.checked).toBe(true);
    await press('a-pick-goblet-squat');
    await dismissed();
    await press('a-move-save');
    expect(present('a-plan-needs-movement')).toBe(false);
    await type('a-plan-name-input', ' Push day ');
    await press('a-plan-length-45');
    await press('a-plan-done');
    expect(calls.create).toHaveLength(1);
    expect(calls.create[0][0]).toMatchObject({ name: 'Push day', minutes: 45 });
    expect((calls.create[0][0] as { items: PlanItem[] }).items.map((i) => i.exerciseId)).toEqual(['goblet-squat']);
    expect(calls.create[0][1]).toMatch(/^uuid-\d+$/);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  test('a new plan with no movement says why it cannot be saved', async () => {
    await mount({ plan: null });
    await press('a-pick-close');
    expect(screen.getByTestId('a-plan-done').props.accessibilityState.disabled).toBe(true);
  });
});

describe('what a committed movement does', () => {
  test('a movement saved from the sheet is washed once, after it is in the list; nothing washes before then or for a reorder', async () => {
    await mount();
    expect(mockWashes.filter((wash) => wash.trigger !== 0)).toEqual([]);
    await press('a-plan-reorder');
    await press('a-plan-move-1-down');
    expect(mockWashes.filter((wash) => wash.trigger !== 0)).toEqual([]);
    await press('a-plan-reorder');
    await press('a-plan-move-1');
    await step('Increase Sets');
    await press('a-move-save');
    const washes = mockWashes.filter((wash) => wash.trigger !== 0);
    expect(washes.length).toBeGreaterThan(0);
    expect(washes.every((wash) => wash.trigger === 1 && wash.mountedBefore)).toBe(true);
  });
});

describe('while a save is in flight', () => {
  test('the name, length, reorder, add and row controls are locked, and late taps change nothing', async () => {
    let release: (value: Plan) => void = () => undefined;
    const { calls, onSaved } = await mount({ editPlan: () => new Promise<Plan>((resolve) => { release = resolve; }) });
    await type('a-plan-name-input', 'Upper body');
    await press('a-plan-done');
    expect(calls.edit).toHaveLength(1);
    expect(screen.getByTestId('a-plan-name-input').props.editable).toBe(false);
    await press('a-plan-length-45');
    expect(screen.getByTestId('a-plan-length-value').props.children).toBe('30 min');
    expect(screen.getByTestId('a-plan-length-inc').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('a-plan-reorder').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('a-plan-add').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('a-plan-move-1').props.accessibilityState.disabled).toBe(true);
    await press('a-plan-done');
    expect(calls.edit).toHaveLength(1);
    await act(async () => { release(plan({ revision: 5, name: 'Upper body' })); });
    await flush();
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
});
