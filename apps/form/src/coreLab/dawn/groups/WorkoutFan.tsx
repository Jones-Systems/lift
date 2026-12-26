// A workout as a small sunrise. Every set is a ray, a longer ray is more reps, and the figure moves in front of the sun.
import { useEffect, useId, useMemo, useRef } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { figureCycleMs, figureDemoCycles, PaperFigure, type FigureMovement } from '../../../features/shared/illustration';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { lift } from './motion';
import { workoutArt as art } from './workout.tokens';

export type FanRay = { key: string; reps: number; group?: number; lit?: boolean };

/** Unhurried and with no bounce to speak of: a whole sunrise is moving. */
export const walk = { stiffness: 110, damping: 18, mass: 1 } as const;

/** Reps to length. It keeps growing for long sets and never hides a single rep. */
const reachOf = (reps: number) => 0.24 + 0.76 * (1 - Math.exp(-reps / 11));

/** Degrees from straight up for every ray, with a little air between exercises. */
export function fanAngles(rays: readonly FanRay[], spread = 170) {
  const breaks = rays.map((ray, i) => i > 0 && ray.group !== rays[i - 1].group ? 0.55 : 0);
  const units = rays.length + breaks.reduce((sum: number, gap) => sum + gap, 0);
  const step = Math.min(33, spread / Math.max(1, units));
  let at = -units / 2;
  return { step, angles: rays.map((_, i) => { at += breaks[i]; const angle = (at + 0.5) * step; at += 1; return angle; }) };
}

/** Ember at one end of the fan and gold at the other, the way light runs along a real horizon. */
function warmth(at: number) {
  const { warm } = art;
  const place = Math.max(0, Math.min(0.999, at)) * (warm.length - 1);
  const from = Math.floor(place);
  const mix = (side: 0 | 1) => {
    const [one, two] = [warm[from][side], warm[from + 1][side]].map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
    return `rgb(${one.map((channel, i) => Math.round(channel + (two[i] - channel) * (place - from))).join(',')})`;
  };
  return [mix(0), mix(1)];
}

function Petal({ breadth, reach, colors: [face, fold] }: { breadth: number; reach: number; colors: readonly string[] }) {
  const b = breadth;
  const r = reach;
  return (
    <Svg width={b * 2} height={r * 2} viewBox={`${-b} ${-r} ${b * 2} ${r * 2}`}>
      <Path fill={face} d={`M0 0L${-b * 0.9} ${-r * 0.955}Q${-b * 0.92} ${-r * 0.975} ${-b * 0.78} ${-r * 0.978}Q0 ${-r * 1.012} ${b * 0.78} ${-r * 0.978}Q${b * 0.92} ${-r * 0.975} ${b * 0.9} ${-r * 0.955}Z`} />
      <Path fill={fold} d={`M0 0L${b * 0.3} ${-r * 0.992}Q${b * 0.56} ${-r * 0.988} ${b * 0.78} ${-r * 0.978}Q${b * 0.92} ${-r * 0.975} ${b * 0.9} ${-r * 0.955}Z`} />
    </Svg>
  );
}
const asleep = [art.color.asleep, art.color.asleepFold];

type RayProps = {
  at: number; angle: number; breadth: number; radius: number; sun: number; stretch: number; ray: FanRay; wait: number; grow: boolean;
};
/** Opens from behind the sun, then follows its reps and makes room for its neighbors. */
function useRay({ angle, radius, sun, stretch, ray, wait, grow }: RayProps) {
  const reduced = useReduceMotion();
  const lit = ray.lit ?? true;
  const target = Math.min(1, (sun + (radius - sun) * reachOf(ray.reps) * stretch * (lit ? 1.06 : 0.92)) / radius);
  const start = grow && !reduced;
  const open = useSharedValue(start ? sun * 0.8 / radius : target);
  const turn = useSharedValue(angle);
  const first = useRef(start);
  useEffect(() => {
    const opening = first.current;
    first.current = false;
    if (reduced) { open.value = target; turn.value = angle; return; }
    open.value = opening ? withDelay(wait, withSpring(target, lift)) : withSpring(target, lift);
    turn.value = withSpring(angle, lift);
  }, [angle, open, reduced, target, turn, wait]);
  useEffect(() => () => { cancelAnimation(open); cancelAnimation(turn); }, [open, turn]);
  return { open, turn, lit, reduced };
}

