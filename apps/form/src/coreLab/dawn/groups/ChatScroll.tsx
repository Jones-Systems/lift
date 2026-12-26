import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Platform, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, type View } from 'react-native';

/** Where the chat should rest: at its newest message, or with one message in view. `near` moves no more than it has to. */
export type Rest = { end: true } | { id: string; edge: 'top' | 'bottom' | 'near' };
/** What someone said, without the replies under it. Each message registers this part under its own name. */
export const headOf = (id: string) => `${id}/said`;
const settling = 700;
/** Keeps what matters clear of the soft edges above and below. */
const margin = 16;

/** Less than this is a browser's own bar coming or going, not a keyboard. */
const keyboard = 120;

/**
 * A phone browser's keyboard lies over the page and pushes it up without making it smaller. This is how much of a
 * view that puts out of sight, so the chat can keep to what can really be seen.
 */
export function useOutOfSight(view: RefObject<View | null>) {
  const [out, setOut] = useState({ top: 0, bottom: 0 });
  useEffect(() => {
    const seen = Platform.OS === 'web' && typeof window !== 'undefined' ? window.visualViewport : null;
    if (!seen) return;
    const look = () => {
      const node: unknown = view.current;
      if (!(node instanceof HTMLElement)) return;
      const box = node.getBoundingClientRect();
      const up = box.height > 0 && seen.scale < 1.05 && document.documentElement.clientHeight - seen.height > keyboard;
      const top = up ? Math.max(0, Math.round(seen.offsetTop - box.top)) : 0;
      const bottom = up ? Math.max(0, Math.round(box.bottom - seen.offsetTop - seen.height)) : 0;
      setOut(old => old.top === top && old.bottom === bottom ? old : { top, bottom });
    };
    seen.addEventListener('resize', look);
    seen.addEventListener('scroll', look);
    return () => { seen.removeEventListener('resize', look); seen.removeEventListener('scroll', look); };
  }, [view]);
  return out;
}

/**
 * Keeps the chat where it belongs. It opens at the newest message before the first picture is drawn, stays there while
 * the composer grows, and brings a message into view on request. The moment someone scrolls, their hand wins.
 * An empty room (no `first`) simply starts at the top.
 * `answering` is what is being replied to. It stays in sight above the field while the keyboard comes and the reply grows.
 */
export function useChatScroll({ first, reduced, answering, cover, lid, moved }: {
  first: Rest | null; reduced: boolean; answering?: string;
  /** The space kept free at the top of the content, and how much of the view the header lies over right now. */
  cover: number; lid(): number;
  moved(offset: number, range: number, hand: boolean): void;
}) {
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const nodes = useRef(new Map<string, View>());
  const goal = useRef<{ rest: Rest; until: number; smooth: boolean } | null>(first && { rest: first, until: Date.now() + settling, smooth: false });
  const size = useRef({ height: 0, content: 0, offset: 0 });
  /** Until when a scroll is the chat's own doing. */
  const own = useRef(0);

  const toEnd = useCallback((animated: boolean) => {
    own.current = Date.now() + settling;
    scroll.current?.scrollToEnd({ animated });
  }, []);
  const settle = useCallback(() => {
    const target = goal.current;
    if (!target || Date.now() > target.until) return;
    const animated = target.smooth && !reduced;
    const { rest } = target;
    if ('end' in rest) { toEnd(animated); return; }
    const node = nodes.current.get(rest.id);
    if (!node || !content.current) return;
    const go = (y: number, height: number, offset: number, below: number) => {
      const above = lid();
      // A tall message shows its beginning rather than its end.
      const spare = below - above - height, tall = spare < 0;
      const air = tall ? margin / 2 : Math.min(margin, spare / 2);
      const top = y - air - above, bottom = y + height + air - below;
      let to = rest.edge === 'top' || tall ? top : rest.edge === 'bottom' ? bottom : Math.min(top, Math.max(bottom, offset));
      // With the landscape gone, the space kept free for it is not left standing empty.
      if (rest.edge === 'near' && !above) to = Math.max(to, Math.min(top, cover));
      own.current = Date.now() + settling;
      scroll.current?.scrollTo({ y: Math.max(0, to), animated });
    };
    if (Platform.OS === 'web') {
      const view: unknown = scroll.current?.getScrollableNode?.();
      const at: unknown = node, from: unknown = content.current;
      if (!(at instanceof HTMLElement && from instanceof HTMLElement && view instanceof HTMLElement)) return;
      const [spot, all, box] = [at, from, view].map(item => item.getBoundingClientRect());
      go(spot.top - all.top, spot.height, view.scrollTop, box.height);
    } else node.measureLayout(content.current, (_x, y, _w, height) => go(y, height, size.current.offset, size.current.height));
  }, [reduced, cover, lid, toEnd]);

  const rest = useCallback((where: Rest, smooth = true) => {
    goal.current = { rest: where, until: Date.now() + settling, smooth };
  }, []);
  const register = useCallback((id: string, node: View | null) => {
    if (node) nodes.current.set(id, node); else nodes.current.delete(id);
  }, []);
  // Runs before paint on the web, so opening never shows the top first.
  useLayoutEffect(settle);

  const letGo = () => { goal.current = null; own.current = 0; };
  const web: object = Platform.OS === 'web' ? { onWheel: letGo, onTouchMove: letGo } : {};
  return {
    scroll, content, rest, register,
    scrollProps: {
      ...web,
      scrollEventThrottle: 16,
      onScrollBeginDrag: letGo,
      onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
        // Another tab is in front. Keep the last real size, so coming back changes nothing.
        if (!layout.height) return;
        const was = size.current;
        const atEnd = was.height > 0 && was.content - was.offset - was.height < margin * 2;
        size.current = { ...was, height: layout.height };
        if (goal.current && Date.now() < goal.current.until) settle();
        else if (answering) { rest({ id: answering, edge: 'near' }, false); settle(); }
        else if (atEnd) toEnd(false);
      },
      onContentSizeChange: (_width: number, height: number) => { if (height) size.current.content = height; settle(); },
      onScroll: ({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (!layoutMeasurement.height) return;
        size.current.offset = contentOffset.y;
        moved(contentOffset.y, contentSize.height - layoutMeasurement.height, Date.now() > own.current);
      },
    },
  };
}
