// The country a workout walks through: one long landscape with a different place for every exercise. The day passes as
// sets are logged, a rest is the sun crossing the sky, and a pause lets the mist in.
import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { useDemo } from '../t3t4-core/app';
import { rng } from '../t3t4-core/draw';
import { exerciseOf, nextOpen, restLeft, type Session, type Workout } from '../t3t4-core/model';
import { breeze, pinePath, ridgePath } from './kit';
import { LANDMARKS } from './land';
import { c, size } from './tokens';

export type Weather = 'walk' | 'rest' | 'mist';
/** Screen widths from one place to the next. */
const PITCH = 1.5;
/** How far along the walk the session is, counted in places. The first set stands beside the place; later ones leave it behind, clear of the walker; `clear` leaves it right out of the way of the words. A wall push-up brings its own standing stone, so the place is already behind. */
function walkedTo(session: Session, workout: Workout, clear: boolean): number {
  if (!nextOpen(workout, session.done, session)) return workout.items.length;
  const stone = exerciseOf(workout.items[session.item].exerciseId).movement === 'wallpush';
  return session.item + (session.set === 0 && !stone ? 0 : (clear || stone ? 1.14 : 0.66 + Math.min(2, session.set - 1) * 0.14) / PITCH);
}

/* ---------------- the day ---------------- */

export type DayDrivers = { /** Exercises walked. */ walk: SharedValue<number>; /** 0 to 1 through this rest. */ rest: SharedValue<number>; /** 1 while the sun belongs to the rest. */ resting: SharedValue<number>; count: number };
/** Moves the land and the sun. Everything in the sky follows these three numbers. */
export function useDay(session: Session, workout: Workout, clear: boolean): DayDrivers {
  const { reduceMotion } = useDemo();
  const target = walkedTo(session, workout, clear);
  const live = session.phase === 'resting';
  const walk = useSharedValue(target);
  const rest = useSharedValue(0);
  const resting = useSharedValue(live ? 1 : 0);
  useEffect(() => { walk.value = reduceMotion ? target : withTiming(target, { duration: live ? 1700 : 760, easing: live ? Easing.inOut(Easing.quad) : breeze }); }, [target, live, reduceMotion, walk]);
  useEffect(() => { resting.value = reduceMotion ? (live ? 1 : 0) : withTiming(live ? 1 : 0, { duration: 900, easing: breeze }); }, [live, reduceMotion, resting]);
  const { pausedAt, restEndsAt, restTotal } = session;
  useEffect(() => {
    cancelAnimation(rest);
    if (!live || restEndsAt === null) return undefined;
    const passed = () => 1 - Math.min(1, restLeft({ ...session, pausedAt }, Date.now()) / Math.max(1, restTotal));
    if (reduceMotion || pausedAt !== null) {
      rest.value = passed();
      if (pausedAt !== null) return undefined;
      const timer = setInterval(() => { rest.value = passed(); }, 5000);
      return () => clearInterval(timer);
    }
    rest.value = withSequence(withTiming(passed(), { duration: 500, easing: breeze }), withTiming(1, { duration: Math.max(1, restEndsAt - Date.now() - 500), easing: Easing.linear }));
    return () => cancelAnimation(rest);
  // The session object changes on every action; only these parts move the sun.
  }, [live, restEndsAt, restTotal, pausedAt, reduceMotion, rest]); // eslint-disable-line react-hooks/exhaustive-deps
  return { walk, rest, resting, count: workout.items.length };
}

