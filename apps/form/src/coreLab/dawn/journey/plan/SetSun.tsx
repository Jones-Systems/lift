import { memo, useEffect, useId, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Plan } from '../../../contract';
import { targetsOf } from '../model';
import { settle } from '../motion';
import { light } from '../ui';

// Drawn on the same 400 unit sheet as the sunrise in the recap, so the two suns are one sun.
const sheet = 400, middle = 194, reach = 184, fan = 166, most = 24, tuck = 92;
const waiting = [[light.butter, light.gold], [light.peach, light.blush], [light.halo, light.sun]] as const;
const lit = [[light.gold, light.goldDeep], [light.ember, light.emberDeep], [light.sun, light.sunDeep]] as const;

type RayProps = { angle: number; breadth: number; length: number; colors: readonly [string, string]; out: number; unit: number; index: number; lift?: SharedValue<number> };

const RayPaper = memo(function RayPaper({ breadth: b, length: l, face, fold }: { breadth: number; length: number; face: string; fold: string }) {
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 68 ${reach * 2}`}>
      <G transform="translate(34 89)">
        <Path transform="translate(2 4)" fill={light.shade} d={`M${-b * 0.36} 0L${-b} ${-l + 6}Q${-b * 0.64} ${-l - 2} ${b} ${-l}L${b * 0.34} 0Z`} />
        <Path fill={face} stroke={fold} strokeWidth={1.6} strokeLinejoin="round" d={`M${-b * 0.36} 0L${-b} ${-l + 6}Q${-b * 0.64} ${-l - 2} ${b} ${-l}L${b * 0.34} 0Z`} />
        <Path fill={fold} d={`M0 0L0 ${-l + 1}L${b} ${-l}L${b * 0.34} 0Z`} />
      </G>
    </Svg>
  );
});

function Ray({ angle, breadth, length, colors, out, unit, index, lift }: RayProps) {
  const reduced = useReduceMotion();
  const turn = useSharedValue(angle);
  const up = useSharedValue(reduced ? out : 0);
  useEffect(() => {
    if (reduced) { turn.value = angle; up.value = out; return; }
    turn.value = withSpring(angle, settle);
    up.value = withDelay(index * 22, withSpring(out, settle));
  }, [angle, index, out, reduced, turn, up]);
  useEffect(() => () => { cancelAnimation(turn); cancelAnimation(up); }, [turn, up]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.value}deg` }, { translateY: (1 - Math.max(up.value, lift?.value ?? 0)) * tuck * unit }],
  }));
  return (
    <Animated.View style={[s.ray, { left: (sheet / 2 - 34) * unit, top: (middle - reach) * unit, width: 68 * unit, height: reach * 2 * unit }, motion]}>
      <RayPaper breadth={breadth} length={length} face={colors[0]} fold={colors[1]} />
    </Animated.View>
  );
}

/**
 * The workout as a sun waiting to be earned: one ray for each planned set, longer for more reps.
 * `held` lights the rays of one movement, or of `all`. `out` leaves rays part way behind the disc, and `air` is the soft glow around it.
 */
export function SetSun({ plan, width, held, out = 1, lift, air = true, children }: {
  plan: Plan; width: number; held?: string; out?: number; lift?: SharedValue<number>; air?: boolean; children?: ReactNode;
}) {
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const unit = width / sheet;
  const sets = plan.moves.flatMap((move, i) => targetsOf(move).map(target => ({ reps: target.reps, row: i, move: move.id }))).slice(0, most);
  // Rays that are no longer needed fold back behind the disc instead of vanishing.
  const ever = useRef(sets.length);
  ever.current = Math.max(ever.current, sets.length);
  const slots = Math.max(1, sets.length);
  const breadth = Math.min(27, 180 / slots);
  return (
    <View pointerEvents="none" style={{ width, height: middle * 2 * unit }}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        {air && <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${sheet} ${middle * 2}`}>
          <Defs>
            <RadialGradient id={`air${id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0.5" stopColor={light.glow} stopOpacity={0.95} />
              <Stop offset="1" stopColor={light.halo} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={sheet / 2} cy={middle} r={middle} fill={`url(#air${id})`} />
        </Svg>}
        {Array.from({ length: ever.current }, (_, i) => {
          const set = sets[i];
          const colors = set && (held === 'all' || held === set.move) ? lit : waiting;
          return <Ray key={i} index={i} unit={unit} lift={lift} out={set ? out : 0} breadth={breadth} colors={colors[(set?.row ?? 0) % colors.length]}
            angle={(Math.min(i, slots - 1) + 0.5) * fan / slots - fan / 2} length={set ? 40 + 46 * set.reps / (set.reps + 5) : 40} />;
        })}
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${sheet} ${middle * 2}`}>
          <Defs>
            <RadialGradient id={`disc${id}`} cx="40%" cy="32%" r="72%">
              <Stop offset="0" stopColor={light.glow} />
              <Stop offset="0.5" stopColor={light.sun} />
              <Stop offset="1" stopColor={light.goldDeep} />
            </RadialGradient>
          </Defs>
          <Circle cx={200} cy={194} r={105} fill={light.rim} />
          <Circle cx={201} cy={197} r={98} fill={light.shade} opacity={0.7} />
          <Circle cx={200} cy={194} r={98} fill={`url(#disc${id})`} />
          <Path fill={light.sunDeep} d="M102 194Q217 206 292 161C320 250 232 318 149 277Q104 249 102 194Z" />
          <Path d="M115 160A92 92 0 0 1 214 103" fill="none" stroke={light.rim} strokeWidth={3.5} strokeLinecap="round" opacity={0.6} />
        </Svg>
      </View>
      {children && <View style={[StyleSheet.absoluteFill, s.center]}>{children}</View>}
    </View>
  );
}

/** Paper hills across the foot of a picture. The last one is the page itself, so what follows seems to grow from it. */
export function Hills({ height, color, water }: { height: number; color: string; water?: boolean }) {
  return (
    <Svg style={s.hills} width="100%" height={height} viewBox="0 0 390 60" preserveAspectRatio="none">
      <Path fill={light.blush} d="M0 34Q52 6 128 24Q196 40 262 18Q330 0 390 22V60H0Z" />
      <Path fill={water ? light.water : light.leaf} d="M0 40Q84 22 176 36Q270 50 390 30V60H0Z" />
      <Path fill={water ? light.mist : light.foam} d="M0 46Q110 34 214 44Q310 54 390 40V60H0Z" />
      <Path fill={color} d="M0 55Q96 44 196 52Q300 60 390 49V60H0Z" />
    </Svg>
  );
}

const s = StyleSheet.create({
  ray: { position: 'absolute' },
  hills: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
});
export const sunHeight = (width: number) => middle * width / sheet;
