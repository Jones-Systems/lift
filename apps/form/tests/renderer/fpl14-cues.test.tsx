// FPL-14: the Cues screen reorders by each row's measured slot (so a wrapped or large-text cue lands where it is dropped),
// offers visible arrows and Remove next to the drag and swipe, stars the cue a workout shows first, and settles at once
// under Reduce Motion. Gestures are driven through the gesture handler's test events and layouts are synthetic; the
// frames, the feel of the haptics and gesture conflicts with the page's scroll are not judged here.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import * as Haptics from 'expo-haptics';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import type { AppMode, Cue, CuePreferences } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { CuesScreen } from '../../src/features/cues/CuesScreen';
import { dropIndex, moveItem, shiftFor } from '../../src/features/cues/reorder';
import { L } from '../../src/features/shared/tokens';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { TextScaleOverride } from '../../src/variants/a/theme';

jest.mock('react-native-reanimated', () => {
  const mock = jest.requireActual<Record<string, unknown>>('react-native-reanimated/mock');
  const wrap = (name: string) => {
    const real = mock[name] as (...args: unknown[]) => unknown;
    return jest.fn((...args: unknown[]) => real(...args));
  };
  return { ...mock, withSpring: wrap('withSpring'), withTiming: wrap('withTiming'), cancelAnimation: wrap('cancelAnimation') };
});
const reanimated = jest.requireMock<{ withSpring: jest.Mock; withTiming: jest.Mock; cancelAnimation: jest.Mock }>('react-native-reanimated');

const cue = (id: string, text: string): Cue => ({ id, text, required: false });
const PREFS: CuePreferences = {
  revision: 1, exerciseId: 'goblet-squat', kept: ['c1', 'c2', 'c3'], rejected: [], order: ['c1', 'c2', 'c3'],
  replacementRequested: [], requiredConstraints: [{ id: 'req', text: 'Use a range you control.', required: true }],
  availableCues: [cue('c1', 'Brace before you lift.'), cue('c2', 'Push the floor away.'), cue('c3', 'Breathe out at the top.')],
} as CuePreferences;

const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };
type Host = NonNullable<typeof screen.root>;
// fireEvent is itself an awaited act in this renderer: await each one, never nest them in another act.
const layout = async (node: Host, box: { y: number; height: number }) => {
  await fireEvent(node, 'layout', { nativeEvent: { layout: { x: 0, width: 354, ...box } } });
};
/** Cue ids in the order "Your cues" shows them. */
const order = () => screen.getAllByTestId(/^a-cue-slot-/).map((node) => String(node.props.testID).replace('a-cue-slot-', ''));
const notForMe = () => screen.queryAllByTestId('a-cue-restore').length;
/** The star badge is decorative (the row's label says it), so it is hidden from assistive tech. */
const HIDDEN = { includeHiddenElements: true } as const;

async function mount({ reduceMotion = false, appMode = 'advanced' as AppMode } = {}) {
  const resources = { cues: async () => PREFS, saveCues: jest.fn() } as unknown as FormResources;
  await render(
    <MotionProvider reduceMotion={reduceMotion}>
      <TextScaleOverride fontScale={1}>
        <CuesScreen resources={resources} exerciseId="goblet-squat" exerciseName="Goblet squat" backLabel="Back" appMode={appMode}
          onBack={() => undefined} onUnauthenticated={() => undefined} />
      </TextScaleOverride>
    </MotionProvider>,
  );
  await flush();
}
/** The middle cue wraps: three slots of 64, 160 and 64 points, as a long cue or large text lays them out. */
async function measureSlots() {
  await layout(screen.getByTestId('a-cue-slot-c1'), { y: 0, height: 64 });
  await layout(screen.getByTestId('a-cue-slot-c2'), { y: 64, height: 160 });
  await layout(screen.getByTestId('a-cue-slot-c3'), { y: 224, height: 64 });
}
async function drag(id: string, translationY: number) {
  await act(async () => {
    fireGestureHandler(getByGestureTestId(`a-cue-drag-${id}`), [
      { translationY: 0, translationX: 0 }, { translationY: translationY / 2, translationX: 0 }, { translationY, translationX: 0 },
    ]);
  });
  await flush();
}
async function swipe(id: string, translationX: number, velocityX = 0) {
  await act(async () => {
    fireGestureHandler(getByGestureTestId(`a-cue-swipe-${id}`), [
      { translationX: 0, translationY: 0, velocityX: 0 }, { translationX, translationY: 0, velocityX },
    ]);
  });
  await flush();
}