/** The sun's way down during a rest, from high beside the digits to the hills: a part of an ellipse around (x, y). `from` is the angle it starts at. */
export type SunArc = { x: number; y: number; rx: number; ry: number; from: number };
/** Full-height sky behind everything. `ground` is where the land begins, so the sun can sink behind it. During a rest the sun is the clock: it follows `arc` and sets when the rest ends. */
export function DaySky({ width, height, top, ground, day, arc, aside, children }: { width: number; height: number; top: number; ground: SharedValue<number>; day: DayDrivers; arc: SunArc; /** The words need the whole sky: the sun waits low by the hills. True while paused, too. */ aside: boolean; children?: ReactNode }) {
  const { reduceMotion } = useDemo();
  const under = useSharedValue(aside ? 1 : 0);
  useEffect(() => { under.value = reduceMotion ? (aside ? 1 : 0) : withTiming(aside ? 1 : 0, { duration: 900, easing: breeze }); }, [aside, reduceMotion, under]);
  const { walk, rest, resting, count } = day;
  const through = useAnimatedStyle(() => ({ opacity: interpolate(resting.value, [0, 1], [interpolate(walk.value / count, [0, 0.4], [1, 0], 'clamp'), interpolate(rest.value, [0, 0.3], [0.6, 0], 'clamp')]) }), [count]);
  const evening = useAnimatedStyle(() => ({ opacity: interpolate(resting.value, [0, 1], [interpolate(walk.value / count, [0.55, 1], [0, 1], 'clamp'), interpolate(rest.value, [0.5, 1], [0, 1], 'clamp')]) }), [count]);
  const sun = useAnimatedStyle(() => {
    const along = Math.min(1, walk.value / count);
    const angle = arc.from * (1 - rest.value);
    const x = interpolate(resting.value, [0, 1], [(0.74 + along * 0.14) * width, arc.x + arc.rx * Math.cos(angle)]);
    const ridge = ground.value - HILLS;
    const y = interpolate(resting.value, [0, 1], [ridge - 20 - Math.sin(Math.PI * (0.06 + along * 0.88)) * Math.max(0, ridge - 128), arc.y - arc.ry * Math.sin(angle)]);
    return { transform: [{ translateX: x + (width * 0.86 - x) * under.value - SUN }, { translateY: y + (ridge - 6 - y) * under.value - SUN }, { scale: 1 - resting.value * 0.25 }] };
  }, [count, width, arc]);
  const track = useAnimatedStyle(() => ({ opacity: resting.value * (1 - under.value) }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: -top, width, height: height + top, overflow: 'hidden' }}>
      <Veil id="noon" width={width} height={height + top} high={c.lakePale} low={c.glow} />
      <Reanimated.View style={[StyleSheet.absoluteFill, through]}><Veil id="morning" width={width} height={height + top} high={c.dawn} low={c.day} /></Reanimated.View>
      <Reanimated.View style={[StyleSheet.absoluteFill, evening]}><Veil id="evening" width={width} height={height + top} high={c.clayPale} low={c.dawn} /></Reanimated.View>
      <Reanimated.View style={[s.layer, { top }, track]}>
        <Svg width={width} height={height}><Path d={`M${arc.x + arc.rx * Math.cos(arc.from)} ${arc.y - arc.ry * Math.sin(arc.from)} A${arc.rx} ${arc.ry} 0 0 1 ${arc.x + arc.rx} ${arc.y}`} stroke={c.ochre} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.7} /></Svg>
      </Reanimated.View>
      <Reanimated.View style={[s.sun, { top }, sun]}>
        <Svg width={SUN * 2} height={SUN * 2} viewBox="0 0 160 160">
          <Defs><RadialGradient id="wkglow" cx="50%" cy="50%" r="50%"><Stop offset="0.4" stopColor={c.sun} stopOpacity={0.55} /><Stop offset="1" stopColor={c.glow} stopOpacity={0} /></RadialGradient></Defs>
          <Circle cx={80} cy={80} r={80} fill="url(#wkglow)" /><Circle cx={80} cy={80} r={36} fill={c.sun} />
        </Svg>
      </Reanimated.View>
      {children}
    </View>
  );
}
const SUN = 80;
/** From the ground line up to where the sun goes behind the hills. */
export const HILLS = 84;
function Veil({ id, width, height, high, low }: { id: string; width: number; height: number; high: string; low: string }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs><LinearGradient id={`wk-${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={high} /><Stop offset="0.7" stopColor={low} /></LinearGradient></Defs>
      <Rect width={width} height={height} fill={`url(#wk-${id})`} />
    </Svg>
  );
}

/* ---------------- the land ---------------- */

/** How tall the land is drawn, and how much of it is grass in front of the walker. */
export const LAND = 300;
const FLOOR = 52;
/** `stops` places in a row; `reach` scales them so they stay below the words. */
export function Land({ width, day, stops, reach, weather, children }: { width: number; day: DayDrivers; stops: number; reach: number; weather: Weather; children?: ReactNode }) {
  const { walk, count } = day;
  const far = useAnimatedStyle(() => ({ transform: [{ translateX: -(walk.value / count) * width * 0.5 }] }), [count, width]);
  const mid = useAnimatedStyle(() => ({ transform: [{ translateX: -(walk.value / count) * width * 1.3 }] }), [count, width]);
  const near = useAnimatedStyle(() => ({ transform: [{ translateX: -walk.value * width * PITCH }] }), [width]);
  return (
    <View pointerEvents="none" style={{ width, height: LAND }}>
      <Reanimated.View style={[s.layer, far]}><Svg width={width * 1.5} height={LAND}><Path d={ridgePath(5, width * 1.5, 96, 200, 5, 0.55)} fill={c.sage} transform={`translate(0 ${LAND - 190})`} opacity={0.8} /></Svg></Reanimated.View>
      <Reanimated.View style={[s.layer, mid]}><Svg width={width * 2.3} height={LAND}><Path d={ridgePath(12, width * 2.3, 62, 200, 7, 0.9)} fill={c.sage} transform={`translate(0 ${LAND - 136})`} /></Svg></Reanimated.View>
      <Water width={width} moving={weather !== 'walk'} />
      <Reanimated.View style={[s.layer, near]}>
        {Array.from({ length: stops + 1 }, (_, i) => <Place key={i} index={i} last={i === stops} width={width} reach={reach} />)}
      </Reanimated.View>
      {children}
    </View>
  );
}
/** Ground that repeats every screen width, so places join without a seam. */
function rolling(width: number, y: number, amp: number): string {
  const q = width / 4;
  return `M-1 ${y} C${q * 0.5} ${y - amp} ${q * 1.5} ${y - amp} ${q * 2} ${y} C${q * 2.5} ${y + amp} ${q * 3.5} ${y + amp} ${width + 1} ${y} L${width + 1} ${LAND} L-1 ${LAND} Z`;
}
function Place({ index, last, width, reach }: { index: number; last: boolean; width: number; reach: number }) {
  const wide = width * PITCH;
  const small = useMemo(() => { const next = rng(index * 17 + 5); return Array.from({ length: 5 }, (_, i) => ({ x: (0.06 + i * 0.2 + next() * 0.08) * wide, h: 20 + next() * 22 })); }, [index, wide]);
  const line = LAND - FLOOR - 16;
  return (
    <View style={{ position: 'absolute', left: index * wide, top: 0, width: wide, height: LAND }}>
      <Svg width={wide} height={LAND} style={s.over}>
        <Path d={rolling(wide, line, 7)} fill={c.moss} />
        {small.map((tree, i) => <Path key={i} d={pinePath(tree.x, line + 4, tree.h * Math.min(1, reach + 0.25))} fill={c.fern} opacity={0.75} />)}
        <G transform={`translate(${width * 0.9} ${line + 6}) scale(${reach})`}>{last ? <Summit /> : <Scenery kind={index % LANDMARKS.length} />}</G>
        <Path d={`M-1 ${LAND - FLOOR + 6} Q${wide / 2} ${LAND - FLOOR - 4} ${wide + 1} ${LAND - FLOOR + 6} L${wide + 1} ${LAND} L-1 ${LAND} Z`} fill={c.fern} opacity={0.5} />
        {small.map((tuft, i) => <Path key={`g${i}`} d={`M${tuft.x + 30} ${LAND - 26} l-4 -9 M${tuft.x + 32} ${LAND - 26} l0 -12 M${tuft.x + 34} ${LAND - 26} l5 -8`} stroke={c.forest} strokeWidth={1.8} strokeLinecap="round" opacity={0.6} />)}
      </Svg>
    </View>
  );
}
/** The place itself, drawn around x = 0 and standing on y = 0. The same eight places as the small round landmarks. */
function Scenery({ kind }: { kind: number }) {
  switch (kind) {
    case 0: return <><Path d={pinePath(-66, 2, 74)} fill={c.fern} /><Path d={pinePath(-26, 0, 102)} fill={c.forest} /><Path d={pinePath(14, 4, 84)} fill={c.pine} /><Path d={pinePath(52, 2, 94)} fill={c.fern} /><Path d={pinePath(84, 5, 66)} fill={c.forest} /></>;
    case 1: return <><Path d="M-40 -4 C6 -2 -46 10 -6 18 C40 26 -14 34 -34 44 L46 44 C70 30 78 22 34 14 C6 8 44 2 30 -4 Z" fill={c.lakePale} /><Path d="M-70 8 Q0 -54 70 8" stroke={c.bark} strokeWidth={9} fill="none" strokeLinecap="round" /><Path d="M-70 -14 Q0 -78 70 -14 M-46 -30 L-46 -8 M-16 -44 L-16 -18 M16 -44 L16 -18 M46 -30 L46 -8" stroke={c.bark} strokeWidth={4.5} fill="none" strokeLinecap="round" /></>;
    case 2: return <><Path d="M-74 6 C-82 -34 -52 -72 -14 -70 C22 -70 44 -40 40 6 Z" fill={c.stone} /><Path d="M14 6 C10 -26 32 -46 56 -42 C80 -38 90 -16 84 6 Z" fill={c.soft} /><Path d="M-58 -30 C-46 -52 -28 -60 -10 -58" stroke={c.dayDeep} strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.7} /><Path d="M-34 -70 Q-16 -82 2 -70 Z M-28 -80 Q-16 -90 -6 -80 Z M-23 -88 Q-16 -96 -10 -88 Z" fill={c.soft} /></>;
    case 3: return <G transform="scale(0.86)"><Path d={pinePath(-70, 4, 106)} fill={c.forest} /><Path d="M-46 6 L-46 -40 L52 -40 L52 6 Z" fill={c.bark} /><Path d="M-60 -36 L3 -86 L66 -36 Z" fill={c.pine} /><Path d="M26 -90 L40 -90 L40 -56 L26 -66 Z" fill={c.soft} /><Rect x={-32} y={-28} width={22} height={20} rx={2} fill={c.sun} /><Rect x={12} y={-30} width={22} height={36} rx={2} fill={c.ochreDeep} /><Path d="M33 -98 C24 -108 44 -114 34 -126" stroke={c.day} strokeWidth={7} strokeLinecap="round" fill="none" opacity={0.8} /></G>;
    case 4: return <G transform="scale(0.7)"><Path d="M-76 6 L-30 -62 L-8 -44 L22 -72 L78 6 Z" fill={c.soft} /><Path d="M4 -58 L-4 -118 M42 -52 L48 -118 M0 -88 L46 -60 M44 -88 L2 -60" stroke={c.bark} strokeWidth={5} strokeLinecap="round" /><Path d="M-14 -118 L58 -118 L58 -138 L-14 -138 Z" fill={c.bark} /><Path d="M-22 -136 L22 -158 L66 -136 Z" fill={c.pine} /><Rect x={6} y={-134} width={30} height={12} fill={c.sun} /></G>;
    case 5: return <><Path d="M-84 4 L-84 -36 M-36 4 L-36 -40 M12 4 L12 -36 M60 4 L60 -40 M-92 -26 L70 -30 M-92 -12 L70 -14" stroke={c.bark} strokeWidth={6} strokeLinecap="round" /><Path d="M-60 6 Q-64 -30 -54 -54 M-20 6 Q-16 -28 -24 -60 M34 6 Q30 -26 40 -58 M80 6 Q84 -20 76 -46" stroke={c.fern} strokeWidth={4} fill="none" strokeLinecap="round" /><Path d="M-54 -54 q-7 -10 2 -20 q8 10 -2 20 Z M-24 -60 q-7 -10 0 -20 q9 10 0 20 Z M40 -58 q-6 -10 3 -20 q7 10 -3 20 Z M76 -46 q-7 -10 0 -18 q8 9 0 18 Z" fill={c.ochreDeep} /></>;
    case 6: return <><Ellipse cx={0} cy={6} rx={96} ry={15} fill={c.lakePale} /><Path d={pinePath(-78, -2, 78)} fill={c.forest} /><Path d={pinePath(84, 0, 94)} fill={c.fern} /><Path d="M-34 -2 C-22 10 24 10 38 -2 C28 -1 -24 -1 -34 -2 Z" fill={c.clay} /><Path d="M-12 14 L30 14 M-44 10 L-26 10" stroke={c.day} strokeWidth={3} strokeLinecap="round" /></>;
    default: return <><Path d="M-90 6 L-50 -58 L-30 -36 L6 -96 L34 -52 L48 -64 L92 6 Z" fill={c.soft} /><Path d="M6 -96 L22 -71 L10 -64 L-2 -72 L-9 -71 Z" fill={c.day} /></>;
  }
}
const Summit = () => <><Path d="M-110 6 L-40 -70 L-8 -112 L26 -66 L110 6 Z" fill={c.soft} /><Path d="M-8 -112 L12 -85 L-2 -78 L-12 -87 L-25 -85 Z" fill={c.day} /></>;

