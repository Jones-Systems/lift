import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { p } from './kit';
import { run, settle, useStill } from './motion';
import { c } from './coach.tokens';

/** The coach's mark: a whistle on a pale disc. It tips once, a little, when a reply arrives. */
export function Whistle({ size, beat = 0 }: { size: number; beat?: number }) {
  const still = useStill();
  const tip = useSharedValue(0);
  const first = useRef(beat);
  useEffect(() => {
    if (still || first.current === beat) { tip.value = 0; return; }
    first.current = beat;
    tip.value = withSequence(withTiming(1, run(160)), withSpring(0, settle));
    return () => cancelAnimation(tip);
  }, [beat, still, tip]);
  const body = useAnimatedStyle(() => ({ transform: [{ rotate: `${-10 - tip.value * 8}deg` }] }));
  return (
    <View style={[s.mark, { width: size, height: size, borderRadius: size / 2 }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={body}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path d="M27 52C14 46 13 62 20 70S32 84 30 78" fill="none" stroke={p.color.coral} strokeWidth={3.500} strokeLinecap="round" />
          <Path d="M46 36H80Q84 36 84 40V48Q84 52 80 52H66A21 21 0 1 1 46 36Z" fill={p.theme.action} />
          <Path d="M60 36H70L67 43H62Z" fill={p.color.sunBed} />
          <Circle cx={46} cy={57} r={10} fill="none" stroke={p.color.sunBed} strokeWidth={3} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** One shoe print, toes to the right. */
function Print({ flip }: { flip: boolean }) {
  return (
    <Svg width={c.print.size * 1.7} height={c.print.size} viewBox="0 0 34 20">
      <Path d={flip ? 'M14 3C20 1 32 2 32 9S20 16 14 14Q12 8 14 3ZM10 4Q2 3 2 8.500T10 13Z' : 'M14 17C20 19 32 18 32 11S20 4 14 6Q12 12 14 17ZM10 16Q2 17 2 11.500T10 7Z'} fill={p.color.sunDeep} />
    </Svg>
  );
}

function Footfall({ index }: { index: number }) {
  const lift = useSharedValue(0);
  useEffect(() => {
    lift.value = withDelay(index * 170, withRepeat(withSequence(withTiming(1, run(150)), withTiming(0, run(170)), withDelay(340, withTiming(0, run(0)))), -1));
    return () => cancelAnimation(lift);
  }, [index, lift]);
  const motion = useAnimatedStyle(() => ({ opacity: 0.45 + lift.value * 0.55, transform: [{ translateY: (index % 2 ? 5 : -5) - c.print.hop * lift.value }] }));
  return <Animated.View style={motion}><Print flip={index % 2 === 0} /></Animated.View>;
}

/** Someone is on their way: three footfalls in turn. */
export const Footfalls = () => <View style={s.steps}>{[0, 1, 2].map(i => <Footfall key={i} index={i} />)}</View>;

const s = StyleSheet.create({
  mark: { backgroundColor: p.color.sunBed, overflow: 'hidden' },
  steps: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs, minHeight: p.size.touch - p.space.ml },
});
