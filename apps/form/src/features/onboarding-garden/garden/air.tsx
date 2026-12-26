// Everything that moves through the air: rain, petals on the breeze, petals let go by one flower, the robin, fireflies.
// All of it drifts; nothing tumbles or bounces.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { motion, type FlowerKind } from '../tokens';
import { bow, noise, petal, str } from './geom';
import { area, box, clamp, ease, point, zoomOf } from './parts';
import { petals, scene, springs, tones } from './scenetokens';
import { Mist } from './sky';
import { RobinArt, SpadeArt } from './things';
import { gust, type Wind } from './wind';

const never = { reduceMotion: ReduceMotion.Never } as const;
/** A loose petal, slightly cupped, with its lit side. */
const loose = str(bow(petal(12, 7.4, 0.58, 0.45, 0.3), 1.6, 12)), looseLit = str(bow([['M', -1.1, 0], ['C', -3.6, -3, -4, -6, -3, -9], ['C', -1.4, -11, 0, -11.6, 0.4, -11.4], ['C', -1.2, -8, -1.4, -4, -1.1, 0], ['Z']], 1.6, 12));

/** A light shower: a thin grey veil, fine slanting lines, rings where drops land. */
export const Rain = memo(function Rain({ width, win, rain }: { width: number; win: number; rain: SharedValue<number> }) {
  return <>
    <RainVeil width={width} win={win} rain={rain} />
    <View style={[area(0, -win * 0.92, width, win * 0.92), { overflow: 'hidden' }]}>{[0, 1, 2].map(i => <Sheet key={i} width={width} win={win} rain={rain} i={i} />)}</View>
    {[0, 1, 2, 3, 4, 5].map(i => <Splash key={i} x={width * (0.1 + i * 0.16 + noise(i) * 0.03)} rain={rain} late={0.3 + (i % 3) * 0.13} />)}
  </>;
});
const Sheet = memo(function Sheet({ width, win, rain, i }: { width: number; win: number; rain: SharedValue<number>; i: number }) {
  const h = win * 0.95, d = useMemo(() => [...Array(26)].map((_, k) => { const x = width * ((k + 0.5) / 26) + noise(k + i * 31) * 12, y = h * (0.5 + noise(k * 3 + i * 17) * 0.48), l = 13 + Math.abs(noise(k + i)) * 13; return `M${x.toFixed(1)} ${y.toFixed(1)}l${(-l * 0.14).toFixed(1)} ${l.toFixed(1)}`; }).join(''), [width, h, i]);
  const fall = useAnimatedStyle(() => {
    const p = clamp((rain.value - 0.1 - i * 0.16) / 0.52, 0, 1);
    return { opacity: p <= 0 || p >= 1 ? 0 : 0.5, transform: [{ translateX: h * 0.14 * (1 - 2 * p) }, { translateY: -h + p * h * 2 }] };
  }, [rain, h, i]);
  return <Animated.View style={[point(0, 0), fall]}><Svg style={box(0, 0)} width={width} height={h} viewBox={`0 0 ${width} ${h}`}><Path d={d} stroke={tones.rain} strokeWidth={1.5 - i * 0.25} strokeLinecap="round" /></Svg></Animated.View>;
});
const RainVeil = memo(function RainVeil({ width, win, rain }: { width: number; win: number; rain: SharedValue<number> }) {
  const pass = useAnimatedStyle(() => { const p = rain.value, on = ease(p * 4) * (1 - ease((p - 0.68) / 0.32)); return { opacity: on * 0.8, transform: [{ translateX: width * (0.44 + 0.12 * p) }, { translateY: -win * 0.8 }] }; }, [width, win, rain]);
  return <Animated.View style={[point(0, 0), pass]}><Mist long={width * 1.3} thick={44} color={tones.rainVeil} strength={0.85} name="rain-veil" /></Animated.View>;
});
const Splash = memo(function Splash({ x, rain, late }: { x: number; rain: SharedValue<number>; late: number }) {
  const ring = useAnimatedStyle(() => { const p = ((rain.value - late) / 0.16) % 2; return { opacity: p <= 0 || p >= 1 || rain.value > 0.85 ? 0 : (1 - p) * 0.7, transform: [{ scale: 0.3 + p }] }; }, [rain, late]);
  return <Animated.View style={[point(x, -3), ring]}><Svg style={box(-10, -4)} width={20} height={8} viewBox="-10 -4 20 8"><Path d="M-8 0Q0 3.4 8 0M-8 0Q0 -3 8 0" stroke={tones.rain} strokeWidth={1} strokeLinecap="round" fill="none" /></Svg></Animated.View>;
});

