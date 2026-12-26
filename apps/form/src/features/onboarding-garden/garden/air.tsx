// Everything that moves through the air: rain, petals on the breeze, a burst from one flower, butterflies, fireflies.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { motion, palettes, type FlowerKind } from '../tokens';
import { noise, petal, str } from './geom';
import { area, box, clamp, ease, point, zoomOf } from './parts';
import { petalLight, scene, tones } from './scenetokens';
import { ButterflyBody, RobinArt, SpadeArt, WingArt } from './things';
import { gust, type Wind } from './wind';

const never = { reduceMotion: ReduceMotion.Never } as const;
const scrap = str(petal(11, 7, 0.55, 0.4, 0.3));

/** One small soft shower. Two sheets of drops at different speeds, a cloud above, rings where drops land. */
export const Rain = memo(function Rain({ width, win, rain }: { width: number; win: number; rain: SharedValue<number> }) {
  return <>
    <RainCloud width={width} win={win} rain={rain} />
    <View style={[area(0, -win * 0.9, width, win * 0.9), { overflow: 'hidden' }]}>{[0, 1, 2].map(i => <Sheet key={i} width={width} win={win} rain={rain} i={i} />)}</View>
    {[0, 1, 2, 3, 4, 5].map(i => <Splash key={i} x={width * (0.1 + i * 0.16 + noise(i) * 0.03)} rain={rain} late={0.3 + (i % 3) * 0.13} />)}
  </>;
});
const Sheet = memo(function Sheet({ width, win, rain, i }: { width: number; win: number; rain: SharedValue<number>; i: number }) {
  const h = win * 0.95, d = useMemo(() => [...Array(20)].map((_, k) => { const x = width * ((k + 0.5) / 20) + noise(k + i * 31) * 12, y = h * (0.5 + noise(k * 3 + i * 17) * 0.48), l = 8 + Math.abs(noise(k + i)) * 6; return `M${x} ${y}L${x - 2.4} ${y + l}`; }).join(''), [width, h, i]);
  const fall = useAnimatedStyle(() => {
    const p = clamp((rain.value - 0.1 - i * 0.16) / 0.52, 0, 1);
    return { opacity: p <= 0 || p >= 1 ? 0 : 0.75, transform: [{ translateX: 14 - 28 * p }, { translateY: -h + p * h * 2 }] };
  }, [rain, h, i]);
  return <Animated.View style={[point(0, 0), fall]}><Svg style={box(0, 0)} width={width} height={h} viewBox={`0 0 ${width} ${h}`}><Path d={d} stroke={tones.rain} strokeWidth={2.6 - i * 0.4} strokeLinecap="round" /></Svg></Animated.View>;
});
const RainCloud = memo(function RainCloud({ width, win, rain }: { width: number; win: number; rain: SharedValue<number> }) {
  const pass = useAnimatedStyle(() => { const p = rain.value, on = ease(p * 5) * (1 - ease((p - 0.72) / 0.28)); return { opacity: on, transform: [{ translateX: width * (-0.12 + 0.24 * p) }, { translateY: -win * 0.92 }] }; }, [width, win, rain]);
  return <Animated.View style={[point(0, 0), pass]}><Svg style={box(0, -40)} width={width} height={62} viewBox="0 0 390 62" preserveAspectRatio="none"><Path d="M28 56C6 56 8 32 34 33C36 12 78 6 96 24C120 4 176 6 186 26C214 8 262 10 272 28C300 14 344 20 344 38C372 38 376 56 352 56Z" fill={tones.rainCloud} opacity={0.8} /><Path d="M60 58C44 58 46 40 66 41C76 26 110 26 122 38C146 24 186 28 194 42C222 30 262 32 268 44C292 38 316 44 312 58Z" fill={palettes.standard.cloud} opacity={0.75} /></Svg></Animated.View>;
});
const Splash = memo(function Splash({ x, rain, late }: { x: number; rain: SharedValue<number>; late: number }) {
  const ring = useAnimatedStyle(() => { const p = ((rain.value - late) / 0.16) % 2; return { opacity: p <= 0 || p >= 1 || rain.value > 0.85 ? 0 : 1 - p, transform: [{ scaleX: 0.3 + p }, { scaleY: 0.3 + p }] }; }, [rain, late]);
  return <Animated.View style={[point(x, -6), ring]}><Svg style={box(-14, -8)} width={28} height={14} viewBox="-14 -8 28 14"><Path d="M-9 1Q0 4 9 1M-5 -2L-8 -6M0 -3L0 -8M5 -2L8 -6" stroke={tones.rain} strokeWidth={1.8} strokeLinecap="round" fill="none" /></Svg></Animated.View>;
});