function Ray(props: RayProps) {
  const { at, breadth, radius } = props;
  const colors = useMemo(() => warmth(at), [at]);
  const { open, turn, lit, reduced } = useRay(props);
  const light = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    light.value = reduced ? Number(lit) : withTiming(Number(lit), { duration: 220 });
    return () => cancelAnimation(light);
  }, [light, lit, reduced]);
  const wedge = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }, { scale: Math.max(0.01, open.value) }] }));
  const glow = useAnimatedStyle(() => ({ opacity: light.value }));
  return (
    <Animated.View style={[{ position: 'absolute', left: -breadth, top: -radius, width: breadth * 2, height: radius * 2 }, wedge]}>
      <Petal breadth={breadth} reach={radius} colors={asleep} />
      <Animated.View style={[StyleSheet.absoluteFill, glow]}><Petal breadth={breadth} reach={radius} colors={colors} /></Animated.View>
    </Animated.View>
  );
}

/** The reps ride on the end of their ray, in front of everything else. One that would meet the figure's head rises over it. */
function Tip({ number, clear, wide, over, ...props }: RayProps & {
  number: TextStyle;
  /** How far above the sun's center the figure reaches, and half of its width up there. */
  clear: number; wide: number; over: SharedValue<number>;
}) {
  const { radius } = props;
  const { open, turn } = useRay(props);
  const ride = useAnimatedStyle(() => {
    const angle = turn.value * Math.PI / 180;
    const end = open.value * radius + 12;
    const near = Math.max(0, Math.min(1, (wide + 16 - Math.abs(Math.sin(angle)) * end) / 8));
    const free = (clear + 11) / Math.max(0.5, Math.cos(angle));
    return { transform: [
      { rotate: `${turn.value}deg` }, { translateY: -end - near * Math.max(0, free - end) }, { rotate: `${-turn.value}deg` },
      { scale: Math.max(0.001, Math.min(1, 1 - over.value * 1.4)) },
    ] };
  });
  return <Animated.View style={[styles.tip, ride]}><Text style={number}>{props.ray.reps}</Text></Animated.View>;
}

/** Two easy reps when `beat` or the movement changes, then the figure rests. */
function Mover({ movement, size, beat, reps, wait }: { movement: FigureMovement; size: number; beat: number | string; reps: number; wait: number }) {
  const reduced = useReduceMotion();
  const cycles = useSharedValue(0);
  const up = useSharedValue(1);
  const shown = useRef<FigureMovement>(movement);
  const progress = useDerivedValue(() => cycles.value % 1);
  useEffect(() => {
    cycles.value = 0;
    if (reduced || !reps) return;
    const count = figureDemoCycles(movement) ?? reps;
    cycles.value = withDelay(wait, withTiming(count, { duration: figureCycleMs(movement) * count, easing: Easing.linear }));
    return () => cancelAnimation(cycles);
  }, [beat, cycles, movement, reduced, reps, wait]);
  useEffect(() => {
    if (shown.current === movement) return;
    shown.current = movement;
    if (reduced) return;
    up.value = 0;
    up.value = withSpring(1, lift);
    return () => cancelAnimation(up);
  }, [movement, reduced, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * size * 0.4 }] }));
  return <Animated.View style={rise}><PaperFigure movement={movement} size={size} state="demo" progress={progress} decorative /></Animated.View>;
}

export type WorkoutFanProps = {
  rays: readonly FanRay[]; height: number; movement: FigureMovement;
  /** Opens the rays one after another as the picture first appears. */
  arriving?: boolean;
  /** Changing it plays the figure again. */
  beat?: number | string;
  /** How many reps the figure plays. None until it has been seen. */
  reps?: number;
  /** Shows each set's reps above its ray. */
  numbers?: TextStyle;
  /** Fills its parent instead of taking its own height. */
  fill?: boolean;
  /** Stands to one side and leans away, to leave room for words. The whole sunrise moves over when this changes. */
  beside?: boolean;
};
const { middle, side } = art.fan;

