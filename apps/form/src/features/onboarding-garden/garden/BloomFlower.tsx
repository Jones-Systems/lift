// One large flower for a set. It starts as a closed bud, and each repetition opens the next part of it: petals fan out
// from the top and round to the bottom until the last one uncovers the heart. A bellflower is a spray instead, and opens
// one bell after another up the stem.
import { memo, useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { palettes, type FlowerKind } from '../tokens';
import { bow, dots, noise, petal, place, ring, str, type Shape } from './geom';
import { BellArt, budLayers, crepe, inkOf, pleats, SeedDisc, type Ink } from './heads';
import { area, box, point } from './parts';
import { scene, springs, tones } from './scenetokens';

const never = { reduceMotion: ReduceMotion.Never } as const;
type Tone = 'low' | 'mid' | 'lit';
/** One ring of petals: shape and length, distance from the middle, about how many go round, colours from base to tip. */
type Ring = Readonly<{ shape: Shape; len: number; r0: number; about: number; tone: readonly [Tone | 'deep', Tone, Tone]; vein: Shape }>;
const veins = (len: number, w: number): Shape => [['M', 0, -len * 0.16], ['L', 0, -len * 0.8], ['M', -w * 0.1, -len * 0.2], ['Q', -w * 0.24, -len * 0.46, -w * 0.08, -len * 0.72], ['M', w * 0.1, -len * 0.2], ['Q', w * 0.24, -len * 0.46, w * 0.08, -len * 0.72]];
type Front = Exclude<FlowerKind, 'bellflower'>;
const rings: Readonly<Record<Front, readonly Ring[]>> = {
  sunflower: [
    { shape: petal(38, 14.5, 0.44, 0.02, 0.5), len: 38, r0: 12, about: 16, tone: ['deep', 'low', 'mid'], vein: veins(38, 14) },
    { shape: petal(32.5, 13.5, 0.46, 0.03, 0.5), len: 32.5, r0: 11, about: 16, tone: ['low', 'mid', 'lit'], vein: veins(32, 13) },
  ],
  poppy: [
    { shape: crepe(46, 47, 4), len: 47, r0: 2, about: 6, tone: ['deep', 'low', 'mid'], vein: pleats(46, 47, 4) },
    { shape: crepe(40, 39, 15), len: 39, r0: 1.5, about: 6, tone: ['low', 'mid', 'lit'], vein: pleats(40, 39, 15) },
  ],
  dahlia: [
    { shape: petal(29, 13.5, 0.62, 0.2, 0.55), len: 29, r0: 20.5, about: 16, tone: ['deep', 'low', 'lit'], vein: [['M', 0, -8], ['L', 0, -25]] },
    { shape: petal(27, 13, 0.62, 0.2, 0.55), len: 27, r0: 14, about: 16, tone: ['deep', 'low', 'lit'], vein: [['M', 0, -8], ['L', 0, -23]] },
    { shape: petal(24, 11.6, 0.62, 0.2, 0.55), len: 24, r0: 7.5, about: 12, tone: ['deep', 'low', 'lit'], vein: [['M', 0, -7], ['L', 0, -20]] },
  ],
  tulip: [
    { shape: petal(46, 27, 0.54, 0.18, 0.4), len: 46, r0: 3, about: 6, tone: ['deep', 'low', 'mid'], vein: veins(46, 24) },
    { shape: petal(38, 23, 0.54, 0.2, 0.4), len: 38, r0: 2.4, about: 6, tone: ['low', 'mid', 'lit'], vein: veins(38, 20) },
  ],
};
/** Places round the flower in the order they open: the top first, then either side of it, the bottom last. */
const turnOf = (i: number, n: number) => (360 / n) * Math.ceil(i / 2) * (i % 2 ? 1 : -1);

const Group = memo(function Group({ kind, layer, index, total, open, unit, clear, reduceMotion }: { kind: Front; layer: number; index: number; total: number; open: boolean; unit: number; clear: boolean; reduceMotion: boolean }) {
  const { shape, len, r0, about, tone, vein } = rings[kind][layer]!, turn = turnOf(index, total), v = useSharedValue(open ? 1 : 0);
  useEffect(() => { v.value = reduceMotion ? (open ? 1 : 0) : withDelay(open ? layer * 70 : 0, withSpring(open ? 1 : 0, { ...springs.rep, ...never })); }, [open, layer, reduceMotion, v]);
  // The petals slip out of the bud's tip and swing round to their own place.
  const unfurl = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 5), transform: [{ rotate: `${turn * (0.34 + 0.66 * v.value)}deg` }, { scaleX: 0.3 + 0.7 * v.value }, { scaleY: 0.44 + 0.56 * v.value }] }), [v, turn]);
  const art = useMemo(() => {
    const ink = inkOf(kind, palettes[clear ? 'clear' : 'standard'], !clear), each = Math.max(1, Math.round(about / total)), n = each * total, wide = Math.min(1.55, Math.max(0.72, about / n)), id = `${ink.id}${layer}${clear ? 'c' : 'r'}`;
    const flat = tone[1] === 'low' ? ink.low : ink.mid, r = r0 + len;
    return <><Defs><RadialGradient id={id} cx="0" cy="0" r={r} fx="0" fy="0" gradientUnits="userSpaceOnUse"><Stop offset={String((r0 + len * 0.12) / r)} stopColor={ink[tone[0]]} /><Stop offset={String((r0 + len * 0.5) / r)} stopColor={ink[tone[1]]} /><Stop offset="1" stopColor={ink[tone[2]]} /></RadialGradient></Defs>
      {[...Array(each)].map((_, i) => { const seat = index * 31 + i * 7 + layer * 13, rot = (360 / n) * (i - (each - 1) / 2) + (layer % 2 ? 180 / n : 0) + noise(seat) * 2.6, put = (s: Shape) => str(place(place(bow(s, noise(seat + 2) * 2.4, len), { sx: wide * (1 + noise(seat + 1) * 0.07), sy: 1 + noise(seat + 3) * 0.05, y: -r0 }), { rot }));
        return <G key={i}><Path d={put(shape)} fill={clear ? flat : `url(#${id})`} /><Path d={put(shape)} stroke={ink.deep} strokeWidth={clear ? 1 : 0.5} strokeOpacity={clear ? 0.9 : 0.35} fill="none" />{clear ? null : <Path d={put(vein)} stroke={ink.vein} strokeWidth={0.6} strokeLinecap="round" fill="none" opacity={0.4} />}</G>; })}
    </>;
  }, [about, clear, index, kind, layer, len, r0, shape, tone, total, vein]);
  return <Animated.View style={[point(0, 0), unfurl]}><Svg style={box(-54 * unit, -54 * unit)} width={108 * unit} height={108 * unit} viewBox="-54 -54 108 108">{art}</Svg></Animated.View>;
});

