// One planting spot. It keeps the last plant around while that tucks itself away, and shows clover on a rest day.
import { memo, useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { palettes, type FlowerKind } from '../tokens';
import { CloverArt } from './foliage';
import { Plant, type PlantLook } from './Plant';
import { box, point, zoomOf } from './parts';
import { scene, springs } from './scenetokens';

type Living = Readonly<{ id: number; kind: FlowerKind; alive: boolean; wait: number }>;

export const Plot = memo(function Plot({ x, kind, clover, ...look }: Omit<PlantLook, 'kind' | 'startDelay'> & { x: number; kind: FlowerKind | null; clover: boolean; startDelay: number }) {
  const [last, setLast] = useState<FlowerKind | null>(null), [living, setLiving] = useState<readonly Living[]>([]);
  // Decided while rendering, so the new plant is in the first frame after the tap.
  if (kind !== last) {
    setLast(kind);
    // A different flower in the same spot keeps its stem: only the head and leaves change (see Plant).
    setLiving(now => kind && now.some(p => p.alive) ? now.map(p => (p.alive ? { ...p, kind } : p)) : (() => {
      const old = look.reduceMotion ? [] : now.filter(p => p.alive).map(p => ({ ...p, alive: false }));
      return kind ? [...old, { id: (now.at(-1)?.id ?? 0) + 1, kind, alive: true, wait: look.startDelay + (old.length ? scene.tuck * 0.45 : 0) }] : old;
    })());
  }
  const leaving = living.some(p => !p.alive);
  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(() => setLiving(now => now.filter(p => p.alive)), scene.tuck + 120);
    return () => clearTimeout(timer);
  }, [leaving, living]);
  return <View style={point(x, 0)}>
    {clover ? <Clover seed={look.index} clear={look.clear} reduceMotion={look.reduceMotion} /> : null}
    {living.map(p => <Plant key={p.id} {...look} kind={p.kind} alive={p.alive} startDelay={p.wait} />)}
  </View>;
});

/** Something that rises from the ground and stays put, and slides if its spot changes. */
export const Pop = memo(function Pop({ x, y = 0, win, size = 1, shown = true, delay = 0, from = 0, reduceMotion, children }: { x: number; /** Give the window to let the object follow its size. */ win?: SharedValue<number>; size?: number; y?: number; shown?: boolean; delay?: number; from?: number; reduceMotion: boolean; children: React.ReactNode }) {
  const v = useSharedValue(reduceMotion && shown ? 1 : from);
  useEffect(() => {
    v.value = reduceMotion ? (shown ? 1 : 0) : shown ? withDelay(delay, withSpring(1, { ...springs.grow, reduceMotion: ReduceMotion.Never })) : withTiming(0, { duration: scene.tuck * 0.6, reduceMotion: ReduceMotion.Never });
  }, [shown, delay, reduceMotion, v]);
  const across = useSharedValue(x);
  useEffect(() => { across.value = reduceMotion ? x : withSpring(x, { ...springs.move, reduceMotion: ReduceMotion.Never }); }, [x, reduceMotion, across]);
  const style = useAnimatedStyle(() => { const z = win ? zoomOf(win.value) * size : size; return { transform: [{ translateX: across.value }, { scaleX: Math.max(0.001, z * (0.82 + 0.18 * v.value)) }, { scaleY: Math.max(0.001, z * (0.4 + 0.6 * v.value)) }], opacity: Math.min(1, Math.max(0, v.value * 2.4 - 0.1)) }; }, [v, across, win, size]);
  return <Animated.View style={[point(0, y), style]}>{children}</Animated.View>;
});

const Clover = memo(function Clover({ seed, clear, reduceMotion }: { seed: number; clear: boolean; reduceMotion: boolean }) {
  return <Pop x={0} y={-3} delay={seed * 30} reduceMotion={reduceMotion}><Svg style={box(-30, -34)} width={60} height={40} viewBox="-30 -34 60 40"><CloverArt seed={seed} palette={palettes[clear ? 'clear' : 'standard']} fine={!clear} /></Svg></Pop>;
});
