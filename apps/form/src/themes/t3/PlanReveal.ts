// Brings a strip that has just been opened into view, moving the page no more than it has to.
import { useEffect, useRef } from 'react';
import { Platform, type View } from 'react-native';
import { useDemo } from '../t3t4-core/app';
import { useScroller } from './stage';

export function useBringIntoView(open: boolean) {
  const { reduceMotion } = useDemo();
  const page = useScroller();
  const node = useRef<View>(null);
  const first = useRef(true);
  useEffect(() => {
    // One that starts open jumps into place; one you open glides.
    const glide = !first.current && !reduceMotion;
    first.current = false;
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => {
      if (Platform.OS === 'web') { (node.current as unknown as Element | null)?.scrollIntoView({ block: 'nearest', behavior: glide ? 'smooth' : 'auto' }); return; }
      page?.frame.current?.measureInWindow((_x, pageTop, _w, pageHeight) => node.current?.measureInWindow((_nx, top, _nw, height) => {
        const above = top - pageTop;
        const below = above + height - pageHeight;
        const by = above < 0 || height > pageHeight ? above : below > 0 ? below : 0;
        if (by) page.list.current?.scrollTo({ y: page.y.current + by, animated: glide });
      }));
    });
    return () => cancelAnimationFrame(frame);
  }, [open, reduceMotion, page]);
  return node;
}
