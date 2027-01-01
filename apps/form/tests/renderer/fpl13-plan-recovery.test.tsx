// FPL-13: recovering in the plan editor. A removed movement can be put back with one Undo; the discard prompt lists
// what would be lost; a save that meets a newer version keeps the edits and offers the latest version instead; and a
// movement catalogue that failed to load says so with a retry. Renders the real PlanEditScreen against a synthetic
// resources object; nothing reaches a network. The write rules themselves are covered by plan-write.test.cjs.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { ApiError } from '../../src/api/client';
import type { Exercise, Plan, PlanItem } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { PlanEditScreen } from '../../src/features/plans/PlansScreens';
import { MotionProvider } from '../../src/features/shared/motionProvider';

const exercise = (id: string, name: string): Exercise => ({
  id, name, loadLabel: 'Barbell', retired: false, provenance: {}, requiredConstraints: [], cues: [],
});
const CATALOG = [exercise('goblet-squat', 'Goblet squat'), exercise('bench-press', 'Bench press'), exercise('barbell-row', 'Barbell row')];
const NAMES = CATALOG.map((entry) => entry.name);
const item = (id: string, exerciseId: string, extra: Partial<PlanItem> = {}): PlanItem =>
  ({ id, exerciseId, setTarget: 3, repMin: 8, repMax: 10, targetKg: 20, ...extra });
const plan = (changes: Partial<Plan> = {}): Plan => ({
  id: 'plan-1', revision: 4, name: 'My plan', minutes: 30, archived: false, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
  items: [item('a', 'goblet-squat'), item('b', 'bench-press'), item('c', 'barbell-row')], ...changes,
});

const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };
const press = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID, { includeHiddenElements: true })); await flush(); };
const present = (testID: string) => screen.queryByTestId(testID, { includeHiddenElements: true }) !== null;
const order = () => screen.queryAllByTestId(/^a-plan-move-\d+$/)
  .map((row) => NAMES.find((name) => within(row).queryByText(name)) as string);

async function mount(options: {
  editPlan?: (base: Plan, body: Partial<Plan>) => Promise<Plan>; latest?: Plan; catalogError?: string; onRetryCatalog?: () => void;
} = {}) {
  const edits: [Plan, Partial<Plan>][] = [];
  const resources = {
    api: { captureAuthContext: () => ({ isCurrent: () => true }) },
    editPlan: async (base: Plan, body: Partial<Plan>) => {
      edits.push([base, body]);
      return options.editPlan ? options.editPlan(base, body) : { ...base, ...body, revision: base.revision + 1 };
    },
    createPlan: async () => plan(),
    // The readback a stale save makes: the plan as another device left it.
    sourceTraining: async () => ({ plans: async () => ({ items: [options.latest ?? plan({ revision: 8 })] }) }),
  };
  const handlers = { onBack: jest.fn(), onSaved: jest.fn(), onUnauthenticated: jest.fn() };
  await render(
    <MotionProvider reduceMotion>
      <PlanEditScreen resources={resources as unknown as FormResources} plan={plan()} exercises={CATALOG} appMode="advanced" loadUnit="kg"
        defaultMinutes={30} catalogError={options.catalogError} onRetryCatalog={options.onRetryCatalog} {...handlers} />
    </MotionProvider>,
  );
  await flush();
  return { edits, ...handlers };
}