/** A long lake below the hills. While you rest its light moves. */
function Water({ width, moving }: { width: number; moving: boolean }) {
  const { reduceMotion } = useDemo();
  const flow = useSharedValue(0);
  useEffect(() => {
    if (!moving || reduceMotion) { cancelAnimation(flow); return undefined; }
    flow.value = withRepeat(withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(flow);
  }, [moving, reduceMotion, flow]);
  const one = useAnimatedStyle(() => ({ transform: [{ translateX: -10 + flow.value * 20 }] }));
  const two = useAnimatedStyle(() => ({ transform: [{ translateX: 12 - flow.value * 24 }] }));
  const y = LAND - FLOOR - 44;
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg width={width} height={LAND} style={StyleSheet.absoluteFill}><Path d={`M0 ${y + 8} C${width * 0.3} ${y - 4} ${width * 0.7} ${y + 2} ${width} ${y - 2} L${width} ${LAND} L0 ${LAND} Z`} fill={c.lakePale} /></Svg>
      <Reanimated.View style={[StyleSheet.absoluteFill, one]}><Svg width={width} height={LAND}><Path d={`M${width * 0.12} ${y + 12} h34 M${width * 0.44} ${y + 8} h26 M${width * 0.74} ${y + 12} h40`} stroke={c.day} strokeWidth={2.6} strokeLinecap="round" /></Svg></Reanimated.View>
      <Reanimated.View style={[StyleSheet.absoluteFill, two]}><Svg width={width} height={LAND}><Path d={`M${width * 0.28} ${y + 18} h22 M${width * 0.6} ${y + 17} h30 M${width * 0.02} ${y + 19} h18`} stroke={c.lake} strokeWidth={2} strokeLinecap="round" opacity={0.6} /></Svg></Reanimated.View>
    </View>
  );
}