/** Fine threads standing round the middle of a poppy or a tulip. */
const threads = (n: number, from: number, to: number, seed: number, loose = 1.6) => { const all = [...Array(n)].map((_, i) => { const a = (i / n) * Math.PI * 2 + noise(i + seed) * 0.1 * loose, r = to + noise(i * 3 + seed) * loose; return [Math.cos(a), Math.sin(a), r] as const; }); return { lines: all.map(([c, s, r]) => `M${(c * from).toFixed(1)} ${(s * from).toFixed(1)}L${(c * r).toFixed(1)} ${(s * r).toFixed(1)}`).join(''), tips: dots(all.map(([c, s, r]) => [c * r, s * r] as const)) }; };
const popThreads = threads(17, 3, 15, 2, 3.4), popInner = threads(15, 3, 10, 9, 2.6), tulThreads = threads(6, 2, 9, 5);
/** The dark smudge at the foot of each poppy petal. */
const sooty = str(...[8, 74, 131, 196, 252, 311].map((rot, i) => place(petal(17 + noise(i) * 2, 11 + noise(i + 4) * 2, 0.6, 0.6, 0.5), { rot })));
function Heart({ kind, ink }: { kind: Front; ink: Ink }) {
  if (kind === 'sunflower') return <SeedDisc id={`${ink.id}h`} ink={ink} r={15} />;
  if (kind === 'poppy') return <><Defs><RadialGradient id={`${ink.id}soot`} cx="0" cy="0" r="19" fx="0" fy="0" gradientUnits="userSpaceOnUse"><Stop offset="0.1" stopColor={ink.heart} stopOpacity={0.72} /><Stop offset="1" stopColor={ink.heart} stopOpacity={0} /></RadialGradient></Defs><Path d={sooty} fill={`url(#${ink.id}soot)`} /><Path d={popThreads.lines + popInner.lines} stroke={ink.heart} strokeWidth={0.5} strokeLinecap="round" opacity={0.8} /><Path d={popThreads.tips + popInner.tips} stroke={ink.heart} strokeWidth={1.5} strokeLinecap="round" /><Path d={str(petalled(3.4, 8))} fill={tones.podDeep} /><Path d={str(...ring([['M', 0, -0.6], ['L', 0, -2.9]], 8))} stroke={tones.pod} strokeWidth={0.7} strokeLinecap="round" /></>;
  if (kind === 'tulip') return <><Path d={str(petalled(8.4, 6))} fill={ink.heart} opacity={0.9} /><Path d={tulThreads.lines} stroke={ink.deep} strokeWidth={1.1} strokeLinecap="round" /><Path d={tulThreads.tips} stroke={ink.deep} strokeWidth={2.6} strokeLinecap="round" /><Path d={str(petalled(2.8, 3))} fill={tones.pod} /></>;
  return <>{[[11, 17, 5, 8.6], [8, 12.5, 2, 7], [6, 8.4, 0.4, 5.4]].map(([n, len, r0, w], i) => <Path key={i} d={str(...ring(petal(len!, w!, 0.62, 0.2, 0.55), n!, { r0: r0!, start: i * 17, wobble: 4 }))} fill={[ink.mid, ink.low, ink.deep][i]!} />)}</>;
}
/** A small scalloped disc. */
const petalled = (r: number, n: number): Shape => [['M', r, 0], ...[...Array(n)].map((_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2; return ['Q', Math.cos(a) * r * 1.16, Math.sin(a) * r * 1.16, Math.cos(b) * r, Math.sin(b) * r] as const; }), ['Z']];
const sepals = str(...ring(petal(22, 11, 0.4, 0.02, 0.6), 9, { r0: 9, start: 12, wobble: 5 }));

