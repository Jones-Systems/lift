// The small marks these screens share: the walker, a ticked waymark for done, a ring for where you are, and the leaf that
// stands for an exercise snack.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useDemo } from '../t3t4-core/app';
import { useSeen } from '../t3t4-core/reveal';
import { TrailFigure } from './Figure';
import { breeze } from './kit';
import { Landmark } from './land';
import { c, motion, size, sp } from './tokens';
import { walkClip } from './WorkoutPoses';

/** The person from the workout, seen from further away, in mid-stride. The boots are on (0, 0) of its holder; `height` is head to boots. */
export function Walker({ height, walking }: { height: number; walking?: boolean }) {
  const box = height / 0.77;
  return <View pointerEvents="none" style={{ position: 'absolute', left: -box * 0.43, top: -box * 0.945 }}><TrailFigure clip={walkClip} state={walking ? 'demo' : 'still'} size={box} /></View>;
}

/** A filled waymark with a tick: this is done. */
export function Tick({ size: dim, color = c.forest, ink = c.day }: { size: number; color?: string; ink?: string }) {
  return <Svg width={dim} height={dim} viewBox="0 0 24 24"><Circle cx={12} cy={12} r={11} fill={color} stroke={c.day} strokeWidth={2} /><Path d="M7 12.4 L10.6 16 L17.2 8.8" stroke={ink} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>;
}

/** A landmark on a route, ticked once it is done, ringed where you are. The ring breathes three times, then rests. */
export function Stop({ index, size: dim, done, here }: { index: number; size: number; done?: boolean; here?: boolean }) {
  const badge = Math.max(20, dim * 0.34);
  return (
    <View pointerEvents="none" style={{ width: dim, height: dim }}>
      {here ? <HereRing size={dim} /> : null}
      <Landmark index={index} size={dim} />
      {done ? <View style={[s.badge, { width: badge, height: badge }]}><Tick size={badge} /></View> : null}
    </View>
  );
}
function HereRing({ size: dim }: { size: number }) {
  const { reduceMotion } = useDemo();
  const breath = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) breath.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), 3, false);
    return () => cancelAnimation(breath);
  }, [breath, reduceMotion]);
  const spread = useAnimatedStyle(() => ({ opacity: 0.7 * (1 - breath.value), transform: [{ scale: 1 + breath.value * 0.4 }] }));
  const around = dim + sp[10];
  return <View style={[s.around, { width: around, height: around }]}><Reanimated.View style={[StyleSheet.absoluteFill, s.ring, spread]} /><View style={[StyleSheet.absoluteFill, s.ring]} /></View>;
}

/** The stones at the end of a route. The flag goes up only when the whole workout is done. */
export function Cairn({ size: dim, flag }: { size: number; flag: boolean }) {
  const { reduceMotion } = useDemo();
  const { ref, seen } = useSeen(0.6);
  const up = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (flag && seen) up.value = reduceMotion ? 1 : withTiming(1, { duration: motion.trail, easing: breeze }); }, [flag, seen, up, reduceMotion]);
  const raised = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * dim * 0.26 }] }), [dim]);
  return (
    <View ref={ref} pointerEvents="none" style={{ width: dim, height: dim }}>
      {flag ? <><Svg width={dim} height={dim} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}><Path d="M33 40 L33 3" stroke={c.pine} strokeWidth={2.8} strokeLinecap="round" /></Svg><Reanimated.View style={[StyleSheet.absoluteFill, raised]}><Svg width={dim} height={dim} viewBox="0 0 64 64"><Path d="M33 4 L55 10.5 L33 18 Z" fill={c.clay} /></Svg></Reanimated.View></> : null}
      <Svg width={dim} height={dim} viewBox="0 0 64 64" style={StyleSheet.absoluteFill}>
        <Path d="M10 57 C9 49 18 46.5 32 46.5 C47 46.5 55 49 54 57 C52 61 12 61 10 57 Z" fill={c.soft} /><Path d="M17 45 C16 38 23 36 33 36 C43 36 48 38 47 44 C45 48 19 48.6 17 45 Z" fill={c.stone} /><Path d="M24 35 C23 29 28 27 34 27 C40 27 42.6 30 41.4 34 C39 37.6 26 38 24 35 Z" fill={c.soft} />
      </Svg>
    </View>
  );
}

export function Leaf({ size: dim, color = c.ochreDeep }: { size: number; color?: string }) {
  return (
    <Svg width={dim} height={dim} viewBox="0 0 32 32">
      <Path d="M6.5 25.5 C4 13 13 4.5 28 4 C28.5 19 19.5 28 6.5 25.5 Z" fill={color} /><Path d="M6.5 25.5 C19.5 28 28.5 19 28 4 Q15 14 6.5 25.5 Z" fill={c.shade} />
      <Path d="M3.5 29 Q12 18 22.5 9.5" stroke={c.bark} strokeWidth={2.2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

const s = StyleSheet.create({
  badge: { position: 'absolute', right: -sp[4], bottom: -sp[2] },
  around: { position: 'absolute', left: -sp[10] / 2, top: -sp[10] / 2 }, ring: { borderRadius: size.round, borderWidth: sp[4], borderColor: c.sun },
});
