import { useCallback, useLayoutEffect, useRef } from 'react';
import { Platform, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, type View } from 'react-native';

/** Where the chat should rest: at its newest message, or with one message in view. */
export type Rest = { end: true } | { id: string; edge: 'top' | 'bottom' };
const settling = 700;
const margin = 10;

/**
 * Keeps the chat where it belongs. It opens at the newest message before the first picture is drawn, stays there while
 * the composer grows, and brings a message into view on request. The moment someone scrolls, their hand wins.
 * An empty room (no `first`) simply starts at the top.
 * `answering` is the message being replied to. It stays in sight above the field as the reply gets longer.
 */
export function useChatScroll(first: Rest | null, reduced: boolean, answering?: string) {
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const nodes = useRef(new Map<string, View>());
  const goal = useRef<{ rest: Rest; until: number; smooth: boolean } | null>(first && { rest: first, until: Date.now() + settling, smooth: false });
  const size = useRef({ height: 0, content: 0, offset: 0 });

  const settle = useCallback(() => {
    const target = goal.current;
    if (!target || Date.now() > target.until) return;
    const animated = target.smooth && !reduced;
    const { rest } = target;
    if ('end' in rest) { scroll.current?.scrollToEnd({ animated }); return; }
    const node = nodes.current.get(rest.id);
    if (!node || !content.current) return;
    const go = (y: number, height: number, view: number) => {
      const top = Math.max(0, y - margin);
      // A tall message shows its beginning rather than its end.
      const to = rest.edge === 'top' || height + margin * 2 > view ? top : Math.max(0, y + height + margin - view);
      scroll.current?.scrollTo({ y: to, animated });
    };
    if (Platform.OS === 'web') {
      const [at, from, box] = [node, content.current, scroll.current?.getScrollableNode?.()].map(item =>
        item instanceof HTMLElement ? item.getBoundingClientRect() : null);
      if (at && from) go(at.top - from.top, at.height, box?.height ?? size.current.height);
    } else node.measureLayout(content.current, (_x, y, _w, height) => go(y, height, size.current.height));
  }, [reduced]);

  const rest = useCallback((where: Rest, smooth = true) => {
    goal.current = { rest: where, until: Date.now() + settling, smooth };
  }, []);
  const register = useCallback((id: string, node: View | null) => {
    if (node) nodes.current.set(id, node); else nodes.current.delete(id);
  }, []);
  // Runs before paint on the web, so opening never shows the top first.
  useLayoutEffect(settle);

  const letGo = () => { goal.current = null; };
  const web: object = Platform.OS === 'web' ? { onWheel: letGo, onTouchMove: letGo } : {};
  return {
    scroll, content, rest, register,
    scrollProps: {
      ...web,
      scrollEventThrottle: 16,
      onScrollBeginDrag: letGo,
      onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
        const was = size.current;
        const atEnd = was.height > 0 && was.content - was.offset - was.height < margin * 2;
        size.current = { ...was, height: layout.height };
        if (goal.current && Date.now() < goal.current.until) settle();
        else if (answering) { goal.current = { rest: { id: answering, edge: 'bottom' }, until: Date.now() + settling, smooth: false }; settle(); }
        else if (atEnd) scroll.current?.scrollToEnd({ animated: false });
      },
      onContentSizeChange: (_width: number, height: number) => { size.current.content = height; settle(); },
      onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => { size.current.offset = nativeEvent.contentOffset.y; },
    },
  };
}