const consoleCalls: unknown[][] = [];
let selection: jest.SpiedFunction<typeof Haptics.selectionAsync>;
let impact: jest.SpiedFunction<typeof Haptics.impactAsync>;
beforeEach(() => {
  consoleCalls.length = 0;
  reanimated.withSpring.mockClear();
  reanimated.withTiming.mockClear();
  reanimated.cancelAnimation.mockClear();
  selection = jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
  impact = jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(undefined);
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
});
afterEach(() => { expect(consoleCalls).toEqual([]); });

describe('reorder geometry', () => {
  const slots = [{ y: 0, height: 64 }, { y: 64, height: 160 }, { y: 224, height: 64 }];

  test('a drop lands past the last slot whose middle the dragged row has crossed', () => {
    // The first row's centre (32) moved 130 is at 162: past the tall row's middle (144), short of the last's (256).
    expect(dropIndex(slots, 0, 130)).toBe(1);
    expect(dropIndex(slots, 0, 111)).toBe(0);
    expect(dropIndex(slots, 0, 240)).toBe(2);
    expect(dropIndex(slots, 2, -150)).toBe(1);
    expect(dropIndex(slots, 2, -230)).toBe(0);
    // A fixed row height would have counted two rows for 130 points.
    expect(Math.round(130 / L.cue.minHeight)).toBe(2);
  });

  test('unmeasured or nonsense input stays put', () => {
    expect(dropIndex([], 0, 400)).toBe(0);
    expect(dropIndex(slots, 1, Number.NaN)).toBe(1);
  });

  test('the rows between open a gap the dragged row\'s height', () => {
    expect([0, 1, 2].map((i) => shiftFor(i, 0, 2, 64))).toEqual([0, -64, -64]);
    expect([0, 1, 2].map((i) => shiftFor(i, 2, 0, 64))).toEqual([64, 64, 0]);
    expect([0, 1, 2].map((i) => shiftFor(i, -1, -1, 64))).toEqual([0, 0, 0]);
  });

  test('moving an item clamps and keeps the list when nothing moves', () => {
    const list = ['a', 'b', 'c'];
    expect(moveItem(list, 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(list, 2, -4)).toEqual(['c', 'a', 'b']);
    expect(moveItem(list, 1, 1)).toBe(list);
  });
});

describe('drag to reorder uses measured rows', () => {
  test('a row dragged over a wrapped cue lands right after it, not a row further', async () => {
    await mount();
    expect(order()).toEqual(['c1', 'c2', 'c3']);
    await measureSlots();
    await drag('c1', 130);
    expect(order()).toEqual(['c2', 'c1', 'c3']);
    expect(impact).toHaveBeenCalledTimes(1);
  });

  test('a short drag settles back where it was', async () => {
    await mount();
    await measureSlots();
    await drag('c1', 100);
    expect(order()).toEqual(['c1', 'c2', 'c3']);
  });

  test('dragging up past a wrapped cue', async () => {
    await mount();
    await measureSlots();
    await drag('c3', -150);
    expect(order()).toEqual(['c1', 'c3', 'c2']);
    await layout(screen.getByTestId('a-cue-slot-c3'), { y: 64, height: 64 });
    await layout(screen.getByTestId('a-cue-slot-c2'), { y: 128, height: 160 });
    // Now second: its centre (96) has to pass the first row's middle (32).
    await drag('c3', -60);
    expect(order()).toEqual(['c1', 'c3', 'c2']);
    await drag('c3', -70);
    expect(order()).toEqual(['c3', 'c1', 'c2']);
  });
});

describe('visible controls reorder and remove without a gesture', () => {
  test('arrows move a cue, the first cannot move up and the last cannot move down', async () => {
    await mount();
    expect(screen.getByTestId('a-cue-up-1').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(screen.getByTestId('a-cue-down-3').props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(screen.getByTestId('a-cue-down-1').props.accessibilityLabel).toBe('Move down: “Brace before you lift.”');
    await fireEvent.press(screen.getByTestId('a-cue-down-1'));
    expect(order()).toEqual(['c2', 'c1', 'c3']);
    await fireEvent.press(screen.getByTestId('a-cue-up-3'));
    expect(order()).toEqual(['c2', 'c3', 'c1']);
    // One selection tick per move.
    expect(selection).toHaveBeenCalledTimes(2);
    await fireEvent.press(screen.getByTestId('a-cue-up-1'));
    expect(order()).toEqual(['c2', 'c3', 'c1']);
    expect(selection).toHaveBeenCalledTimes(2);
  });

  test('Remove moves a cue to Not for me, and Restore brings it back', async () => {
    await mount();
    await fireEvent.press(screen.getByTestId('a-cue-remove-2'));
    expect(order()).toEqual(['c1', 'c3']);
    expect(notForMe()).toBe(1);
    await fireEvent.press(screen.getByTestId('a-cue-restore'));
    expect(order()).toEqual(['c1', 'c3', 'c2']);
  });

  test('screen reader actions still reorder', async () => {
    await mount();
    await fireEvent(screen.getByTestId('a-cue-2'), 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } });
    expect(order()).toEqual(['c2', 'c1', 'c3']);
  });

  test('Basic shows the cues as text only', async () => {
    await mount({ appMode: 'basic' });
    expect(screen.queryByTestId('a-cue-up-1')).toBeNull();
    expect(screen.queryByTestId('a-cue-primary', HIDDEN)).toBeNull();
    expect(screen.getByTestId('a-cues-basic-footnote')).toBeTruthy();
  });
});

describe('the first cue is starred', () => {
  test('the star sits on the first cue and follows a new first cue', async () => {
    await mount();
    expect(within(screen.getByTestId('a-cue-1')).getByTestId('a-cue-primary', HIDDEN)).toBeTruthy();
    expect(screen.getAllByTestId('a-cue-primary', HIDDEN)).toHaveLength(1);
    expect(screen.getByTestId('a-cue-1').props.accessibilityLabel).toBe('1. Brace before you lift. Shown first in a workout.');
    expect(screen.getByTestId('a-cue-2').props.accessibilityLabel).toBe('2. Push the floor away.');
    // Arriving on the page does not pop the star.
    expect(reanimated.withSpring.mock.calls.filter(([to]) => to === 1)).toHaveLength(0);
    await fireEvent.press(screen.getByTestId('a-cue-up-2'));
    expect(within(screen.getByTestId('a-cue-1')).getByText('Push the floor away.')).toBeTruthy();
    expect(within(screen.getByTestId('a-cue-1')).getByTestId('a-cue-primary', HIDDEN)).toBeTruthy();
    expect(reanimated.withSpring.mock.calls.filter(([to]) => to === 1)).toHaveLength(1);
  });

  test('under Reduce Motion the new star fades in without a pop', async () => {
    await mount({ reduceMotion: true });
    await fireEvent.press(screen.getByTestId('a-cue-up-2'));
    expect(within(screen.getByTestId('a-cue-1')).getByTestId('a-cue-primary', HIDDEN)).toBeTruthy();
    expect(reanimated.withSpring).not.toHaveBeenCalled();
  });
});

describe('releases settle, and at once under Reduce Motion', () => {
  const settleSprings = () => reanimated.withSpring.mock.calls.filter(([to]) => to === 0);
  const exits = () => reanimated.withTiming.mock.calls.filter(([to]) => typeof to === 'number' && to < 0);

  test('rows ride a layout transition only with full motion', async () => {
    await mount();
    expect(screen.getByTestId('a-cue-slot-c1').props.layout).toBeDefined();
    await screen.unmount();
    await mount({ reduceMotion: true });
    expect(screen.getByTestId('a-cue-slot-c1').props.layout).toBeUndefined();
  });

  test('a short swipe springs back with the release velocity', async () => {
    await mount();
    reanimated.withSpring.mockClear();
    await swipe('c1', -30, -200);
    expect(settleSprings()).toHaveLength(1);
    expect(settleSprings()[0]![1]).toEqual(expect.objectContaining({ velocity: -200 }));
    expect(order()).toEqual(['c1', 'c2', 'c3']);
  });

  test('a new touch catches a row still settling instead of waiting for it', async () => {
    await mount();
    await swipe('c1', -30, -200);
    reanimated.cancelAnimation.mockClear();
    await swipe('c1', -10);
    expect(reanimated.cancelAnimation).toHaveBeenCalledTimes(1);
    expect(order()).toEqual(['c1', 'c2', 'c3']);
  });

  test('under Reduce Motion a short swipe snaps back with no spring', async () => {
    await mount({ reduceMotion: true });
    reanimated.withSpring.mockClear();
    await swipe('c1', -30, -200);
    expect(settleSprings()).toHaveLength(0);
    expect(order()).toEqual(['c1', 'c2', 'c3']);
  });

  test('a long swipe left slides the cue out, then removes it', async () => {
    await mount();
    await swipe('c2', -200, -800);
    expect(exits()).toHaveLength(1);
    expect(order()).toEqual(['c1', 'c3']);
    expect(notForMe()).toBe(1);
  });

  test('under Reduce Motion a long swipe left removes the cue at once', async () => {
    await mount({ reduceMotion: true });
    await swipe('c2', -200, -800);
    expect(exits()).toHaveLength(0);
    expect(settleSprings()).toHaveLength(0);
    expect(order()).toEqual(['c1', 'c3']);
  });

  test('a long swipe right asks for new wording and springs back', async () => {
    await mount();
    reanimated.withSpring.mockClear();
    await swipe('c3', 200, 600);
    expect(screen.getByTestId('a-cue-proposal')).toBeTruthy();
    expect(settleSprings()).toHaveLength(1);
    expect(order()).toEqual(['c1', 'c2', 'c3']);
  });
});
