import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Image, Platform } from 'react-native';
import type { Movement } from '../../athlete/contract';
import type { Place } from './place';
import { poses } from './stills';
import { step } from './still.tokens';

type Props = { movement: Movement; place: Place; /** True steps gently through the key poses. */ playing?: boolean; at?: number; onRep?: (count: number) => void };

/**
 * Pictures of the same 3D person, for devices that cannot draw the person live. Every pose stays loaded. The next one
 * arrives over the one before, which only then leaves, so the person is never missing or see-through.
 */
export function Still({ movement, place, playing, at, onRep }: Props) {
  const frames = poses[movement];
  const [turn, setTurn] = useState(0);
  const rep = useRef(onRep);
  rep.current = onRep;
  const now = at === undefined ? turn % frames.length : Math.round(at * frames.length) % frames.length;
  const shown = useRef(now);
  const looks = useRef(frames.map((_, i) => new Animated.Value(i === now ? 1 : 0))).current;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setTurn(n => n + 1), step.hold);
    return () => clearInterval(timer);
  }, [playing]);
  useEffect(() => { if (playing && turn && turn % frames.length === 0) rep.current?.(turn / frames.length); }, [turn, playing, frames.length]);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = now;
    if (before === now) return;
    const settle = () => looks.forEach((look, i) => look.setValue(i === now ? 1 : 0));
    if (!playing) { settle(); return; }
    looks.forEach((look, i) => { if (i !== before) look.setValue(0); });
    const fade = (look: Animated.Value, toValue: number) => Animated.timing(look, { toValue, duration: step.fade, useNativeDriver: Platform.OS !== 'web', isInteraction: false });
    const change = Animated.sequence([fade(looks[now], 1), fade(looks[before], 0)]);
    change.start();
    return () => { change.stop(); settle(); };
  }, [now, playing, looks]);
  const box = { left: place.x - place.w / 2, top: place.y - place.h / 2, width: place.w, height: place.h };
  return <>{frames.map((source, i) => <Animated.View key={i} pointerEvents="none" style={[step.box, box, { zIndex: i === now ? 1 : 0, opacity: looks[i] }]}>
    <Image accessible={false} source={source} resizeMode="contain" style={step.fill} />
  </Animated.View>)}</>;
}
