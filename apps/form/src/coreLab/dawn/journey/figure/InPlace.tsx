import { useLayoutEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { fit, FRAMES } from '../../../athlete3d/frames';
import type { MoveId } from '../../../athlete3d/moves';
import { STILLS } from './stills';

type Box = { width: number; height: number };
/** The still of an exercise at the exact size and place the live person has in this box. Fills its parent. Nobody moves here, so it always shows the pose that explains the exercise best. */
export function StillInPlace({ id }: { id: MoveId; explains?: boolean }) {
  const [{ width, height }, setBox] = useState<Box>({ width: 0, height: 0 });
  const measure = (box: Box) => setBox(was => (was.width === box.width && was.height === box.height ? was : { width: box.width, height: box.height }));
  const own = useRef<View | null>(null);
  // Where the platform can say its size at once, the picture is there in the first frame.
  useLayoutEffect(() => { const box = (own.current as unknown as { getBoundingClientRect?(): Box } | null)?.getBoundingClientRect?.(); if (box?.width) measure(box); }, []);
  const live = fit(FRAMES[id], width, height), size = live.metre / fit(FRAMES[id], 1, 1).metre;
  return (
    <View ref={own} onLayout={e => measure(e.nativeEvent.layout)} style={StyleSheet.absoluteFill}>
      {width > 0 && <Image accessible={false} aria-hidden source={STILLS[id]} resizeMode="contain" style={{ position: 'absolute', width: size, height: size, left: (width - size) / 2, top: live.floor - fit(FRAMES[id], 1, 1).floor * size }} />}
    </View>
  );
}

/** Pictures come with the app here, so there is nothing to fetch ahead of time. */
export const preloadStills = () => {};
