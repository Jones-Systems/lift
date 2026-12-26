// One sun, one sky and one hill behind the whole workout. During a set the sun stands behind the figure. When a set is
// logged it draws back to the left and crosses the sky as the rest passes, then swells up behind the next move.
import { useEffect, useId, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import type { Area } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { areaTone, c, k, spring09 } from './kit.tokens';
import type { RestStage, Spot } from './WorkoutFit';
import { calm09, light, restSky, w, ws } from './Workout.tokens';

const MotionPath = Reanimated.createAnimatedComponent(Path);
const BEAMS = 9;
/** Long, soft wedges of light that widen as they leave the sun. Two of these turned against each other open like a fan. */
const beamPath = (offset: number) => Array.from({ length: BEAMS }, (_, index) => {
  const turn = ((index + offset) / BEAMS) * Math.PI * 2;
  const spot = (reach: number, spread: number) => `${(100 + Math.cos(turn + spread) * reach).toFixed(1)} ${(100 + Math.sin(turn + spread) * reach).toFixed(1)}`;
  return `M${spot(20, -0.05)} L${spot(100, -0.085)} L${spot(100, 0.085)} L${spot(20, 0.05)} Z`;
}).join(' ');
const FANS = [beamPath(0), beamPath(0.5)] as const;
/** The light starts at the sun's edge and fades from there, so its box is `w.beamReach` suns wide. */
export function Beams({ open }: { open: SharedValue<number> }) {
  const one = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, open.value * 1.6)), transform: [{ rotate: `${(1 - open.value) * -26}deg` }, { scale: 0.5 + open.value * 0.5 }] }));
  const two = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, open.value * 1.6)), transform: [{ rotate: `${(1 - open.value) * 14}deg` }, { scale: 0.5 + open.value * 0.5 }] }));
  const id = useId().replace(/\W/g, '');
  return (
    <>
      {[one, two].map((move, index) => (
        <Reanimated.View key={index} pointerEvents="none" style={[ws.cover, move]}>
          <Svg width="100%" height="100%" viewBox="0 0 200 200">
            <Defs><RadialGradient id={`${id}${index}`} gradientUnits="userSpaceOnUse" cx={100} cy={100} r={100}><Stop offset={1 / w.beamReach} stopColor={light.beam} stopOpacity={0.62} /><Stop offset={1} stopColor={light.beam} stopOpacity={0} /></RadialGradient></Defs>
            <Path d={FANS[index]} fill={`url(#${id}${index})`} />
          </Svg>
        </Reanimated.View>
      ))}
    </>
  );
}

/** A sky that is deeper overhead and warmer near the ground. `ground` is how far down the ground starts. */
export function SkyWash({ from, mid, to, ground = 1 }: { from: string; mid: string; to: string; ground?: number }) {
  const id = useId().replace(/\W/g, '');
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 10">
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset={0} stopColor={from} /><Stop offset={ground * 0.55} stopColor={mid} /><Stop offset={ground} stopColor={to} /></LinearGradient></Defs>
      <Rect width={10} height={10} fill={`url(#${id})`} />
    </Svg>
  );
}

