// One sun, one sky and one hill behind the whole workout. During a set the sun stands behind the figure. When a set is
// logged it shrinks away to the left and crosses the sky as the rest passes, then swells up behind the next move.
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import type { Area } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { useCloser } from './kit';
import { areaTone, c, k, spring09 } from './kit.tokens';
import type { RestStage, Spot } from './WorkoutFit';
import { restSky, setSun, w, ws } from './Workout.tokens';

const RAYS = Array.from({ length: 12 }, (_, index) => index * 30);
export function Rays({ color = c.sun, long = false }: { color?: string; long?: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 200 200">
      {RAYS.map((turn, index) => <Rect key={turn} x={95} y={index % 2 && long ? 6 : 16} width={10} height={index % 2 && long ? 32 : 20} rx={5} fill={color} transform={`rotate(${turn}, 100, 100)`} />)}
    </Svg>
  );
}
/** Dozing while the sun rests with you, wide awake when you touch it or when the rest is over. */
export function SunFace({ awake }: { awake: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
      {awake
        ? <G fill={c.ink}><Ellipse cx={34} cy={45} rx={5} ry={6.5} /><Ellipse cx={66} cy={45} rx={5} ry={6.5} /></G>
        : <G fill="none" stroke={c.ink} strokeWidth={4.5} strokeLinecap="round"><Path d="M26 45 Q33 52 40 45" /><Path d="M60 45 Q67 52 74 45" /></G>}
      <Path d={awake ? 'M36 60 Q50 78 64 60' : 'M42 63 Q50 69 58 63'} fill="none" stroke={c.ink} strokeWidth={4.5} strokeLinecap="round" />
      <Circle cx={22} cy={58} r={6} fill={c.coral} opacity={0.45} /><Circle cx={78} cy={58} r={6} fill={c.coral} opacity={0.45} />
    </Svg>
  );
}

const DOTS = Array.from({ length: 13 }, (_, index) => (index + 1) / 14);
const along = (rest: RestStage, t: number, axis: 'x' | 'y') => (1 - t) * (1 - t) * rest.from[axis] + 2 * (1 - t) * t * rest.over[axis] + t * t * rest.to[axis];
/** A stepping stone on the sun's path. The sun gathers each one up as it passes. */
function Dot({ at, x, y, progress, blend }: { at: number; x: number; y: number; progress: SharedValue<number>; blend: SharedValue<number> }) {
  const move = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0, Math.min(1, (at - progress.value - 0.05) * 14)) * Math.max(0, blend.value) }] }));
  return <Reanimated.View style={[ws.dot, { left: x - w.dot / 2, top: y - w.dot / 2 }, move]} />;
}
function Cloud({ x, y, size, drift, blend, moving }: { x: number; y: number; size: number; drift: number; blend: SharedValue<number>; moving: boolean }) {
  const slide = useSharedValue(0);
  useEffect(() => {
    if (moving) slide.value = withRepeat(withTiming(1, { duration: 11000, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(slide);
  }, [moving, slide]);
  const move = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(0.9, blend.value)), transform: [{ translateX: slide.value * drift }] }));
  return (
    <Reanimated.View pointerEvents="none" style={[ws.cloud, { left: x, top: y }, move]}>
      <Svg width={size} height={size * 0.5} viewBox="0 0 100 50"><Path d="M16 48 A15 15 0 0 1 18 18.5 A22 22 0 0 1 59 13 A17 17 0 0 1 84 27 A11 11 0 0 1 86 48 Z" fill={restSky.cloud} /></Svg>
    </Reanimated.View>
  );
}

