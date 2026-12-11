// FPL-19 Club Circuit (B) sheet dismissal: every dismissal plays an exit before the sheet unmounts,
// an exit can be reversed mid-flight, and Reduce Motion dismisses instantly (even mid-exit).
import 'react-native-gesture-handler/jestSetup';
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import VariantApp from '../../src/variants/b';
import { tokens } from '../../src/variants/b/generatedtokens';

type Done = (finished?: boolean) => void;
type Recorded = { kind: 'spring' | 'timing'; to: unknown; config: unknown; done?: Done };
const mockAnimations: Recorded[] = [];

// The shared Reanimated mock finishes every animation synchronously; this suite records them instead
// so it can observe a sheet mid-exit and finish (or cancel) its animation explicitly.
jest.mock('react-native-reanimated', () => {
  const base = jest.requireActual<Record<string, unknown>>('react-native-reanimated/mock');
  const record = (kind: 'spring' | 'timing') => (to: unknown, config?: unknown, done?: Done) => {
    mockAnimations.push({ kind, to, config, done });
    return to;
  };
  return { ...base, withSpring: record('spring'), withTiming: record('timing') };
});

const SHEET = 'b.plan.sheet.move';
const HEIGHT = 420;
const { opacity, spring } = tokens.motion;

const settle = () => act(async () => { await Promise.resolve(); });
// An exiting sheet is hidden from assistive technology, so queries must opt in to hidden elements.
const all = { includeHiddenElements: true } as const;
const sheet = () => screen.queryByTestId(SHEET, all);
const layer = () => screen.getByTestId(`${SHEET}.layer`, all);
const exits = () => mockAnimations.filter((a) => a.to === opacity.hidden && a.done);

async function openMoveSheet() {
  await render(<VariantApp initialScreen="plan" initialState="move-sheet" />);
  await settle();
  // The sheet presents once its height is measured.
  await act(async () => {
    fireEvent(screen.getByTestId(SHEET), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 402, height: HEIGHT } } });
  });
}

function reduceMotion(initially: boolean) {
  const listeners = new Map<string, (on: boolean) => void>();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(initially);
  const listen = (event: string, handler: (on: boolean) => void) => {
    listeners.set(event, handler);
    return { remove: () => undefined };
  };
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(listen as unknown as typeof AccessibilityInfo.addEventListener);
  return (on: boolean) => act(async () => { listeners.get('reduceMotionChanged')?.(on); });
}

beforeEach(() => { mockAnimations.length = 0; });

