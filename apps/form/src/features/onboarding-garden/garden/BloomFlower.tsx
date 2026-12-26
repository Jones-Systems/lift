// One large flower seen from the front. It opens a petal group at a time and settles its heart when the last one is out.
import { memo, useEffect } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { motion, palettes, type FlowerKind } from '../tokens';
import { petal, ring, str, type Shape } from './geom';
import { area, box, point } from './parts';
import { petalLight, petalShade, tones } from './scenetokens';

/** Length, width, belly, tip of the outer and inner petals, and the radius of the heart. */
const cuts: Readonly<Record<FlowerKind, { outer: Shape; inner: Shape; outR: number; inR: number; heart: number }>> = {
  sunflower: { outer: petal(34, 19, 0.5, 0.1, 0.5), inner: petal(27, 16, 0.5, 0.12, 0.5), outR: 14, inR: 13, heart: 16 },
  bellflower: { outer: petal(42, 25, 0.52, 0.02, 0.4), inner: petal(27, 14, 0.5, 0.05, 0.4), outR: 6, inR: 5, heart: 6 },
  poppy: { outer: petal(42, 40, 0.7, 0.85, 0.2), inner: petal(33, 31, 0.7, 0.85, 0.2), outR: 6, inR: 4, heart: 10 },
  dahlia: { outer: petal(32, 19, 0.66, 0.5, 0.5), inner: petal(24, 16, 0.66, 0.5, 0.5), outR: 17, inR: 9, heart: 9 },
  tulip: { outer: petal(42, 27, 0.5, 0.2, 0.4), inner: petal(32, 19, 0.5, 0.25, 0.4), outR: 5, inR: 4, heart: 7 },
};

const Group = memo(function Group({ kind, layer, index, total, open, unit, clear, reduceMotion }: { kind: FlowerKind; layer: 'outer' | 'inner'; index: number; total: number; open: boolean; unit: number; clear: boolean; reduceMotion: boolean }) {
  const each = total <= 4 ? 3 : total <= 7 ? 2 : 1, n = total * each, cutting = cuts[kind], palette = palettes[clear ? 'clear' : 'standard'];
  const [main, deep] = palette.flower[kind], out = layer === 'outer';
  const v = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) v.value = open ? 1 : 0;
    else v.value = withDelay(out ? 0 : motion.leafStep, withSpring(open ? 1 : 0, { ...motion.petal, reduceMotion: ReduceMotion.Never }));
  }, [open, out, reduceMotion, v]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - v.value) * -46}deg` }, { scale: 0.26 + 0.74 * v.value }] }), [v]);
  const shapes = ring(out ? cutting.outer : cutting.inner, n, { r0: out ? cutting.outR : cutting.inR, start: out ? 0 : 180 / n, from: index * each, to: (index + 1) * each, wobble: 2 });
  const fold = ring([['M', 0, -5], ['Q', 1, -13, 0, -22]], n, { r0: out ? cutting.outR + 4 : cutting.inR + 1, start: out ? 0 : 180 / n, from: index * each, to: (index + 1) * each, wobble: 2 });
  return <Animated.View style={[point(0, 0), turn]}><Svg style={box(-50 * unit, -50 * unit)} width={100 * unit} height={100 * unit} viewBox="-50 -50 100 100">
    <Path d={str(...shapes)} fill={out ? deep : main} />{clear ? null : <Path d={str(...fold)} stroke={out ? petalShade[kind] : petalLight[kind]} strokeWidth={1.7} strokeLinecap="round" fill="none" opacity={0.75} />}
  </Svg></Animated.View>;
});

export function BloomFlower({ kind, size, petals, total, clear = false, reduceMotion = false }: { kind: FlowerKind; size: number; petals: number; total: number; clear?: boolean; reduceMotion?: boolean }) {
  const count = Math.max(1, Math.round(total)), full = petals >= count, unit = size / 100, palette = palettes[clear ? 'clear' : 'standard'];
  const heart = useSharedValue(full ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) heart.value = full ? 1 : 0;
    else heart.value = withSpring(full ? 1 : 0, { damping: 8, stiffness: 130, mass: 0.8, reduceMotion: ReduceMotion.Never });
  }, [full, reduceMotion, heart]);
  const settle = useAnimatedStyle(() => ({ transform: [{ scale: 0.72 + 0.28 * heart.value }] }), [heart]);
  const r = cuts[kind].heart, seeds = [...Array(kind === 'sunflower' ? 34 : 9)].map((_, i) => { const d = kind === 'sunflower' ? 2.35 * Math.sqrt(i + 1) : r * 0.78, a = kind === 'sunflower' ? i * 2.39996 : (i / 9) * Math.PI * 2; return [d * Math.cos(a), d * Math.sin(a)] as const; });
  const groups = [...Array(count).keys()];
  return <View style={{ width: size, height: size }} pointerEvents="none"><View style={area(size / 2, size / 2, 0, 0)}>
    {groups.map(i => <Group key={`o${i}`} kind={kind} layer="outer" index={i} total={count} open={i < petals} unit={unit} clear={clear} reduceMotion={reduceMotion} />)}
    {groups.map(i => <Group key={`i${i}`} kind={kind} layer="inner" index={i} total={count} open={i < petals} unit={unit} clear={clear} reduceMotion={reduceMotion} />)}
    <Animated.View style={[point(0, 0), settle]}><Svg style={box(-20 * unit, -20 * unit)} width={40 * unit} height={40 * unit} viewBox="-20 -20 40 40">
      <Circle r={r} fill={palette.flower[kind][2]} />{seeds.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={kind === 'sunflower' ? 0.95 : 1.3} fill={kind === 'sunflower' ? (i > 18 ? palette.flower.sunflower[1] : tones.seedDot) : kind === 'poppy' ? tones.stamen : palette.flower[kind][1]} />)}
      {kind === 'poppy' ? <G><Circle r={4.4} fill={tones.pod} /><Path d={str(...ring([['M', 0, 0], ['L', 0, -3.6]], 6))} stroke={tones.podDeep} strokeWidth={1} strokeLinecap="round" /></G> : null}
    </Svg></Animated.View>
  </View></View>;
}
