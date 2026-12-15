import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useId } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import type { Entry } from '../contract';

const art = v3.dawnArt;

const petals = [
  ['#EC8758', '#CE6144'], ['#FFC153', '#ED8C41'], ['#FFD665', '#F5AC36'],
  ['#F59E56', '#E5753C'], ['#FFCE54', '#F39C33'],
];

type RayProps = { index: number; slots: number; reps?: number };

function Ray({ index, slots, filled, reps }: RayProps & { filled: boolean }) {
  const breadth = Math.min(27, 180 / slots);
  // A longer set makes a longer ray. The curve approaches the edge of the
  // paper without clipping high rep counts or hiding a single rep.
  const length = reps === undefined ? 70 : 40 + 46 * reps / (reps + 5);
  const [lit, fold] = petals[index % petals.length];
  const path = `M${-breadth * 0.36} 0 L${-breadth} ${-length + 6}
    Q${-breadth * 0.64} ${-length - 2} ${breadth} ${-length} L${breadth * 0.34} 0Z`;
  return filled ? (
    <G>
      <Path transform="translate(2 4)" d={path} fill={art.shade} />
      {/* A hairline of its own color covers the dashed placeholder the card lands on. */}
      <Path d={path} fill={lit} stroke={lit} strokeWidth={1.8} strokeLinejoin="round" />
      <Path d={`M0 0L0 ${-length + 1}L${breadth} ${-length}L${breadth * 0.34} 0Z`} fill={fold} stroke={fold} strokeWidth={1.8}
        strokeLinejoin="round" />
      {/* The sunward edge of each card catches the light. */}
      <Path d={`M${-breadth * 0.36} -3L${-breadth * 0.97} ${-length + 8}`} stroke={art.rim} strokeWidth={1.4}
        strokeLinecap="round" opacity={0.8} />
    </G>
  ) : (
    <Path d={path} fill={art.unlit} stroke={art.unlitEdge} strokeWidth={1.5} strokeDasharray="4 4" />
  );
}

// A ray opens out from under the sun's rim. Only the little ray cards
// move. The numbers and the actions are available from the first frame.
function RisingRay({ index, slots, reps, unit, opening }: RayProps & {
  unit: number; opening: SharedValue<number>;
}) {
  const angle = (index + 0.5) * 166 / slots - 83;
  const delay = index / slots * 0.46;
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (opening.value - delay) / 0.54));
    return {
      transform: [{ rotate: `${angle}deg` }, { translateY: (1 - p) ** 3 * 88 * unit }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: unit * 166, top: 10 * unit, width: unit * 68, height: unit * 368 }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 68 368">
        <G transform="translate(34 89)"><Ray index={index} slots={slots} reps={reps} filled /></G>
      </Svg>
    </Animated.View>
  );
}

export function Sunrise({ count, total, entries, width, animate }: {
  count: number; total: number; entries?: readonly Entry[]; width: number; animate: boolean;
}) {
  // Every logged set gets a fold. Keep long records on the static path
  // to bound the number of animated views.
  const planned = Math.max(count, total);
  const slots = entries ? planned : Math.min(24, planned);
  const filled = planned > slots ? Math.floor(count / planned * slots) : count;
  const play = animate && slots <= 24;
  const opening = useSharedValue(play ? 0 : 1);
  // Gradient ids are shared by every svg in a web page, so each sunrise keeps its own.
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  useEffect(() => {
    opening.value = play ? withTiming(1, { duration: 880, easing: Easing.linear }) : 1;
    return () => cancelAnimation(opening);
  }, [play, opening]);
  return (
    <>
      <Svg width="100%" height="100%" viewBox="0 0 400 312" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`dawn-bloom${id}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0.55" stopColor={art.glow} stopOpacity={0.95} />
            <Stop offset="1" stopColor={art.halo} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {/* Morning air: a soft bloom past the paper halo warms the page around the fan. */}
        <Circle cx={200} cy={194} r={184} fill={`url(#dawn-bloom${id})`} />
        <Circle cx={200} cy={194} r={148} fill={art.halo} />
        <Circle cx={200} cy={194} r={126} fill={art.glow} />
        {Array.from({ length: slots }, (_, index) => (
          <G key={index} transform={`translate(200 194) rotate(${(index + 0.5) * 166 / slots - 83}) translate(0 -95)`}>
            <Ray index={index} slots={slots} reps={entries?.[index]?.reps} filled={!play && index < filled} />
          </G>
        ))}
      </Svg>
      {play && Array.from({ length: filled }, (_, index) => (
        <RisingRay key={index} index={index} slots={slots} reps={entries?.[index]?.reps} unit={width / 400} opening={opening} />
      ))}
      <Svg width="100%" height="100%" viewBox="0 0 400 312" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`dawn-sun${id}`} cx="40%" cy="32%" r="72%">
            <Stop offset="0" stopColor={art.glow} />
            <Stop offset="0.5" stopColor={art.sun} />
            <Stop offset="1" stopColor={art.goldDeep} />
          </RadialGradient>
        </Defs>
        <Circle cx={200} cy={194} r={105} fill={art.rim} />
        {/* The disc sits a little proud of its rim, like a layer of card. */}
        <Circle cx={201} cy={197} r={98} fill={art.shade} opacity={0.7} />
        <Circle cx={200} cy={194} r={98} fill={`url(#dawn-sun${id})`} />
        <Path fill={art.sunDeep} d="M102 194Q217 206 292 161C320 250 232 318 149 277Q104 249 102 194Z" />
        <Path fill={art.horizon} d="M113 238Q237 248 297 200Q279 271 204 289Q133 281 113 238Z" />
        <Path d="M115 160A92 92 0 0 1 214 103" fill="none" stroke={art.rim} strokeWidth={3.5} strokeLinecap="round" opacity={0.6} />
      </Svg>
    </>
  );
}
