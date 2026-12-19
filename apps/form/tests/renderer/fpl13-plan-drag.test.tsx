// FPL-13: dragging a movement in the plan editor. Rows are measured as they lay out and a drag is compared with the
// real size of the rows it passes, so a wrapped name or large text never throws the drop position off. The drag is
// driven through the real gesture handler events; the haptics are recorded, not felt. The landing spring is held by
// this file's Reanimated mock until the test lets it finish, so a full-motion landing and a Reduce Motion landing can
// be told apart. Synthetic plans only; nothing reaches a network.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, DeviceEventEmitter, StyleSheet } from 'react-native';
import { State } from 'react-native-gesture-handler';
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import type { Exercise, Plan, PlanItem } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { PlanEditScreen } from '../../src/features/plans/PlansScreens';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { TextScaleOverride } from '../../src/variants/a/theme';

/**
 * Two changes to the shared Reanimated mock. Shared values persist across renders, as they do in Reanimated (the shared
 * mock makes a new one on every render, which a drag that spans renders cannot survive). Landing springs wait here
 * until a test finishes them; every other spring completes at once, as in the shared mock.
 */
const mockLandings: (() => void)[] = [];
jest.mock('react-native-reanimated', () => {
  const actual = require('react-native-reanimated/mock') as Record<string, unknown>;
  const { useRef } = require('react') as typeof import('react');
  return {
    ...actual,
    useSharedValue: <T,>(init: T) => {
      const held = useRef<{ value: T; get: () => T; set: (next: T) => void } | null>(null);
      if (!held.current) {
        const box = { value: init, get: () => box.value, set: (next: T) => { box.value = next; } };
        held.current = box;
      }
      return held.current;
    },
    withSpring: jest.fn((toValue: unknown, _config?: unknown, callback?: (finished: boolean) => void) => {
      if (callback) mockLandings.push(() => callback(true));
      return toValue;
    }),
  };
});
const springs = () => (jest.requireMock('react-native-reanimated') as { withSpring: jest.Mock }).withSpring;

const exercise = (id: string, name: string): Exercise => ({
  id, name, loadLabel: 'Barbell', retired: false, provenance: {}, requiredConstraints: [], cues: [],
});
const CATALOG = [
  exercise('goblet-squat', 'Goblet squat'), exercise('bench-press', 'Bench press'),
  exercise('barbell-row', 'Barbell row'), exercise('romanian-deadlift', 'Romanian deadlift'),
];
const NAMES = CATALOG.map((entry) => entry.name);
const item = (id: string, exerciseId: string): PlanItem => ({ id, exerciseId, setTarget: 3, repMin: 8, repMax: 10, targetKg: 20 });
const PLAN: Plan = {
  id: 'plan-1', revision: 4, name: 'My plan', minutes: 30, archived: false, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
  items: [item('a', 'goblet-squat'), item('b', 'bench-press'), item('c', 'barbell-row'), item('d', 'romanian-deadlift')],
};

const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };
const press = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
const order = () => screen.queryAllByTestId(/^a-plan-move-\d+$/)
  .map((row) => NAMES.find((name) => within(row).queryByText(name)) as string);

async function mount({ reduceMotion = true, fontScale = 1 }: { reduceMotion?: boolean; fontScale?: number } = {}) {
  const edits: Partial<Plan>[] = [];
  const resources = {
    api: { captureAuthContext: () => ({ isCurrent: () => true }) },
    editPlan: async (base: Plan, body: Partial<Plan>) => { edits.push(body); return { ...base, ...body, revision: base.revision + 1 }; },
    createPlan: async () => PLAN,
  };
  const onBack = jest.fn();
  await render(
    <MotionProvider reduceMotion={reduceMotion}>
      <TextScaleOverride fontScale={fontScale}>
        <PlanEditScreen resources={resources as unknown as FormResources} plan={PLAN} exercises={CATALOG} appMode="advanced" loadUnit="kg"
          defaultMinutes={30} onBack={onBack} onSaved={jest.fn()} onUnauthenticated={jest.fn()} />
      </TextScaleOverride>
    </MotionProvider>,
  );
  await flush();
  await press('a-plan-reorder');
  return { edits, onBack };
}

/** Lays the rows out top to bottom with these heights, as the native layout would report them. */
async function layout(heights: number[]) {
  let y = 0;
  for (const [i, height] of heights.entries()) {
    await fireEvent(screen.getByTestId(`a-plan-move-${i + 1}-slot`), 'layout', { nativeEvent: { layout: { x: 0, y, width: 354, height } } });
    y += height;
  }
  await flush();
}

