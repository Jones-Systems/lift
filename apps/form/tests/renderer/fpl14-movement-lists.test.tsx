// FPL-14: the movement library and picker draw a screenful of rows, not the catalogue. The library windows its rows
// against the page's scroll with measured heights; the picker (inside a sheet that reports no scroll) draws in batches.
// Also the search field's clear button, the sliding filter pills and the clearer empty states. Rendered against a
// synthetic 300-movement catalogue; frame rate and native scrolling are not measured here.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { Exercise } from '../../src/api/domain';
import { MovementLibraryScreen } from '../../src/features/movements/MovementLibraryScreen';
import { MovementPicker } from '../../src/features/movements/MovementPicker';
import { isOffscreen, sameRange, windowRange } from '../../src/features/movements/windowing';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { TextScaleOverride } from '../../src/variants/a/theme';

jest.mock('react-native-reanimated', () => {
  const mock = jest.requireActual<Record<string, unknown>>('react-native-reanimated/mock');
  const withSpring = mock.withSpring as (...args: unknown[]) => unknown;
  return { ...mock, withSpring: jest.fn((...args: unknown[]) => withSpring(...args)) };
});
const reanimated = jest.requireMock<{ withSpring: jest.Mock }>('react-native-reanimated');

const movement = (id: string, name: string): Exercise => ({
  id, name, loadLabel: 'Barbell', retired: false, provenance: {}, requiredConstraints: [], cues: [],
});
const pad = (n: number) => String(n).padStart(3, '0');
/** 300 movements named "Lift 000" … "Lift 299", so alphabetical order is numeric order. */
const BIG: Exercise[] = Array.from({ length: 300 }, (_, i) => movement(`m${pad(i)}`, `Lift ${pad(i)}`));

const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };
type Host = NonNullable<typeof screen.root>;
// fireEvent is itself an awaited act in this renderer: await each one, never nest them in another act.
const layout = async (node: Host, box: { x?: number; y: number; width?: number; height: number }) => {
  await fireEvent(node, 'layout', { nativeEvent: { layout: { x: 0, width: 354, ...box } } });
};

const consoleCalls: unknown[][] = [];
beforeEach(() => {
  consoleCalls.length = 0;
  reanimated.withSpring.mockClear();
  jest.spyOn(console, 'error').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
});
afterEach(() => { expect(consoleCalls).toEqual([]); });

describe('window geometry', () => {
  const rows = (heights: number[]) => (i: number) => heights[i] ?? 64;

  test('draws the rows that meet the viewport and overscan, with spacers for the rest', () => {
    const range = windowRange({ count: 100, heightOf: () => 50, listTop: 200, viewportTop: 1000, viewportHeight: 500, overscan: 100 });
    // The list starts at 200, so the viewport (1000–1500) widened by 100 covers list offsets 700–1400: rows 14 to 27.
    expect(range).toEqual({ start: 14, end: 28, padTop: 700, padBottom: 72 * 50 });
  });

  test('measured heights move the window; an unmeasured row uses the estimate', () => {
    const heightOf = rows([200, 200, 200]);
    const range = windowRange({ count: 10, heightOf, listTop: 0, viewportTop: 450, viewportHeight: 100, overscan: 0 });
    expect(range.start).toBe(2);
    expect(range.padTop).toBe(400);
    expect(range.end).toBe(3);
    expect(range.padBottom).toBe(7 * 64);
  });

  test('scrolled past the end keeps the last row; an empty list draws nothing', () => {
    expect(windowRange({ count: 3, heightOf: () => 10, listTop: 0, viewportTop: 5000, viewportHeight: 10, overscan: 0 }))
      .toEqual({ start: 2, end: 3, padTop: 20, padBottom: 0 });
    expect(windowRange({ count: 0, heightOf: () => 10, listTop: 0, viewportTop: 0, viewportHeight: 10, overscan: 0 }))
      .toEqual({ start: 0, end: 0, padTop: 0, padBottom: 0 });
  });

  test('ranges that differ by less than a point are the same', () => {
    expect(sameRange({ start: 1, end: 4, padTop: 10.2, padBottom: 3 }, { start: 1, end: 4, padTop: 10.4, padBottom: 3.1 })).toBe(true);
    expect(sameRange({ start: 1, end: 4, padTop: 10, padBottom: 3 }, { start: 1, end: 5, padTop: 10, padBottom: 3 })).toBe(false);
  });

  test('a figure is out of view once no more than the slack shows, and never on a guess', () => {
    const viewport = { top: 0, bottom: 800 };
    expect(isOffscreen({ y: 100, height: 200 }, viewport, 24)).toBe(false);
    expect(isOffscreen({ y: -180, height: 200 }, viewport, 24)).toBe(true);
    expect(isOffscreen({ y: -170, height: 200 }, viewport, 24)).toBe(false);
    expect(isOffscreen({ y: 780, height: 200 }, viewport, 24)).toBe(true);
    expect(isOffscreen({ y: -900, height: 0 }, viewport, 24)).toBe(false);
    expect(isOffscreen({ y: Number.NaN, height: 200 }, viewport, 24)).toBe(false);
  });
});