type Bit = Readonly<{ x: number; y: number; dx: number; dy: number; turn: number; late: number; size: number; tint: string; dot: boolean }>;

/** Petals and pollen lifted by a breeze and carried over the garden. */
export const Carried = memo(function Carried({ id, direction, width, win, tints }: { id: number; direction: 1 | -1; width: number; win: number; tints: readonly string[] }) {
  const p = useSharedValue(1), seen = useRef(id);
  const [bits, setBits] = useState<readonly Bit[]>([]);
  useEffect(() => {
    if (seen.current === id) return;
    seen.current = id;
    setBits([...Array(9)].map((_, i) => { const s = noise(id * 13 + i), near = noise(id * 5 + i * 3); return { x: width * (direction > 0 ? 0.02 + i * 0.1 : 0.98 - i * 0.1), y: -win * (0.42 + 0.3 * near), dx: direction * width * (0.42 + 0.2 * s), dy: win * (0.12 + 0.2 * near), turn: direction * (220 + 200 * s), late: i * 0.035, size: 1.25 + 0.4 * s, tint: tints[i % Math.max(1, tints.length)] ?? tones.stamen, dot: i % 3 === 2 }; }));
    p.value = 0;
    p.value = withTiming(1, { duration: 2300, easing: Easing.linear, ...never });
  }, [id, direction, width, win, tints, p]);
  return <>{bits.map((bit, i) => <Fleck key={i} bit={bit} p={p} />)}</>;
});
const Fleck = memo(function Fleck({ bit, p }: { bit: Bit; p: SharedValue<number> }) {
  const fly = useAnimatedStyle(() => {
    const t = clamp((p.value - bit.late) / 0.72, 0, 1), on = t <= 0 || t >= 1 ? 0 : Math.min(1, t * 8, (1 - t) * 5), glide = 1 - (1 - t) * (1 - t);
    return { opacity: on, transform: [{ translateX: bit.x + bit.dx * glide }, { translateY: bit.y + bit.dy * t - Math.sin(t * 7 + bit.late * 40) * 13 }, { rotate: `${bit.turn * t}deg` }, { rotateX: `${Math.sin(t * 11) * 55}deg` }, { scale: bit.size }] };
  }, [bit, p]);
  return <Animated.View style={[point(0, 0), fly]}><Svg style={box(-8, -12)} width={16} height={16} viewBox="-8 -12 16 16">{bit.dot ? <Circle cy={-4} r={2.2} fill={tones.stamen} /> : <Path d={scrap} fill={bit.tint} />}</Svg></Animated.View>;
});

/** Petals and pollen thrown from one flower, falling in arcs. */
export const Burst = memo(function Burst({ id, x, y, kind, reduceMotion }: { id: number; x: number; y: number; kind: FlowerKind; reduceMotion: boolean }) {
  const p = useSharedValue(1), seen = useRef(id), [round, setRound] = useState(0);
  useEffect(() => {
    if (seen.current === id) return;
    seen.current = id;
    if (reduceMotion) return;
    setRound(id);
    p.value = 0;
    p.value = withTiming(1, { duration: scene.burst, easing: Easing.linear, ...never });
  }, [id, reduceMotion, p]);
  if (!round) return null;
  const [main, deep] = palettes.standard.flower[kind], tints = [main, petalLight[kind], deep, tones.stamen];
  return <>{[...Array(18)].map((_, i) => <Thrown key={i} i={i} seed={round} x={x} y={y} tint={tints[i % 4]!} p={p} />)}</>;
});
const Thrown = memo(function Thrown({ i, seed, x, y, tint, p }: { i: number; seed: number; x: number; y: number; tint: string; p: SharedValue<number> }) {
  const a = -Math.PI * (0.08 + 0.84 * ((i + 0.5) / 18)) + noise(seed + i) * 0.16, force = 84 + Math.abs(noise(seed * 3 + i * 7)) * 70, dot = i % 4 === 3, size = 1.35 + noise(i * 11 + seed) * 0.35;
  const arc = useAnimatedStyle(() => {
    const t = p.value, s = t * 1.7, slow = (1 - Math.exp(-2.2 * s)) / 2.2;
    return { opacity: t <= 0 || t >= 1 ? 0 : Math.min(1, (1 - t) * 4), transform: [
      { translateX: x + Math.cos(a) * force * slow * 2 + Math.sin(s * 6 + i) * 5 * s }, { translateY: y + Math.sin(a) * force * slow * 2.2 + (150 * s * s) / (1 + 0.55 * s) },
      { rotate: `${(i % 2 ? 1 : -1) * 320 * t + i * 40}deg` }, { rotateX: `${Math.sin(s * 9 + i) * 60}deg` }, { scale: size * Math.min(1, t * 14) },
    ] };
  }, [a, force, x, y, i, size, p]);
  return <Animated.View style={[point(0, 0), arc]}><Svg style={box(-8, -12)} width={16} height={16} viewBox="-8 -12 16 16">{dot ? <Circle cy={-4} r={2.4} fill={tint} /> : <Path d={scrap} fill={tint} />}</Svg></Animated.View>;
});

