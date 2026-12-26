// Brings a piece of a page clear of the paper hill that covers its foot: just far enough, and not at all when it already shows.
import type { RefObject } from 'react';
import type { ScrollView, View } from 'react-native';
import { report } from './report-tokens';

export function reveal(item: View | null, { page, scroll, at, foot, animated }: {
  /** The view the page scrolls in, what scrolls it, and how far it has scrolled. */
  page: RefObject<View | null>; scroll: RefObject<ScrollView | null>; at: number;
  /** How much of the foot of `page` the hill and its mist cover. */
  foot: number; animated: boolean;
}): void {
  if (!item || !page.current) return;
  page.current.measureInWindow((_px, top, _pw, height) => item.measureInWindow((_x, y, _w, tall) => {
    const first = y - top - report.revealTop;
    const over = y + tall - (top + height - foot);
    // What is taller than the room shows from its first line.
    const by = first < 0 ? first : Math.min(over, first);
    if (by > 0 || first < 0) scroll.current?.scrollTo({ y: Math.max(0, at + by), animated });
  }));
}