export type SkyMode = 'set' | 'rest' | 'done';
export function Sky({ mode, area, sun, crest, crestX, rest, progress, breath, ready }: {
  mode: SkyMode; area: Area; sun: Spot; crest: number; crestX: number; rest: RestStage; progress: SharedValue<number>; breath: SharedValue<number>; ready: boolean;
}) {
  const { width, height, compact, reduce } = useStage();
  const round = compact ? w.hillCompact : w.hill;
  const tone = areaTone[area];
  const resting = mode === 'rest';
  const blend = useSharedValue(resting ? 1 : 0);
  const plain = useSharedValue(mode === 'set' ? 0 : 1);
  const x = useSharedValue(sun.x);
  const y = useSharedValue(reduce ? sun.y : sun.y + sun.d * 0.5);
  const size = useSharedValue(reduce ? sun.d : sun.d * 0.7);
  const ground = useSharedValue(crest);
  const beams = useSharedValue(mode === 'done' ? 1 : 0);
  const turn = useSharedValue(0);
  const wobble = useSharedValue(0);
  const [touched, setTouched] = useState(0);
  const [awake, setAwake] = useState(false);
  const face = useCloser(mode !== 'set', 200);

  useEffect(() => { blend.value = reduce ? (resting ? 1 : 0) : withSpring(resting ? 1 : 0, spring09.settle); }, [resting, reduce, blend]);
  useEffect(() => { plain.value = reduce ? (mode === 'set' ? 0 : 1) : withTiming(mode === 'set' ? 0 : 1, { duration: 260 }); }, [mode, reduce, plain]);
  useEffect(() => {
    const go = (value: SharedValue<number>, to: number, spring: typeof spring09.closer | typeof spring09.settle) => { value.value = reduce ? to : withSpring(to, spring); };
    go(x, sun.x, spring09.settle); go(y, sun.y, spring09.closer); go(size, sun.d, spring09.closer); go(ground, crest, spring09.settle);
  }, [sun.x, sun.y, sun.d, crest, reduce, x, y, size, ground]);

  const bright = mode === 'done' || (resting && ready);
  useEffect(() => {
    beams.value = reduce ? (bright ? 1 : 0) : withSpring(bright ? 1 : 0, spring09.closer);
    if (bright && !reduce) turn.value = withSequence(withTiming(0, { duration: 0 }), withTiming(60, { duration: 2600, easing: Easing.out(Easing.cubic) }));
  }, [bright, reduce, beams, turn]);
  const calm = useRef(bright);
  calm.current = bright;
  useEffect(() => {
    if (!touched) return undefined;
    setAwake(true);
    if (!reduce) {
      beams.value = withSequence(withSpring(1.15, spring09.closer), withDelay(600, withSpring(calm.current ? 1 : 0, spring09.closer)));
      wobble.value = withSequence(withTiming(14, { duration: 90 }), withTiming(-12, { duration: 130 }), withTiming(9, { duration: 120 }), withTiming(-5, { duration: 110 }), withSpring(0, spring09.closer));
    }
    const timer = setTimeout(() => setAwake(false), 1600);
    return () => clearTimeout(timer);
  }, [touched, reduce, beams, wobble]);

  const { from, over, to } = rest;
  const place = useAnimatedStyle(() => {
    const t = progress.value;
    const m = blend.value;
    const u = 1 - t;
    const restX = u * u * from.x + 2 * u * t * over.x + t * t * to.x;
    const restY = u * u * from.y + 2 * u * t * over.y + t * t * to.y;
    return { transform: [{ translateX: x.value * (1 - m) + restX * m }, { translateY: y.value * (1 - m) + restY * m }, { rotate: `${wobble.value}deg` },
      { scale: Math.max(0.1, (size.value * (1 - m) + rest.d * m) / w.sunBase) }] };
  });
  const tint = useAnimatedStyle(() => ({ opacity: 1 - plain.value }));
  const halo = useAnimatedStyle(() => ({ opacity: Math.max(0, blend.value), transform: [{ scale: 0.86 + breath.value * 0.4 }] }));
  const rays = useAnimatedStyle(() => ({ opacity: beams.value > 0.05 ? 1 : 0, transform: [{ rotate: `${turn.value}deg` }, { scale: 0.62 + beams.value * 0.38 }] }));
  const smile = useAnimatedStyle(() => ({ opacity: plain.value, transform: [{ scale: face.value }] }));
  const blue = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, blend.value)) }));
  const rose = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, blend.value)) * Math.max(0, Math.min(1, (progress.value - 0.3) / 0.35)) }));
  const gold = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, blend.value)) * Math.max(0, Math.min(1, (progress.value - 0.65) / 0.33)) }));
  const hill = useAnimatedStyle(() => ({ transform: [{ translateY: ground.value }] }));

  return (
    <View style={[ws.cover, { backgroundColor: mode === 'done' ? c.sunWash : tone.wash }]} pointerEvents="box-none">
      <Reanimated.View pointerEvents="none" style={[ws.cover, { backgroundColor: restSky.blue }, blue]} />
      <Reanimated.View pointerEvents="none" style={[ws.cover, { backgroundColor: restSky.rose }, rose]} />
      <Reanimated.View pointerEvents="none" style={[ws.cover, { backgroundColor: restSky.gold }, gold]} />
      <Cloud x={width * 0.72} y={from.y - rest.d * 0.62} size={rest.d * 0.86} drift={18} blend={blend} moving={resting && !reduce} />
      <Cloud x={width * 0.4} y={from.y + rest.d * 0.3} size={rest.d * 0.6} drift={-16} blend={blend} moving={resting && !reduce} />
      {DOTS.map((at) => <Dot key={at} at={at} x={along(rest, at, 'x')} y={along(rest, at, 'y')} progress={progress} blend={blend} />)}
      <Reanimated.View pointerEvents="box-none" style={[ws.sunBox, place]}>
        <Reanimated.View pointerEvents="none" style={[ws.sunHalo, halo]} />
        <Reanimated.View pointerEvents="none" style={[ws.sunBeams, rays]}><Rays color={bright && resting ? c.sunDeep : c.sun} long /></Reanimated.View>
        <Pressable disabled={!resting} onPress={() => setTouched((count) => count + 1)} accessibilityRole="button" accessibilityLabel="The sun. Touch it to make it beam" accessible={resting} focusable={resting}
          aria-hidden={!resting} testID="t09-sun" style={ws.sunDisc}>
          <Reanimated.View pointerEvents="none" style={[ws.sunDisc, { backgroundColor: setSun[area] }, tint]} />
          <Reanimated.View pointerEvents="none" style={[k.cover, smile]}><SunFace awake={awake || bright} /></Reanimated.View>
        </Pressable>
      </Reanimated.View>
      <Reanimated.View pointerEvents="none" style={[ws.cover, hill]}>
        <Svg width={width} height={height + w.hill} viewBox={`0 ${-w.hill} ${width} ${height + w.hill}`} style={[k.absolute, { top: -w.hill }]}>
          <Ellipse cx={width - crestX} cy={round * 0.8} rx={width * 0.7} ry={round} fill={resting ? restSky.far : tone.shape} opacity={resting ? 1 : 0.45} />
          <Ellipse cx={crestX} cy={round} rx={width * 1.02} ry={round} fill={restSky.near} />
          <Rect y={round} width={width} height={height} fill={restSky.near} />
        </Svg>
      </Reanimated.View>
    </View>
  );
}