// The gesture handler's own event stream: begin and activate (the long press has been met), move, then end.
const pointer = { numberOfPointers: 1, x: 0, y: 0, absoluteX: 0, absoluteY: 0, translationX: 0, velocityX: 0, velocityY: 0 };
const tagOf = (row: number) => (getByGestureTestId(`a-plan-move-${row}-drag`) as unknown as { handlerTag: number }).handlerTag;
async function lift(row: number) {
  const handlerTag = tagOf(row);
  await act(async () => {
    DeviceEventEmitter.emit('onGestureHandlerStateChange', { ...pointer, handlerTag, translationY: 0, state: State.BEGAN, oldState: State.UNDETERMINED });
    DeviceEventEmitter.emit('onGestureHandlerStateChange', { ...pointer, handlerTag, translationY: 0, state: State.ACTIVE, oldState: State.BEGAN });
  });
  return handlerTag;
}
async function travel(handlerTag: number, ...ys: number[]) {
  await act(async () => {
    for (const translationY of ys) DeviceEventEmitter.emit('onGestureHandlerEvent', { ...pointer, handlerTag, translationY, state: State.ACTIVE });
  });
}
async function release(handlerTag: number, translationY: number, state: State = State.END) {
  await act(async () => {
    DeviceEventEmitter.emit('onGestureHandlerStateChange', { ...pointer, handlerTag, translationY, state, oldState: State.ACTIVE });
  });
  await flush();
}
async function drag(row: number, ...ys: number[]) {
  const handlerTag = await lift(row);
  await travel(handlerTag, ...ys);
  await release(handlerTag, ys[ys.length - 1] ?? 0);
}
async function land() {
  await act(async () => { mockLandings.splice(0).forEach((finish) => finish()); });
  await flush();
}

const style = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style) as Record<string, unknown>;
const scaleOf = (testID: string) => (style(testID).transform as Record<string, number>[]).find((part) => 'scale' in part)?.scale;

