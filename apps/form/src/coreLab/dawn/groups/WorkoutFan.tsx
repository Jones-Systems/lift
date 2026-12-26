// A workout as a small sunrise. Every set is a ray, a longer ray is more reps, and the figure moves in front of the sun.
import { useEffect, useId, useRef } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { figureCycleMs, figureDemoCycles, PaperFigure, type FigureMovement } from '../../../features/shared/illustration';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { lift } from './motion';
import { workoutArt as art } from './workout.tokens';

export type FanRay = { key: string; reps: number; group?: number; lit?: boolean };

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

function Petal({ breadth, reach, lit }: { breadth: number; reach: number; lit: number | null }) {
  const [face, fold] = lit === null ? [art.color.asleep, art.color.asleepFold] : art.petals[lit % art.petals.length];
  const b = breadth;
  const r = reach;
  return (
    <Svg width={b * 2} height={r * 2} viewBox={`${-b} ${-r} ${b * 2} ${r * 2}`}>
      <Path fill={face} d={`M0 0L${-b * 0.88} ${-r * 0.92}Q${-b * 0.97} ${-r} ${-b * 0.6} ${-r * 0.985}L${b * 0.6} ${-r * 0.985}Q${b * 0.97} ${-r} ${b * 0.88} ${-r * 0.92}Z`} />
      <Path fill={fold} d={`M0 0L${b * 0.1} ${-r * 0.985}L${b * 0.6} ${-r * 0.985}Q${b * 0.97} ${-r} ${b * 0.88} ${-r * 0.92}Z`} />
    </Svg>
  );
}

type RayProps = {
  index: number; angle: number; breadth: number; radius: number; sun: number; stretch: number; ray: FanRay; wait: number; grow: boolean;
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
  const { index, breadth, radius } = props;
  const { open, turn, lit, reduced } = useRay(props);
  const light = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    light.value = reduced ? Number(lit) : withTiming(Number(lit), { duration: 220 });
    return () => cancelAnimation(light);
  }, [light, lit, reduced]);
  const wedge = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }, { scaleY: Math.max(0.01, open.value) }] }));
  const glow = useAnimatedStyle(() => ({ opacity: light.value }));
  return (
    <Animated.View style={[{ position: 'absolute', left: -breadth, top: -radius, width: breadth * 2, height: radius * 2 }, wedge]}>
      <Petal breadth={breadth} reach={radius} lit={null} />
      <Animated.View style={[StyleSheet.absoluteFill, glow]}><Petal breadth={breadth} reach={radius} lit={index} /></Animated.View>
    </Animated.View>
  );
}

/** The reps ride on the end of their ray, in front of everything else. */
function Tip({ number, ...props }: RayProps & { number: TextStyle }) {
  const { radius } = props;
  const { open, turn } = useRay(props);
  const ride = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.value}deg` }, { translateY: -open.value * radius - 12 }, { rotate: `${-turn.value}deg` }],
  }));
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
  /** Fills its parent instead of taking its own height, with the sun this far across. */
  behind?: `${number}%`;
};
/** Decorative: the words beside it always say the same thing. */
export function WorkoutFan({ rays, height, movement, arriving = false, beat = 0, reps = 2, numbers, behind }: WorkoutFanProps) {
  const reduced = useReduceMotion();
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const ground = Math.round(height * 0.13);
  // Beside words, the whole fan is smaller and leans away from them.
  const reach = (height - ground - (numbers ? 26 : 5)) * (behind ? 0.84 : 1);
  const sun = reach * (numbers ? 0.46 : 0.5);
  const figure = Math.round(height * (numbers ? 0.72 : behind ? 0.8 : 0.92));
  // A finished workout fills its sky. While sets are still changing, every rep keeps the same length.
  const stretch = numbers ? 1 : 0.95 / reachOf(Math.max(1, ...rays.map(ray => ray.reps)));
  const { step, angles } = fanAngles(rays, behind ? 100 : 170);
  const lean = behind ? -10 : 0;
  const breadth = Math.max(2, Math.tan(step * 0.45 * Math.PI / 180) * reach);
  const settled = useRef(false);
  useEffect(() => { settled.current = true; }, []);
  const wake = useSharedValue(arriving && !reduced ? 0 : 1);
  useEffect(() => {
    wake.value = arriving && !reduced ? withSpring(1, { ...lift, stiffness: 120 }) : 1;
    return () => cancelAnimation(wake);
  }, [arriving, reduced, wake]);
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - wake.value) * sun * 1.3 }] }));
  const gap = Math.min(85, 700 / Math.max(1, rays.length));
  const left = behind ?? '50%';
  const of = (ray: FanRay, i: number): RayProps => ({
    ray, index: i, angle: angles[i] + lean, breadth, radius: reach, sun, stretch,
    grow: arriving || settled.current, wait: arriving && !settled.current ? 220 + i * gap : 0,
  });
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={[styles.sky, behind ? StyleSheet.absoluteFill : { height }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`fan-sky${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={art.color.skyTop} /><Stop offset="0.9" stopColor={art.color.skyLow} />
          </LinearGradient>
        </Defs>
        <Rect width={100} height={100} fill={`url(#fan-sky${id})`} />
      </Svg>
      <View style={[styles.center, { left, bottom: ground }]}>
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
      </View>
      <Svg width="100%" height={ground * 2} viewBox="0 0 100 20" preserveAspectRatio="none" style={styles.hills}>
        <Path d="M0 11Q20 3 46 8T100 6V20H0Z" fill={art.color.hill} />
        <Path d="M0 15Q30 9 58 13T100 11V20H0Z" fill={art.color.hillNear} />
      </Svg>
      <View style={[styles.center, { left, bottom: ground * 0.7 - figure * 14 / 240, marginLeft: -figure / 2 }]}>
        <Mover movement={movement} size={figure} beat={beat} reps={reps} wait={arriving ? 260 : 0} />
      </View>
      {numbers && <View style={[styles.center, { left, bottom: ground }]}>{rays.map((ray, i) => <Tip key={ray.key} {...of(ray, i)} number={numbers} />)}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { overflow: 'hidden' },
  center: { position: 'absolute' },
  hills: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  tip: { position: 'absolute', width: art.tip.width, height: art.tip.height, left: -art.tip.width / 2, top: -art.tip.height / 2, alignItems: 'center', justifyContent: 'center' },
});
