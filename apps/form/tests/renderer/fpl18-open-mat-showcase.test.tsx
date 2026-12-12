// FPL-18: Open Mat (variant A) design-system showcase. Every section renders under normal motion and Reduce
// Motion at standard and large text; a chosen section reveals and Reduce Motion switched on mid-flight snaps it;
// the D4 polish specimens (Progress drilldown, movement picker and About, plan reorder, Body results and errors,
// sign-in code) behave as documented and use the product's own copy.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import type { ReactElement } from 'react';
import { BODY_COPY, DRAFT_ERROR_COPY } from '../../src/body/copy';
import { MC } from '../../src/features/movements/copy';
import { PLAN_COPY } from '../../src/features/plans/planCopy';
import { TC } from '../../src/features/training/copy';
import VariantApp from '../../src/variants/a';
import { bodySampleRatio, drilldownPreview, moveItem, MOVES, pickerRows } from '../../src/variants/a/model';
import { TextScaleOverride } from '../../src/variants/a/theme';
import { tokens } from '../../src/variants/a/tokens';

/* Reanimated test double (see fpl18-open-mat-screens): persistent shared values and an optional frozen first frame. */
jest.mock('react-native-reanimated', () => {
  const base = require('react-native-reanimated/mock') as Record<string, unknown>;
  const React = require('react') as typeof import('react');
  type MockAnimation = { __animation: true; toValue: number; callback?: (finished: boolean) => void };
  type MockCell = { value: unknown; animation: MockAnimation | null };
  const isAnimation = (value: unknown): value is MockAnimation => typeof value === 'object' && value !== null && (value as MockAnimation).__animation === true;
  const running = new Set<MockCell>();
  const control = { frozen: false };
  const start = (toValue: number, callback?: (finished: boolean) => void): unknown => {
    if (!control.frozen) {
      callback?.(true);
      return toValue;
    }
    return { __animation: true, toValue, callback };
  };
  function useSharedValue(init: unknown) {
    const ref = React.useRef<unknown>(null);
    if (ref.current === null) {
      const cell: MockCell = { value: init, animation: null };
      ref.current = new Proxy(cell, {
        get(target, prop) {
          if (prop === 'value') return target.value;
          if (prop === '__cell') return target;
          if (prop === 'get') return () => target.value;
          if (prop === 'set') return (next: unknown) => { target.value = next; };
          return undefined;
        },
        set(target, prop, next) {
          if (prop !== 'value') return false;
          if (isAnimation(next)) {
            target.animation = next;
            running.add(target);
          } else {
            target.animation = null;
            running.delete(target);
            target.value = next;
          }
          return true;
        },
      });
    }
    return ref.current;
  }
  const cancelAnimation = jest.fn((shared: { __cell?: MockCell }) => {
    const cell = shared.__cell;
    if (!cell) return;
    cell.animation = null;
    running.delete(cell);
  });
  const finishAll = () => {
    for (const cell of [...running]) {
      const animation = cell.animation;
      running.delete(cell);
      cell.animation = null;
      if (animation) {
        cell.value = animation.toValue;
        animation.callback?.(true);
      }
    }
  };
  return {
    ...base,
    useSharedValue,
    cancelAnimation,
    withTiming: (toValue: number, _config?: unknown, callback?: (finished: boolean) => void) => start(toValue, callback),
    withSpring: (toValue: number, _config?: unknown, callback?: (finished: boolean) => void) => start(toValue, callback),
    withDelay: (_delay: number, animation: unknown) => animation,
    __motion: { control, finishAll, running: () => running.size },
  };
});

type MotionDouble = { control: { frozen: boolean }; finishAll: () => void; running: () => number };
const reanimated = require('react-native-reanimated') as { cancelAnimation: jest.Mock; __motion: MotionDouble };
const motion = reanimated.__motion;

const SECTIONS = ['system', 'color', 'type', 'data', 'controls', 'feedback', 'components', 'pages', 'polish'] as const;
const STANDARD = 1;
const LARGE = tokens.accessibility.largeTextScale;

// Every live 'reduceMotionChanged' subscriber, as AccessibilityInfo keeps them on a device: the variant's preferences
// and each shared primitive that reads Reduce Motion without a MotionProvider above it all hear one system change.
const reduceMotionListeners = new Set<(enabled: boolean) => void>();
const reduceMotionChanged = (enabled: boolean) => { reduceMotionListeners.forEach((listener) => listener(enabled)); };

function systemReduceMotion(enabled: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(enabled);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((event: string, callback: (value: boolean) => void) => {
    if (event !== 'reduceMotionChanged') return { remove: () => undefined };
    reduceMotionListeners.add(callback);
    return { remove: () => { reduceMotionListeners.delete(callback); } };
  }) as typeof AccessibilityInfo.addEventListener);
}

