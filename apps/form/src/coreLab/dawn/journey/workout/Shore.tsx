import { memo, useEffect, useId, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Entry } from '../../../contract';
import { hop } from '../motion';
import { Bird, Petals } from './paper';
import { SunFan } from './SunFan';
import { d, fan, light, sea } from './tokens';

// Seconds of one slow breath: in, then a longer way out.
const inhale = 4;
const exhale = 6;

export function breathingIn(seconds: number) {
  'worklet';
  return seconds % (inhale + exhale) < inhale;
}

/** 0 with empty lungs, 1 when full. */
export function lungs(seconds: number) {
  'worklet';
  const at = seconds % (inhale + exhale);
  const p = at < inhale ? at / inhale : 1 - (at - inhale) / exhale;
  return p * p * (3 - 2 * p);
}

/** `durationMs` is a full rest, so taking time off lifts the sun and adding time lets it sink again. */
export type RestTime = { epoch: number; status: 'running' | 'paused' | 'finished'; remainingMs: number; durationMs: number };

// Light on the water: a path under the sun, then on either side of the time so no stroke crosses it.
const glints = [[0.5, 0.045, 1.8], [0.47, 0.105, 1.3], [0.2, 0.27, 0.8], [0.81, 0.33, 0.9], [0.14, 0.48, 0.7], [0.87, 0.56, 0.6], [0.21, 0.68, 0.8]] as const;

function wave(width: number, height: number, period: number, swing: number) {
  const beats = Math.ceil(width / period) + 1;
  return `M0 ${swing}${`q${period / 4} ${-swing * 2} ${period / 2} 0t${period / 2} 0`.repeat(beats)}V${height}H0Z`;
}

function Wave({ clock, width, top, bottom, period, swing, speed, color, swell }: {
  clock: SharedValue<number>; width: number; top: number; bottom: number; period: number; swing: number; speed: number; color: string; swell: number;
}) {
  const long = width + period * 2;
  const height = bottom - top + swell + swing;
  const motion = useAnimatedStyle(() => {
    const along = clock.value * speed % period;
    return { transform: [{ translateX: speed > 0 ? along - period : along }, { translateY: -swell * lungs(clock.value) }] };
  });
  return (
    <Animated.View style={[s.at, { top: top - swing, width: long, height }, motion]}>
      <Svg width={long} height={height}><Path d={wave(long - period, height, period, swing)} fill={color} /></Svg>
    </Animated.View>
  );
}

function Cloud({ clock, width, top, size, speed, start }: { clock: SharedValue<number>; width: number; top: number; size: number; speed: number; start: number }) {
  const lap = width + size * 1.4;
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (clock.value * speed + start * width + size) % lap - size }] }));
  return (
    <Animated.View style={[s.at, { top, width: size, height: size * 0.42 }, motion]}>
      <Svg width={size} height={size * 0.42} viewBox="0 0 100 42">
        <Path fill={sea.cloudShade} d="M3 36Q4 24 18 25Q24 8 42 12Q56 -3 71 12Q88 12 88 26Q98 27 98 37Q50 43 3 36Z" />
        <Path fill={sea.cloud} d="M3 33Q5 22 19 24Q26 7 42 11Q55 -3 70 11Q86 11 86 24Q95 25 97 33Q50 38 3 33Z" />
      </Svg>
    </Animated.View>
  );
}

function Glint({ clock, up, index, x, top, width }: { clock: SharedValue<number>; up: SharedValue<number>; index: number; x: number; top: number; width: number }) {
  const motion = useAnimatedStyle(() => {
    // The light reaches further down the water as the sun climbs.
    const reach = Math.min(1, Math.max(0, up.value * 6.5 - index + 1.6));
    return { transform: [{ translateX: Math.sin(clock.value * 0.9 + index * 1.7) * 7 }, { scaleX: reach * (0.78 + 0.22 * Math.sin(clock.value * 1.5 + index * 2.1)) }] };
  });
  return (
    <Animated.View style={[s.at, { left: x - width / 2, top, width, height: d.gap.sm }, motion]}>
      <Svg width={width} height={d.gap.sm} viewBox="0 0 100 8" preserveAspectRatio="none">
        <Path d="M0 4Q24 -1 52 2T100 4Q74 9 48 6T0 4Z" fill={index % 3 === 1 ? light.gold : sea.glint} opacity={0.85} />
      </Svg>
    </Animated.View>
  );
}

