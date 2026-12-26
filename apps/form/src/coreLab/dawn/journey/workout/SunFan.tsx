import { memo, useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Entry } from '../../../contract';
import { fan, light, petals } from './tokens';

const most = 24;

export type FanProps = {
  /** Points per art unit. */
  unit: number; entries: readonly Entry[]; total: number;
  /** The ray that has just been earned. It shoots out from under the sun and settles. */
  landing?: number;
  /** Opens every earned ray, one after the other. */
  inTurn?: boolean;
  /** Milliseconds before the first moving ray sets off. */
  delay?: number;
  still?: boolean;
};

/** One paper ray for each planned set. A longer set makes a longer ray. */
function ray(index: number, slots: number, reps?: number) {
  const breadth = Math.min(27, 180 / slots);
  const length = reps === undefined ? 62 : 42 + 46 * reps / (reps + 5);
  const [face, fold] = petals[index % petals.length];
  return {
    turn: (index + 0.5) * 166 / slots - 83, face, fold, breadth, length,
    path: `M${-breadth * 0.36} 0L${-breadth} ${-length + 6}Q${-breadth * 0.64} ${-length - 2} ${breadth} ${-length}L${breadth * 0.34} 0Z`,
    crease: `M0 0L0 ${-length + 1}L${breadth} ${-length}L${breadth * 0.34} 0Z`,
  };
}

function LitRay({ index, slots, reps }: { index: number; slots: number; reps?: number }) {
  const { path, crease, face, fold, breadth, length } = ray(index, slots, reps);
  return (
    <G>
      <Path transform="translate(2 4)" d={path} fill={light.shade} />
      <Path d={path} fill={face} stroke={face} strokeWidth={1.8} strokeLinejoin="round" />
      <Path d={crease} fill={fold} stroke={fold} strokeWidth={1.8} strokeLinejoin="round" />
      <Path d={`M${-breadth * 0.36} -3L${-breadth * 0.97} ${-length + 8}`} stroke={light.rim} strokeWidth={1.4} strokeLinecap="round" opacity={0.8} />
    </G>
  );
}

function MovingRay({ index, slots, reps, unit, wait, far }: { index: number; slots: number; reps?: number; unit: number; wait: number; far: boolean }) {
  const out = useSharedValue(0);
  useEffect(() => {
    out.value = withDelay(wait, withSpring(1, far ? { stiffness: 210, damping: 11, mass: 0.8 } : { stiffness: 170, damping: 13, mass: 0.9 }));
    return () => cancelAnimation(out);
  }, [far, out, wait]);
  const { turn } = ray(index, slots, reps);
  const motion = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn - (1 - out.value) * 9}deg` }, { translateY: (1 - out.value) * 92 * unit }],
  }));
  return (
    <Animated.View style={[s.ray, { left: unit * (fan.x - 34), top: unit * (fan.y - 184), width: unit * 68, height: unit * 368 }, motion]}>
      <Svg width="100%" height="100%" viewBox="0 0 68 368">
        <G transform="translate(34 89)"><LitRay index={index} slots={slots} reps={reps} /></G>
      </Svg>
    </Animated.View>
  );
}

/** Dawn's sun with its fan of rays: lit for each logged set, pale for the ones still to come. */
export const SunFan = memo(function SunFan({ unit, entries, total, landing, inTurn, delay = 0, still }: FanProps) {
  const planned = Math.max(1, entries.length, total);
  const slots = Math.min(most, planned);
  // Very long workouts share rays between sets.
  const lit = planned > slots ? Math.floor(entries.length / planned * slots) : entries.length;
  const repsAt = (index: number) => entries[Math.min(entries.length - 1, Math.round(index * planned / slots))]?.reps;
  const moves = (index: number) => !still && (inTurn || (landing === index && planned === slots));
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const box = { width: fan.width * unit, height: fan.height * unit };
  const turns = Array.from({ length: slots }, (_, index) => index);
  return (
    <View style={box}>
      <Svg {...box} viewBox={`0 0 ${fan.width} ${fan.height}`} style={s.art}>
        <Defs>
          <RadialGradient id={`bloom${id}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0.5" stopColor={light.glow} stopOpacity={0.95} />
            <Stop offset="1" stopColor={light.halo} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={fan.x} cy={fan.y} r={fan.reach} fill={`url(#bloom${id})`} />
        <Circle cx={fan.x} cy={fan.y} r={126} fill={light.glow} />
        {turns.map(index => {
          const { turn, path } = ray(index, slots, repsAt(index));
          return (
            <G key={index} transform={`translate(${fan.x} ${fan.y}) rotate(${turn}) translate(0 -95)`}>
              {index < lit && !moves(index) ? <LitRay index={index} slots={slots} reps={repsAt(index)} />
                : index >= lit ? <Path d={path} fill={light.unlit} stroke={light.unlitEdge} strokeWidth={1.5} strokeDasharray="4 4" /> : null}
            </G>
          );
        })}
      </Svg>
      {turns.filter(index => index < lit && moves(index)).map(index => (
        <MovingRay key={index} index={index} slots={slots} reps={repsAt(index)} unit={unit} far={!inTurn}
          wait={delay + (inTurn ? index * Math.min(130, 1500 / lit) : 0)} />
      ))}
      <Svg {...box} viewBox={`0 0 ${fan.width} ${fan.height}`} style={s.art}>
        <Defs>
          <RadialGradient id={`disc${id}`} cx="40%" cy="32%" r="72%">
            <Stop offset="0" stopColor={light.glow} />
            <Stop offset="0.5" stopColor={light.sun} />
            <Stop offset="1" stopColor={light.goldDeep} />
          </RadialGradient>
        </Defs>
        <Circle cx={fan.x} cy={fan.y} r={105} fill={light.rim} />
        <Circle cx={fan.x + 1} cy={fan.y + 3} r={fan.sun} fill={light.shade} opacity={0.7} />
        <Circle cx={fan.x} cy={fan.y} r={fan.sun} fill={`url(#disc${id})`} />
        <Path fill={light.sunDeep} d="M102 194Q217 206 292 161C320 250 232 318 149 277Q104 249 102 194Z" />
        <Path fill={light.horizon} d="M113 238Q237 248 297 200Q279 271 204 289Q133 281 113 238Z" />
        <Path d="M115 160A92 92 0 0 1 214 103" fill="none" stroke={light.rim} strokeWidth={3.5} strokeLinecap="round" opacity={0.6} />
      </Svg>
    </View>
  );
});

const s = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0 },
  ray: { position: 'absolute' },
});
