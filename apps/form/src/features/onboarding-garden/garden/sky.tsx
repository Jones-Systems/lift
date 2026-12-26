// Sky: a dawn and a day laid over each other, a big low sun, and a few paper clouds that hardly move.
import { memo, useEffect } from 'react';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { palettes } from '../tokens';
import { area, box, point } from './parts';
import { scene, tones } from './scenetokens';

const Wash = memo(function Wash({ width, height, name, stops }: { width: number; height: number; name: string; stops: readonly [string, string, string] }) {
  return <Svg style={box(0, 0)} width={width} height={height}>
    <Defs><LinearGradient id={name} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={stops[0]} /><Stop offset="0.52" stopColor={stops[1]} /><Stop offset="1" stopColor={stops[2]} /></LinearGradient></Defs>
    <Rect width={width} height={height} fill={`url(#${name})`} />
  </Svg>;
});

export const Sky = memo(function Sky({ width, height, light, night, clear }: { width: number; height: number; light: SharedValue<number>; night: SharedValue<number>; clear: boolean }) {
  const p = palettes[clear ? 'clear' : 'standard'], tall = Math.min(height, 720), key = clear ? 'clear' : 'standard';
  // Peach never mixes straight into blue: a cream morning lies between them, so the sky stays clean at every step.
  const morning = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, light.value * 1.9 - 0.05)) }), [light]);
  const day = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, light.value * 1.7 - 0.62)) }), [light]);
  const evening = useAnimatedStyle(() => ({ opacity: night.value }), [night]);
  return <>
    <Wash width={width} height={tall} name={`dawn-${key}`} stops={p.dawn} />
    <Animated.View style={[area(0, 0, width, tall), morning]}><Wash width={width} height={tall} name={`morning-${key}`} stops={[tones.morning, p.sunHalo, p.day[2]]} /></Animated.View>
    <Animated.View style={[area(0, 0, width, tall), day]}><Wash width={width} height={tall} name={`day-${key}`} stops={p.day} /></Animated.View>
    {clear ? null : <Animated.View style={[area(0, 0, width, tall), evening]}><Wash width={width} height={tall} name="evening" stops={tones.evening} /></Animated.View>}
  </>;
});

const R = 58;
/**
 * Low and large behind the hills at first light, higher by day, and always inside the free window: the top of the disc
 * never reaches the words above it.
 */
export const Sun = memo(function Sun({ width, light, night, ground, win, middle, clear }: { width: number; light: SharedValue<number>; night: SharedValue<number>; ground: SharedValue<number>; win: SharedValue<number>; middle: SharedValue<number>; clear: boolean }) {
  const p = palettes[clear ? 'clear' : 'standard'], reach = clear ? R + 6 : R * 2.5;
  const climb = useAnimatedStyle(() => {
    const l = Math.min(1, Math.max(0, light.value)) * (1 - 0.85 * night.value), r = Math.min(R, Math.max(30, win.value * 0.235)) * (1.04 - 0.2 * l), m = middle.value;
    const top = ground.value - win.value + scene.sunGap + r, low = Math.max(top, ground.value - win.value * 0.46), y = low + (top - low) * l;
    return { transform: [{ translateX: width * (0.72 + 0.1 * l) * (1 - m) + width * 0.5 * m }, { translateY: y }, { scale: r / R }] };
  }, [width, light, night, ground, win, middle]);
  return <Animated.View style={[point(0, 0), climb]}><Svg style={box(-reach, -reach)} width={reach * 2} height={reach * 2} viewBox={`${-reach} ${-reach} ${reach * 2} ${reach * 2}`}>
    {clear ? null : <><Circle r={R * 2.4} fill={p.sunHalo} opacity={0.3} /><Circle r={R * 1.88} fill={p.sunHalo} opacity={0.5} /><Circle r={R * 1.4} fill={p.sunHalo} /></>}
    <Circle r={R} fill={p.sun} />
  </Svg></Animated.View>;
});

const shapes = [
  { w: 132, h: 46, back: 'M10 44C-4 44 -2 26 14 26C16 8 42 2 54 14C66 4 88 8 92 22C112 18 126 32 120 44Z', front: 'M20 46C8 46 10 32 24 32C28 20 46 18 56 27C68 18 84 22 88 32C102 30 110 38 106 46Z' },
  { w: 92, h: 34, back: 'M6 32C-4 32 0 18 12 19C16 6 36 4 44 14C56 8 70 14 70 22C84 22 88 32 80 32Z', front: 'M18 34C10 34 12 24 22 25C28 16 42 18 46 25C56 20 66 26 66 34Z' },
] as const;
export const Clouds = memo(function Clouds({ width, ground, win, still }: { width: number; ground: SharedValue<number>; win: SharedValue<number>; still: boolean }) {
  const drift = useSharedValue(0);
  useEffect(() => {
    if (still) { drift.value = 0; return; }
    drift.value = withRepeat(withTiming(1, { duration: scene.cloudTime, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never }), -1, true, undefined, ReduceMotion.Never);
  }, [still, drift]);
  return <>{([[0.02, 0.84, 0, 1], [0.6, 0.985, 1, 1]] as const).map(([x, up, k, way], i) => <Cloud key={i} x={x * width} up={up} shape={k} way={way} drift={drift} ground={ground} win={win} />)}</>;
});
const Cloud = memo(function Cloud({ x, up, shape, way, drift, ground, win }: { x: number; up: number; shape: 0 | 1; way: number; drift: SharedValue<number>; ground: SharedValue<number>; win: SharedValue<number> }) {
  const { w, h, back, front } = shapes[shape];
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x + way * drift.value * scene.cloudDrift }, { translateY: ground.value - win.value * up }] }), [x, way, up, drift, ground, win]);
  return <Animated.View style={[point(0, 0), move]}><Svg style={box(0, 0)} width={w} height={h} viewBox={`0 0 ${w} ${h}`}><Path d={back} fill={tones.cloudShade} opacity={0.7} /><Path d={front} fill={palettes.standard.cloud} opacity={0.95} /></Svg></Animated.View>;
});