function Boat({ clock, up, jump, width, top, size }: {
  clock: SharedValue<number>; up: SharedValue<number>; jump: SharedValue<number>; width: number; top: number; size: number;
}) {
  const motion = useAnimatedStyle(() => ({
    transform: [
      { translateX: width * (0.07 + 0.74 * up.value) },
      { translateY: Math.sin(clock.value * 1.1) * 2.5 - lungs(clock.value) * 5 - jump.value * 16 },
      { rotate: `${Math.sin(clock.value * 0.8) * 5 - jump.value * 10}deg` },
    ],
  }));
  return (
    <Animated.View style={[s.at, { top: top - size * 0.72, width: size, height: size * 0.8 }, motion]}>
      <Svg width={size} height={size * 0.8} viewBox="0 0 50 40">
        <Path fill={sea.boat} d="M25 1L41 26L25 24Z" />
        <Path fill={sea.boatShade} d="M25 1L25 24L10 26Z" />
        <Path fill={sea.boatHull} d="M2 24L25 27L48 24L39 38H12Z" />
        <Path fill={light.emberDeep} d="M2 24L25 27L20 38H12Z" />
      </Svg>
    </Animated.View>
  );
}

function Ripple({ x, y, gone }: { x: number; y: number; gone(): void }) {
  const at = useSharedValue(0);
  const end = useRef(gone);
  end.current = gone;
  useEffect(() => {
    at.value = withTiming(1, { duration: 1700, easing: Easing.out(Easing.quad) });
    const timer = setTimeout(() => end.current(), 1750);
    return () => { clearTimeout(timer); cancelAnimation(at); };
  }, [at]);
  return <>{[0, 0.16, 0.32].map(wait => <Ring key={wait} at={at} wait={wait} x={x} y={y} />)}</>;
}
function Ring({ at, wait, x, y }: { at: SharedValue<number>; wait: number; x: number; y: number }) {
  const width = 150;
  const height = 54;
  const motion = useAnimatedStyle(() => {
    const p = Math.max(0, (at.value - wait) / (1 - wait));
    return { opacity: p > 0 ? 1 - p : 0, transform: [{ scale: 0.12 + p * 0.88 }] };
  });
  return (
    <Animated.View style={[s.at, { left: x - width / 2, top: y - height / 2, width, height }, motion]}>
      <Svg width={width} height={height}><Ellipse cx={width / 2} cy={height / 2} rx={width / 2 - 3} ry={height / 2 - 3} fill="none" stroke={light.rim} strokeWidth={3.5} /></Svg>
    </Animated.View>
  );
}

/**
 * The sun over the water. It sinks when a set is in, then climbs in step with the rest and stands full and
 * bright when the rest is over. A touch on the water sends out rings and rocks the paper boat.
 */
