// What moves through the air: a light shower, the light that rises on one flower, a small bird, a few fireflies.
import { memo, useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { noise } from './geom';
import { area, box, clamp, ease, point, zoomOf } from './parts';
import { petals, scene, springs, tones } from './scenetokens';
import { Mist } from './sky';
import { BirdArt, PostArt } from './things';
import { gust, type Wind } from './wind';

const never = { reduceMotion: ReduceMotion.Never } as const;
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

/** One flower catches the light for a moment, then the light eases away. */
export const Lift = memo(function Lift({ id, x, y, size, reduceMotion }: { id: number; x: number; y: number; size: number; reduceMotion: boolean }) {
  const p = useSharedValue(1), seen = useRef(id);
  useEffect(() => {
    if (seen.current === id) return;
    seen.current = id;
    if (reduceMotion) return;
    p.value = 0;
    p.value = withTiming(1, { duration: scene.lift, easing: Easing.linear, ...never });
  }, [id, reduceMotion, p]);
  const shine = useAnimatedStyle(() => { const t = p.value, on = t <= 0 || t >= 1 ? 0 : ease(t / 0.3) * (1 - ease((t - 0.36) / 0.64)); return { opacity: on * 0.72, transform: [{ scale: 0.86 + 0.14 * ease(t / 0.5) }] }; }, [p]);
  return <Animated.View style={[point(x, y), shine]}><Svg style={box(-size, -size)} width={size * 2} height={size * 2} viewBox="-50 -50 100 100">
    <Defs><RadialGradient id="lift" cx="0" cy="0" r="50" fx="0" fy="0" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={tones.lift} stopOpacity={0.9} /><Stop offset="0.45" stopColor={tones.lift} stopOpacity={0.46} /><Stop offset="1" stopColor={tones.lift} stopOpacity={0} /></RadialGradient></Defs><Circle r={50} fill="url(#lift)" />
  </Svg></Animated.View>;
});

/** Where the bird lands: sideways and up from the perch's own spot. */
const perches = { bench: [31, 42], stones: [-9, 17], post: [0, 46] } as const;
/** A small bird glides in and settles on the bench, a stone or a slim post. */
export const Bird = memo(function Bird({ x, perch, win, wind, across, reduceMotion }: { x: number; perch: keyof typeof perches; win: SharedValue<number>; wind: Wind; across: number; reduceMotion: boolean }) {
  const up = useSharedValue(reduceMotion ? 1 : 0), come = useSharedValue(reduceMotion ? 1 : 0), [dx, dy] = perches[perch];
  useEffect(() => { up.value = reduceMotion ? 1 : withSpring(1, { ...springs.grow, ...never }); come.value = reduceMotion ? 1 : withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic), ...never }); }, [up, come, reduceMotion]);
  const post = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value * 2), transform: [{ translateX: x }, { scale: zoomOf(win.value) * 0.8 }, { scaleY: 0.5 + 0.5 * up.value }] }), [x, win]);
  const bird = useAnimatedStyle(() => { const k = zoomOf(win.value), c = come.value, away = 1 - c, seat = perch === 'post' ? 0.8 : perch === 'bench' ? scene.bench : scene.kit, dip = Math.abs(gust(wind, across, 0.3)); return { opacity: Math.min(1, c * 5), transform: [{ translateX: x + dx * k * seat + away * 130 }, { translateY: -3 - dy * k * seat - away * 64 - Math.sin(away * 10) * 6 * away - dip }, { rotate: `${away * 14 - dip * 3}deg` }, { scale: k * scene.bird }] }; }, [x, dx, dy, win, wind, across, perch]);
  return <>{perch === 'post' ? <Animated.View style={[point(0, 0), post]}><Svg style={box(-5, -50)} width={10} height={56} viewBox="-5 -50 10 56"><PostArt /></Svg></Animated.View> : null}
    <Animated.View style={[point(0, 0), bird]}><Svg style={box(-18, -30)} width={42} height={32} viewBox="-18 -30 42 32"><BirdArt /></Svg></Animated.View></>;
});

const spots = [[0.16, 0.42, 0.8], [0.37, 0.24, 0.62], [0.6, 0.5, 0.9], [0.84, 0.3, 0.7]] as const;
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
