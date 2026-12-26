// The coach's hands: a paper seed thrown from the button to the thing it is changing. It flies on an arc with a
// short tail, and a ring opens where it lands. Decorative and never in the way of a touch: the change itself is
// applied by the conversation's own clock, whether or not a seed was drawn. Reduce Motion draws no flight.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { motionEasing, timingConfig } from '../../shared/motion';
import { voice } from './tokens';

export type Spot = Readonly<{ x: number; y: number }>;
export type Flight = Readonly<{ key: number; from: Spot; to: Spot }>;

export function Seeds({ flight }: { flight: Flight | null }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill} testID="voice-seeds">
      {flight ? <Throw key={flight.key} flight={flight} /> : null}
    </View>
  );
}

function Throw({ flight }: { flight: Flight }) {
  const p = useSharedValue(0);
  const land = useSharedValue(0);
  useEffect(() => {
    p.value = withTiming(1, timingConfig(voice.motion.flight, false, motionEasing.linear));
    land.value = withDelay(voice.motion.flight, withTiming(1, timingConfig(voice.motion.ring, false)));
  }, [p, land]);
  const ring = useAnimatedStyle(() => ({ opacity: land.value === 0 ? 0 : (1 - land.value) * 0.8, transform: [{ scale: 0.3 + land.value * 1.5 }] }));
  return (
    <>
      <Animated.View style={[s.ring, { left: flight.to.x - voice.seed.ring / 2, top: flight.to.y - voice.seed.ring / 2 }, ring]} />
      {voice.seed.trail.map((scale, index) => <Seed key={scale} flight={flight} p={p} scale={scale} lag={index * voice.seed.lag} />)}
    </>
  );
}

function Seed({ flight, p, scale, lag }: { flight: Flight; p: SharedValue<number>; scale: number; lag: number }) {
  const { from, to } = flight;
  const style = useAnimatedStyle(() => {
    const u = Math.min(1, Math.max(0, (p.value - lag) / (1 - lag)));
    const arc = 4 * u * (1 - u) * voice.seed.lift;
    return {
      opacity: p.value >= 1 || p.value <= lag ? 0 : scale,
      transform: [{ translateX: from.x + (to.x - from.x) * u }, { translateY: from.y + (to.y - from.y) * u - arc }, { rotate: `${u * 300}deg` }, { scale }],
    };
  });
  return <Animated.View style={[s.seed, style]} />;
}

const half = voice.seed.size / 2;
const s = StyleSheet.create({
  // Slightly longer than wide, so its spin shows.
  seed: { position: 'absolute', left: -half, top: -half, width: voice.seed.size, height: voice.seed.size * 0.8, borderRadius: half, backgroundColor: voice.color.seed, boxShadow: voice.shadow.card },
  ring: { position: 'absolute', width: voice.seed.ring, height: voice.seed.ring, borderRadius: voice.seed.ring, backgroundColor: voice.color.coachSoft },
});
