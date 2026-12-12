// Drawing only the movement rows that can be seen. The movements screen scrolls in the shared Screen, which reports its
// offset, so it draws a true window of rows with measured heights and spacers for the rest. The picker scrolls inside the
// shared Sheet, which reports no offset, so it draws its rows in batches, one batch per frame, starting again from the
// top whenever the search or filter changes. Either way a keystroke draws a screenful of rows, never the whole catalogue.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { sameRange, windowRange, type WindowRange } from './windowing';

/** How far beyond the viewport rows are kept drawn, as a share of the viewport height above and below. */
const OVERSCAN = 1;

export type ScrollWindow = {
  range: WindowRange;
  /** Give to the Screen: the scroll offset of the page. */
  onScroll: (offsetY: number) => void;
  /** Give to the list's container, a direct child of the scrolling content: where the list starts. */
  onListLayout: (event: LayoutChangeEvent) => void;
  /** Give to each drawn row: its measured height replaces the estimate. */
  onRowLayout: (key: string, event: LayoutChangeEvent) => void;
};

export function useScrollWindow<T>(items: readonly T[], keyOf: (item: T) => string, estimate: number): ScrollWindow {
  const { height: viewport } = useWindowDimensions();
  const scrollY = useRef(0);
  const listTop = useRef(0);
  const heights = useRef(new Map<string, number>());
  const [version, bump] = useReducer((n: number) => n + 1, 0);

  const compute = useCallback((): WindowRange => windowRange({
    count: items.length,
    heightOf: (index) => heights.current.get(keyOf(items[index]!)) ?? estimate,
    listTop: listTop.current,
    viewportTop: scrollY.current,
    viewportHeight: viewport,
    overscan: viewport * OVERSCAN,
  }), [items, keyOf, estimate, viewport]);

  // Recomputed when the rows, the estimate or the viewport change (`compute`), and when a scroll or a measurement moved
  // the window (`version`): scroll offsets and heights live in refs so a scroll that keeps the same rows renders nothing.
  const range = useMemo(() => compute(), [compute, version]);
  // The handlers keep one identity for the life of the list (memoised rows never re-render for a new handler) and always
  // compare against the latest rows and window.
  const latest = useRef({ compute, range });
  latest.current = { compute, range };
  const refresh = useCallback(() => {
    if (!sameRange(latest.current.compute(), latest.current.range)) bump();
  }, []);

  const onScroll = useCallback((offsetY: number) => { scrollY.current = offsetY; refresh(); }, [refresh]);
  const onListLayout = useCallback((event: LayoutChangeEvent) => {
    const y = event.nativeEvent.layout.y;
    if (Math.abs(y - listTop.current) < 1) return;
    listTop.current = y;
    refresh();
  }, [refresh]);
  const onRowLayout = useCallback((key: string, event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    const known = heights.current.get(key);
    if (known !== undefined && Math.abs(known - height) < 1) return;
    heights.current.set(key, height);
    refresh();
  }, [refresh]);

  return { range, onScroll, onListLayout, onRowLayout };
}

/**
 * How many rows to draw now: `first` at once after `resetKey` changes, then `step` more each frame until all `total`
 * are drawn. A list no longer than `first` is drawn whole at once and schedules nothing.
 */
export function useProgressiveCount(total: number, resetKey: unknown, first: number, step: number): number {
  const [state, setState] = useState({ key: resetKey, count: first });
  const count = Object.is(state.key, resetKey) ? state.count : first;
  useEffect(() => {
    if (count >= total) return undefined;
    const frame = requestAnimationFrame(() => {
      setState((previous) => ({ key: resetKey, count: Math.min(total, (Object.is(previous.key, resetKey) ? previous.count : first) + step) }));
    });
    return () => cancelAnimationFrame(frame);
  }, [count, total, resetKey, first, step]);
  return Math.min(count, total);
}
