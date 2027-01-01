import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView, View } from 'react-native';
import type { ScreenId } from '../../types';
import { craft } from './crafttokens';
import { t } from './theme';

type Measurable = Pick<View, 'measureLayout'>;
type Registry = { register: (id: string, node: Measurable | null) => void };
type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;

/** Rows a page may ask the scroll view to bring into view register their host node here, by id. */
export const MarginScrollTargets = createContext<Registry | null>(null);

/** A ref callback that registers this row as a scroll target while it is mounted. */
export function useScrollTarget(id?: string) {
  const registry = useContext(MarginScrollTargets);
  return useCallback((node: Measurable | null) => { if (id) registry?.register(id, node); }, [registry, id]);
}

/** The offset a scroll view can rest at: never above the top, never past the last full viewport. */
export function clampOffset(y: number, content: number, viewport: number) {
  return Math.max(t.space.none, Math.min(y, Math.max(t.space.none, content - viewport)));
}

/** The offset that sets a target `lead` points below the top of the viewport, as far as the content allows. */
export function revealOffset(targetY: number, content: number, viewport: number, lead: number = craft.scroll.entryLead) {
  return clampOffset(targetY - lead, content, viewport);
}

/**
 * Margin's single page scroller. Each tab root keeps its own offset: leaving a page records where it rested and
 * returning puts it back before the frame is shown, then settles it against the page's measured content.
 * A Coach entry is revealed by measuring its row against the scroll content itself, so the result does not depend on
 * window geometry, the top bar or a capture pass. Reduce Motion turns every programmatic scroll into an instant jump.
 */
export function useMarginScroll(screen: ScreenId, reducedMotion: boolean) {
  const scrollRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  const offsets = useRef<Partial<Record<ScreenId, number>>>({});
  const offset = useRef(0), viewport = useRef(0), content = useRef(0);
  const restore = useRef<number | null>(null), reveal = useRef<string | null>(null);
  const targets = useRef(new Map<string, Measurable>());
  const motion = useRef(reducedMotion);
  motion.current = reducedMotion;
  const [scrolled, setScrolledState] = useState(false);
  const scrolledNow = useRef(false);
  const setScrolled = useCallback((next: boolean) => {
    if (scrolledNow.current === next) return;
    scrolledNow.current = next;
    setScrolledState(next);
  }, []);
  const registry = useMemo<Registry>(() => ({
    register: (id, node) => { if (node) targets.current.set(id, node); else targets.current.delete(id); },
  }), []);

  const jump = useCallback((y: number) => {
    scrollRef.current?.scrollTo({ y, animated: false });
    offset.current = y;
    setScrolled(y > t.space.none);
  }, [setScrolled]);

  /**
   * Settles a pending restore against the destination page's first measured content. A page shorter than its old
   * offset rests at its end, as the native scroll view would after the content shrank.
   */
  const settleRestore = useCallback(() => {
    const target = restore.current;
    if (target === null) return;
    restore.current = null;
    const y = clampOffset(target, content.current, viewport.current);
    if (y !== offset.current) jump(y);
  }, [jump]);

  const settleReveal = useCallback(() => {
    const id = reveal.current, node = id ? targets.current.get(id) : undefined, ancestor = contentRef.current;
    if (!id || !node || !ancestor) return;
    node.measureLayout(ancestor, (_x, y) => {
      if (reveal.current !== id) return;
      reveal.current = null;
      scrollRef.current?.scrollTo({ y: revealOffset(y, content.current, viewport.current), animated: !motion.current });
    });
  }, []);

  // A page change restores the destination's offset before the new page is painted.
  useLayoutEffect(() => {
    const target = restore.current;
    if (target === null) return;
    scrollRef.current?.scrollTo({ y: target, animated: false });
    if (target === t.space.none) restore.current = null;
  }, [screen]);

  const leave = useCallback((from: ScreenId, to: ScreenId) => {
    offsets.current[from] = offset.current;
    const target = offsets.current[to] ?? t.space.none;
    restore.current = target;
    reveal.current = null;
    offset.current = target;
    setScrolled(target > t.space.none);
  }, [setScrolled]);

  const toTop = useCallback(() => {
    restore.current = null;
    reveal.current = null;
    scrollRef.current?.scrollTo({ y: t.space.none, animated: !motion.current });
    if (motion.current) { offset.current = t.space.none; setScrolled(false); }
  }, [setScrolled]);

  const revealEntry = useCallback((id: string) => { reveal.current = id; }, []);

  const onScroll = useCallback((event: ScrollEvent) => {
    offset.current = event.nativeEvent.contentOffset.y;
    setScrolled(offset.current > t.space.none);
  }, [setScrolled]);
  const onScrollEnd = useCallback((event: ScrollEvent) => { offset.current = event.nativeEvent.contentOffset.y; }, []);
  // A finger on the page always wins over a restore or reveal that is still waiting for content.
  const onScrollBeginDrag = useCallback(() => { restore.current = null; reveal.current = null; }, []);
  const onViewportLayout = useCallback((event: LayoutChangeEvent) => { viewport.current = event.nativeEvent.layout.height; }, []);
  const onContentSizeChange = useCallback((_width: number, height: number) => {
    content.current = height;
    settleRestore();
    settleReveal();
  }, [settleRestore, settleReveal]);
  // The content wrapper lays out in the same pass as a new entry, so its height is never stale when the entry is measured.
  const onContentLayout = useCallback((event: LayoutChangeEvent) => {
    content.current = event.nativeEvent.layout.height + t.layout.scrollBottomPad;
    settleRestore();
    settleReveal();
  }, [settleRestore, settleReveal]);

  return useMemo(() => ({
    scrollRef, contentRef, registry, scrolled, leave, toTop, revealEntry,
    onScroll, onScrollEnd, onScrollBeginDrag, onViewportLayout, onContentSizeChange, onContentLayout,
  }), [registry, scrolled, leave, toTop, revealEntry, onScroll, onScrollEnd, onScrollBeginDrag, onViewportLayout, onContentSizeChange, onContentLayout]);
}