const consoleCalls: unknown[][] = [];
beforeEach(() => {
  mockLandings.length = 0;
  consoleCalls.length = 0;
  springs().mockClear();
  let uuids = 0;
  jest.spyOn(Crypto, 'randomUUID').mockImplementation(() => `uuid-${++uuids}` as ReturnType<typeof Crypto.randomUUID>);
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(() => { expect(consoleCalls).toEqual([]); });

describe('the drop position follows the rows’ measured sizes', () => {
  test('a tall wrapped row is passed by its real height, not by the shortest row height', async () => {
    const { edits } = await mount();
    // Bench press wraps to a 140 pt row. 130 pt of travel is two short rows, but it only clears Bench press's middle.
    await layout([64, 140, 64, 64]);
    await drag(1, 40, 90, 130);
    expect(order()).toEqual(['Bench press', 'Goblet squat', 'Barbell row', 'Romanian deadlift']);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Goblet squat, position 2 of 4');
    await press('a-plan-reorder');
    await press('a-plan-done');
    expect(edits[0].items?.map((entry) => entry.id)).toEqual(['b', 'a', 'c', 'd']);
  });

  test('dragging up past large-text rows waits for the top edge to cross each row’s middle', async () => {
    await mount({ fontScale: 2 });
    await layout([120, 120, 64, 64]);
    // 100 pt up clears Barbell row's middle but not Bench press's; dividing by 64 would have said two places.
    await drag(4, -30, -100);
    expect(order()).toEqual(['Goblet squat', 'Bench press', 'Romanian deadlift', 'Barbell row']);
  });

  test('before the rows are measured the drop falls back to the row height', async () => {
    await mount();
    await drag(1, 50, 100);
    expect(order()).toEqual(['Bench press', 'Barbell row', 'Goblet squat', 'Romanian deadlift']);
  });

  test('a drag past the end of the list is held at the last position', async () => {
    await mount();
    await layout([64, 64, 64, 64]);
    await drag(2, 400, 5000);
    expect(order()).toEqual(['Goblet squat', 'Barbell row', 'Romanian deadlift', 'Bench press']);
  });

  test('a cancelled drag puts the row back, so Back leaves without asking', async () => {
    const { onBack } = await mount();
    await layout([64, 64, 64, 64]);
    const handlerTag = await lift(1);
    await travel(handlerTag, 100, 160);
    await release(handlerTag, 160, State.CANCELLED);
    expect(order()).toEqual(['Goblet squat', 'Bench press', 'Barbell row', 'Romanian deadlift']);
    await press('a-back');
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('the drag can be felt', () => {
  test('one medium tap on lift, one tick per new position, one light tap on the drop, and nothing else', async () => {
    await mount();
    await layout([64, 140, 64, 64]);
    const selection = jest.mocked(Haptics.selectionAsync);
    selection.mockClear();
    jest.mocked(Haptics.impactAsync).mockClear();
    const handlerTag = await lift(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Medium);
    // 80 reaches position 2, 130 stays there, 200 reaches position 3, 150 comes back to 2: three new positions.
    await travel(handlerTag, 40, 80, 130, 200, 150);
    expect(selection).toHaveBeenCalledTimes(3);
    await release(handlerTag, 150);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Light);
    expect(selection).toHaveBeenCalledTimes(3);
    expect(order()).toEqual(['Bench press', 'Goblet squat', 'Barbell row', 'Romanian deadlift']);
  });
});

describe('lift and landing', () => {
  test('with full motion the lifted row is raised and slightly larger, and the new order arrives once it has landed', async () => {
    await mount({ reduceMotion: false });
    await layout([64, 64, 64, 64]);
    expect(style('a-plan-move-1-card').boxShadow).toBeUndefined();
    expect(screen.getByTestId('a-plan-move-1-slot').props.layout).toBeDefined();
    const handlerTag = await lift(1);
    expect(style('a-plan-move-1-card').boxShadow).toEqual(expect.any(String));
    expect(scaleOf('a-plan-move-1-carry')).toBeGreaterThan(1);
    // While a row is held no row runs its layout spring, so the dropped order lands exactly where the drag left it.
    expect(screen.getByTestId('a-plan-move-1-slot').props.layout).toBeUndefined();
    await travel(handlerTag, 70);
    await release(handlerTag, 70);
    expect(mockLandings).toHaveLength(1);
    expect(order()).toEqual(['Goblet squat', 'Bench press', 'Barbell row', 'Romanian deadlift']);
    await land();
    expect(order()).toEqual(['Bench press', 'Goblet squat', 'Barbell row', 'Romanian deadlift']);
    expect(style('a-plan-move-2-card').boxShadow).toBeUndefined();
    expect(scaleOf('a-plan-move-2-carry')).toBe(1);
    expect(screen.getByTestId('a-plan-move-2-slot').props.layout).toBeDefined();
  });

  test('under Reduce Motion the row is raised without growing, lands at once with no spring, and rows never spring', async () => {
    await mount({ reduceMotion: true });
    await layout([64, 64, 64, 64]);
    expect(screen.getByTestId('a-plan-move-1-slot').props.layout).toBeUndefined();
    springs().mockClear();
    const handlerTag = await lift(1);
    expect(style('a-plan-move-1-card').boxShadow).toEqual(expect.any(String));
    expect(scaleOf('a-plan-move-1-carry')).toBe(1);
    await travel(handlerTag, 70);
    await release(handlerTag, 70);
    expect(springs()).not.toHaveBeenCalled();
    expect(mockLandings).toHaveLength(0);
    expect(order()).toEqual(['Bench press', 'Goblet squat', 'Barbell row', 'Romanian deadlift']);
    expect(style('a-plan-move-2-card').boxShadow).toBeUndefined();
  });
});

describe('buttons stay first-class', () => {
  test('every row offers labelled Move up, Move down and Remove buttons, and the grip is left to touch', async () => {
    await mount({ fontScale: 2 });
    expect(screen.getByTestId('a-plan-move-1-up').props.accessibilityLabel).toBe('Move up');
    expect(screen.getByTestId('a-plan-move-1-down').props.accessibilityLabel).toBe('Move down');
    expect(screen.getByTestId('a-plan-move-1-remove').props.accessibilityLabel).toBe('Remove Goblet squat');
    expect(screen.getByTestId('a-plan-move-4-down').props.accessibilityState.disabled).toBe(true);
    expect(screen.queryByLabelText('Reorder')).toBeNull();
    await press('a-plan-move-3-up');
    expect(order()).toEqual(['Goblet squat', 'Barbell row', 'Bench press', 'Romanian deadlift']);
    expect(Haptics.selectionAsync).toHaveBeenCalled();
  });
});