const consoleCalls: unknown[][] = [];
beforeEach(() => {
  consoleCalls.length = 0;
  let uuids = 0;
  jest.spyOn(Crypto, 'randomUUID').mockImplementation(() => `uuid-${++uuids}` as ReturnType<typeof Crypto.randomUUID>);
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(() => { expect(consoleCalls).toEqual([]); });

describe('removing a movement', () => {
  test('Remove on a reordering row takes it out, says so, and Undo puts it back where it was', async () => {
    const { onBack, edits } = await mount();
    await press('a-plan-reorder');
    await press('a-plan-move-2-remove');
    expect(order()).toEqual(['Goblet squat', 'Barbell row']);
    expect(within(screen.getByTestId('a-plan-removed')).getByText('Removed Bench press.')).toBeTruthy();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Removed Bench press.');
    await press('a-plan-undo');
    expect(order()).toEqual(['Goblet squat', 'Bench press', 'Barbell row']);
    expect(present('a-plan-removed')).toBe(false);
    await press('a-plan-reorder');
    await press('a-back');
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(edits).toHaveLength(0);
  });

  test('Remove from plan in the movement sheet offers the same Undo, and a kept removal is what Done sends', async () => {
    const { edits } = await mount();
    await press('a-plan-move-1');
    await press('a-move-remove');
    expect(order()).toEqual(['Bench press', 'Barbell row']);
    expect(within(screen.getByTestId('a-plan-removed')).getByText('Removed Goblet squat.')).toBeTruthy();
    await press('a-plan-done');
    expect(edits[0][1].items?.map((entry) => entry.id)).toEqual(['b', 'c']);
  });
});

describe('the discard prompt', () => {
  test('lists what would be lost: the new name, edited movements and a new order', async () => {
    await mount();
    await fireEvent.changeText(screen.getByTestId('a-plan-name-input'), 'Upper body');
    await press('a-plan-reorder');
    await press('a-plan-move-1-down');
    await press('a-plan-reorder');
    await press('a-plan-move-1');
    await fireEvent.press(screen.getByLabelText('Increase Sets'));
    await press('a-move-save');
    await press('a-back');
    const lines = within(screen.getByTestId('a-plan-discard-changes'));
    expect(lines.getByText('Name changed to “Upper body”')).toBeTruthy();
    expect(lines.getByText('1 movement edited')).toBeTruthy();
    expect(lines.getByText('Order changed')).toBeTruthy();
    expect(lines.queryByText(/added|removed|Length/)).toBeNull();
    expect(screen.getByText('Your edits to My plan haven’t been saved.')).toBeTruthy();
  });
});

describe('a save that meets a newer version', () => {
  const stale = async () => { throw new ApiError(409, 'stale_revision', 'Changed elsewhere'); };

  test('keeps the edits, says Done saves them on top, and Keep my edits changes nothing', async () => {
    const { edits } = await mount({ editPlan: stale, latest: plan({ revision: 8, name: 'Remote plan', minutes: 45 }) });
    await fireEvent.changeText(screen.getByTestId('a-plan-name-input'), 'Upper body');
    await press('a-plan-done');
    expect(edits).toHaveLength(1);
    expect(screen.getByText(/This plan changed on another device\. Your edits are still here/)).toBeTruthy();
    expect(screen.getByTestId('a-plan-name-input').props.value).toBe('Upper body');
    await press('a-plan-use-latest');
    expect(screen.getByText('Use the latest version?')).toBeTruthy();
    expect(screen.getByText('Your edits to My plan will be replaced by the version saved on another device.')).toBeTruthy();
    expect(within(screen.getByTestId('a-plan-discard-changes')).getByText('Name changed to “Upper body”')).toBeTruthy();
    await press('a-plan-discard-keep');
    expect(present('a-plan-discard-sheet')).toBe(false);
    expect(screen.getByTestId('a-plan-name-input').props.value).toBe('Upper body');
  });

  test('Use latest version replaces the draft with the version saved elsewhere, and leaving then asks nothing', async () => {
    const { onBack } = await mount({ editPlan: stale, latest: plan({ revision: 8, name: 'Remote plan', minutes: 45 }) });
    await fireEvent.changeText(screen.getByTestId('a-plan-name-input'), 'Upper body');
    await press('a-plan-done');
    await press('a-plan-use-latest');
    await press('a-plan-discard-confirm');
    expect(screen.getByTestId('a-plan-name-input').props.value).toBe('Remote plan');
    expect(screen.getByTestId('a-plan-length-value').props.children).toBe('45 min');
    expect(present('a-plan-use-latest')).toBe(false);
    await press('a-back');
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('the movement catalogue', () => {
  test('a catalogue that failed to load is named in the editor with a retry', async () => {
    const onRetryCatalog = jest.fn();
    await mount({ catalogError: 'Movements could not load.', onRetryCatalog });
    expect(within(screen.getByTestId('a-plan-catalog')).getByText(/Movement details couldn’t load/)).toBeTruthy();
    await press('a-plan-catalog-retry');
    expect(onRetryCatalog).toHaveBeenCalledTimes(1);
  });

  test('without a way to retry, the notice still explains and offers no button', async () => {
    await mount({ catalogError: 'Movements could not load.' });
    expect(present('a-plan-catalog')).toBe(true);
    expect(present('a-plan-catalog-retry')).toBe(false);
  });
});