/* ---------------- weather and birds ---------------- */

/** Two tall pines lean in from the edges while you rest and sway from the root. */
export function Clearing({ width, height, here }: { width: number; height: number; here: boolean }) {
  const { reduceMotion } = useDemo();
  const inward = useSharedValue(here && reduceMotion ? 1 : 0);
  const wind = useSharedValue(0);
  useEffect(() => {
    inward.value = reduceMotion ? (here ? 1 : 0) : withTiming(here ? 1 : 0, { duration: here ? 1300 : 420, easing: breeze });
    if (!here || reduceMotion) { cancelAnimation(wind); return undefined; }
    wind.value = withRepeat(withSequence(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), withTiming(-0.7, { duration: 3100, easing: Easing.inOut(Easing.sin) })), -1, true);
    return () => cancelAnimation(wind);
  }, [here, reduceMotion, inward, wind]);
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: (inward.value - 1) * TREE }, { translateY: height / 2 }, { rotate: `${wind.value * 1.6}deg` }, { translateY: -height / 2 }] }), [height]);
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - inward.value) * TREE }, { translateY: height / 2 }, { rotate: `${wind.value * 1.2 - 0.4}deg` }, { translateY: -height / 2 }] }), [height]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: -height * 0.12, width, height }}>
      <Reanimated.View style={[s.treeLeft, { height }, left]}><Svg width={TREE} height={height}><Path d={pinePath(14, height, height * 0.56)} fill={c.forest} /><Path d={pinePath(62, height, height * 0.36)} fill={c.fern} /></Svg></Reanimated.View>
      <Reanimated.View style={[s.treeRight, { height }, right]}><Svg width={TREE} height={height}><Path d={pinePath(TREE - 6, height, height)} fill={c.pine} /></Svg></Reanimated.View>
    </View>
  );
}
const TREE = 110;