export const Shore = memo(function Shore({ width, height, horizon, clock, time, entries, total, landing }: {
  width: number; height: number; horizon: number; clock: SharedValue<number>; time: RestTime; entries: readonly Entry[]; total: number;
  /** The set that has just been logged, when its ray should be seen arriving. */
  landing?: number;
}) {
  const reduced = useReduceMotion();
  const radius = Math.min(width * 0.2, horizon * 0.32);
  const unit = radius / fan.sun;
  const high = horizon - radius * 1.02;
  const low = horizon + radius * 0.62;
  const { epoch, status, remainingMs, durationMs } = time;
  const share = status === 'finished' ? 1 : 1 - remainingMs / Math.max(1, durationMs);
  const up = useSharedValue(share);
  // A new set first shows its ray with the sun still high. Only then does the sun go down to begin the rest.
  const [arriving] = useState(landing !== undefined && !reduced);
  const set = useSharedValue(arriving ? 0 : 1);
  const bump = useSharedValue(1);
  const jump = useSharedValue(0);
  useEffect(() => {
    if (!arriving) return;
    bump.value = withDelay(120, withSequence(withTiming(1.09, { duration: 130 }), withSpring(1, hop)));
    set.value = withDelay(1050, withTiming(1, { duration: 1250, easing: Easing.inOut(Easing.cubic) }));
    return () => { cancelAnimation(bump); cancelAnimation(set); };
  }, [arriving, bump, set]);
  useEffect(() => {
    if (reduced) { up.value = share; return; }
    if (status === 'finished') {
      up.value = withSpring(1, hop);
      bump.value = withSequence(withTiming(1.08, { duration: 160 }), withSpring(1, hop));
    } else if (status === 'running') {
      const catchUp = Math.min(450, remainingMs);
      up.value = withSequence(withTiming(share, { duration: catchUp }), withTiming(1, { duration: Math.max(0, remainingMs - catchUp), easing: Easing.linear }));
    }
    return () => cancelAnimation(up);
    // Each start, pause and change of time gives a new epoch or status. The ticks in between must not restart the climb.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [epoch, status, reduced, reduced && share]);
  const dusk = useDerivedValue(() => (1 - up.value) * set.value);
  const sun = useAnimatedStyle(() => {
    const resting = low + (high - low) * up.value - lungs(clock.value) * 3;
    return { transform: [{ translateY: high + (resting - high) * set.value - fan.y * unit }, { scale: bump.value }] };
  });
  const evening = useAnimatedStyle(() => ({ opacity: dusk.value }));
  const shade = useAnimatedStyle(() => ({ opacity: dusk.value * 0.55 }));
  const birds = useAnimatedStyle(() => ({
    transform: [{ translateX: (clock.value * 13 + width * 0.18) % (width + 120) - 70 }, { translateY: Math.sin(clock.value * 0.45) * 9 }],
  }));

  const [rings, setRings] = useState<{ id: number; x: number; y: number }[]>([]);
  const count = useRef(0);
  const box = useRef<View>(null);
  const touch = (pageX: number, pageY: number) => {
    if (reduced) return;
    box.current?.measureInWindow((left, top) => {
      const id = count.current++;
      setRings(old => [...old.slice(-4), { id, x: pageX - left, y: Math.max(horizon + d.gap.lg, pageY - top) }]);
    });
    jump.value = withSequence(withTiming(1, { duration: 170, easing: Easing.out(Easing.quad) }), withSpring(0, hop));
  };

  const id = `shore${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const ray = landing === undefined ? undefined : (landing + 0.5) * 166 / Math.max(total, 1) - 83;
  const tip = { x: width / 2 + Math.sin((ray ?? 0) * Math.PI / 180) * 172 * unit, y: high - Math.cos((ray ?? 0) * Math.PI / 180) * 172 * unit };
  const water = height - horizon;
  return (
    <View ref={box} collapsable={false} style={[StyleSheet.absoluteFill, s.clip]}>
      <Svg width={width} height={height} style={s.at}>
        <Defs>
          <LinearGradient id={`${id}day`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sea.dayHigh} /><Stop offset="0.52" stopColor={sea.dayLow} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id}day)`} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, evening]}>
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={`${id}dusk`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={sea.duskHigh} /><Stop offset="0.54" stopColor={sea.duskLow} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={height} fill={`url(#${id}dusk)`} />
        </Svg>
      </Animated.View>
      <Cloud clock={clock} width={width} top={height * 0.1} size={width * 0.3} speed={5} start={0.58} />
      <Cloud clock={clock} width={width} top={height * 0.3} size={width * 0.21} speed={3.2} start={0.04} />
      <Animated.View style={[s.at, { left: (width - fan.width * unit) / 2, transformOrigin: `${fan.x * unit}px ${fan.y * unit}px` }, sun]}>
        <SunFan unit={unit} entries={entries} total={total} landing={arriving ? landing : undefined} delay={90} still={reduced} />
      </Animated.View>
      <Animated.View style={[s.at, { top: height * 0.13 }, birds]}>
        <Bird clock={clock} size={34} />
        <View style={s.second}><Bird clock={clock} size={23} phase={0.7} /></View>
      </Animated.View>
      <Svg width={width} height={height} style={s.at}>
        <Path fill={sea.hillFar} d={`M0 ${horizon + 6}V${horizon - height * 0.07}Q${width * 0.13} ${horizon - height * 0.15} ${width * 0.33} ${horizon + 6}Z`} />
        <Path fill={sea.hill} d={`M${width} ${horizon + 6}V${horizon - height * 0.1}Q${width * 0.86} ${horizon - height * 0.12} ${width * 0.64} ${horizon + 6}Z`} />
      </Svg>
      <Wave clock={clock} width={width} top={horizon} bottom={height} period={width / 2.4} swing={4} speed={9} color={sea.far} swell={4} />
      <Boat clock={clock} up={up} jump={jump} width={width} top={horizon + water * 0.17} size={Math.max(38, width * 0.12)} />
      <Wave clock={clock} width={width} top={horizon + water * 0.16} bottom={height} period={width / 1.9} swing={5} speed={-12} color={sea.near} swell={7} />
      <Wave clock={clock} width={width} top={horizon + water * 0.84} bottom={height} period={width / 1.5} swing={6} speed={15} color={light.foam} swell={5} />
      <Animated.View style={[StyleSheet.absoluteFill, shade]}>
        <Wave clock={clock} width={width} top={horizon} bottom={height} period={width / 2.4} swing={4} speed={9} color={sea.duskWater} swell={4} />
      </Animated.View>
      {glints.map(([across, down, long], i) => (
        <Glint key={i} clock={clock} up={up} index={i} x={width * across} top={horizon + water * down} width={radius * long} />
      ))}
      {arriving && ray !== undefined && <Petals x={tip.x} y={tip.y} count={9} reach={Math.max(64, radius * 1.1)} delay={230} seed={landing} lean={-ray * 0.35} spread={170} size={14} duration={1600} />}
      {status === 'finished' && !reduced && <Petals x={width / 2} y={high} count={12} reach={radius * 2.6} spread={190} seed={3} />}
      <Pressable accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill}
        onPress={({ nativeEvent }) => touch(nativeEvent.pageX, nativeEvent.pageY)} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {rings.map(ring => <Ripple key={ring.id} x={ring.x} y={ring.y} gone={() => setRings(old => old.filter(item => item.id !== ring.id))} />)}
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  at: { position: 'absolute', left: 0, top: 0 },
  second: { marginLeft: d.gap.xxl, marginTop: d.gap.xs },
});
