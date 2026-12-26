// One breeze crosses the garden as a wave. Three channels take turns, so a new breeze never cuts off the last one.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Easing, ReduceMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { motion } from '../tokens';
import { scene } from './scenetokens';

export type Wind = Readonly<{
  a: SharedValue<number>; b: SharedValue<number>; c: SharedValue<number>;
  pa: SharedValue<number>; pb: SharedValue<number>; pc: SharedValue<number>;
  /** Rain passing over: 0 none .. 1 gone. */
  rain: SharedValue<number>;
}>;

/** A push, then a swing back past upright, then rest. `s` is seconds since the wave arrived. */
function swing(s: number): number {
  'worklet';
  return s <= 0 ? 0 : Math.exp(-1.45 * s) * Math.sin(3.9 * s) * 1.7;
}
function channel(p: number, power: number, across: number, lag: number): number {
  'worklet';
  if (p >= 1 || p <= 0 || power === 0) return 0;
  return power * swing((p * scene.breezeSpan) / 1000 - ((power > 0 ? across : 1 - across) * scene.breezeDelay) / 1000 - lag);
}

/** How hard the wind pushes at `across` (0 left .. 1 right), -1..1 or so. `lag` in seconds. */
export function gust(w: Wind, across: number, lag: number): number {
  'worklet';
  return channel(w.a.value, w.pa.value, across, lag) + channel(w.b.value, w.pb.value, across, lag) + channel(w.c.value, w.pc.value, across, lag);
}

/** Drops landing: a few quick dips that die away. */
export function patter(w: Wind, seed: number): number {
  'worklet';
  const r = w.rain.value;
  if (r <= 0 || r >= 1) return 0;
  const s = (r * motion.rain) / 1000 - 0.35 - seed * 0.4;
  return s <= 0 ? 0 : Math.exp(-2.2 * s) * Math.sin(17 * s);
}

export function useWind(breeze: Readonly<{ id: number; direction: 1 | -1 }>, shower: number, reduceMotion: boolean): Wind {
  const a = useSharedValue(1), b = useSharedValue(1), c = useSharedValue(1);
  const pa = useSharedValue(0), pb = useSharedValue(0), pc = useSharedValue(0), rain = useSharedValue(1);
  const wind = useMemo<Wind>(() => ({ a, b, c, pa, pb, pc, rain }), [a, b, c, pa, pb, pc, rain]);
  const turn = useRef(0);
  const blow = useCallback((power: number) => {
    const [go, force] = ([[a, pa], [b, pb], [c, pc]] as const)[turn.current % 3]!;
    turn.current += 1;
    force.value = power;
    go.value = 0;
    go.value = withTiming(1, { duration: scene.breezeSpan, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
  }, [a, b, c, pa, pb, pc]);
  const seen = useRef(breeze.id), lastRain = useRef(shower);
  useEffect(() => {
    if (seen.current === breeze.id) return;
    seen.current = breeze.id;
    if (!reduceMotion) blow(breeze.direction);
  }, [breeze.id, breeze.direction, reduceMotion, blow]);
  useEffect(() => {
    if (lastRain.current === shower) return;
    lastRain.current = shower;
    if (reduceMotion || !shower) return;
    rain.value = 0;
    rain.value = withTiming(1, { duration: motion.rain, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
  }, [shower, reduceMotion, rain]);
  useEffect(() => {
    if (reduceMotion) return undefined;
    let side: 1 | -1 = 1;
    const timer = setInterval(() => { side = side === 1 ? -1 : 1; blow(side * scene.restAmount); }, scene.restBreeze);
    return () => clearInterval(timer);
  }, [reduceMotion, blow, breeze.id]);
  return wind;
}