type Bit = Readonly<{ x: number; y: number; dx: number; dy: number; turn: number; late: number; size: number; tint: FlowerKind; lean: number }>;
/** A few loose petals carried across by a breeze. */
export const Carried = memo(function Carried({ id, direction, width, win, kinds }: { id: number; direction: 1 | -1; width: number; win: number; kinds: readonly FlowerKind[] }) {
  const p = useSharedValue(1), seen = useRef(id);
  const [bits, setBits] = useState<readonly Bit[]>([]);
  useEffect(() => {
    if (seen.current === id) return;
    seen.current = id;
    setBits([...Array(4)].map((_, i) => { const s = noise(id * 13 + i), near = noise(id * 5 + i * 3); return { x: width * (direction > 0 ? 0.04 + i * 0.19 : 0.96 - i * 0.19), y: -win * (0.5 + 0.22 * near), dx: direction * width * (0.36 + 0.14 * s), dy: win * (0.16 + 0.12 * near), turn: direction * (46 + 26 * s), late: i * 0.07, size: 0.92 + 0.22 * s, tint: kinds[i % Math.max(1, kinds.length)] ?? 'dahlia', lean: noise(id + i * 7) * 70 }; }));
    p.value = 0;
    p.value = withTiming(1, { duration: 3000, easing: Easing.linear, ...never });
  }, [id, direction, width, win, kinds, p]);
  return <>{bits.map((bit, i) => <Fleck key={i} bit={bit} p={p} />)}</>;
});
const LoosePetal = ({ kind }: { kind: FlowerKind }) => <Svg style={box(-8, -14)} width={16} height={18} viewBox="-8 -14 16 18"><Path d={loose} fill={petals[kind].mid} /><Path d={looseLit} fill={petals[kind].lit} /></Svg>;
const Fleck = memo(function Fleck({ bit, p }: { bit: Bit; p: SharedValue<number> }) {
  const fly = useAnimatedStyle(() => {
    const t = clamp((p.value - bit.late) / 0.76, 0, 1), on = t <= 0 || t >= 1 ? 0 : Math.min(1, t * 6, (1 - t) * 4), glide = 1 - (1 - t) * (1 - t);
    return { opacity: on, transform: [{ translateX: bit.x + bit.dx * glide }, { translateY: bit.y + bit.dy * t - Math.sin(t * 5 + bit.lean) * 7 }, { rotate: `${bit.lean + bit.turn * t + Math.sin(t * 6) * 12}deg` }, { scaleX: bit.size * (0.82 + 0.18 * Math.cos(t * 7 + bit.lean)) }, { scaleY: bit.size }] };
  }, [bit, p]);
  return <Animated.View style={[point(0, 0), fly]}><LoosePetal kind={bit.tint} /></Animated.View>;
});

const LET_GO = 8;
/** Eight petals let go by one flower: a small lift, then a slow drift down on the air. */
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
  return <>{[...Array(LET_GO)].map((_, i) => <Released key={i} i={i} seed={round} x={x} y={y} kind={kind} p={p} />)}</>;
});
const Released = memo(function Released({ i, seed, x, y, kind, p }: { i: number; seed: number; x: number; y: number; kind: FlowerKind; p: SharedValue<number> }) {
  const a = -Math.PI * (0.1 + 0.8 * ((i + 0.5) / LET_GO)) + noise(seed + i) * 0.2, force = 34 + Math.abs(noise(seed * 3 + i * 7)) * 30, size = 1.06 + noise(i * 11 + seed) * 0.22, sway = 9 + Math.abs(noise(i * 5 + seed)) * 9, turn = noise(i * 17 + seed) * 70, late = (i % 4) * 0.028;
  const drift = useAnimatedStyle(() => {
    const t = clamp((p.value - late) / (1 - 0.09), 0, 1), s = t * 3.1, out = 1 - Math.exp(-2.6 * s);
    return { opacity: t <= 0 || t >= 1 ? 0 : Math.min(1, t * 12, (1 - t) * 3.4), transform: [
      { translateX: x + Math.cos(a) * force * out + 12 * s + Math.sin(s * 2.1 + i) * sway * Math.min(1, s) }, { translateY: y + Math.sin(a) * force * out * 1.15 + 15 * s * s - Math.abs(Math.cos(s * 2.1 + i)) * 4 },
      { rotate: `${(a * 180) / Math.PI + 90 + turn * t + Math.sin(s * 2.1 + i) * 24}deg` }, { scaleX: size * (0.8 + 0.2 * Math.cos(s * 2.6 + i)) }, { scaleY: size * Math.min(1, 0.4 + t * 9) },
    ] };
  }, [a, force, x, y, i, size, sway, turn, late, p]);
  return <Animated.View style={[point(0, 0), drift]}><LoosePetal kind={kind} /></Animated.View>;
});