const FLOCK = [[0, 0, 1], [26, 14, 0.8], [-20, 22, 0.9], [48, 34, 0.7], [8, 44, 0.75]] as const;
/** Birds leave the ground at (x, y) and climb away by `to`, clear of any words. Give it a new `key` for every flight. */
export function Birds({ x, y, to }: { x: number; y: number; to: readonly [number, number] }) {
  const { reduceMotion } = useDemo();
  const up = useSharedValue(0);
  useEffect(() => { if (!reduceMotion) up.value = withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }); }, [reduceMotion, up]);
  if (reduceMotion) return null;
  return <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y }}>{FLOCK.map(([dx, dy, scale], i) => <Bird key={i} flight={up} from={[dx, dy]} to={[to[0] + dx * 1.5, to[1] - dy * 1.4]} scale={scale} beats={13 + i * 2} />)}</View>;
}
function Bird({ flight, from, to, scale, beats }: { flight: SharedValue<number>; from: readonly [number, number]; to: readonly [number, number]; scale: number; beats: number }) {
  const [x0, y0] = from; const [x1, y1] = to;
  const moved = useAnimatedStyle(() => {
    const t = flight.value;
    return { opacity: t <= 0 ? 0 : interpolate(t, [0, 0.72, 1], [1, 1, 0]), transform: [{ translateX: x0 + (x1 - x0) * t }, { translateY: y0 + (y1 - y0) * t }, { scale: scale * (1.15 - t * 0.5) }, { scaleY: 0.25 + 0.75 * Math.abs(Math.cos(t * beats)) }] };
  }, [x0, y0, x1, y1, scale, beats]);
  return <Reanimated.View style={[s.bird, moved]}><Svg width={30} height={20} viewBox="-15 -12 30 20"><Path d={WINGS} stroke={c.pine} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg></Reanimated.View>;
}
const WINGS = 'M-13 -6 Q-6 -10 0 0 Q6 -10 13 -6';
/** Two birds glide in from the right, turn over the hills and leave again, now and then, while there is time to look. */
export function Passing({ width, y }: { width: number; y: number }) {
  const { reduceMotion } = useDemo();
  const over = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return undefined;
    over.value = withDelay(5200, withRepeat(withSequence(withTiming(1, { duration: 11000, easing: Easing.linear }), withTiming(0, { duration: 0 }), withDelay(9000, withTiming(0, { duration: 0 }))), -1, false));
    return () => cancelAnimation(over);
  }, [reduceMotion, over]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: width + 24 - Math.sin(over.value * Math.PI) * width * 0.42 }, { translateY: -over.value * 70 }, { scaleX: over.value < 0.5 ? 1 : -1 }] }), [width]);
  return <Reanimated.View pointerEvents="none" style={[s.passing, { top: y }, moved]}><Svg width={60} height={34} viewBox="-15 -12 60 34"><Path d={`${WINGS} M22 10 Q27 6 32 14 Q37 6 42 10`} stroke={c.soft} strokeWidth={2.4} strokeLinecap="round" fill="none" /></Svg></Reanimated.View>;
}

