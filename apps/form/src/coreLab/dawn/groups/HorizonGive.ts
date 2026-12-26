// How the room's header gives way. The landscape is drawn once at its full size. Everything here only moves it, so
// nothing under it is laid out again: its land settles behind the tabs, the tabs come up, and the name takes the bar.
import { useEffect } from 'react';
import { cancelAnimation, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import type { HeaderMode } from './shared';

/** Settles without a bounce. */
export const settle = { stiffness: 150, damping: 25, mass: 1, overshootClamping: true } as const;

export type Give = {
  /** 0 is the whole landscape, 1 the slim bar. */
  slim: SharedValue<number>;
  /** 0 while a page shows its own sky behind the header, 1 once the sky is the header's, 2 with hills, 3 with its land back in place. */
  land: SharedValue<number>;
  /** 1 while someone writes and the hills stand where the tabs were. */
  writing: SharedValue<number>;
  /** Heights: the whole landscape, the bar, and the bar with the tabs under it. */
  tall: number; bar: number; under: number;
};
export const landed = 3;

/** Moves the header to what a page needs as it opens. After that the page's own scrolling may take over. */
export function useGive({ page, mode, sky, still, tall, bar, under }: {
  page: string; mode: HeaderMode; sky: boolean; still: boolean; tall: number; bar: number; under: number;
}): Give {
  const to = { slim: mode === 'full' ? 0 : 1, land: sky ? 0 : landed, writing: mode === 'writing' ? 1 : 0 };
  const slim = useSharedValue(to.slim);
  const land = useSharedValue(to.land);
  const writing = useSharedValue(to.writing);
  useEffect(() => {
    slim.value = still ? to.slim : withSpring(to.slim, settle);
    return () => cancelAnimation(slim);
  }, [to.slim, page, still, slim]);
  useEffect(() => {
    // The page with its own sky is already gone, so the header's sky has to be there at once.
    if (to.land > 0) land.value = Math.max(land.value, 1);
    land.value = still ? to.land : withSpring(to.land, settle);
    return () => cancelAnimation(land);
  }, [to.land, still, land]);
  useEffect(() => {
    writing.value = still ? to.writing : withSpring(to.writing, settle);
    return () => cancelAnimation(writing);
  }, [to.writing, still, writing]);
  return { slim, land, writing, tall, bar, under };
}