/** A butterfly resting with its wings half open; a breeze lifts it and it settles again. */
export const Butterfly = memo(function Butterfly({ x, y, win, sort, scale = 1, across, wind, away = false, reduceMotion }: { x: number; /** Points, or a share of the window when that is given. */ y: number; win?: SharedValue<number>; sort: number; scale?: number; across: number; away?: boolean; wind: Wind; reduceMotion: boolean }) {
  const come = useSharedValue(reduceMotion ? 1 : 0), way = sort ? 1 : -1;
  useEffect(() => { come.value = reduceMotion ? (away ? 0 : 1) : withTiming(away ? 0 : 1, { duration: away ? 620 : 1500, easing: away ? Easing.in(Easing.quad) : Easing.out(Easing.quad), ...never }); }, [come, away, reduceMotion]);
  const air = (g: number, c: number) => { 'worklet'; return Math.min(1, Math.abs(g) * 1.6 + (1 - c) * 1.4); };
  const fly = useAnimatedStyle(() => { const c = come.value, g = gust(wind, across, 0.05), up = air(g, c); return { opacity: Math.min(1, c * 6), transform: [{ translateX: x + way * (1 - c) * 120 + g * 16 }, { translateY: (win ? y * win.value : y) - up * 15 - Math.sin(c * 9) * 14 * (1 - c) }, { rotate: `${way * 16 + g * 20}deg` }, { scale: win ? scale * zoomOf(win.value) : scale }] }; }, [x, y, win, way, across, wind, scale]);
  const right = useAnimatedStyle(() => { const g = gust(wind, across, 0.05), up = air(g, come.value); return { transform: [{ scaleX: 0.78 - up * (0.32 + 0.32 * Math.sin((g + come.value * 5) * 24)) }] }; }, [across, wind]);
  const left = useAnimatedStyle(() => { const g = gust(wind, across, 0.05), up = air(g, come.value); return { transform: [{ scaleX: -(0.78 - up * (0.32 + 0.32 * Math.sin((g + come.value * 5) * 24))) }] }; }, [across, wind]);
  return <Animated.View style={[point(0, 0), fly]}>
    {[right, left].map((wing, i) => <Animated.View key={i} style={[point(0, 0), wing]}><Svg style={box(0, -18)} width={24} height={34} viewBox="0 -18 24 34"><WingArt sort={sort} /></Svg></Animated.View>)}
    <Svg style={box(-8, -15)} width={16} height={26} viewBox="-8 -15 16 26"><ButterflyBody /></Svg>
  </Animated.View>;
});

