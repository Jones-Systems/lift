import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import type { Entry } from '../contract';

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
      <Path transform="translate(2 4)" d={path} fill="#EBD8B6" />
      <Path d={path} fill={lit} />
      <Path d={`M0 0L0 ${-length + 1}L${breadth} ${-length}L${breadth * 0.34} 0Z`} fill={fold} />
    </G>
  ) : (
    <Path d={path} fill="#FFF4D6" stroke="#D2B78C" strokeWidth={1.5} strokeDasharray="4 4" />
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
  useEffect(() => {
    opening.value = play ? withTiming(1, { duration: 880, easing: Easing.linear }) : 1;
    return () => cancelAnimation(opening);
  }, [play, opening]);
  return (
    <>
      <Svg width="100%" height="100%" viewBox="0 0 400 312" style={StyleSheet.absoluteFill}>
        <Circle cx={200} cy={194} r={148} fill="#FFF5DA" />
        <Circle cx={200} cy={194} r={126} fill="#FFECBC" />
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
        <Circle cx={200} cy={194} r={105} fill="#FFF9E3" />
        <Circle cx={200} cy={194} r={98} fill="#FFCE5B" />
        <Path fill="#FFB53C" d="M102 194Q217 206 292 161C320 250 232 318 149 277Q104 249 102 194Z" />
        <Path fill="#F3944D" d="M113 238Q237 248 297 200Q279 271 204 289Q133 281 113 238Z" />
      </Svg>
    </>
  );
}