/** Where the robin lands: sideways and up from the perch's own spot. */
const perches = { bench: [31, 42], stones: [-9, 17], spade: [1, 57] } as const;
/** The robin glides in and settles on the bench, a stone, or a spade left standing in the soil. It is as small as it would be there. */
export const Robin = memo(function Robin({ x, perch, win, wind, across, reduceMotion }: { x: number; perch: keyof typeof perches; win: SharedValue<number>; wind: Wind; across: number; reduceMotion: boolean }) {
  const up = useSharedValue(reduceMotion ? 1 : 0), come = useSharedValue(reduceMotion ? 1 : 0), [dx, dy] = perches[perch];
  useEffect(() => { up.value = reduceMotion ? 1 : withSpring(1, { ...springs.grow, ...never }); come.value = reduceMotion ? 1 : withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic), ...never }); }, [up, come, reduceMotion]);
  const spade = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value * 2), transform: [{ translateX: x }, { scale: zoomOf(win.value) * 0.8 }, { rotate: '4deg' }, { scaleY: 0.5 + 0.5 * up.value }] }), [x, win]);
  const bird = useAnimatedStyle(() => { const k = zoomOf(win.value), c = come.value, away = 1 - c, seat = perch === 'spade' ? 0.8 : 0.86, dip = Math.abs(gust(wind, across, 0.3)); return { opacity: Math.min(1, c * 5), transform: [{ translateX: x + dx * k * seat + away * 130 }, { translateY: -3 - dy * k * seat - away * 64 - Math.sin(away * 10) * 6 * away - dip }, { rotate: `${away * 14 - dip * 3}deg` }, { scale: k * scene.robin }] }; }, [x, dx, dy, win, wind, across, perch]);
  return <>{perch === 'spade' ? <Animated.View style={[point(0, 0), spade]}><Svg style={box(-14, -66)} width={28} height={82} viewBox="-14 -66 28 82"><SpadeArt /></Svg></Animated.View> : null}
    <Animated.View style={[point(0, 0), bird]}><Svg style={box(-18, -30)} width={42} height={32} viewBox="-18 -30 42 32"><RobinArt /></Svg></Animated.View></>;
});

const spots = [[0.16, 0.42, 0.8], [0.37, 0.24, 0.62], [0.6, 0.5, 0.9], [0.84, 0.3, 0.7], [0.72, 0.66, 0.5]] as const;
/** A few faint fireflies. They warm a little as a breeze passes. */
export const Fireflies = memo(function Fireflies({ clear, width, win, wind, reduceMotion }: { clear: boolean; width: number; win: SharedValue<number>; wind: Wind; reduceMotion: boolean }) {
  return <>{spots.map(([x, y, k], i) => <Firefly key={i} clear={clear} x={x * width} y={y * 0.8} win={win} k={k} i={i} across={x} wind={wind} reduceMotion={reduceMotion} />)}</>;
});
const Firefly = memo(function Firefly({ clear, x, y, win, k, i, across, wind, reduceMotion }: { clear: boolean; x: number; y: number; win: SharedValue<number>; k: number; i: number; across: number; wind: Wind; reduceMotion: boolean }) {
  const lit = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { lit.value = reduceMotion ? 1 : withTiming(1, { duration: 1100 + i * 260, easing: Easing.inOut(Easing.quad), ...never }); }, [lit, reduceMotion, i]);
  const glow = useAnimatedStyle(() => { const g = gust(wind, across, i * 0.05); return { opacity: lit.value * (0.82 + 0.18 * Math.min(1, Math.abs(g) * 1.6)), transform: [{ translateX: x + g * 18 }, { translateY: -y * win.value - 8 + (1 - lit.value) * 18 - Math.abs(g) * 9 }, { scale: k }] }; }, [x, y, win, k, across, wind, i]);
  return <Animated.View style={[point(0, 0), glow]}><Svg style={box(-14, -14)} width={28} height={28} viewBox="-14 -14 28 28">{clear ? <><Circle r={8} fill={tones.fireflyHalo} opacity={0.5} /><Circle r={4.6} fill={petals.sunflower.low} /></> : <><Circle r={12} fill={tones.fireflyHalo} opacity={0.14} /><Circle r={6.4} fill={tones.fireflyHalo} opacity={0.34} /><Circle r={2.6} fill={tones.firefly} /></>}</Svg></Animated.View>;
});
