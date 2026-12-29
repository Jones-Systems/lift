import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform } from 'react-native';
import type { Movement } from '../../athlete/contract';
import type { Place } from './place';
import { poses } from './stills';
import { step } from './still.tokens';

type Props = { movement: Movement; place: Place; /** True steps gently through the key poses. */ playing?: boolean; at?: number; onRep?: (count: number) => void };

/** Pictures of the same 3D person, for devices that cannot draw the person live. */
export function Still({ movement, place, playing, at, onRep }: Props) {
  const frames = poses[movement];
  const [turn, setTurn] = useState(0);
  const rep = useRef(onRep);
  rep.current = onRep;
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setTurn(n => n + 1), step.hold);
    return () => clearInterval(timer);
  }, [playing]);
  useEffect(() => {
    if (!playing || !turn) return;
    if (turn % frames.length === 0) rep.current?.(turn / frames.length);
    fade.setValue(0);
    const change = Animated.timing(fade, { toValue: 1, duration: step.fade, useNativeDriver: Platform.OS !== 'web', isInteraction: false });
    change.start();
    return () => change.stop();
  }, [turn, playing, fade, frames.length]);
  const now = at === undefined ? turn % frames.length : Math.round(at * frames.length) % frames.length;
  const before = (now + frames.length - 1) % frames.length;
  const box = { position: 'absolute' as const, left: place.x - place.w / 2, top: place.y - place.h / 2, width: place.w, height: place.h };
  return <>
    {playing && turn > 0 && <Animated.View style={[box, { opacity: fade.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      <Image accessible={false} source={frames[before]} resizeMode="contain" style={step.fill} />
    </Animated.View>}
    <Animated.View style={[box, playing && turn > 0 && { opacity: fade }]}>
      <Image accessible={false} source={frames[now]} resizeMode="contain" style={step.fill} />
    </Animated.View>
  </>;
}
