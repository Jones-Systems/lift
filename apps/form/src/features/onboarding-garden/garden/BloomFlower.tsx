// One large flower seen from the front. Each repetition opens the next group of petals, ring by ring from the back;
// when the last group is out the heart settles and the whole flower takes one breath.
import { memo, useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { motion, palettes, type FlowerKind, type GardenPalette } from '../tokens';
import { fan, halfOf, noise, petal, place, ring, str, type Shape } from './geom';
import { area, box, point } from './parts';
import { petalLight, petalShade, tones } from './scenetokens';

const never = { reduceMotion: ReduceMotion.Never } as const;
type Tone = 'deep' | 'main' | 'light';
/** One ring of petals: its shape, distance from the middle, about how many go round, colours, and a mark at the base. */
type Ring = Readonly<{ shape: Shape; r0: number; about: number; tone: Tone; folded?: boolean; vein: readonly [number, number]; base?: readonly [number, number]; shut: number }>;
type Bloom = Readonly<{ rings: readonly Ring[]; heart: number }>;

const blooms: Readonly<Record<FlowerKind, Bloom>> = {
  sunflower: { heart: 15, rings: [
    { shape: petal(35, 15, 0.46, 0.04, 0.5), r0: 13.5, about: 16, tone: 'deep', folded: true, vein: [6, 24], shut: 0.46 },
    { shape: petal(29, 14, 0.46, 0.06, 0.5), r0: 12, about: 16, tone: 'main', folded: true, vein: [5, 19], shut: 0.46 },
  ] },
  bellflower: { heart: 5.4, rings: [
    { shape: petal(44, 25, 0.52, 0.02, 0.35), r0: 4.6, about: 8, tone: 'deep', folded: true, vein: [10, 34], shut: 0.4 },
    { shape: petal(31, 18, 0.5, 0.04, 0.35), r0: 3.6, about: 8, tone: 'main', folded: true, vein: [8, 22], base: [15, 7], shut: 0.38 },
  ] },
  poppy: { heart: 10.5, rings: [
    { shape: fan(36, 43), r0: 5, about: 8, tone: 'deep', vein: [16, 35], shut: 0.36 },
    { shape: fan(29, 34), r0: 4, about: 8, tone: 'main', folded: true, vein: [14, 27], base: [19, 15], shut: 0.34 },
  ] },
  dahlia: { heart: 4, rings: [
    { shape: petal(27, 14, 0.62, 0.3, 0.5), r0: 21, about: 16, tone: 'deep', folded: true, vein: [5, 17], shut: 0.4 },
    { shape: petal(25, 13.4, 0.62, 0.3, 0.5), r0: 12.5, about: 16, tone: 'main', folded: true, vein: [5, 16], shut: 0.4 },
    { shape: petal(20, 11, 0.62, 0.3, 0.5), r0: 5, about: 12, tone: 'light', vein: [5, 13], shut: 0.5 },
  ] },
  tulip: { heart: 6, rings: [
    { shape: petal(43, 27, 0.52, 0.16, 0.35), r0: 4.6, about: 8, tone: 'deep', folded: true, vein: [14, 34], shut: 0.4 },
    { shape: petal(34, 21, 0.5, 0.18, 0.35), r0: 3.4, about: 8, tone: 'main', folded: true, vein: [16, 26], base: [18, 8], shut: 0.38 },
  ] },
};

function tonesFor(kind: FlowerKind, palette: GardenPalette, tone: Tone) {
  const [main, deep, heart] = palette.flower[kind], light = petalLight[kind], shade = petalShade[kind];
  if (tone === 'deep') return { fill: deep, lift: main, vein: shade, under: shade, base: heart };
  if (tone === 'main') return { fill: main, lift: light, vein: deep, under: deep, base: heart };
  return { fill: light, lift: palette.paper, vein: main, under: main, base: heart };
}

const Group = memo(function Group({ kind, layer, index, total, open, unit, clear, reduceMotion }: { kind: FlowerKind; layer: number; index: number; total: number; open: boolean; unit: number; clear: boolean; reduceMotion: boolean }) {
  const { shape, r0, about, tone, folded, vein, base, shut } = blooms[kind].rings[layer]!;
  const v = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) v.value = open ? 1 : 0;
    else v.value = withDelay(open ? layer * motion.leafStep : 0, withSpring(open ? 1 : 0, { ...motion.petal, ...never }));
  }, [open, layer, reduceMotion, v]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - v.value) * -58}deg` }, { scale: shut + (1 - shut) * v.value }] }), [v, shut]);
  const art = useMemo(() => {
    const each = Math.max(1, Math.round(about / total)), n = each * total, wide = Math.min(1.7, about / n), t = tonesFor(kind, palettes[clear ? 'clear' : 'standard'], tone);
    const where = { start: layer % 2 ? 180 / n : 0 };
    const wideShape = place(shape, { sx: wide }), ruffled = shape.length > 6;
    // Each petal is drawn whole before the next one, so it really lies on its neighbour: fill, lit half, fold, seam.
    const lit = str(...(folded ? [ruffled ? [wideShape[0]!, wideShape[1]!, wideShape[2]!, wideShape[3]!, ['L', 0, 0] as const, ['Z'] as const] : halfOf(wideShape)] : []));
    const parts = { whole: str(wideShape), lit, seam: str(wideShape.slice(0, 3)), mark: base ? str(petal(base[0], base[1] * Math.min(1.3, wide), 0.5, 0.2, 0.7)) : '', fold: `M0 ${-vein[0]}Q0.9 ${-(vein[0] + vein[1]) / 2} 0 ${-vein[1]}` };
    return <>{[...Array(each)].map((_, i) => { const k = index * each + i; return <G key={i} transform={`rotate(${where.start + (360 / n) * k + noise(k * 7 + n) * 2.6}) translate(0 ${-r0})`}>
      <Path d={parts.whole} fill={t.fill} />
      {clear || !lit ? null : <Path d={parts.lit} fill={t.lift} opacity={0.55} />}
      {base ? <Path d={parts.mark} fill={t.base} /> : null}
      {clear ? null : <Path d={parts.fold} stroke={t.vein} strokeWidth={1.2} strokeLinecap="round" fill="none" opacity={0.65} />}
      <Path d={parts.seam} stroke={t.under} strokeWidth={clear ? 1 : 0.75} strokeLinecap="round" fill="none" opacity={clear ? 1 : 0.7} />
    </G>; })}</>;
  }, [about, base, clear, folded, index, kind, layer, r0, shape, tone, total, vein]);
  return <Animated.View style={[point(0, 0), turn]}><Svg style={box(-52 * unit, -52 * unit)} width={104 * unit} height={104 * unit} viewBox="-52 -52 104 104">{art}</Svg></Animated.View>;
});

const spiral = [...Array(44)].map((_, i) => { const d = 2.12 * Math.sqrt(i + 0.6), a = i * 2.39996; return [d * Math.cos(a), d * Math.sin(a)] as const; });
const round = (n: number, r: number) => [...Array(n)].map((_, i) => { const a = (i / n) * Math.PI * 2; return [r * Math.cos(a), r * Math.sin(a)] as const; });
function Heart({ kind, palette, fine }: { kind: FlowerKind; palette: GardenPalette; fine: boolean }) {
  const [main, deep, heart] = palette.flower[kind];
  if (kind === 'sunflower') return <><Circle r={15.6} fill={petalShade.sunflower} /><Circle r={14.6} fill={heart} />{fine ? spiral.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={i > 26 ? 0.95 : 0.8} fill={i > 26 ? main : i > 10 ? tones.seedDot : deep} />) : <Circle r={6} fill={tones.seedDot} />}</>;
  if (kind === 'poppy') return <><Circle r={10.6} fill={heart} />{round(20, 9.4).map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={1} fill={tones.stamen} />)}{round(14, 6.9).map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={0.8} fill={tones.stamen} />)}<Circle r={4.8} fill={tones.pod} /><Path d={str(...ring([['M', 0, 0], ['L', 0, -4]], 8))} stroke={tones.podDeep} strokeWidth={1} strokeLinecap="round" /></>;
  if (kind === 'dahlia') return <><Path d={str(...ring(petal(9, 6, 0.6, 0.6, 0.4), 7, { r0: 0.5 }))} fill={main} /><Path d={str(...ring(petal(6, 4.4, 0.6, 0.6, 0.4), 5, { r0: 0, start: 20 }))} fill={deep} /><Circle r={1.7} fill={heart} /></>;
  if (kind === 'bellflower') return <><Circle r={5.2} fill={heart} />{round(5, 3).map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={0.95} fill={tones.wing} />)}<Circle r={1.3} fill={deep} /></>;
  return <><Circle r={6} fill={petalShade.tulip} />{round(6, 4.2).map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={1.25} fill={heart} />)}<Circle r={2.2} fill={tones.pod} /></>;
}
const sepals = str(...ring(petal(17, 11, 0.42, 0.04, 0.6), 9, { r0: 10, start: 12, wobble: 5 }));

export function BloomFlower({ kind, size, petals, total, clear = false, reduceMotion = false }: { kind: FlowerKind; size: number; petals: number; total: number; clear?: boolean; reduceMotion?: boolean }) {
  const count = Math.max(1, Math.round(total)), full = petals >= count, unit = size / 104, palette = palettes[clear ? 'clear' : 'standard'];
  const heart = useSharedValue(full ? 1 : 0), breath = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) { heart.value = full ? 1 : 0; return; }
    heart.value = withDelay(full ? 180 : 0, withSpring(full ? 1 : 0, { damping: 7, stiffness: 130, mass: 0.8, ...never }));
    if (full) breath.value = withDelay(120, withSequence(withTiming(0.95, { duration: 130, ...never }), withSpring(1, { damping: 9, stiffness: 120, mass: 0.9, ...never })));
  }, [full, reduceMotion, heart, breath]);
  const settle = useAnimatedStyle(() => ({ transform: [{ scale: 0.7 + 0.3 * heart.value }, { rotate: `${(1 - heart.value) * -40}deg` }] }), [heart]);
  const whole = useAnimatedStyle(() => ({ transform: [{ scale: breath.value }] }), [breath]);
  const groups = [...Array(count).keys()];
  return <View style={{ width: size, height: size }} pointerEvents="none"><Animated.View style={[area(size / 2, size / 2, 0, 0), whole]}>
    <Svg style={box(-30 * unit, -30 * unit)} width={60 * unit} height={60 * unit} viewBox="-30 -30 60 60"><Path d={sepals} fill={tones.budDeep} /><Circle r={blooms[kind].rings[blooms[kind].rings.length - 1]!.r0 + 4.5} fill={palette.flower[kind][1]} /></Svg>
    {blooms[kind].rings.map((_, layer) => groups.map(i => <Group key={`${layer}-${i}`} kind={kind} layer={layer} index={i} total={count} open={i < petals} unit={unit} clear={clear} reduceMotion={reduceMotion} />))}
    <Animated.View style={[point(0, 0), settle]}><Svg style={box(-20 * unit, -20 * unit)} width={40 * unit} height={40 * unit} viewBox="-20 -20 40 40"><Heart kind={kind} palette={palette} fine={!clear} /></Svg></Animated.View>
  </Animated.View></View>;
}
