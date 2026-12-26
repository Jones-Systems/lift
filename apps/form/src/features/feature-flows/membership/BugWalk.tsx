// The ladybug looking for something: it stops, searches, then walks on to the next spot, resting between walks. Used on
// the open book while a membership can't be confirmed, and along the ground of the sheet while purchases are looked up.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { Ladybug, LADYBUG_RATIO, type BugMood } from '../friendly/Ladybug';
import { book } from './tokens';

export function BugWalk({ k, quick, stops = book.bug.stops, baseY = book.bug.baseY, size = book.bug.size, searching = true, rest = 'idle', home = 0 }: {
  /** Points per stage unit. */
  k: number;
  /** Shorter looks between walks, while a check is running. */
  quick?: boolean;
  stops?: readonly number[]; baseY?: number; size?: number;
  /** False: it walks back to stop `home` and stays there in the `rest` mood. */
  searching?: boolean; rest?: BugMood; home?: number;
}) {
  const reduced = useReduceMotion();
  const [walking, setWalking] = useState(false);
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const x = useSharedValue(stops[home] * k);
  const here = useRef(home);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const go = (to: number, then?: () => void) => {
      setFacing(stops[to] < stops[here.current] ? 'left' : 'right');
      setWalking(true);
      here.current = to;
      x.value = withTiming(stops[to] * k, timingConfig(book.bug.walkMs, reduced, motionEasing.inOut));
      timers.push(setTimeout(() => { setWalking(false); then?.(); }, reduced ? 0 : book.bug.walkMs));
    };
    if (reduced) { x.value = stops[here.current] * k; return undefined; }
    const look = () => {
      timers.push(setTimeout(() => go((here.current + 1) % stops.length, look), quick ? book.bug.quickLookMs : book.bug.lookMs));
    };
    x.value = withTiming(stops[here.current] * k, timingConfig(book.bug.walkMs, false, motionEasing.inOut));
    if (searching) look();
    else if (here.current !== home) go(home);
    return () => { timers.forEach(clearTimeout); cancelAnimation(x); setWalking(false); };
  }, [k, quick, searching, home, reduced, stops, x]);

  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const width = size * k;
  return (
    <Reanimated.View pointerEvents="none" style={[s.bug, { top: baseY * k - width * LADYBUG_RATIO, left: -width / 2 }, place]}>
      <Ladybug size={width} mood={walking ? 'walk' : searching ? 'search' : rest} facing={facing} />
    </Reanimated.View>
  );
}

const s = StyleSheet.create({ bug: { position: 'absolute' } });
