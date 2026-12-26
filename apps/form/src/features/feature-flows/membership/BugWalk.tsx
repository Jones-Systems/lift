// The ladybug on the open book while a membership can't be confirmed. It rests; while a check is really running it walks along the
// front of the page and looks, and when the answer comes it stops where it is.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { Ladybug, LADYBUG_RATIO } from '../friendly/Ladybug';
import { book } from './tokens';

const { stops, walkMs, lookMs, baseY } = book.bug;

export function BugWalk({ k, checking }: {
  /** Points per stage unit. */
  k: number;
  checking: boolean;
}) {
  const reduced = useReduceMotion();
  const [walking, setWalking] = useState(false);
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const x = useSharedValue<number>(stops[0]);
  const here = useRef(0);

  useEffect(() => {
    if (!checking || reduced) return undefined;
    let timer: ReturnType<typeof setTimeout>;
    const look = () => { setWalking(false); timer = setTimeout(walk, lookMs); };
    const walk = () => {
      const to = (here.current + 1) % stops.length;
      setFacing(stops[to] < stops[here.current] ? 'left' : 'right');
      here.current = to;
      setWalking(true);
      x.value = withTiming(stops[to], timingConfig(walkMs, false, motionEasing.inOut));
      timer = setTimeout(look, walkMs);
    };
    look();
    return () => { clearTimeout(timer); cancelAnimation(x); setWalking(false); };
  }, [checking, reduced, x]);

  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * k }] }));
  const width = book.bug.size * k;
  return (
    <Reanimated.View pointerEvents="none" style={[s.bug, { top: baseY * k - width * LADYBUG_RATIO, left: -width / 2 }, place]}>
      <Ladybug size={width} mood={walking ? 'walk' : checking ? 'search' : 'idle'} facing={facing} />
    </Reanimated.View>
  );
}

const s = StyleSheet.create({ bug: { position: 'absolute' } });
