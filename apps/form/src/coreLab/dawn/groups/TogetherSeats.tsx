// The faces around the sun. Only people who came have a place, so nobody can be missing.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Face } from '../../groups/art';
import { crew } from './crew.tokens';
import { sunrise } from './Horizon';
import { together } from './horizon.tokens';
import type { Identity } from './model';
import { Warmth } from './TogetherLight';

export type Place = { x: number; y: number; angle: number };

/** Spreads the places evenly around the top of the sky, from the left hill to the right one, the way the sun travels. */
export function placesFor(count: number, radius: number): Place[] {
  const { edge, apart } = together.seats;
  const step = count > 1 ? Math.min(apart, (180 - 2 * edge) / (count - 1)) : 0;
  return Array.from({ length: count }, (_, i) => {
    const degrees = 90 + step * (count - 1) / 2 - i * step;
    const at = degrees * Math.PI / 180;
    return { x: Math.cos(at) * radius, y: -Math.sin(at) * radius, angle: 90 - degrees };
  });
}

/** Someone who checks in while the page is open comes up over the hill to their place, the same way the sun does. */
export function Seat({ place, size, who, mine, late }: { place: Place; size: number; who: Identity; mine: boolean; late: boolean }) {
  const reduced = useReduceMotion();
  const still = useRef(reduced).current;
  const x = useSharedValue(place.x);
  const y = useSharedValue(late && !still ? size * 0.7 : place.y);
  useEffect(() => {
    x.value = reduced ? place.x : withSpring(place.x, sunrise);
    y.value = reduced ? place.y : withSpring(place.y, sunrise);
    return () => { cancelAnimation(x); cancelAnimation(y); };
  }, [place.x, place.y, reduced, x, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  return (
    <Animated.View style={[styles.seat, { left: -size / 2, top: -size / 2, width: size, height: size }, style]}>
      <View style={[styles.rim, { borderColor: mine ? crew.color.own : v3.color.edge }]}><Face who={who} size={size - 6} /></View>
    </Animated.View>
  );
}

/** The one open place, and only for the reader: some warmth with their own face faintly in it. It warms up as they choose. */
export function OpenPlace({ place, size, who, warm, plate }: { place: Place; size: number; who: Identity; warm: boolean; plate: string }) {
  const reduced = useReduceMotion();
  const heat = useSharedValue(warm ? 1 : 0);
  useEffect(() => {
    heat.value = reduced ? Number(warm) : withSpring(Number(warm), sunrise);
    return () => cancelAnimation(heat);
  }, [warm, reduced, heat]);
  const glow = useAnimatedStyle(() => ({ transform: [{ scale: 0.82 + 0.28 * heat.value }] }));
  const face = useAnimatedStyle(() => ({ opacity: 0.42 + 0.36 * heat.value }));
  return (
    <View style={[styles.point, { left: place.x, top: place.y }]}>
      <Animated.View style={[styles.point, glow]}><Warmth radius={size * 0.72} /></Animated.View>
      <View style={[styles.faint, { left: -size / 2 + 3, top: -size / 2 + 3, backgroundColor: plate }]}>
        <Animated.View style={face}><Face who={who} size={size - 6} /></Animated.View>
      </View>
    </View>
  );
}

/** Everyone who is already here takes their place in one rise as the page opens. */
export function Rising({ children, distance }: { children: ReactNode; distance: number }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withDelay(60, withSpring(1, sunrise));
    return () => cancelAnimation(up);
  }, [reduced, up]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * distance }] }));
  return <Animated.View style={[styles.point, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  point: { position: 'absolute', width: 0, height: 0 },
  seat: { position: 'absolute' },
  faint: { position: 'absolute', borderRadius: crew.radius.pill, overflow: 'hidden' },
  rim: { flex: 1, borderWidth: v3.stroke.heavy, borderRadius: crew.radius.pill, overflow: 'hidden', backgroundColor: v3.color.edge },
});