/** Decorative: the words beside it always say the same thing. */
export function WorkoutFan({ rays, height, movement, arriving = false, beat = 0, reps = 2, numbers, fill = false, beside = false }: WorkoutFanProps) {
  const reduced = useReduceMotion();
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const ground = Math.round(height * 0.13);
  const reach = height - ground - (numbers ? 26 : 5);
  const sun = reach * (numbers ? 0.46 : 0.5);
  const figure = Math.round(height * (numbers ? 0.74 : 0.92));
  const body = art.bodies[movement] ?? art.body;
  // Beside words, the rays are a little shorter.
  const small = (height - ground - 5) * 0.84 / reach - 1;
  const near = height * 0.8 / figure - 1;
  // A finished workout fills its sky. While sets are still changing, every rep keeps the same length.
  const stretch = numbers && !beside ? 1 : 0.95 / reachOf(Math.max(1, ...rays.map(ray => ray.reps)));
  const { step, angles } = fanAngles(rays, beside ? 100 : 170);
  const lean = beside ? -10 : 0;
  const breadth = Math.max(2, Math.tan(step * 0.45 * Math.PI / 180) * reach);
  const settled = useRef(false);
  useEffect(() => { settled.current = true; }, []);
  const wake = useSharedValue(arriving && !reduced ? 0 : 1);
  useEffect(() => {
    wake.value = arriving && !reduced ? withSpring(1, walk) : 1;
    return () => cancelAnimation(wake);
  }, [arriving, reduced, wake]);
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - wake.value) * sun * 1.3 }] }));
  // It is placed by percent where it first stands, so only a later move needs to know the width.
  const home = useRef(Number(beside)).current;
  const over = useSharedValue(home);
  const width = useSharedValue(0);
  useEffect(() => {
    over.value = reduced ? Number(beside) : withSpring(Number(beside), walk);
    return () => cancelAnimation(over);
  }, [beside, over, reduced]);
  const sunSide = useAnimatedStyle(() => ({ transform: [{ translateX: (over.value - home) * (side - middle) * width.value }, { scale: 1 + small * over.value }] }));
  const figureSide = useAnimatedStyle(() => ({ transform: [{ translateX: (over.value - home) * (side - middle) * width.value }, { scale: 1 + near * over.value }] }));
  const gap = Math.min(70, 480 / Math.max(1, rays.length));
  const left = `${(home ? side : middle) * 100}%` as const;
  // Numbers that would touch give way to the one being changed.
  const crowded = step * Math.PI / 180 * reach < 21;
  const of = (ray: FanRay, i: number): RayProps => ({
    ray, at: rays.length > 1 ? i / (rays.length - 1) : 0.5, angle: angles[i] + lean, breadth, radius: reach, sun, stretch,
    grow: arriving || settled.current, wait: arriving && !settled.current ? 160 + i * gap : 0,
  });
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      onLayout={event => { width.value = event.nativeEvent.layout.width; }}
      style={[styles.sky, fill ? StyleSheet.absoluteFill : { height }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`fan-sky${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={art.color.skyTop} /><Stop offset="0.9" stopColor={art.color.skyLow} />
          </LinearGradient>
        </Defs>
        <Rect width={100} height={100} fill={`url(#fan-sky${id})`} />
      </Svg>
      <Animated.View style={[styles.center, { left, bottom: ground }, sunSide]}>
        <Animated.View style={rising}>
          <Svg width={reach * 3} height={reach * 3} viewBox="-1.5 -1.5 3 3" style={{ position: 'absolute', left: -reach * 1.5, top: -reach * 1.5 }}>
            <Defs>
              <RadialGradient id={`fan-bloom${id}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0.45" stopColor={art.color.bloom} stopOpacity={0.95} /><Stop offset="1" stopColor={art.color.bloom} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle r={1.5} fill={`url(#fan-bloom${id})`} />
          </Svg>
          {rays.map((ray, i) => <Ray key={ray.key} {...of(ray, i)} />)}
          <Svg width={sun * 2} height={sun * 2} viewBox="-50 -50 100 100" style={{ position: 'absolute', left: -sun, top: -sun }}>
            <Defs>
              <RadialGradient id={`fan-sun${id}`} cx="40%" cy="26%" r="75%">
                <Stop offset="0" stopColor={art.color.halo} /><Stop offset="0.55" stopColor={art.color.sun} /><Stop offset="1" stopColor={art.color.sunLow} />
              </RadialGradient>
            </Defs>
            <Circle r={50} fill={art.color.sunRim} /><Circle r={46} fill={`url(#fan-sun${id})`} />
          </Svg>
        </Animated.View>
      </Animated.View>
      <Svg width="100%" height={ground * 2} viewBox="0 0 100 20" preserveAspectRatio="none" style={styles.hills}>
        <Path d="M0 11Q20 3 46 8T100 6V20H0Z" fill={art.color.hill} />
        <Path d="M0 15Q30 9 58 13T100 11V20H0Z" fill={art.color.hillNear} />
      </Svg>
      <Animated.View style={[styles.center, styles.feet, { left, bottom: ground * 0.7 - figure * 14 / 240, marginLeft: -figure * body.x }, figureSide]}>
        <Mover movement={movement} size={figure} beat={beat} reps={reps} wait={arriving ? 260 : 0} />
      </Animated.View>
      {numbers && (
        <Animated.View style={[styles.center, { left, bottom: ground }, sunSide]}>
          {rays.map((ray, i) => (!crowded || ray.lit) && (
            <Tip key={ray.key} {...of(ray, i)} number={numbers} over={over} clear={figure * (0.94 - body.top) - ground * 0.3} wide={figure * 0.1} />
          ))}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { overflow: 'hidden' },
  center: { position: 'absolute' },
  feet: { transformOrigin: 'bottom' },
  hills: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  tip: { position: 'absolute', width: art.tip.width, height: art.tip.height, left: -art.tip.width / 2, top: -art.tip.height / 2, alignItems: 'center', justifyContent: 'center' },
});