function Faced({ kind, petals: count, total, unit, clear, reduceMotion }: { kind: Front; petals: number; total: number; unit: number; clear: boolean; reduceMotion: boolean }) {
  const full = count >= total, part = Math.min(1, Math.max(0, count / total)), ink = inkOf(kind, palettes[clear ? 'clear' : 'standard'], !clear);
  const parted = useSharedValue(part), done = useSharedValue(full ? 1 : 0);
  useEffect(() => { parted.value = reduceMotion ? part : withSpring(part, { ...springs.rep, ...never }); done.value = reduceMotion ? (full ? 1 : 0) : withDelay(full ? 160 : 0, withSpring(full ? 1 : 0, { ...springs.open, ...never })); }, [part, full, reduceMotion, parted, done]);
  // The bud rides a little low while it is closed, so the first petals have room above it.
  const bud = useAnimatedStyle(() => { const p = parted.value, d = done.value; return { opacity: d > 0.7 ? 0 : 1, transform: [{ translateY: (17 - 3 * p - 14 * d) * unit }, { scaleX: (1 - 0.14 * p) * (1 - 0.9 * d) }, { scaleY: (1 - 0.3 * p) * (1 - 0.9 * d) }] }; }, [parted, done, unit]);
  const heart = useAnimatedStyle(() => ({ opacity: Math.min(1, done.value * 4), transform: [{ scale: 0.4 + 0.6 * done.value }, { rotate: `${(1 - done.value) * -24}deg` }] }), [done]);
  const cup = useAnimatedStyle(() => ({ opacity: Math.min(1, done.value * 2), transform: [{ scale: 0.6 + 0.4 * done.value }] }), [done]);
  const base = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, parted.value * 8 - 0.4)), transform: [{ scale: 0.5 + 0.5 * parted.value }] }), [parted]);
  const last = rings[kind][rings[kind].length - 1]!, [tuft, shell] = budLayers(kind), k = kind === 'dahlia' ? 1.18 : 1.06;
  return <>
    <Animated.View style={[point(0, 0), cup]}><Svg style={box(-34 * unit, -34 * unit)} width={68 * unit} height={68 * unit} viewBox="-34 -34 68 68"><Path d={sepals} fill={clear ? ink.sepal : tones.sepalDeep} /></Svg></Animated.View>
    {rings[kind].map((_, layer) => <View key={layer} style={point(0, 0)}>{[...Array(total)].map((__, i) => <Group key={i} kind={kind} layer={layer} index={i} total={total} open={i < count} unit={unit} clear={clear} reduceMotion={reduceMotion} />)}</View>)}
    <Animated.View style={[point(0, 0), base]}><Svg style={box(-16 * unit, -16 * unit)} width={32 * unit} height={32 * unit} viewBox="-16 -16 32 32"><Path d={str(petalled(last.r0 + 3.4, 9))} fill={ink.deep} /></Svg></Animated.View>
    <Animated.View style={[point(0, 0), heart]}><Svg style={box(-24 * unit, -24 * unit)} width={48 * unit} height={48 * unit} viewBox="-24 -24 48 48"><Heart kind={kind} ink={ink} /></Svg></Animated.View>
    <Animated.View style={[point(0, 0), bud]}><Svg style={box(-34 * unit, -58 * unit)} width={68 * unit} height={92 * unit} viewBox="-34 -58 68 92">
      <Path d="M-2 0C-1.4 10 -2.6 20 -1.6 34L1.8 34C2.2 20 1.2 10 2 0Z" fill={ink.stem} /><G transform={`scale(${k})`}>{tuft.draw(ink)}{shell.draw(ink)}</G>
    </Svg></Animated.View>
  </>;
}

