// The pulse that leaves the Log button and flies up to the set it lights. It draws over whatever screen comes next and
// never takes a touch, so logging is never held up by it.
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { Circle, Path, Svg } from 'react-native-svg';
import Reanimated, { Easing, runOnJS, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { smooth, type Point } from '../t09t10core/curve';
import { useStage } from '../t09t10core/stage';
import { g, k } from './kit.tokens';
import { flight } from './Workout.tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const ACircle = Reanimated.createAnimatedComponent(Circle);
export type Flight = { id: number; from: Point; to: Point; color: string };

export function LogPulse({ from, to, color, onLanded }: Omit<Flight, 'id'> & { onLanded: () => void }) {
  const { width, height } = useStage();
  const t = useSharedValue(0);
  const landed = useRef(onLanded).current;
  useEffect(() => { t.value = withTiming(1, { duration: flight.ms, easing: Easing.bezier(0.45, 0.05, 0.4, 1) }, (done) => { if (done) runOnJS(landed)(); }); }, [t, landed]);
  // Swings out to the emptier side before it homes in.
  const side = to[0] < width / 2 ? 1 : -1;
  const lift = from[1] - to[1];
  const { d, length } = smooth([from, [from[0] + side * width * 0.3, from[1] - lift * 0.3], [from[0] + side * width * 0.22, from[1] - lift * 0.68], to], 1);
  const { streak, arrive, ms, ring } = flight;
  const far = length + streak;
  const dash = `${streak} ${far + streak}`;
  // A comet: each layer is shorter and brighter than the one behind it, and all of them share one head.
  const part = (share: number) => `${streak * share} ${far + streak}`;
  const layer = (share: number) => () => {
    'worklet';
    const walked = t.value * far;
    return { strokeDashoffset: streak * share - Math.min(walked, length + streak * share), opacity: t.value > 0 && walked < length + streak * share * 0.9 ? 1 : 0 };
  };
  const tail = useAnimatedProps(layer(1));
  const core = useAnimatedProps(layer(0.42));
  const body = useAnimatedProps(layer(0.26));
  const glow = useAnimatedProps(layer(0.12));
  const spark = useAnimatedProps(layer(0.14));
  const land = arrive / ms;
  const burst = useAnimatedProps(() => {
    const u = Math.min(1, Math.max(0, (t.value - land * 0.92) / (1 - land * 0.92)));
    return { r: 6 + u * ring, opacity: u > 0 ? (1 - u) * 0.9 : 0 };
  });
  const send = useAnimatedProps(() => ({ r: 20 + t.value * 90, opacity: Math.max(0, 0.5 - t.value * 1.1) }));
  const line = { stroke: color, strokeLinecap: 'round', fill: 'none' } as const;
  return (
    <View pointerEvents="none" style={k.cover} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>
        <ACircle cx={from[0]} cy={from[1]} fill={color} animatedProps={send} />
        <APath d={d} {...line} strokeWidth={2.5} strokeOpacity={0.7} strokeDasharray={dash} animatedProps={tail} />
        <APath d={d} {...line} strokeWidth={26} strokeOpacity={0.16} strokeDasharray={part(0.12)} animatedProps={glow} />
        <APath d={d} {...line} strokeWidth={13} strokeOpacity={0.3} strokeDasharray={part(0.26)} animatedProps={body} />
        <APath d={d} {...line} strokeWidth={7} strokeOpacity={0.75} strokeDasharray={part(0.42)} animatedProps={core} />
        <APath d={d} {...line} stroke={g.white} strokeWidth={6} strokeDasharray={part(0.14)} animatedProps={spark} />
        <ACircle cx={to[0]} cy={to[1]} fill="none" stroke={color} strokeWidth={2.5} animatedProps={burst} />
      </Svg>
    </View>
  );
}