/** Two shared values for a rest: how far through it is (0 to 1), and one slow breath, in for four and out for five. */
export function useRestLight(restEndsAt: number | null, restTotal: number, ready: boolean): { progress: SharedValue<number>; breath: SharedValue<number>; phase: SharedValue<number> } {
  const { reduce } = useStage();
  const progress = useSharedValue(0);
  const phase = useSharedValue(0);
  const breath = useSharedValue(0);
  const before = useRef<number | null>(null);
  useEffect(() => {
    const fresh = before.current === null;
    before.current = restEndsAt;
    cancelAnimation(progress);
    if (restEndsAt === null) return;
    if (reduce) { progress.value = ready ? 1 : 0.5; return; }
    const left = Math.max(0, restEndsAt - Date.now());
    const share = Math.min(1, 1 - left / (restTotal * 1000));
    const steady = (ms: number) => withTiming(1, { duration: Math.max(1, ms), easing: Easing.linear });
    // More or less time moves the sun back or forward with a hop, then it carries on.
    if (fresh) { progress.value = share; progress.value = steady(left); } else progress.value = withSequence(withTiming(share, { duration: 360, easing: Easing.out(Easing.back(1.4)) }), steady(left - 360));
  }, [restEndsAt, restTotal, reduce, ready, progress]);
  const breathing = restEndsAt !== null && !reduce;
  useEffect(() => {
    if (!breathing) return undefined;
    const calm = Easing.inOut(Easing.sin);
    breath.value = 0;
    breath.value = withRepeat(withSequence(withTiming(1, { duration: 4000, easing: calm }), withTiming(0, { duration: 5000, easing: calm })), -1);
    phase.value = 0;
    phase.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.linear }), -1);
    return () => { cancelAnimation(breath); cancelAnimation(phase); };
  }, [breathing, breath, phase]);
  return { progress, breath, phase };
}
