import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { motionSpring } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Theme } from '../contract';
import { Bird } from './Bird';
import { Head, mixed } from './Flower';
import { layTrail } from './trail';

const art = v3.groveArt;
const HOP = 460;

/** One exercise on the trail: its number until it is done, then a flower. The one in progress is filled in. */
const Mark = memo(function Mark({ theme, x, size, number, state, order }: {
  theme: Theme; x: number; size: number; number: number; state: 'ahead' | 'now' | 'done'; order: number;
}) {
  const calm = useReduceMotion();
  const done = state === 'done';
  const bloom = useSharedValue(done ? 1 : 0);
  useEffect(() => {
    // The flower opens as the bird lands on the next mark.
    bloom.value = calm || !done ? (done ? 1 : 0) : withDelay(HOP * 0.7, withSpring(1, { stiffness: 210, damping: 11, mass: 1 }));
  }, [bloom, calm, done]);
  const flower = useAnimatedStyle(() => ({ transform: [{ scale: bloom.value }, { rotate: `${-80 * (1 - bloom.value)}deg` }] }));
  const petals = size * 1.3;
  return (
    <View style={[s.mark, { left: x - size / 2, width: size, height: size }]}>
      <View style={[s.disc, { borderRadius: size / 2, backgroundColor: state === 'now' ? theme.action : theme.paper, borderColor: state === 'ahead' ? art.stone : theme.action }]}>
        <Text allowFontScaling={false} style={[s.number, { fontFamily: theme.bold, color: state === 'now' ? theme.onAction : theme.muted }]}>{number}</Text>
      </View>
      {done && (
        <Animated.View style={[s.flower, { width: petals, height: petals, left: (size - petals) / 2, top: (size - petals) / 2 }, flower]}>
          <Head size={petals} look={mixed[order % mixed.length]} bud={false} />
        </Animated.View>
      )}
    </View>
  );
});

/** The finish: a flag that is raised when every set is logged. */
function Finish({ theme, x, size, reached }: { theme: Theme; x: number; size: number; reached: boolean }) {
  return (
    <View style={[s.mark, { left: x - size / 2, width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M7 23V3" stroke={reached ? theme.action : art.bark} strokeWidth={2.4} strokeLinecap="round" />
        <Path d="M8 3.5C12 1.5 15 6 21 4L19 9L21 14C15 16 12 11.5 8 13.5Z" fill={reached ? art.berry : theme.paper}
          stroke={reached ? art.berry : art.stone} strokeWidth={1.6} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/**
 * The whole workout as one path. The large marks are the exercises, the small stones between them are the sets, and a
 * bird hops along: one set of three takes it a third of the way to the next exercise. Decorative: give the parent the
 * progress role and value.
 */
export function SetTrail({ theme, sets, done, short = false }: {
  theme: Theme; /** Planned sets of each exercise, in order. */ sets: readonly number[]; /** Sets logged so far. */ done: number; short?: boolean;
}) {
  const calm = useReduceMotion();
  const [width, setWidth] = useState(0);
  const size = short ? 20 : 24, bird = short ? 20 : 25;
  const plan = sets.join();
  const { marks, stops } = useMemo(() => layTrail(plan ? plan.split(',').map(Number) : [], width, size), [plan, size, width]);
  const at = Math.min(done, stops.length - 1);
  const target = stops[at];
  // The bird stands on top of a mark, and on the path beside a stone.
  const perch = marks.includes(target) ? size / 2 : 3;
  const x = useSharedValue(target), y = useSharedValue(perch), lift = useSharedValue(0), facing = useSharedValue(1);
  const seen = useRef({ width: 0, at });
  useEffect(() => {
    const moved = seen.current.width === width && seen.current.at !== at;
    if (moved && !calm) {
      const back = at < seen.current.at;
      facing.value = back ? -1 : 1;
      x.value = withTiming(target, { duration: HOP, easing: Easing.inOut(Easing.quad) }, () => { facing.value = 1; });
      y.value = withTiming(perch, { duration: HOP });
      lift.value = withSequence(withTiming(1, { duration: HOP * 0.45, easing: Easing.out(Easing.quad) }), withSpring(0, { ...motionSpring.lively, damping: 15 }));
    } else { x.value = target; y.value = perch; }
    seen.current = { width, at };
  }, [at, calm, facing, lift, perch, target, width, x, y]);
  const hop = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value - bird / 2 }, { translateY: -y.value - 11 * lift.value }, { scaleX: facing.value }, { rotate: `${-9 * lift.value}deg` }],
  }));
  const walked = useAnimatedStyle(() => ({ transform: [{ scaleX: width ? Math.min(1, Math.max(0.001, x.value / width)) : 0.001 }] }));
  let logged = 0;
  const states = sets.map(n => {
    const from = logged; logged += n;
    return done >= logged ? 'done' as const : done >= from ? 'now' as const : 'ahead' as const;
  });
  return (
    <View style={[s.trail, { height: size + bird * 0.92 }]} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden testID="set-trail">
      {width > 0 && (
        <>
          <View style={[s.path, { bottom: size / 2 - 2, backgroundColor: art.path }]} />
          <Animated.View style={[s.path, s.walked, { bottom: size / 2 - 2, backgroundColor: art.leaf }, walked]} />
          {stops.map((stop, i) => !marks.includes(stop) && (
            <View key={i} style={[s.stone, { left: stop - 4, bottom: size / 2 - 4, backgroundColor: i <= done ? theme.action : art.stone }]} />
          ))}
          {states.map((state, i) => <Mark key={i} theme={theme} x={marks[i]} size={size} number={i + 1} state={state} order={i} />)}
          <Finish theme={theme} x={marks[marks.length - 1]} size={size} reached={done >= logged && logged > 0} />
          <Animated.View style={[s.bird, { bottom: size / 2 }, hop]}><Bird size={bird} lift={lift} /></Animated.View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  trail: { alignSelf: 'stretch' },
  path: { position: 'absolute', left: 0, right: 0, height: v3.size.pt5, borderRadius: v3.radius.r2 },
  walked: { transformOrigin: 'left' },
  stone: { position: 'absolute', width: v3.size.pt8, height: v3.size.pt8, borderRadius: v3.radius.r5 },
  mark: { position: 'absolute', bottom: 0 },
  disc: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: v3.stroke.focus },
  number: { fontSize: v3.typeSize.pt14, lineHeight: v3.leading.pt18, textAlign: 'center' },
  flower: { position: 'absolute' },
  bird: { position: 'absolute', left: 0 },
});