/** The sun's way across the sky. What is left of it is what is left of the rest. */
function Arc({ rest, progress, blend, width, height }: { rest: RestStage; progress: SharedValue<number>; blend: SharedValue<number>; width: number; height: number }) {
  const { from, over, to } = rest;
  const left = useAnimatedProps(() => {
    const t = Math.min(0.999, Math.max(0, progress.value));
    const u = 1 - t;
    const x = u * u * from.x + 2 * u * t * over.x + t * t * to.x;
    const y = u * u * from.y + 2 * u * t * over.y + t * t * to.y;
    return { d: `M${x} ${y} Q${u * over.x + t * to.x} ${u * over.y + t * to.y} ${to.x} ${to.y}`, strokeOpacity: Math.max(0, Math.min(1, blend.value)) };
  });
  return (
    <Svg pointerEvents="none" width={width} height={height} style={k.absolute}>
      <MotionPath animatedProps={left} fill="none" stroke={c.white} strokeWidth={w.arc} strokeLinecap="round" />
    </Svg>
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
  const bright = mode === 'done' || (resting && ready);
  const beams = useSharedValue(bright ? 1 : 0);
  const ripple = useSharedValue(1);
  const [touched, setTouched] = useState(0);

  useEffect(() => { blend.value = reduce ? (resting ? 1 : 0) : withSpring(resting ? 1 : 0, spring09.settle); }, [resting, reduce, blend]);
  useEffect(() => { plain.value = reduce ? (mode === 'set' ? 0 : 1) : withTiming(mode === 'set' ? 0 : 1, { duration: 150 }); }, [mode, reduce, plain]);
  useEffect(() => {
    const go = (value: SharedValue<number>, to: number, spring: typeof calm09 | typeof spring09.settle) => { value.value = reduce ? to : withSpring(to, spring); };
    go(x, sun.x, spring09.settle); go(y, sun.y, calm09); go(size, sun.d, calm09); go(ground, crest, spring09.settle);
  }, [sun.x, sun.y, sun.d, crest, reduce, x, y, size, ground]);
  useEffect(() => { beams.value = reduce ? (bright ? 1 : 0) : withTiming(bright ? 1 : 0, { duration: bright ? 1500 : 300, easing: Easing.out(Easing.cubic) }); }, [bright, reduce, beams]);
  const lit = useRef(bright);
  lit.current = bright;
  useEffect(() => {
    if (!touched || reduce) return;
    // A touch sends one ring of light out and opens the beams for a moment.
    ripple.value = 0;
    ripple.value = withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) });
    if (!lit.current) beams.value = withSequence(withTiming(0.8, { duration: 500, easing: Easing.out(Easing.cubic) }), withDelay(500, withTiming(0, { duration: 700, easing: Easing.inOut(Easing.sin) })));
  }, [touched, reduce, beams, ripple]);

  const { from, over, to } = rest;
  const place = useAnimatedStyle(() => {
    const t = progress.value;
    const m = blend.value;
    const u = 1 - t;
    const restX = u * u * from.x + 2 * u * t * over.x + t * t * to.x;
    const restY = u * u * from.y + 2 * u * t * over.y + t * t * to.y;
    return { transform: [{ translateX: x.value * (1 - m) + restX * m }, { translateY: y.value * (1 - m) + restY * m }, { scale: Math.max(0.1, (size.value * (1 - m) + rest.d * m) / w.sunBase) }] };
  });
  // In a set the sun and its rings take the colour of the movement; everywhere else they are plain sunlight.
  const tint = useAnimatedStyle(() => ({ opacity: 1 - plain.value }));
  const pale = useAnimatedStyle(() => ({ opacity: plain.value }));
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: w.ringNear + breath.value * 0.12 * blend.value }] }));
  const glow = useAnimatedStyle(() => ({ transform: [{ scale: w.ringFar + breath.value * 0.3 * blend.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: 1 - ripple.value, transform: [{ scale: 1 + ripple.value * 1.5 }] }));
  const blue = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, blend.value)) }));
  const rose = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, blend.value)) * Math.max(0, Math.min(1, (progress.value - 0.3) / 0.35)) }));
  const gold = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, blend.value)) * Math.max(0, Math.min(1, (progress.value - 0.65) / 0.33)) }));
  const hill = useAnimatedStyle(() => ({ transform: [{ translateY: ground.value }] }));

  return (
    <View style={[ws.cover, { backgroundColor: mode === 'done' ? c.sunWash : tone.wash }]} pointerEvents="box-none">
      {[{ look: blue, wash: restSky.blue }, { look: rose, wash: restSky.rose }, { look: gold, wash: restSky.gold }].map(({ look, wash }) => (
        <Reanimated.View key={wash.from} pointerEvents="none" style={[ws.cover, look]}><SkyWash {...wash} ground={Math.min(1, rest.crest / height)} /></Reanimated.View>
      ))}
      <Arc rest={rest} progress={progress} blend={blend} width={width} height={height} />
      <Reanimated.View pointerEvents="box-none" style={[ws.sunBox, place]}>
        <View pointerEvents="none" style={ws.sunBeams}><Beams open={beams} /></View>
        {[glow, halo].map((grow, index) => (
          <Reanimated.View key={index} pointerEvents="none" style={[ws.cover, grow]}>
            <Reanimated.View style={[ws.sunHalo, pale]} /><Reanimated.View style={[ws.sunHalo, { backgroundColor: `${tone.shape}${light.tint}` }, tint]} />
          </Reanimated.View>
        ))}
        <Reanimated.View pointerEvents="none" style={[ws.sunRing, ring]} />
        <Pressable disabled={!resting} onPress={() => setTouched((count) => count + 1)} accessibilityRole="button" accessibilityLabel="The sun, crossing the sky as you rest. Touch it for more light" accessible={resting} focusable={resting}
          aria-hidden={!resting} testID="t09-sun" style={ws.sunDisc}>
          <Reanimated.View pointerEvents="none" style={[ws.sunDisc, { backgroundColor: tone.shape }, tint]} />
        </Pressable>
      </Reanimated.View>
      <Reanimated.View pointerEvents="none" style={[ws.cover, hill]}>
        <Svg width={width} height={height + w.hill} viewBox={`0 ${-w.hill} ${width} ${height + w.hill}`} style={[k.absolute, { top: -w.hill }]}>
          <Ellipse cx={width - crestX} cy={round * 0.8} rx={width * 0.7} ry={round} fill={mode === 'set' ? tone.shape : c.white} opacity={mode === 'set' ? 0.4 : 0.5} />
          <Ellipse cx={crestX} cy={round} rx={width * 1.02} ry={round} fill={c.white} />
          <Rect y={round} width={width} height={height} fill={c.white} />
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
    // More or less time moves the sun back or forward along its arc, then it carries on.
    if (fresh) { progress.value = share; progress.value = steady(left); } else progress.value = withSequence(withTiming(share, { duration: 420, easing: Easing.inOut(Easing.cubic) }), steady(left - 420));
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