describe('the movements screen windows its rows', () => {
  const LIBRARY_ROW = /^a-library-m\d{3}$/;
  const drawn = () => screen.queryAllByTestId(LIBRARY_ROW).map((node) => String(node.props.testID).slice('a-library-'.length));
  const scroller = (): Host => {
    let found: Host | null = null;
    const walk = (node: Host) => {
      if (found) return;
      if (node.type === 'RCTScrollView') { found = node; return; }
      for (const child of node.children) if (typeof child !== 'string') walk(child as Host);
    };
    walk(screen.getByTestId('screen-cues-index'));
    if (!found) throw new Error('No scroll view on the movements screen');
    return found;
  };
  const scrollTo = async (y: number) => {
    await fireEvent.scroll(scroller(), { nativeEvent: { contentOffset: { x: 0, y } } });
  };
  async function mount() {
    await render(
      <MotionProvider reduceMotion>
        <TextScaleOverride fontScale={1}>
          <MovementLibraryScreen plans={[]} exercises={BIG} backLabel="Settings" appMode="advanced" loadCues={async () => { throw new Error('unused'); }}
            onBack={jest.fn()} onChooseCues={jest.fn()} onUnauthenticated={jest.fn()} />
        </TextScaleOverride>
      </MotionProvider>,
    );
    await flush();
  }

  test('draws a screenful and overscan, not 300 rows, with the rest held by a spacer', async () => {
    await mount();
    const rows = drawn();
    expect(rows.length).toBeGreaterThan(10);
    expect(rows.length).toBeLessThan(60);
    expect(rows[0]).toBe('m000');
    expect(screen.getByTestId('a-library-count').props.children).toBe('300 movements');
  });

  test('scrolling moves the window: rows far above are dropped and rows at the offset are drawn in order', async () => {
    await mount();
    await layout(screen.getByTestId('a-library-list-frame'), { y: 300, height: 300 * 64 });
    await scrollTo(300 + 150 * 64);
    const rows = drawn();
    expect(rows).toContain('m150');
    expect(rows).not.toContain('m000');
    expect(rows).not.toContain('m299');
    const numbers = rows.map((id) => Number(id.slice(1)));
    expect(numbers).toEqual(numbers.map((_, i) => numbers[0]! + i));
  });

  test('measured row heights replace the estimate', async () => {
    await mount();
    await layout(screen.getByTestId('a-library-list-frame'), { y: 0, height: 300 * 64 });
    const before = drawn().length;
    // Every drawn row turns out three times as tall as estimated (large text, wrapped names): fewer rows fit.
    for (const id of drawn()) {
      const row = screen.queryByTestId(`a-library-${id}`);
      if (row) await layout(row, { y: 0, height: 192 });
    }
    expect(drawn().length).toBeLessThan(before);
    expect(drawn()[0]).toBe('m000');
  });

  test('a search narrows the list and the count at once', async () => {
    await mount();
    await fireEvent.changeText(screen.getByTestId('a-library-search-input'), 'lift 123');
    await flush();
    expect(drawn()).toEqual(['m123']);
    expect(screen.getByTestId('a-library-count').props.children).toBe('1 movement');
  });
});

describe('the picker draws its rows in batches', () => {
  const PICK_ROW = /^a-pick-m\d{3}$/;
  const drawn = () => screen.queryAllByTestId(PICK_ROW).length;
  async function mount(props: Partial<React.ComponentProps<typeof MovementPicker>> = {}) {
    const tree = (next: Partial<React.ComponentProps<typeof MovementPicker>>) => (
      <MotionProvider reduceMotion>
        <TextScaleOverride fontScale={1}>
          <MovementPicker visible mode="add" exercises={BIG} planExerciseIds={new Set()} appMode="advanced" onPick={jest.fn()} onClose={jest.fn()}
            {...props} {...next} />
        </TextScaleOverride>
      </MotionProvider>
    );
    const view = await render(tree({}));
    return { again: async (next: Partial<React.ComponentProps<typeof MovementPicker>>) => { await view.rerender(tree(next)); } };
  }

  test('the first batch is a screenful; the rest follow frame by frame until all 300 are drawn', async () => {
    await mount();
    const first = drawn();
    expect(first).toBeGreaterThan(10);
    expect(first).toBeLessThan(300);
    await waitFor(() => { expect(drawn()).toBe(300); }, { timeout: 3000 });
  });

  test('a keystroke starts again from one batch, so typing never waits on the whole catalogue', async () => {
    await mount();
    await waitFor(() => { expect(drawn()).toBe(300); }, { timeout: 3000 });
    await act(async () => { fireEvent.changeText(screen.getByTestId('a-pick-search-input'), 'lift'); });
    expect(drawn()).toBeLessThan(300);
    await waitFor(() => { expect(drawn()).toBe(300); }, { timeout: 3000 });
  });

  test('a closed picker schedules nothing', async () => {
    await mount({ visible: false });
    await flush();
    expect(drawn()).toBe(0);
  });
});