/** Mist that settles low over the land while the workout is held. */
export function Mist({ width, height }: { width: number; height: number }) {
  const { reduceMotion } = useDemo();
  const settle = useSharedValue(reduceMotion ? 1 : 0);
  const drift = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) { settle.value = 1; return undefined; }
    settle.value = withTiming(1, { duration: 1900, easing: breeze });
    drift.value = withRepeat(withTiming(1, { duration: 11000, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => { cancelAnimation(settle); cancelAnimation(drift); };
  }, [reduceMotion, settle, drift]);
  const back = useAnimatedStyle(() => ({ opacity: settle.value, transform: [{ translateX: -40 + drift.value * 60 }, { translateY: (1 - settle.value) * -60 }] }));
  const front = useAnimatedStyle(() => ({ opacity: settle.value * 0.9, transform: [{ translateX: 10 - drift.value * 70 }, { translateY: (1 - settle.value) * -34 }] }));
  const wide = width * 1.4;
  const band = (id: string, rows: readonly [number, number, number, number][]) => (
    <Svg width={wide} height={height}>
      <Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={c.day} stopOpacity={0.95} /><Stop offset="0.6" stopColor={c.day} stopOpacity={0.6} /><Stop offset="1" stopColor={c.day} stopOpacity={0} /></RadialGradient></Defs>
      {rows.map(([x, y, rx, ry], i) => <Ellipse key={i} cx={wide * x} cy={height * y} rx={wide * rx} ry={height * ry} fill={`url(#${id})`} />)}
    </Svg>
  );
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -width * 0.2, bottom: 0, width: wide, height }}>
      <Reanimated.View style={[StyleSheet.absoluteFill, back]}>{band('wkmistb', [[0.3, 0.3, 0.3, 0.2], [0.72, 0.42, 0.34, 0.22]])}</Reanimated.View>
      <Reanimated.View style={[StyleSheet.absoluteFill, front]}>{band('wkmistf', [[0.2, 0.72, 0.36, 0.2], [0.66, 0.8, 0.42, 0.18]])}</Reanimated.View>
    </View>
  );
}

const s = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 }, over: { overflow: 'visible' }, sun: { position: 'absolute', left: 0, width: SUN * 2, height: SUN * 2 },
  treeLeft: { position: 'absolute', left: -size.crest, top: 0, width: TREE }, treeRight: { position: 'absolute', right: -size.crest, top: 0, width: TREE },
  bird: { position: 'absolute', left: 0, top: 0 }, passing: { position: 'absolute', left: 0 },
});
