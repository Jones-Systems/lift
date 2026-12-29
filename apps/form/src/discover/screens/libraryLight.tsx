import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { Ground } from '../paper/Ground';
import { glide } from '../paper/motion';
import { useCalm, useSkin } from '../theme';
import { l } from './library.tokens';

export type Spot = { x: number; y: number; w: number; h: number };
/** Remembers where each choice in a row lies, so the light knows where to go. */
export function useSpots() {
  const [spots, setSpots] = useState<Partial<Record<string, Spot>>>({});
  const measure = useCallback((key: string) => ({ nativeEvent: { layout: { x, y, width: w, height: h } } }: LayoutChangeEvent) =>
    setSpots(was => { const now = was[key]; return now && now.x === x && now.y === y && now.w === w && now.h === h ? was : { ...was, [key]: { x, y, w, h } }; }), []);
  return { spots, measure };
}

/**
 * The one warm light of this design. It lies behind the chosen thing and glides to the next one. Where the words need
 * another colour on the light, `lit` draws them again inside it, so they change exactly where the light passes and are
 * readable all the way. The light then lies on top, so put it after the choices.
 */
export function Light({ spot, color, style, spots, lit }: { spot?: Spot; color?: string; style?: StyleProp<ViewStyle>; spots?: Partial<Record<string, Spot>>; lit?(key: string): ReactNode }) {
  const skin = useSkin();
  const calm = useCalm();
  const placed = useRef(false);
  const at = useRef({ x: new Animated.Value(0), y: new Animated.Value(0), w: new Animated.Value(0), h: new Animated.Value(0) }).current;
  const still = useRef({ left: Animated.multiply(at.x, -1), top: Animated.multiply(at.y, -1) }).current;
  useEffect(() => {
    if (!spot) { placed.current = false; return; }
    if (!placed.current || calm) {
      placed.current = true;
      at.x.setValue(spot.x); at.y.setValue(spot.y); at.w.setValue(spot.w); at.h.setValue(spot.h);
      return;
    }
    const go = (value: Animated.Value, toValue: number) => Animated.timing(value, { toValue, duration: 340, easing: glide, useNativeDriver: false, isInteraction: false });
    const all = Animated.parallel([go(at.x, spot.x), go(at.y, spot.y), go(at.w, spot.w), go(at.h, spot.h)]);
    all.start();
    return () => all.stop();
  }, [spot?.x, spot?.y, spot?.w, spot?.h, calm, at]);
  return spot ? <Animated.View pointerEvents="none" style={[style, l.lightAt, l.clip, { backgroundColor: color ?? skin.sun, left: at.x, top: at.y, width: at.w, height: at.h }]}>
    {lit && spots && <Animated.View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[l.lightAt, still]}>
      {Object.entries(spots).map(([key, place]) => place && <View key={key} style={[l.lightAt, { left: place.x, top: place.y, width: place.w, height: place.h }]}>{lit(key)}</View>)}
    </Animated.View>}
  </Animated.View> : null;
}

/** The same ground as the page, exactly in place, so people slip under the head of the page without an edge. */
export function Backing({ h, shift }: { h: number; shift?: Animated.AnimatedInterpolation<number> }) {
  const { tone } = useSkin();
  return <View pointerEvents="none" style={[l.cover, l.clip]}>
    <Animated.View style={{ height: h, transform: shift ? [{ translateY: shift }] : undefined }}><Ground tone={tone}>{null}</Ground></Animated.View>
  </View>;
}