/** Where the robin lands: sideways and up from the perch's own spot. */
const perches = { bench: [29, 49], stones: [-8, 17], spade: [2, 58] } as const;
/** The robin flies in and lands on the bench end, a stone, or a spade left standing in the soil. */
export const Robin = memo(function Robin({ x, perch, win, wind, across, reduceMotion }: { x: number; perch: keyof typeof perches; win: SharedValue<number>; wind: Wind; across: number; reduceMotion: boolean }) {
  const up = useSharedValue(reduceMotion ? 1 : 0), come = useSharedValue(reduceMotion ? 1 : 0), [dx, dy] = perches[perch];
  useEffect(() => { up.value = reduceMotion ? 1 : withSpring(1, { ...motion.leaf, ...never }); come.value = reduceMotion ? 1 : withTiming(1, { duration: 1150, easing: Easing.out(Easing.cubic), ...never }); }, [up, come, reduceMotion]);
  const spade = useAnimatedStyle(() => ({ transform: [{ translateX: x }, { scale: zoomOf(win.value) * 0.9 }, { rotate: '5deg' }, { scaleY: Math.max(0.001, up.value) }] }), [x, win]);
  const bird = useAnimatedStyle(() => { const scale = zoomOf(win.value), size = scale * 0.92, c = come.value, land = c > 0.86 ? Math.sin(((c - 0.86) / 0.14) * Math.PI) : 0, bob = Math.abs(gust(wind, across, 0.3)); return { opacity: Math.min(1, c * 8), transform: [{ translateX: x + dx * scale * 0.88 + (1 - c) * 170 }, { translateY: -4 - dy * scale * 0.88 - (1 - c) * 90 - Math.abs(Math.sin(c * 13)) * 12 * (1 - c) + land * 3 - bob * 3 }, { rotate: `${(1 - c) * 24 - bob * 5}deg` }, { scaleX: size }, { scaleY: size * (1 - land * 0.12) }] }; }, [x, dx, dy, win, wind, across]);
  return <>{perch === 'spade' ? <Animated.View style={[point(0, 0), spade]}><Svg style={box(-14, -66)} width={28} height={82} viewBox="-14 -66 28 82"><SpadeArt /></Svg></Animated.View> : null}
    <Animated.View style={[point(0, 0), bird]}><Svg style={box(-22, -34)} width={50} height={38} viewBox="-22 -34 50 38"><RobinArt /></Svg></Animated.View></>;
});

const spots = [[0.07, 0.34, 1], [0.2, 0.7, 0.7], [0.29, 0.2, 0.85], [0.43, 0.5, 1.1], [0.5, 0.16, 0.6], [0.63, 0.38, 0.95], [0.72, 0.72, 0.7], [0.83, 0.24, 1.05], [0.94, 0.52, 0.8]] as const;
/** Fireflies glow brighter as a breeze passes, and drift a little with it. */
export const Fireflies = memo(function Fireflies({ clear, width, win, wind, reduceMotion }: { clear: boolean; width: number; win: SharedValue<number>; wind: Wind; reduceMotion: boolean }) {
  return <>{spots.map(([x, y, k], i) => <Firefly key={i} clear={clear} x={x * width} y={y * 0.72} win={win} k={k} i={i} across={x} wind={wind} reduceMotion={reduceMotion} />)}</>;
});
const Firefly = memo(function Firefly({ clear, x, y, win, k, i, across, wind, reduceMotion }: { clear: boolean; x: number; y: number; win: SharedValue<number>; k: number; i: number; across: number; wind: Wind; reduceMotion: boolean }) {
  const lit = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { lit.value = reduceMotion ? 1 : withTiming(1, { duration: 700 + i * 160, easing: Easing.inOut(Easing.quad), ...never }); }, [lit, reduceMotion, i]);
  const glow = useAnimatedStyle(() => { const g = gust(wind, across, i * 0.05); return { opacity: Math.min(1, lit.value), transform: [{ translateX: x + g * 26 }, { translateY: -y * win.value - 8 + (1 - lit.value) * 30 - Math.abs(g) * 14 }, { scale: k * (0.7 + 0.3 * lit.value + Math.abs(g) * 0.35) }] }; }, [x, y, win, k, across, wind, i]);
  return <Animated.View style={[point(0, 0), glow]}><Svg style={box(-16, -16)} width={32} height={32} viewBox="-16 -16 32 32"><G>{clear ? <><Circle r={9} fill={tones.wing} /><Circle r={5} fill={tones.glow} /></> : <><Circle r={15} fill={tones.glowHalo} opacity={0.22} /><Circle r={9} fill={tones.glowHalo} opacity={0.5} /><Circle r={4.4} fill={tones.glow} /></>}</G></Svg></Animated.View>;
});