/* ---- the bellflower spray ---- */
/** Up to twelve bells on one arching stem, lowest first. Sets with more repetitions share bells evenly. */
function spray(total: number) {
  const n = Math.min(12, Math.max(4, total));
  return [...Array(n)].map((_, i) => { const t = i / (n - 1), side = i % 2 ? 1 : -1, k = (1 - 0.46 * t) * Math.min(1, Math.sqrt(8 / n) * 1.02), y = 30 - 66 * Math.pow(t, 0.92), stem = Math.sin((y + 50) / 34) * 2.2; return { x: stem + side * (15.5 - 9.5 * t) * (0.86 + 0.14 * k), y: y - 14 * k, rot: -side * (44 - 6 * t), k, stem, from: (i * Math.max(total, n)) / n }; });
}
const Bell = memo(function Bell({ at: [x, y, rot, k], open, unit, clear, reduceMotion }: { at: readonly [number, number, number, number]; open: boolean; unit: number; clear: boolean; reduceMotion: boolean }) {
  const v = useSharedValue(open ? 1 : 0), ink = inkOf('bellflower', palettes[clear ? 'clear' : 'standard'], !clear);
  useEffect(() => { v.value = reduceMotion ? (open ? 1 : 0) : withSpring(open ? 1 : 0, { ...springs.rep, ...never }); }, [open, reduceMotion, v]);
  const shut = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, v.value * 2.2 - 0.5)), transform: [{ rotate: `${rot}deg` }, { scaleX: 1 + 0.5 * v.value }, { scaleY: 1 + 0.12 * v.value }] }), [v, rot]);
  const flare = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 5), transform: [{ rotate: `${rot}deg` }, { scaleX: 0.34 + 0.66 * v.value }, { scaleY: 0.62 + 0.38 * v.value }] }), [v, rot]);
  const size = 40 * k * unit;
  return <View style={point(x * unit, y * unit)}>
    <Animated.View style={[point(0, 0), shut]}><Svg style={box(-size / 2, -size * 0.14)} width={size} height={size} viewBox="-20 -5.6 40 40"><Path d={str(place(petal(30, 12, 0.5, 0.06, 0.6), { rot: 180 }))} fill={ink.mid} /><Path d={str(place(petal(18, 13, 0.46, 0.02, 0.6), { rot: 180, y: -2 }), place(petal(19, 6, 0.5, 0, 0.6), { rot: 168, y: -1 }), place(petal(19, 6, 0.5, 0, 0.6), { rot: 192, y: -1 }))} fill={ink.sepal} /><Path d="M-1.6 1.4C-2.4 6 -1.8 10 -0.8 13.4" stroke={ink.sepalLit} strokeWidth={1.7} strokeLinecap="round" fill="none" /></Svg></Animated.View>
    <Animated.View style={[point(0, 0), flare]}><Svg style={box(-size / 2, -size * 0.14)} width={size} height={size} viewBox="-20 -5.6 40 40"><BellArt ink={ink} /></Svg></Animated.View>
  </View>;
});
function Spray({ petals: count, total, unit, clear, reduceMotion }: { petals: number; total: number; unit: number; clear: boolean; reduceMotion: boolean }) {
  const ink = inkOf('bellflower', palettes[clear ? 'clear' : 'standard'], !clear), bells = useMemo(() => spray(total), [total]);
  const stalks = bells.map(({ x, y, stem }) => `M${stem.toFixed(1)} ${(y + 7).toFixed(1)}Q${(stem + (x - stem) * 0.5).toFixed(1)} ${(y - 4).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return <>
    <Svg style={box(-54 * unit, -54 * unit)} width={108 * unit} height={108 * unit} viewBox="-54 -54 108 108">
      <Path d="M-1.8 54C-2.4 30 2 6 1.2 -14C0.6 -28 -2 -40 -1 -50L0.4 -50C0.2 -40 3 -28 3.6 -14C4.4 6 0.4 30 1.8 54Z" fill={ink.stem} />
      <G transform="translate(0 44) scale(0.3)"><Path d={str(place(petal(100, 26, 0.45, 0, 0.3), { rot: 62 }), place(petal(92, 24, 0.45, 0, 0.3), { rot: -58 }))} fill={ink.sepal} /></G>
      <Path d={stalks} stroke={ink.stem} strokeWidth={1.3} strokeLinecap="round" fill="none" />
      <Path d={str(...([[-0.4, -49, 0, 1], [-1.4, -44, -44, 0.9], [1, -41, 42, 0.9]] as const).map(([x, y, rot, k]) => place(petal(7.6, 4, 0.5, 0.1), { x, y, rot, sx: k, sy: k })))} fill={ink.sepalLit} />
    </Svg>
    {bells.map(({ x, y, rot, k, from }, i) => <Bell key={i} at={[x, y, rot, k]} open={count > from} unit={unit} clear={clear} reduceMotion={reduceMotion} />)}
  </>;
}

export function BloomFlower({ kind, size, petals: count, total, clear = false, reduceMotion = false }: { kind: FlowerKind; size: number; petals: number; total: number; clear?: boolean; reduceMotion?: boolean }) {
  const all = Math.max(1, Math.round(total)), unit = size / scene.bloomBox, shared = { petals: Math.min(all, count), total: all, unit, clear, reduceMotion };
  return <View style={{ width: size, height: size }} pointerEvents="none"><View style={area(size / 2, size / 2, 0, 0)}>{kind === 'bellflower' ? <Spray {...shared} /> : <Faced kind={kind} {...shared} />}</View></View>;
}
