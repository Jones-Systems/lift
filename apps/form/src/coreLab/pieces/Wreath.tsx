import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { motionEasing, timingConfig } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Bird } from './Bird';
import { Head, meadow, mixed } from './Flower';

const art = v3.groveArt;
const greens = [art.canopy, art.leaf, art.fern];
const SPRIGS = 10, LEAVES = 3;
/** One gust going round takes this long. */
const GUST = 5600;

/** A running clock from 0 to 1 while something is alive, and still otherwise. */
export function useBreeze(running: boolean, period = GUST) {
  const calm = useReduceMotion();
  const clock = useSharedValue(0);
  useEffect(() => {
    if (!running || calm) return undefined;
    clock.value = 0;
    clock.value = withRepeat(withTiming(1, { duration: period, easing: Easing.linear }), -1);
    return () => { cancelAnimation(clock); clock.value = withTiming(0, { duration: 500 }); };
  }, [calm, clock, period, running]);
  return clock;
}

const Leaves = memo(function Leaves({ size, radius, first }: { size: number; radius: number; first: number }) {
  const long = size * 0.135, wide = size * 0.042, step = 360 / SPRIGS / LEAVES;
  const leaf = `M0 0Q${long * 0.42} ${-wide} ${long} 0Q${long * 0.42} ${wide} 0 0Z`;
  return (
    <Svg width="100%" height="100%" viewBox={`${-size * 0.23} ${-size * 0.12} ${size * 0.46} ${size * 0.24}`}>
      {Array.from({ length: LEAVES }, (_, n) => {
        const i = first + n;
        return (
          <G key={i} transform={`translate(0 ${radius}) rotate(${(n - (LEAVES - 1) / 2) * step}) translate(0 ${-radius}) rotate(${i % 2 ? 24 : -32})`}>
            <Path d={leaf} fill={greens[i % greens.length]} />
            <Path d={`M${long * 0.1} 0L${long * 0.88} 0`} stroke={art.sprout} strokeWidth={1} strokeOpacity={0.75} />
          </G>
        );
      })}
    </Svg>
  );
});

function Sprig({ size, radius, index, breeze }: { size: number; radius: number; index: number; breeze: SharedValue<number> }) {
  const place = index / SPRIGS;
  const rustle = useAnimatedStyle(() => {
    // The gust passes one sprig after another. Between gusts each one barely stirs.
    const gust = Math.pow(Math.max(0, Math.cos(2 * Math.PI * (breeze.value - place))), 5);
    return { transform: [{ rotate: `${Math.sin(2 * Math.PI * (breeze.value * 3 - place * 2)) * 1.1 + (breeze.value > 0 ? 8 * gust : 0)}deg` }] };
  });
  return (
    <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${place * 360}deg` }] }]}>
      <Animated.View style={[s.sprig, { width: size * 0.46, height: size * 0.24, left: size * 0.27, top: size / 2 - radius - size * 0.12 }, rustle]}>
        <Leaves size={size} radius={radius} first={index * LEAVES} />
      </Animated.View>
    </View>
  );
}

/** Opens on arrival when it is the newest one. */
function Blossom({ size, order, fresh }: { size: number; order: number; fresh: boolean }) {
  const calm = useReduceMotion();
  const open = useSharedValue(fresh && !calm ? 0 : 1);
  useEffect(() => { if (fresh && !calm) open.value = withDelay(260, withSpring(1, { stiffness: 180, damping: 9, mass: 1 })); }, [calm, fresh, open]);
  const bloom = useAnimatedStyle(() => ({ transform: [{ scale: open.value }, { rotate: `${-120 * (1 - open.value)}deg` }] }));
  return <Animated.View style={bloom}><Head size={size} look={mixed[order % mixed.length]} bud={false} /></Animated.View>;
}

/**
 * A wreath that lives: a gust runs round its leaves, and it carries one flower for each logged set and a bud for each
 * set to come. The newest flower opens as it appears.
 */
export function Wreath({ size, radius, count, total, alive }: {
  size: number; /** From the middle to where the leaves are tied. */ radius: number; count: number; total: number; alive: boolean;
}) {
  const breeze = useBreeze(alive);
  const slots = Math.min(16, Math.max(1, total));
  const open = total > slots ? Math.floor(count / total * slots) : count;
  const head = size * 0.1, bud = size * 0.055;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: SPRIGS }, (_, i) => <Sprig key={i} size={size} radius={radius} index={i} breeze={breeze} />)}
      {Array.from({ length: slots }, (_, i) => {
        const angle = (i + 0.5) * 2 * Math.PI / slots, box = i < open ? head : bud;
        return (
          <View key={i} style={[s.blossom, { left: size / 2 + Math.sin(angle) * radius * 1.03 - box / 2, top: size / 2 - Math.cos(angle) * radius * 1.03 - box / 2 }]}>
            {i < open ? <Blossom size={head} order={i} fresh={i === open - 1} /> : (
              <View style={{ transform: [{ rotate: `${angle * 180 / Math.PI}deg` }] }}><Head size={bud} look={meadow} bud /></View>
            )}
          </View>
        );
      })}
    </View>
  );
}

/** The bird sits on the end of the ring and rides along as the rest runs down. It hops twice when the time is up. */
export function RingRider({ size, ring, bird, share, running, epoch, durationMs }: {
  size: number; /** Radius of the ring the bird rides on. */ ring: number; bird: number;
  /** What is left of the rest when `epoch` began, 0 to 1. */ share: number; running: boolean; epoch: number; durationMs: number;
}) {
  const calm = useReduceMotion();
  const left = useSharedValue(share), lift = useSharedValue(0);
  const breeze = useBreeze(running, 7000);
  useEffect(() => {
    cancelAnimation(left);
    left.value = share;
    if (running && durationMs > 0) left.value = withTiming(0, timingConfig(durationMs, calm, motionEasing.linear, true));
    return () => cancelAnimation(left);
    // Every start, resume and adjustment begins a new epoch.
  }, [calm, durationMs, epoch, left, running, share]);
  useEffect(() => {
    if (calm || share > 0 || running) return;
    const hop = () => withSequence(withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 190, easing: Easing.in(Easing.quad) }));
    lift.value = withDelay(120, withSequence(hop(), hop()));
  }, [calm, lift, running, share]);
  // A small hop now and then, so the bird is alive without asking for attention.
  const up = useDerivedValue(() => lift.value + 0.45 * Math.pow(Math.max(0, Math.sin(2 * Math.PI * breeze.value)), 14));
  const ride = useAnimatedStyle(() => {
    const angle = 2 * Math.PI * left.value;
    return { transform: [
      { translateX: size / 2 + Math.sin(angle) * ring - bird / 2 }, { translateY: size / 2 - Math.cos(angle) * ring - bird * 0.86 - 12 * up.value },
      // It faces the way it is carried: the ring runs back towards the top.
      { scaleX: Math.cos(angle) > 0 ? -1 : 1 },
    ] };
  });
  return <Animated.View style={[s.rider, ride]} pointerEvents="none"><Bird size={bird} lift={up} /></Animated.View>;
}

const s = StyleSheet.create({ sprig: { position: 'absolute' }, blossom: { position: 'absolute' }, rider: { position: 'absolute', left: 0, top: 0 } });
