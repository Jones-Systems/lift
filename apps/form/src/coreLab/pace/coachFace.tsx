import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { p } from './kit';
import { run, stride, useStill } from './motion';
import { c } from './coach.tokens';

const Eye = Animated.createAnimatedComponent(Ellipse);

/** The coach is a friendly paper whistle. It tips and toots once whenever `beat` changes, and blinks now and then. */
export function Whistle({ size, beat = 0 }: { size: number; beat?: number }) {
  const still = useStill();
  const tip = useSharedValue(0);
  const lid = useSharedValue(1);
  useEffect(() => {
    if (still) { tip.value = 0; return; }
    tip.value = withSequence(withTiming(1, run(150)), withSpring(0, { ...stride, damping: 9 }));
    return () => cancelAnimation(tip);
  }, [beat, still, tip]);
  useEffect(() => {
    if (still) { lid.value = 1; return; }
    lid.value = withRepeat(withSequence(withDelay(3400, withTiming(0.1, run(80))), withTiming(1, run(130))), -1);
    return () => cancelAnimation(lid);
  }, [lid, still]);
  const body = useAnimatedStyle(() => ({ transform: [{ rotate: `${-6 - tip.value * 13}deg` }, { translateY: tip.value * -size * 0.05 }] }));
  const toot = useAnimatedStyle(() => ({
    opacity: still ? 1 : Math.min(1, Math.abs(tip.value) * 1.8),
    transform: [{ translateY: (1 - Math.min(1, Math.abs(tip.value))) * size * 0.06 }, { scale: still ? 1 : 0.8 + Math.min(1, Math.abs(tip.value)) * 0.3 }],
  }));
  const blink = useAnimatedProps(() => ({ ry: 4.6 * lid.value }));
  const high = size * c.whistle.share;
  return (
    <View style={{ width: size, height: high }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, toot]}>
        <Svg width={size} height={high} viewBox="0 0 120 103">
          <Path d="M72 20 68 7M86 17l3-13M100 21l9-10" stroke={p.color.coral} strokeWidth={5} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, body]}>
        <Svg width={size} height={high} viewBox="0 0 120 103">
          {/* The cord, then the body cut from two sheets with the lower one showing along the edge. */}
          <Path d="M22 48C2 40 2 74 14 86S34 104 30 94" fill="none" stroke={p.color.skyDeep} strokeWidth={5} strokeLinecap="round" />
          <Path d="M50 32H106Q113 32 113 39V51Q113 58 106 58H85A36 36 0 1 1 50 32Z" fill={p.color.coral} transform="translate(2 5)" />
          <Path d="M50 30H106Q113 30 113 37V49Q113 56 106 56H85A36 36 0 1 1 50 30Z" fill={p.color.sun} />
          <Path d="M72 30H88L83 42H76Z" fill={p.theme.ink} />
          <Circle cx={21} cy={49} r={7} fill={p.theme.paper} stroke={p.color.skyDeep} strokeWidth={4} />
          <Circle cx={50} cy={66} r={24} fill={p.color.sunBed} />
          <Eye cx={42} cy={62} rx={3.600} animatedProps={blink} fill={p.theme.ink} />
          <Eye cx={59} cy={62} rx={3.600} animatedProps={blink} fill={p.theme.ink} />
          <Path d="M42 72Q50.500 81 59 72" fill="none" stroke={p.theme.ink} strokeWidth={3.600} strokeLinecap="round" />
          <Circle cx={35} cy={71} r={4} fill={p.color.coral} opacity={0.6} />
          <Circle cx={66} cy={71} r={4} fill={p.color.coral} opacity={0.6} />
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

const s = StyleSheet.create({ steps: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs, minHeight: p.size.touch - p.space.ml } });