describe('Club Circuit sheet dismissal', () => {
  test('Close springs the sheet out, inert, before it unmounts', async () => {
    await openMoveSheet();
    expect(mockAnimations).toContainEqual(expect.objectContaining({ kind: 'spring', to: opacity.visible }));
    mockAnimations.length = 0;

    await fireEvent.press(screen.getByTestId('b.plan.sheet.close'));

    // The page state has closed, but the sheet is still on screen while it leaves:
    // untouchable, hidden from assistive technology and no longer modal.
    expect(layer().props.pointerEvents).toBe('none');
    expect(layer().props.accessibilityElementsHidden).toBe(true);
    expect(layer().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(sheet()?.props.accessibilityViewIsModal).toBe(false);
    expect(screen.queryByTestId(SHEET)).toBeNull();

    const [exit, ...others] = exits();
    expect(others).toHaveLength(0);
    expect(exit.kind).toBe('spring');
    expect(exit.config).toMatchObject({ dampingRatio: spring.dampingRatio, duration: spring.settleDuration, velocity: 0 });

    // A second Close during the exit is ignored (no extra dismissal or animation).
    await fireEvent.press(screen.getByTestId('b.plan.sheet.close', all));
    expect(exits()).toHaveLength(1);

    await act(async () => { exit.done?.(true); await Promise.resolve(); });
    expect(sheet()).toBeNull();
    expect(screen.queryByTestId(`${SHEET}.layer`, all)).toBeNull();
  });

  test('a commit (Move to Thursday) updates the page at once and the sheet exits over it', async () => {
    await openMoveSheet();
    await fireEvent.press(screen.getByTestId('b.plan.move-choice.2026-10-01'));
    await fireEvent.press(screen.getByTestId('b.plan.confirm-move'));

    expect(screen.getByTestId('b.plan.notice.moved')).toBeTruthy();
    expect(sheet()).not.toBeNull();
    // The exiting sheet keeps showing the choice that was committed.
    expect(screen.getByTestId('b.plan.confirm-move', all).props.accessibilityLabel).toBe('Move to Thursday');

    const [exit] = exits();
    await act(async () => { exit.done?.(true); await Promise.resolve(); });
    expect(sheet()).toBeNull();
    expect(screen.getByTestId('b.plan.notice.moved')).toBeTruthy();
  });

  test('reopening mid-exit reverses the same sheet instead of unmounting it', async () => {
    await openMoveSheet();
    await fireEvent.press(screen.getByTestId('b.plan.sheet.close'));
    const [exit] = exits();
    mockAnimations.length = 0;

    await fireEvent.press(screen.getByTestId('b.plan.move-session'));
    expect(layer().props.pointerEvents).toBe('auto');
    expect(screen.getByTestId(SHEET).props.accessibilityViewIsModal).toBe(true);
    expect(mockAnimations).toContainEqual(expect.objectContaining({ kind: 'spring', to: opacity.visible }));

    // The replaced exit reports cancellation; even a late completion must not remove the live sheet.
    await act(async () => { exit.done?.(false); exit.done?.(true); await Promise.resolve(); });
    expect(screen.getByTestId(SHEET)).toBeTruthy();
    expect(layer().props.pointerEvents).toBe('auto');
  });

  test('a swipe past half the sheet dismisses and carries the fling into the exit spring', async () => {
    await openMoveSheet();
    const pan = getByGestureTestId(`${SHEET}.pan`);

    // A short, slow drag springs back and keeps the sheet.
    await act(async () => { fireGestureHandler(pan, [{ translationY: 0 }, { translationY: 40, velocityY: 0 }, { translationY: 40, velocityY: 0 }]); });
    expect(exits()).toHaveLength(0);
    expect(layer().props.pointerEvents).toBe('auto');

    mockAnimations.length = 0;
    await act(async () => { fireGestureHandler(pan, [{ translationY: 0 }, { translationY: 300, velocityY: 1200 }, { translationY: 300, velocityY: 1200 }]); });
    const [exit] = exits();
    expect(layer().props.pointerEvents).toBe('none');
    // The exit covers only the remaining 120 pt and starts at the finger's 1200 pt/s:
    // progress (one unit = remaining travel) and the drag offset settle together on one spring.
    const rate = -1200 / (HEIGHT - 300);
    expect((exit.config as { velocity: number }).velocity).toBeCloseTo(rate);
    expect(mockAnimations).toContainEqual(expect.objectContaining({
      kind: 'spring', to: 0, config: expect.objectContaining({ velocity: expect.closeTo(300 * rate, 5) }),
    }));
    await act(async () => { exit.done?.(true); await Promise.resolve(); });
    expect(sheet()).toBeNull();
  });
});

describe('Club Circuit sheet under Reduce Motion', () => {
  test('presents with an opacity fade and dismisses instantly', async () => {
    reduceMotion(true);
    await openMoveSheet();
    expect(mockAnimations).toContainEqual(expect.objectContaining({
      kind: 'timing', to: opacity.visible, config: expect.objectContaining({ duration: tokens.motion.duration.reduced }),
    }));
    expect(mockAnimations.some((a) => a.kind === 'spring')).toBe(false);

    await fireEvent.press(screen.getByTestId('b.plan.sheet.close'));
    expect(sheet()).toBeNull();
    expect(exits()).toHaveLength(0);
  });

  test('turning Reduce Motion on mid-exit finishes the dismissal immediately', async () => {
    const setReduceMotion = reduceMotion(false);
    await openMoveSheet();
    await fireEvent.press(screen.getByTestId('b.plan.sheet.close'));
    expect(exits()).toHaveLength(1);
    expect(sheet()).not.toBeNull();

    await setReduceMotion(true);
    expect(sheet()).toBeNull();
  });
});
