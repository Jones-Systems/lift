// Sky: a dawn and a day laid over each other, low light that spreads from behind the hills, and thin bands of haze.
import { memo, useEffect } from 'react';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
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

const R = 230;
/**
 * The sun is light rather than an object: a wide warm glow low behind the hills, with a small pale disc in the haze. It
 * climbs and whitens through the questions, and the disc stays inside the free window, below the words.
 */
export const Sun = memo(function Sun({ width, light, night, ground, win, middle, clear }: { width: number; light: SharedValue<number>; night: SharedValue<number>; ground: SharedValue<number>; win: SharedValue<number>; middle: SharedValue<number>; clear: boolean }) {
  const climb = useAnimatedStyle(() => {
    const l = Math.min(1, Math.max(0, light.value)) * (1 - 0.8 * night.value), m = middle.value, k = Math.min(1.12, Math.max(0.72, win.value / scene.fullWindow));
    return { transform: [{ translateX: width * ((0.7 + 0.08 * l) * (1 - m) + 0.52 * m) }, { translateY: ground.value - win.value * ((0.42 + 0.3 * l) * (1 - m) + 0.6 * m) }, { scale: k }] };
  }, [width, light, night, ground, win, middle]);
  const warm = useAnimatedStyle(() => ({ opacity: 1 - 0.55 * Math.min(1, Math.max(0, light.value)) * (1 - night.value) }), [light, night]);
  const small = clear ? 21 : 19;
  return <Animated.View style={[point(0, 0), climb]}>
    <Animated.View style={[point(0, 0), warm]}><Svg style={box(-R, -R * 0.8)} width={R * 2} height={R * 1.6} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`} preserveAspectRatio="none">
      <Defs><RadialGradient id={clear ? 'glow-warm-clear' : 'glow-warm'} cx="0" cy="0" r={R} fx="0" fy="0" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={tones.glowWarm} stopOpacity={clear ? 0.7 : 0.95} /><Stop offset="0.34" stopColor={tones.glowWarm} stopOpacity={clear ? 0.35 : 0.52} /><Stop offset="0.68" stopColor={tones.glowWarm} stopOpacity={0.14} /><Stop offset="1" stopColor={tones.glowWarm} stopOpacity={0} /></RadialGradient></Defs>
      <Circle r={R} fill={`url(#${clear ? 'glow-warm-clear' : 'glow-warm'})`} />
    </Svg></Animated.View>
    <Svg style={box(-R * 0.5, -R * 0.5)} width={R} height={R} viewBox={`${-R / 2} ${-R / 2} ${R} ${R}`}>
      <Defs>
        <RadialGradient id="glow-core" cx="0" cy="0" r={R / 2} fx="0" fy="0" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={tones.disc} stopOpacity={0.95} /><Stop offset="0.2" stopColor={tones.glow} stopOpacity={0.78} /><Stop offset="0.55" stopColor={tones.glow} stopOpacity={0.26} /><Stop offset="1" stopColor={tones.glow} stopOpacity={0} /></RadialGradient>
        <RadialGradient id={clear ? 'disc-clear' : 'disc'} cx="0" cy="0" r={small} fx="0" fy="0" gradientUnits="userSpaceOnUse"><Stop offset={clear ? '0.8' : '0.35'} stopColor={clear ? tones.discClear : tones.disc} stopOpacity={1} /><Stop offset="1" stopColor={clear ? tones.discClear : tones.disc} stopOpacity={0} /></RadialGradient>
      </Defs>
      {clear ? null : <Circle r={R / 2} fill="url(#glow-core)" />}<Circle r={small} fill={`url(#${clear ? 'disc-clear' : 'disc'})`} />
    </Svg>
  </Animated.View>;
});

/** Thin bands of haze: share across, share of the window up, length, thickness, direction of drift, strength. */
const veils = [[0.16, 0.7, 330, 13, 1, 0.8], [0.72, 0.84, 260, 9, -1, 0.7], [0.4, 0.96, 210, 6, 1, 0.55]] as const;
export const Veils = memo(function Veils({ width, ground, win, still }: { width: number; ground: SharedValue<number>; win: SharedValue<number>; still: boolean }) {
  const drift = useSharedValue(0);
  useEffect(() => {
    if (still) { drift.value = 0; return; }
    drift.value = withRepeat(withTiming(1, { duration: scene.veilTime, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.Never }), -1, true, undefined, ReduceMotion.Never);
  }, [still, drift]);
  return <>{veils.map(([x, up, long, thick, way, strength], i) => <Veil key={i} x={x * width} up={up} long={(long * width) / 390} thick={thick} way={way} strength={strength} drift={drift} ground={ground} win={win} />)}</>;
});
const Veil = memo(function Veil({ x, up, long, thick, way, strength, drift, ground, win }: { x: number; up: number; long: number; thick: number; way: number; strength: number; drift: SharedValue<number>; ground: SharedValue<number>; win: SharedValue<number> }) {
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x + way * drift.value * scene.veilDrift }, { translateY: ground.value - win.value * up }] }), [x, way, up, drift, ground, win]);
  return <Animated.View style={[point(0, 0), move]}><Mist long={long} thick={thick} color={tones.veil} strength={strength} name="veil" /></Animated.View>;
});
/** A soft lens of mist that fades out on every side, centred on the origin. */
export const Mist = ({ long, thick, color, strength, name }: { long: number; thick: number; color: string; strength: number; name: string }) => <Svg style={box(-long / 2, -thick)} width={long} height={thick * 2} viewBox="-50 -50 100 100" preserveAspectRatio="none">
  <Defs><RadialGradient id={name} cx="0" cy="0" r="50" fx="0" fy="0" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={color} stopOpacity={1} /><Stop offset="0.45" stopColor={color} stopOpacity={0.62} /><Stop offset="1" stopColor={color} stopOpacity={0} /></RadialGradient></Defs>
  <Ellipse rx={50} ry={50} fill={`url(#${name})`} opacity={strength} />
</Svg>;