/** Mounts the showcase on `section`; the returned function re-renders the same tree (a render with no state change). */
async function mount(section: string, fontScale: number = STANDARD) {
  // A fresh element each time: re-rendering the identical element object would bail out without rendering.
  const tree = (): ReactElement => (
    <TextScaleOverride fontScale={fontScale}>
      <VariantApp showcase initialState={section} />
    </TextScaleOverride>
  );
  const view = await render(tree());
  await act(async () => { await Promise.resolve(); });
  return () => view.rerender(tree());
}

const flat = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style) as { opacity?: number; transform?: unknown[] };
const tap = (label: string) => fireEvent.press(screen.getByRole('button', { name: label }));

beforeEach(() => {
  reduceMotionListeners.clear();
  motion.control.frozen = false;
  reanimated.cancelAnimation.mockClear();
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  systemReduceMotion(false);
});

afterEach(async () => {
  motion.finishAll();
  motion.control.frozen = false;
  await cleanup();
});

/* ---------------- specimen data ---------------- */

describe('D4 specimen data', () => {
  test('the drilldown series is oldest first, climbs to the fixture load and reports its change', () => {
    const preview = drilldownPreview();
    expect(preview.move.name).toBe('Goblet squat');
    expect(preview.points.map((p) => p.kg)).toEqual([9, 9, 10, 10, 11, 11, 12, 12]);
    expect(preview.points[0].day).toBe('Mon, Sep 14');
    expect(preview).toMatchObject({ best: 12, change: 3, since: 'Mon, Sep 14' });
    expect(drilldownPreview(MOVES[0], [])).toMatchObject({ points: [], best: 0, change: 0, since: null });
    // A body-weight movement never goes below 0 kg.
    expect(drilldownPreview(MOVES[4]).points.every((p) => p.kg === 0)).toBe(true);
  });

  test('picker rows carry at most two badges and filter by plan or demo', () => {
    const all = pickerRows('all');
    expect(all).toHaveLength(MOVES.length);
    expect(all.every((row) => row.badges.length <= 2)).toBe(true);
    expect(all[0].badges).toEqual(['current', 'demo']);
    expect(pickerRows('plan').map((row) => row.move.id)).toEqual(['squat', 'press', 'row']);
    expect(pickerRows('demo').map((row) => row.move.id)).toEqual(['squat', 'hinge']);
  });

  test('moveItem reorders one item and leaves out-of-range moves alone', () => {
    const list = ['a', 'b', 'c'] as const;
    expect(moveItem(list, 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(list, 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(list, 0, -1)).toBe(list);
    expect(moveItem(list, 1, 1)).toBe(list);
  });

  test('the Body sample ratio prints two decimals and no unit', () => {
    expect(bodySampleRatio()).toBe('1.01');
  });
});

/* ---------------- every section ---------------- */

describe.each([
  ['normal motion', false],
  ['Reduce Motion', true],
])('every showcase section (%s)', (_label, reduced) => {
  for (const section of SECTIONS) {
    test.each([['standard text', STANDARD], ['AX large text', LARGE]])(`${section} · %s`, async (_size, fontScale) => {
      systemReduceMotion(reduced);
      await mount(section, fontScale);
      expect(screen.getByTestId(`a-ds-${section}`)).toBeTruthy();
      expect(screen.getByText('Design system sections')).toBeTruthy();
      // The opening section never reveals; Reduce Motion never translates.
      expect(flat('a-ds-section').opacity).toBe(1);
      expect(flat('a-ds-section').transform === undefined).toBe(reduced);
    });
  }
});

describe('section changes', () => {
  test('a chosen section reveals in place; Reduce Motion switched on mid-flight snaps it to the end', async () => {
    const rerender = await mount('color');
    motion.control.frozen = true;
    await tap('D4 polish states');
    expect(screen.getByTestId('a-ds-polish')).toBeTruthy();
    // Next render: still on the reveal's first frame.
    await rerender();
    expect(flat('a-ds-section').opacity).toBe(0);
    expect(flat('a-ds-section').transform).toEqual([{ translateY: 8 }]);
    await act(() => reduceMotionChanged(true));
    expect(reanimated.cancelAnimation).toHaveBeenCalled();
    expect(motion.running()).toBe(0);
    await rerender();
    expect(flat('a-ds-section').opacity).toBe(1);
    expect(flat('a-ds-section').transform).toBeUndefined();
  });

  test('choosing the open section again changes nothing', async () => {
    await mount('feedback');
    motion.control.frozen = true;
    await tap('Feedback and coach');
    expect(motion.running()).toBe(0);
  });

  test('empty, error and loading specimens sit on calm cards; the motion detail documents the reveal', async () => {
    await mount('feedback');
    expect(screen.getByText('Loading skeleton · measured to the loaded session block; still, never shimmering')).toBeTruthy();
    expect(screen.getByText('This plan didn’t load.')).toBeTruthy();
    await cleanup();
    await mount('data');
    expect(screen.getByTestId('a-ds-reveal-specimen')).toBeTruthy();
    expect(screen.getByText(/Live · state-swap reveal: 220 ms fade with a 8 pt rise/)).toBeTruthy();
    expect(screen.getByText(/Turning it on mid-flight cancels every running reveal/)).toBeTruthy();
  });
});

/* ---------------- D4 polish specimens ---------------- */

describe('D4 polish specimens', () => {
  test('Progress drilldown: tabular headline and labelled trend; loading, error and empty keep the card', async () => {
    await mount('polish');
    const card = () => within(screen.getByTestId('a-ds-drilldown'));
    expect(card().getByLabelText(`12 kg, ${TC.heaviestSet}`)).toBeTruthy();
    expect(card().getByText(`kg ${TC.heaviestSet}`)).toBeTruthy();
    expect(card().getByText('+3 kg since Mon, Sep 14')).toBeTruthy();
    expect(card().getByText(TC.movementCoverage('8 workouts', '4 weeks'))).toBeTruthy();
    expect(card().getByLabelText(/^Heaviest set per workout, oldest to newest: 9 kg, 9 kg, 10 kg.*Heaviest: 12 kg\.$/)).toBeTruthy();

    await tap('Loading');
    expect(card().getByText(TC.rangeLoading)).toBeTruthy();
    expect(card().getByLabelText('Loading')).toBeTruthy();
    await tap('Couldn’t load');
    expect(card().getByText(TC.rangeLoadFailed('4 weeks'))).toBeTruthy();
    await fireEvent.press(card().getByRole('button', { name: 'Try again' }));
    expect(card().getByLabelText(`12 kg, ${TC.heaviestSet}`)).toBeTruthy();
    await tap('Nothing logged');
    expect(card().getByText(TC.movementEmpty('Goblet squat', '4 weeks'))).toBeTruthy();
    await fireEvent.press(card().getByRole('button', { name: TC.showAllTime }));
    expect(card().getByText(TC.trendHeaviest)).toBeTruthy();
  });

  test('movement picker: filters, badges, the current movement disabled, and About with or without a demo', async () => {
    await mount('polish');
    const card = () => within(screen.getByTestId('a-ds-picker'));
    expect(card().getByText(MC.pickerSwap('Goblet squat'))).toBeTruthy();
    expect(card().getByRole('button', { name: 'Goblet squat, Current, Demo' }).props.accessibilityState).toMatchObject({ disabled: true });
    // The filter chip plus the two badges on the other movements of the 20-minute plan.
    expect(card().getAllByText(MC.inPlan)).toHaveLength(3);

    await fireEvent.press(card().getByRole('button', { name: MC.filterDemo }));
    expect(card().queryByRole('button', { name: /^Dumbbell floor press/ })).toBeNull();
    expect(card().getByRole('button', { name: 'Dumbbell Romanian deadlift, Demo' })).toBeTruthy();
    await fireEvent.press(card().getByRole('button', { name: 'Dumbbell Romanian deadlift, Demo' }));
    expect(card().getByText(MC.about('Dumbbell Romanian deadlift'))).toBeTruthy();
    expect(card().getByText(MC.demoCaption)).toBeTruthy();
    expect(card().getByText('Send your hips back.')).toBeTruthy();
    await fireEvent.press(card().getByRole('button', { name: MC.back }));

    await fireEvent.press(card().getByRole('button', { name: MC.filterPlan }));
    await fireEvent.press(card().getByRole('button', { name: 'Dumbbell floor press, In this plan' }));
    expect(card().getByText(MC.about('Dumbbell floor press'))).toBeTruthy();
    expect(card().getByText('No demo for this movement yet.')).toBeTruthy();
    expect(screen.getByText(MC.noMatch('lunge'))).toBeTruthy();
  });

  test('plan reorder: Move up / Move down and VoiceOver actions reorder, announce the new position, and stop at the ends', async () => {
    await mount('polish');
    const card = () => within(screen.getByTestId('a-ds-reorder'));
    expect(card().queryByRole('button', { name: PLAN_COPY.moveUp })).toBeNull();
    await fireEvent.press(card().getByRole('button', { name: PLAN_COPY.reorderA11y }));
    expect(card().getByRole('button', { name: PLAN_COPY.reorderDoneA11y })).toBeTruthy();

    const ups = card().getAllByRole('button', { name: PLAN_COPY.moveUp, includeHiddenElements: true });
    const downs = card().getAllByRole('button', { name: PLAN_COPY.moveDown, includeHiddenElements: true });
    expect(ups).toHaveLength(5);
    expect(ups[0].props.accessibilityState).toMatchObject({ disabled: true });
    expect(downs[4].props.accessibilityState).toMatchObject({ disabled: true });

    await fireEvent.press(downs[0]);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(PLAN_COPY.moved('Goblet squat', 2, 5));
    const rows = () => card().getAllByLabelText(/position \d of 5$/);
    expect(rows()[0].props.accessibilityLabel).toBe('Dumbbell floor press, position 1 of 5');
    expect(rows()[1].props.accessibilityLabel).toBe('Goblet squat, position 2 of 5');
    expect(rows()[0].props.accessibilityActions).toEqual([{ name: 'moveDown', label: PLAN_COPY.moveDown }]);

    await act(() => fireEvent(rows()[1], 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } }));
    expect(rows()[0].props.accessibilityLabel).toBe('Goblet squat, position 1 of 5');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith(PLAN_COPY.moved('Goblet squat', 1, 5));
    expect(screen.getByText(PLAN_COPY.needsMovement)).toBeTruthy();
  });

  test('Body results report entries, a derived ratio and what is missing; entry errors name the fix', async () => {
    await mount('polish');
    const card = within(screen.getByTestId('a-ds-body-results'));
    expect(card.getByText(BODY_COPY.results.eyebrow)).toBeTruthy();
    expect(card.getByLabelText('Arm span, 172.5 centimetres')).toBeTruthy();
    expect(card.getByText('1.01')).toBeTruthy();
    expect(card.getByText(BODY_COPY.results.needs(['Inseam']))).toBeTruthy();
    expect(card.getByText(BODY_COPY.results.ephemeral)).toBeTruthy();
    expect(screen.getByText(DRAFT_ERROR_COPY.value_too_large)).toBeTruthy();
    expect(screen.getByText(DRAFT_ERROR_COPY.value_not_number)).toBeTruthy();
  });

  test('sign-in code: typing keeps Verify disabled, a rejection frames the cells, and an expired code offers Start over', async () => {
    await mount('polish');
    const card = () => within(screen.getByTestId('a-ds-auth-code'));
    expect(card().getByLabelText('Code, 3 of 6 digits entered')).toBeTruthy();
    expect(card().getByRole('button', { name: 'Verify' }).props.accessibilityState).toMatchObject({ disabled: true });
    expect(card().getByText('Send a new code in 0:42')).toBeTruthy();
    await tap('Rejected');
    expect(card().getByLabelText('Code, 6 of 6 digits entered')).toBeTruthy();
    expect(card().getByText('That code didn’t work. Check the newest text, then try again.')).toBeTruthy();
    await tap('Expired');
    expect(card().getByText('That code has expired')).toBeTruthy();
    await fireEvent.press(card().getByRole('button', { name: 'Start over' }));
    expect(card().getByText('Enter the code we texted')).toBeTruthy();
  });

  test('at AX large text every polish specimen still renders its words', async () => {
    systemReduceMotion(true);
    await mount('polish', LARGE);
    for (const id of ['a-ds-drilldown', 'a-ds-picker', 'a-ds-reorder', 'a-ds-body-results', 'a-ds-auth-code']) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
    expect(screen.getAllByText(MC.current).length).toBeGreaterThan(0);
    // Eight per-bar values cannot share a row at AX sizes: the first and newest print as one line instead (hidden
    // from VoiceOver, which already reads every value from the chart's label).
    expect(screen.getByText('Mon, Sep 14: 9 kg · Mon, Oct 5: 12 kg', { includeHiddenElements: true })).toBeTruthy();
    // The code shows as one wide field, so a 2× digit never overflows a narrow cell.
    expect(screen.getByText('2 0 4 · · ·')).toBeTruthy();
  });

  test('at standard text the trend prints every value and the code shows six cells', async () => {
    await mount('polish');
    const drill = within(screen.getByTestId('a-ds-drilldown'));
    // The headline stat and the two newest bars.
    expect(drill.getAllByText('12')).toHaveLength(3);
    expect(drill.queryByText('Mon, Sep 14: 9 kg · Mon, Oct 5: 12 kg', { includeHiddenElements: true })).toBeNull();
    const code = within(screen.getByTestId('a-ds-auth-code'));
    expect(code.getByText('2')).toBeTruthy();
    expect(code.queryByText('2 0 4 · · ·')).toBeNull();
  });
});
