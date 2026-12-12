// Whether the movement figure on a detail page has been scrolled out of view. The detail page is hosted in the shared
// Sheet (the movement library, the picker's About page and the plan editor's Demo and cues), and a sheet reports no
// scroll offset, so the figure measures its own bounds in the window instead: on layout, and every short while for as long
// as a demo can be playing after an arrival or a touch. Outside that window nothing is measured and the figure counts as
// in view, so a still figure never wakes the JS thread and a Replay tap is never refused on stale bounds.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useWindowDimensions, type View } from 'react-native';
import { motionDuration } from '../shared/motion';
import { t } from '../shared/tokens';
import { isOffscreen } from './windowing';

/** How often the figure checks where it is while a demo can be playing. */
export const FIGURE_POLL_MS = motionDuration.base;
/** A figure with no more than this much showing counts as out of view (the workout screen uses the same allowance). */
export const FIGURE_SLACK = t.space.s24;

export type FigureVisibility = {
  ref: RefObject<View | null>;
  offscreen: boolean;
  /** Give to the figure's frame: a layout change is measured at once. */
  onLayout: () => void;
  /** Give to the figure's frame: a touch on the figure proves it is in view, and a replay may follow. */
  onTouchStart: () => void;
};

/**
 * `active` is false while the page is not presented, under Reduce Motion, and for a movement with no demo: nothing can
 * play then. `watchKey` changes on each arrival; `watchMs` is how long a demo can run after one.
 */
export function useFigureVisibility({ active, watchKey, watchMs }: { active: boolean; watchKey: string; watchMs: number }): FigureVisibility {
  const ref = useRef<View | null>(null);
  const { height } = useWindowDimensions();
  const viewportBottom = useRef(height);
  viewportBottom.current = height;
  const [offscreen, setOffscreen] = useState(false);
  const [touchSeq, setTouchSeq] = useState(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const measure = useCallback(() => {
    const node = ref.current;
    if (!node || typeof node.measureInWindow !== 'function') return;
    node.measureInWindow((_x, y, _width, figureHeight) => {
      if (!alive.current) return;
      // The window's top edge is the most conservative top: a figure is never suspended while any of it can be seen.
      setOffscreen(isOffscreen({ y, height: figureHeight }, { top: 0, bottom: viewportBottom.current }, FIGURE_SLACK));
    });
  }, []);

  useEffect(() => {
    if (!active) {
      setOffscreen(false);
      return undefined;
    }
    measure();
    let left = Math.max(1, Math.ceil(watchMs / FIGURE_POLL_MS));
    const timer = setInterval(() => {
      left -= 1;
      if (left > 0) { measure(); return; }
      clearInterval(timer);
      // Nothing can be playing any more; a later replay starts from a touch on the figure, which is in view.
      if (alive.current) setOffscreen(false);
    }, FIGURE_POLL_MS);
    return () => clearInterval(timer);
  }, [active, watchKey, watchMs, touchSeq, measure]);

  const onLayout = useCallback(() => { if (active) measure(); }, [active, measure]);
  const onTouchStart = useCallback(() => {
    setOffscreen(false);
    setTouchSeq((n) => n + 1);
  }, []);
  return { ref, offscreen, onLayout, onTouchStart };
}
