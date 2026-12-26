// One large flower for a set, opening evenly. It starts as a closed bud on its stem. With every repetition the sepals
// part a little more, the petals lengthen and lean outwards together, and the flower turns to face the viewer; its heart
// appears about half way. Each petal is hinged at the base and seen in depth, so any step looks like a real flower.
// A bellflower is a spray, as it is in the garden: one more bell opens with each repetition, from the lowest up.
import { memo, useEffect, useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { palettes, type FlowerKind } from '../tokens';
import { bow, dots, noise, petal, place, ring, str, type Shape } from './geom';
import { BellArt, crepe, inkOf, pleats, SeedDisc, type Ink } from './heads';
import { area, box, clamp, point } from './parts';
import { scene, springs, tones } from './scenetokens';

const never = { reduceMotion: ReduceMotion.Never } as const;
type Front = Exclude<FlowerKind, 'bellflower'>;
type Tone = 'deep' | 'low' | 'mid' | 'lit';
/** A ring of hinged petals: how many, where the first stands, its shape, and the angle it leaves the flower's axis at, closed and open. */
type Ring = Readonly<{ n: number; start: number; shape: Shape; len: number; wide: number; r0: number; lean: readonly [number, number]; tone: readonly [Tone, Tone, Tone]; vein: Shape }>;
type Bloom = Readonly<{ /** Turn towards the viewer when open. */ face: number; /** Height of the base, closed and open. */ base: readonly [number, number]; short: number; /** How narrow a furled petal is, and the least width an open one shows. */ furl: number; least: number; sepal: readonly [number, number]; heart: number; rings: readonly Ring[] }>;
const veins = (len: number, w: number): Shape => [['M', 0, -len * 0.16], ['L', 0, -len * 0.82], ['M', -w * 0.1, -len * 0.2], ['Q', -w * 0.25, -len * 0.46, -w * 0.09, -len * 0.74], ['M', w * 0.1, -len * 0.2], ['Q', w * 0.25, -len * 0.46, w * 0.09, -len * 0.74]];
const blooms: Readonly<Record<Front, Bloom>> = {
  sunflower: { face: 72, base: [25, 3], short: 0.8, furl: 1, least: 0.4, sepal: [31, 14], heart: 1, rings: [
    { n: 14, start: 6, shape: petal(37, 14, 0.46, 0.03, 0.5), len: 37, wide: 14, r0: 12, lean: [5, 92], tone: ['deep', 'low', 'mid'], vein: veins(37, 13) },
    { n: 13, start: 19, shape: petal(32, 13.4, 0.48, 0.04, 0.5), len: 32, wide: 13.4, r0: 11.5, lean: [4, 82], tone: ['low', 'mid', 'lit'], vein: veins(32, 12) },
  ] },
  poppy: { face: 58, base: [25, 8], short: 0.74, furl: 0.24, least: 0.7, sepal: [32, 15], heart: 1, rings: [
    { n: 5, start: 0, shape: crepe(50, 48, 4), len: 48, wide: 50, r0: 2, lean: [5, 82], tone: ['deep', 'low', 'mid'], vein: pleats(50, 48, 4) },
    { n: 3, start: 30, shape: crepe(48, 40, 15), len: 40, wide: 48, r0: 1.5, lean: [4, 66], tone: ['low', 'mid', 'lit'], vein: pleats(48, 40, 15) },
  ] },
  dahlia: { face: 66, base: [22, 4], short: 0.76, furl: 1, least: 0.4, sepal: [26, 15], heart: 1, rings: [
    { n: 13, start: 8, shape: petal(45, 15, 0.7, 0.2, 0.42), len: 45, wide: 15, r0: 2, lean: [5, 98], tone: ['deep', 'low', 'lit'], vein: [['M', 0, -20], ['L', 0, -39]] },
    { n: 12, start: 21, shape: petal(37, 14, 0.68, 0.2, 0.42), len: 37, wide: 14, r0: 2, lean: [4, 78], tone: ['deep', 'low', 'lit'], vein: [['M', 0, -16], ['L', 0, -31]] },
    { n: 9, start: 4, shape: petal(29, 12.5, 0.66, 0.2, 0.42), len: 29, wide: 12.5, r0: 1.5, lean: [3, 58], tone: ['deep', 'low', 'lit'], vein: [['M', 0, -12], ['L', 0, -24]] },
  ] },
  tulip: { face: 30, base: [29, 27], short: 0.74, furl: 0.46, least: 0.62, sepal: [33, 16], heart: 0.95, rings: [
    { n: 3, start: 30, shape: petal(60, 36, 0.44, 0.1, 0.46), len: 60, wide: 36, r0: 2.4, lean: [4, 44], tone: ['deep', 'low', 'mid'], vein: veins(60, 34) },
    { n: 3, start: 90, shape: petal(56, 34, 0.44, 0.12, 0.46), len: 56, wide: 34, r0: 2, lean: [3, 27], tone: ['low', 'mid', 'lit'], vein: veins(56, 32) },
  ] },
};
const RAD = Math.PI / 180, clipped = { overflow: 'hidden' } as const;
const between = (a: number, b: number, t: number) => { 'worklet'; return a + (b - a) * t; };

type Hinge = Readonly<{ around: number; lean: readonly [number, number]; r0: number; bloom: Bloom; unit: number; open: SharedValue<number>; /** Length when closed. */ short: number; /** Sepals leave the picture once they have folded behind the petals. */ sepal?: boolean }>;
/** Stands a flat petal on the flower's base at an angle round it, and shows it the way the eye would see it. */
function useHinge({ around, lean, r0, bloom, unit, open, short, sepal = false }: Hinge) {
  const { face, base, least } = bloom, furl = sepal ? 1 : bloom.furl, [lean0, lean1] = lean, [base0, base1] = base, cos = Math.cos(around * RAD), sin = Math.sin(around * RAD);
  return useAnimatedStyle(() => {
    const f = clamp(open.value, 0, 1.05), out = between(lean0, lean1, f) * RAD, turn = between(0, face, f) * RAD, so = Math.sin(out), co = Math.cos(out), st = Math.sin(turn), ct = Math.cos(turn);
    const x = so * cos, y = co * ct - so * sin * st, long = Math.sqrt(x * x + y * y + 0.012), broad = Math.abs(so * st - co * sin * ct) / long, seat = r0 * between(0.25, 1, f);
    // A sepal in front points at the viewer half way, then goes on behind the flower.
    const past = sepal && sin > 0 && out + turn > 1.45;
    return { opacity: past ? 0 : 1, transform: [
      { translateX: seat * cos * unit }, { translateY: (between(base0, base1, f) + seat * sin * st) * unit }, { rotate: `${Math.atan2(x, y) / RAD}deg` },
      { scaleX: clamp(broad, least, 1.02) * between(furl, 1, Math.min(1, f * 1.5)) }, { scaleY: long * between(short, 1, f) },
    ] };
  }, [open, lean0, lean1, face, base0, base1, cos, sin, r0, unit, short, sepal, furl, least]);
}
const Hinged = memo(function Hinged({ children, layer, wide, long, unit, ...hinge }: Hinge & { layer: number; wide: number; long: number; children: ReactNode }) {
  const style = useHinge({ unit, ...hinge }), w = wide * 1.2;
  return <Animated.View style={[point(0, 0), { zIndex: layer }, style]}><Svg style={box((-w / 2) * unit, -(long + 3) * unit)} width={w * unit} height={(long + 5) * unit} viewBox={`${-w / 2} ${-long - 3} ${w} ${long + 5}`}>{children}</Svg></Animated.View>;
});

/** Fine threads standing round the middle of a poppy or a tulip. */
const threads = (n: number, from: number, to: number, seed: number, loose = 1.6) => { const all = [...Array(n)].map((_, i) => { const a = (i / n) * Math.PI * 2 + noise(i + seed) * 0.1 * loose, r = to + noise(i * 3 + seed) * loose; return [Math.cos(a), Math.sin(a), r] as const; }); return { lines: all.map(([c, s, r]) => `M${(c * from).toFixed(1)} ${(s * from).toFixed(1)}L${(c * r).toFixed(1)} ${(s * r).toFixed(1)}`).join(''), tips: dots(all.map(([c, s, r]) => [c * r, s * r] as const)) }; };
const popThreads = threads(19, 3, 14, 2, 3.2), popInner = threads(15, 3, 9.4, 9, 2.4), tulThreads = threads(6, 2, 8, 5);
/** A small scalloped disc. */
const scallop = (r: number, n: number): Shape => [['M', r, 0], ...[...Array(n)].map((_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2; return ['Q', Math.cos(a) * r * 1.16, Math.sin(a) * r * 1.16, Math.cos(b) * r, Math.sin(b) * r] as const; }), ['Z']];
/** The dark smudge at the foot of each poppy petal. */
const sooty = str(...[8, 74, 131, 196, 252, 311].map((rot, i) => place(petal(16 + noise(i) * 2, 11 + noise(i + 4) * 2, 0.6, 0.6, 0.5), { rot })));
function Heart({ kind, ink }: { kind: Front; ink: Ink }) {
  if (kind === 'sunflower') return <SeedDisc id={`${ink.id}h`} ink={ink} r={15} />;
  if (kind === 'poppy') return <><Defs><RadialGradient id={`${ink.id}soot`} cx="0" cy="0" r="18" fx="0" fy="0" gradientUnits="userSpaceOnUse"><Stop offset="0.1" stopColor={ink.heart} stopOpacity={0.7} /><Stop offset="1" stopColor={ink.heart} stopOpacity={0} /></RadialGradient></Defs><Path d={sooty} fill={`url(#${ink.id}soot)`} /><Path d={popThreads.lines + popInner.lines} stroke={ink.heart} strokeWidth={0.5} strokeLinecap="round" opacity={0.8} /><Path d={popThreads.tips + popInner.tips} stroke={ink.heart} strokeWidth={1.5} strokeLinecap="round" /><Path d={str(scallop(3.6, 8))} fill={tones.podDeep} /><Path d={str(...ring([['M', 0, -0.6], ['L', 0, -3]], 8))} stroke={tones.pod} strokeWidth={0.7} strokeLinecap="round" /></>;
  if (kind === 'tulip') return <><Path d={str(scallop(8, 6))} fill={ink.heart} opacity={0.85} /><Path d={tulThreads.lines} stroke={ink.deep} strokeWidth={1.1} strokeLinecap="round" /><Path d={tulThreads.tips} stroke={ink.deep} strokeWidth={2.4} strokeLinecap="round" /><Path d={str(scallop(2.8, 3))} fill={tones.pod} /></>;
  return <>{[[10, 15, 4, 8.4], [8, 11.5, 1.6, 6.8], [6, 8, 0.2, 5.2]].map(([n, len, r0, w], i) => <Path key={i} d={str(...ring(petal(len!, w!, 0.62, 0.2, 0.55), n!, { r0: r0!, start: i * 17, wobble: 4 }))} fill={[ink.mid, ink.low, ink.deep][i]!} />)}<Circle r={1.6} fill={ink.deep} /></>;
}

const Petals = memo(function Petals({ kind, open, wideOpen, unit, clear }: { kind: Front; open: SharedValue<number>; wideOpen: boolean; unit: number; clear: boolean }) {
  const bloom = blooms[kind], ink = useMemo(() => inkOf(kind, palettes[clear ? 'clear' : 'standard'], !clear), [kind, clear]);
  return <>{bloom.rings.map(({ n, start, shape, len, wide, r0, lean, tone, vein }, r) => { const id = `${ink.id}${r}${clear ? 'c' : 'r'}`; return [...Array(n)].map((_, i) => {
    const seed = i * 7 + r * 31, around = start + (360 / n) * i + (n > 8 ? noise(seed) * 4 : 0), front = Math.sin(around * RAD), long = 1 + noise(seed + 1) * (n > 8 ? 0.06 : 0.03), put = (s: Shape) => str(place(bow(s, noise(seed + 2) * 2.2, len), { sy: long }));
    // While the flower is a cup, the petals in front cover its inside; once it is open, each inner ring lies on the one outside it.
    const layer = wideOpen ? 100 + r * 60 + Math.round(front * 20) : front > 0 ? 200 - r * 30 + Math.round(front * 20) : 60 + r * 20 + Math.round(front * 9);
    return <Hinged key={`${r}-${i}`} layer={layer} around={around} lean={lean} r0={r0} bloom={bloom} unit={unit} open={open} short={bloom.short} wide={wide + 6} long={len * 1.07}>
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2={-len} gradientUnits="userSpaceOnUse"><Stop offset="0.12" stopColor={ink[tone[0]]} /><Stop offset="0.5" stopColor={ink[tone[1]]} /><Stop offset="1" stopColor={ink[tone[2]]} /></LinearGradient></Defs>
      <Path d={put(shape)} fill={clear ? [ink.low, ink.mid, ink.lit][r]! : `url(#${id})`} stroke={ink.deep} strokeWidth={clear ? 1 : 0.5} strokeOpacity={clear ? 0.9 : 0.34} />
      {clear ? null : <Path d={put(vein)} stroke={ink.vein} strokeWidth={0.6} strokeLinecap="round" fill="none" opacity={0.42} />}
    </Hinged>;
  }); })}</>;
});

const Faced = memo(function Faced({ kind, part, unit, clear, reduceMotion }: { kind: Front; part: number; unit: number; clear: boolean; reduceMotion: boolean }) {
  const bloom = blooms[kind], { base, face, sepal: [long, wide] } = bloom, ink = inkOf(kind, palettes[clear ? 'clear' : 'standard'], !clear), wideOpen = part > (90 / (face + bloom.rings[0]!.lean[1])) * 1.02;
  // The first steps are a touch larger, so the bud is seen to move from the very first repetition.
  const to = Math.pow(part, 0.88), open = useSharedValue(to);
  useEffect(() => { open.value = reduceMotion ? to : withSpring(to, { ...springs.rep, ...never }); }, [to, reduceMotion, open]);
  const [base0, base1] = base, heartSize = bloom.heart;
  const heart = useAnimatedStyle(() => { const f = clamp(open.value, 0, 1.05), turn = face * f * RAD; return { opacity: clamp((f - 0.3) * 6, 0, 1), transform: [{ translateY: (between(base0, base1, f) - 5 * Math.cos(turn)) * unit }, { scaleX: heartSize * between(0.6, 1, f) }, { scaleY: heartSize * between(0.6, 1, f) * Math.max(0.12, Math.sin(turn)) }] }; }, [open, face, base0, base1, unit, heartSize]);
  const stem = useAnimatedStyle(() => ({ transform: [{ translateY: between(base0, base1, clamp(open.value, 0, 1.05)) * unit }] }), [open, base0, base1, unit]);
  const green = str(petal(long, wide, 0.4, 0.02, 0.62)), lit = `M${-wide * 0.16} ${-long * 0.12}Q${-wide * 0.26} ${-long * 0.4} ${-wide * 0.06} ${-long * 0.78}`;
  return <>
    {/* The stem is cut at the edge of the flower's own box, so it never runs into the words below. */}
    <View style={[area(-8 * unit, -54 * unit, 16 * unit, 108 * unit), clipped]}><View style={area(8 * unit, 54 * unit, 0, 0)}><Animated.View style={[point(0, 0), stem]}><Svg style={box(-6 * unit, -3 * unit)} width={12 * unit} height={60 * unit} viewBox="-6 -3 12 60"><Path d="M-2.6 -2C-1.8 6 -1.9 16 -1.2 28L-1 56L1.6 56L1.4 28C1.9 16 1.8 6 2.6 -2Z" fill={ink.stem} /></Svg></Animated.View></View></View>
    {[62, 122, 178, 236, 302, 2].map((around, i) => { const front = Math.sin(around * RAD) > 0.3; return <Hinged key={around} sepal layer={wideOpen ? 1 : front ? 300 + i : 40 - i} around={around} lean={[3, 118]} r0={4.2} bloom={bloom} unit={unit} open={open} short={0.98} wide={wide + 2} long={long}>
      <Path d={green} fill={clear ? (front ? ink.sepalLit : ink.sepal) : front ? ink.sepal : tones.sepalMid} stroke={clear ? ink.stem : tones.sepalDeep} strokeWidth={0.6} strokeOpacity={0.6} />
      {clear ? null : <><Path d={lit} stroke={ink.sepalLit} strokeWidth={1.2} strokeLinecap="round" fill="none" opacity={0.75} /><Path d={`M0 -2V${-long * 0.84}`} stroke={tones.sepalDeep} strokeWidth={0.6} strokeLinecap="round" opacity={0.5} /></>}
    </Hinged>; })}
    <Petals kind={kind} open={open} wideOpen={wideOpen} unit={unit} clear={clear} />
    <Animated.View style={[point(0, 0), { zIndex: wideOpen ? 290 : 120 }, heart]}><Svg style={box(-24 * unit, -24 * unit)} width={48 * unit} height={48 * unit} viewBox="-24 -24 48 48"><Heart kind={kind} ink={ink} /></Svg></Animated.View>
  </>;
});

/* ---- the bellflower spray ---- */
/** Up to sixteen bells on one arching stem, lowest first. */
function spray(total: number) {
  const n = Math.min(16, Math.max(5, total));
  return [...Array(n)].map((_, i) => { const t = i / (n - 1), side = i % 2 ? 1 : -1, k = (1 - 0.46 * t) * Math.min(1, Math.sqrt(8 / n) * 1.02), y = 30 - 66 * Math.pow(t, 0.92), stem = Math.sin((y + 50) / 34) * 2.2; return { x: stem + side * (15.5 - 9.5 * t) * (0.86 + 0.14 * k), y: y - 14 * k, rot: -side * (44 - 6 * t), k, stem, from: (i * total) / n }; });
}
const Bell = memo(function Bell({ x, y, rot, k, to, unit, clear, reduceMotion }: { x: number; y: number; rot: number; k: number; to: number; unit: number; clear: boolean; reduceMotion: boolean }) {
  const v = useSharedValue(to), ink = inkOf('bellflower', palettes[clear ? 'clear' : 'standard'], !clear);
  useEffect(() => { v.value = reduceMotion ? to : withSpring(to, { ...springs.rep, ...never }); }, [to, reduceMotion, v]);
  const shut = useAnimatedStyle(() => ({ opacity: 1 - clamp(v.value * 2.6 - 0.9, 0, 1), transform: [{ rotate: `${rot}deg` }, { scaleX: 1 + 0.6 * v.value }, { scaleY: 1 + 0.16 * v.value }] }), [v, rot]);
  const flare = useAnimatedStyle(() => ({ opacity: clamp(v.value * 3.4 - 0.9, 0, 1), transform: [{ rotate: `${rot}deg` }, { scaleX: 0.3 + 0.7 * v.value }, { scaleY: 0.66 + 0.34 * v.value }] }), [v, rot]);
  const size = 40 * k * unit;
  return <View style={point(x * unit, y * unit)}>
    <Animated.View style={[point(0, 0), shut]}><Svg style={box(-size / 2, -size * 0.14)} width={size} height={size} viewBox="-20 -5.6 40 40"><Path d={str(place(petal(30, 11, 0.5, 0.06, 0.6), { rot: 180 }))} fill={ink.mid} /><Path d={str(place(petal(18, 12, 0.46, 0.02, 0.6), { rot: 180, y: -2 }), place(petal(19, 5.6, 0.5, 0, 0.6), { rot: 168, y: -1 }), place(petal(19, 5.6, 0.5, 0, 0.6), { rot: 192, y: -1 }))} fill={ink.sepal} /><Path d="M-1.6 1.4C-2.4 6 -1.8 10 -0.8 13.4" stroke={ink.sepalLit} strokeWidth={1.3} strokeLinecap="round" fill="none" /></Svg></Animated.View>
    <Animated.View style={[point(0, 0), flare]}><Svg style={box(-size / 2, -size * 0.14)} width={size} height={size} viewBox="-20 -5.6 40 40"><BellArt ink={ink} /></Svg></Animated.View>
  </View>;
});
const Spray = memo(function Spray({ count, total, unit, clear, reduceMotion }: { count: number; total: number; unit: number; clear: boolean; reduceMotion: boolean }) {
  const ink = inkOf('bellflower', palettes[clear ? 'clear' : 'standard'], !clear), bells = useMemo(() => spray(total), [total]);
  const stalks = bells.map(({ x, y, stem }) => `M${stem.toFixed(1)} ${(y + 7).toFixed(1)}Q${(stem + (x - stem) * 0.5).toFixed(1)} ${(y - 4).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return <>
    <Svg style={box(-54 * unit, -54 * unit)} width={108 * unit} height={108 * unit} viewBox="-54 -54 108 108">
      <Path d="M-1.5 54C-2 30 2.2 6 1.4 -14C0.8 -28 -1.8 -40 -0.9 -50L0.2 -50C0 -40 2.8 -28 3.3 -14C4 6 0.6 30 1.5 54Z" fill={ink.stem} />
      <G transform="translate(0 44) scale(0.28)"><Path d={str(place(petal(100, 22, 0.45, 0, 0.3), { rot: 62 }), place(petal(92, 20, 0.45, 0, 0.3), { rot: -58 }))} fill={ink.sepal} /></G>
      <Path d={stalks} stroke={ink.stem} strokeWidth={1.1} strokeLinecap="round" fill="none" />
      <Path d={str(...([[-0.4, -49, 0, 1], [-1.4, -44, -44, 0.9], [1, -41, 42, 0.9]] as const).map(([x, y, rot, k]) => place(petal(7.6, 3.6, 0.5, 0.1), { x, y, rot, sx: k, sy: k })))} fill={ink.sepalLit} />
    </Svg>
    {/* The next bell up begins to swell while the ones below it open. */}
    {bells.map(({ x, y, rot, k, from }, i) => <Bell key={i} x={x} y={y} rot={rot} k={k} to={count >= total ? 1 : count > from ? clamp(count - from, 0.72, 1) : count > 0 && count > from - total / bells.length ? 0.26 : 0} unit={unit} clear={clear} reduceMotion={reduceMotion} />)}
  </>;
});

export function BloomFlower({ kind, size, petals: count, total, clear = false, reduceMotion = false }: { kind: FlowerKind; size: number; petals: number; total: number; clear?: boolean; reduceMotion?: boolean }) {
  const all = Math.max(1, Math.round(total)), done = clamp(count, 0, all), unit = size / scene.bloomBox, shared = { unit, clear, reduceMotion };
  return <View style={{ width: size, height: size }} pointerEvents="none"><View style={area(size / 2, size / 2, 0, 0)}>{kind === 'bellflower' ? <Spray count={done} total={all} {...shared} /> : <Faced kind={kind} part={done / all} {...shared} />}</View></View>;
}
