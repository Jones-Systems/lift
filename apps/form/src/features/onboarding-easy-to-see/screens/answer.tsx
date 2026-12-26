// How an answer shows it is chosen when it is part of a picture: a hub that fills with a tick, and a band of colour that
// unrolls behind the words.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useLook } from '../look';
import { Settle, Tick } from '../parts';
import { focus } from '../tokens';
import { pick as P } from './choicetokens';

export function Flag({ left }: { left: number }) {
  const { c, still } = useLook();
  const wide = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) return;
    first.current = false;
    if (still) return;
    wide.value = P.flagFrom; wide.value = withSpring(1, focus.spring);
  }, [still, wide]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleX: wide.value }] }));
  return <Reanimated.View style={[s.flag, { left, backgroundColor: c.chosen, borderColor: c.edge, borderWidth: c.edgeWidth ? c.edgeWidth + 2 : 0 }, motion]} />;
}

/** `hole` is what shows through until it is chosen. `onArt` keeps the ticked hub dark where it sits on bright colours. */
export function Hub({ on, size, hole, onArt }: { on: boolean; size: number; hole: string; onArt?: boolean }) {
  const { c, light } = useLook();
  const [back, tick] = onArt && light === 'sunny' ? [c.onTick, c.tick] : [c.tick, c.onTick];
  return (
    <View style={[s.hub, { width: size, height: size, borderRadius: size / 2, backgroundColor: on ? back : hole, borderColor: on ? tick : c.ink }]}>
      {on ? <Settle from={1.6}><Tick size={size - P.hubEdge} color={tick} back={back} /></Settle> : null}
    </View>
  );
}

const s = StyleSheet.create({
  flag: { position: 'absolute', top: P.flagInset, bottom: P.flagInset, right: 0, borderRadius: P.flagRadius, transformOrigin: 'left center' },
  hub: { alignItems: 'center', justifyContent: 'center', borderWidth: P.hubEdge },
});