describe('search field', () => {
  const CATALOG = [movement('squat', 'Goblet squat'), movement('row', 'Barbell row')];
  async function mount() {
    await render(
      <MotionProvider reduceMotion>
        <TextScaleOverride fontScale={1}>
          <MovementPicker visible mode="add" exercises={CATALOG} planExerciseIds={new Set(['squat'])} appMode="advanced" onPick={jest.fn()} onClose={jest.fn()} />
        </TextScaleOverride>
      </MotionProvider>,
    );
    await flush();
  }

  test('shows a clear button only while there is something to clear, and it clears at once', async () => {
    await mount();
    expect(screen.queryByTestId('a-pick-search-clear')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('a-pick-search-input'), 'row');
    await flush();
    const clear = screen.getByTestId('a-pick-search-clear');
    expect(clear.props.accessibilityLabel).toBe('Clear search');
    await fireEvent.press(clear);
    await flush();
    expect(screen.getByTestId('a-pick-search-input').props.value).toBe('');
    expect(screen.queryByTestId('a-pick-search-clear')).toBeNull();
    expect(screen.queryAllByTestId(/^a-pick-(squat|row)$/)).toHaveLength(2);
  });

  test('no match says what was searched, how to search, and offers to clear it', async () => {
    await mount();
    await fireEvent.changeText(screen.getByTestId('a-pick-search-input'), 'zzz');
    await flush();
    const empty = within(screen.getByTestId('a-pick-empty'));
    expect(empty.getByText('No movements match “zzz”.')).toBeTruthy();
    expect(empty.getByText('Try fewer letters, or the first letters of each word, like “rom dead”.')).toBeTruthy();
    expect(screen.queryByTestId('a-pick-show-all')).toBeNull();
  });

  test('no match under a filter says the filter narrowed it and offers to show every movement', async () => {
    await mount();
    await fireEvent.press(screen.getByTestId('a-pick-filter-plan'));
    await fireEvent.changeText(screen.getByTestId('a-pick-search-input'), 'row');
    await flush();
    expect(within(screen.getByTestId('a-pick-empty')).getByText('Only movements under “In this plan” were searched.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('a-pick-show-all'));
    await flush();
    expect(screen.getByTestId('a-pick-filter-all').props.accessibilityState.checked).toBe(true);
    expect(screen.queryAllByTestId(/^a-pick-(squat|row)$/).map((node) => node.props.testID)).toEqual(['a-pick-row']);
  });
});

describe('filter pills', () => {
  const CATALOG = [movement('squat', 'Goblet squat'), movement('row', 'Barbell row')];
  async function mount(reduceMotion: boolean) {
    await render(
      <MotionProvider reduceMotion={reduceMotion}>
        <TextScaleOverride fontScale={1}>
          <MovementPicker visible mode="add" exercises={CATALOG} planExerciseIds={new Set()} appMode="advanced" onPick={jest.fn()} onClose={jest.fn()} />
        </TextScaleOverride>
      </MotionProvider>,
    );
    await flush();
    await layout(screen.getByTestId('a-pick-filter-all'), { x: 4, y: 4, width: 88, height: 36 });
    await layout(screen.getByTestId('a-pick-filter-plan'), { x: 92, y: 4, width: 120, height: 36 });
    await layout(screen.getByTestId('a-pick-filter-demo'), { x: 212, y: 4, width: 110, height: 36 });
  }
  const thumbSprings = () => reanimated.withSpring.mock.calls.filter(([to]) => to === 92 || to === 120);

  test('once measured, one thumb marks the choice and slides to a new one with a spring', async () => {
    await mount(false);
    expect(screen.getByTestId('a-pick-filter-thumb')).toBeTruthy();
    reanimated.withSpring.mockClear();
    await fireEvent.press(screen.getByTestId('a-pick-filter-plan'));
    await flush();
    expect(screen.getByTestId('a-pick-filter-plan').props.accessibilityState.checked).toBe(true);
    expect(thumbSprings().length).toBe(2);
  });

  test('under Reduce Motion the thumb moves at once, with no spring', async () => {
    await mount(true);
    reanimated.withSpring.mockClear();
    await fireEvent.press(screen.getByTestId('a-pick-filter-plan'));
    await flush();
    expect(screen.getByTestId('a-pick-filter-plan').props.accessibilityState.checked).toBe(true);
    expect(thumbSprings()).toEqual([]);
  });

  test('pressing the filter already chosen changes nothing', async () => {
    await mount(false);
    reanimated.withSpring.mockClear();
    await fireEvent.press(screen.getByTestId('a-pick-filter-all'));
    await flush();
    expect(screen.getByTestId('a-pick-filter-all').props.accessibilityState.checked).toBe(true);
    expect(thumbSprings()).toEqual([]);
  });
});
