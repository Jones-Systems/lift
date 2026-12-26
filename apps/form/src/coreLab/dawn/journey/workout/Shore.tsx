import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Entry } from '../../../contract';
import { between, glide, type Carry, type From } from './carry';
import { lungs } from './clock';
import { Sky } from './Stage';
import { clearance, SunFan, type Span } from './SunFan';
import { d, fan, light, sea } from './tokens';

/** `durationMs` is a full rest, so taking time off lifts the sun and adding time lets it sink again. */
export type RestTime = { epoch: number; status: 'running' | 'paused' | 'finished'; remainingMs: number; durationMs: number };

// Light on the water: one stroke under the sun, then on either side of the time so nothing crosses the words.
const glints = [[0.5, 0.04, 1.8], [0.2, 0.27, 0.8], [0.81, 0.33, 0.9], [0.14, 0.48, 0.7], [0.87, 0.56, 0.6], [0.21, 0.68, 0.8]] as const;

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

function Cloud({ clock, width, top, size }: { clock: SharedValue<number>; width: number; top: number; size: number }) {
  const lap = width + size * 1.4;
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (clock.value * 3 + 0.6 * width + size) % lap - size }] }));
  return (
    <Animated.View style={[s.at, { top, width: size, height: size * 0.42 }, motion]}>
      <Svg width={size} height={size * 0.42} viewBox="0 0 100 42">
        <Path fill={sea.cloudShade} d="M3 36Q4 24 18 25Q24 8 42 12Q56 -3 71 12Q88 12 88 26Q98 27 98 37Q50 43 3 36Z" />
        <Path fill={sea.cloud} d="M3 33Q5 22 19 24Q26 7 42 11Q55 -3 70 11Q86 11 86 24Q95 25 97 33Q50 38 3 33Z" />
      </Svg>
    </Animated.View>
  );
}

/** Far away and gliding, once across the sky in about a minute. */
function Bird({ clock, width, top }: { clock: SharedValue<number>; width: number; top: number }) {
  const size = 22;
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: (clock.value * 7 + width * 0.16) % (width + size * 2) - size }, { translateY: Math.sin(clock.value * 0.3) * 5 }],
  }));
  return (
    <Animated.View style={[s.at, { top }, motion]}>
      <Svg width={size} height={size * 0.4} viewBox="0 0 40 16"><Path fill={sea.bird} d="M0 5Q11 0 20 8Q29 0 40 5Q29 4 20 12Q11 4 0 5Z" /></Svg>
    </Animated.View>
  );
}

function Glint({ clock, up, index, x, top, width }: { clock: SharedValue<number>; up: SharedValue<number>; index: number; x: number; top: number; width: number }) {
  const motion = useAnimatedStyle(() => {
    // The light reaches further down the water as the sun climbs.
    const reach = Math.min(1, Math.max(0, up.value * 5.5 - index + 1.6));
    return { transform: [{ translateX: Math.sin(clock.value * 0.5 + index * 1.7) * 5 }, { scaleX: reach * (0.85 + 0.15 * Math.sin(clock.value * 0.8 + index * 2.1)) }] };
  });
  return (
    <Animated.View style={[s.at, { left: x - width / 2, top, width, height: d.gap.sm }, motion]}>
      <Svg width={width} height={d.gap.sm} viewBox="0 0 100 8" preserveAspectRatio="none">
        <Path d="M0 4Q24 -1 52 2T100 4Q74 9 48 6T0 4Z" fill={sea.glint} opacity={0.85} />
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
 * The sun over the water. It goes down when a set is in, only until its lowest earned ray meets the water,
 * then climbs in step with the rest and stands full and bright when the rest is over. A touch on the water
 * sends out rings.
 */
export const Shore = memo(function Shore({ width, height, horizon, clock, time, entries, total, landing, closing, from, carry, clear }: {
  width: number; height: number; horizon: number; clock: SharedValue<number>; time: RestTime; entries: readonly Entry[]; total: number;
  /** The set that has just been logged, when its ray should be seen arriving. */
  landing?: number;
  /** That set was the last of its exercise, so the light runs along all of them. */
  closing: boolean;
  from?: From; carry: Carry;
  /** Leaves the water under the sun empty, where words stand close. */
  clear: boolean;
}) {
  const reduced = useReduceMotion();
  const radius = Math.min(width * 0.2, horizon * 0.32);
  const unit = radius / fan.sun;
  const count = entries.length;
  const high = horizon - radius * 1.02;
  // The swell lifts the water by a few points, so the ray keeps that much clear.
  const low = horizon + clearance(count, total) * unit - d.gap.sm;
  const { epoch, status, remainingMs, durationMs } = time;
  const share = status === 'finished' ? 1 : 1 - remainingMs / Math.max(1, durationMs);
  const up = useSharedValue(share);
  const set = useSharedValue(from ? 0 : 1);
  useEffect(() => {
    set.value = withDelay(140, withTiming(1, { duration: 1250, easing: glide }));
    return () => cancelAnimation(set);
  }, [set]);
  useEffect(() => {
    if (reduced) { up.value = share; return; }
    if (status === 'finished') up.value = withTiming(1, { duration: 700, easing: glide });
    else if (status === 'running') {
      const catchUp = Math.min(450, remainingMs);
      up.value = withSequence(withTiming(share, { duration: catchUp }), withTiming(1, { duration: Math.max(0, remainingMs - catchUp), easing: Easing.linear }));
    }
    return () => cancelAnimation(up);
    // Each start, pause and change of time gives a new epoch or status. The ticks in between must not restart the climb.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [epoch, status, reduced, reduced && share]);
  const centre = useDerivedValue(() => {
    const resting = between(low, high, up.value) - lungs(clock.value) * 3;
    return between(from?.sun ?? high, resting, set.value);
  });
  const dusk = useDerivedValue(() => (1 - up.value) * set.value);
  const size = useDerivedValue(() => from ? between(from.unit / unit, 1, set.value) : 1);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateY: centre.value - fan.y * unit }, { scale: size.value }] }));
  const evening = useAnimatedStyle(() => ({ opacity: dusk.value }));
  const shade = useAnimatedStyle(() => ({ opacity: dusk.value * 0.55 }));
  const morning = useAnimatedStyle(() => ({ opacity: 1 - set.value }));
  const tide = useAnimatedStyle(() => ({ transform: [{ translateY: from ? between(from.water - horizon, 0, set.value) : 0 }] }));
  useEffect(() => {
    carry.scene = 'rest';
    carry.sky = () => ({ sun: centre.value, unit: unit * size.value, water: horizon, dusk: dusk.value });
  });

  const [rings, setRings] = useState<{ id: number; x: number; y: number }[]>([]);
  const touched = useRef(0);
  const box = useRef<View>(null);
  const touch = (pageX: number, pageY: number) => {
    if (reduced) return;
    box.current?.measureInWindow((left, top) => {
      const id = touched.current++;
      setRings(old => [...old.slice(-4), { id, x: pageX - left, y: Math.max(horizon + d.gap.lg, pageY - top) }]);
    });
  };

  // Light runs along the newest ray, along a whole exercise when it is done, and along every ray when the rest is over.
  const [arriving] = useState<Span | undefined>(() => landing === undefined || reduced ? undefined
    : [closing ? entries.findIndex(entry => entry.moveId === entries[landing].moveId) : landing, landing]);
  const [resting] = useState(status !== 'finished');
  const over = status === 'finished' && resting;
  const lead = useMemo<Span | undefined>(() => over ? [0, count - 1] : arriving, [arriving, count, over]);

  const id = `shore${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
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
      {from && <Animated.View style={[StyleSheet.absoluteFill, morning]}><Sky width={width} height={height} /></Animated.View>}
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
      <Cloud clock={clock} width={width} top={height * 0.09} size={width * 0.24} />
      <Bird clock={clock} width={width} top={height * 0.16} />
      <Animated.View style={[s.at, { left: (width - fan.width * unit) / 2, transformOrigin: `${fan.x * unit}px ${fan.y * unit}px` }, sun]}>
        <SunFan unit={unit} entries={entries} total={total} landing={arriving?.[1]} lead={lead} delay={over ? 260 : 90} still={reduced} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, tide]}>
        <Svg width={width} height={height} style={s.at}>
          <Path fill={sea.hillFar} d={`M0 ${horizon + 6}V${horizon - height * 0.05}Q${width * 0.12} ${horizon - height * 0.09} ${width * 0.3} ${horizon + 6}Z`} />
          <Path fill={sea.hill} d={`M${width} ${horizon + 6}V${horizon - height * 0.08}Q${width * 0.87} ${horizon - height * 0.1} ${width * 0.67} ${horizon + 6}Z`} />
          <G transform={`translate(${width * 0.88} ${horizon - 2})`}>
            <Path fill={sea.sail} d="M0 -24Q12 -12 13 -2H0Z" />
            <Path fill={sea.sailShade} d="M-2 -18V-2H-9Q-8 -10 -2 -18Z" />
          </G>
        </Svg>
        <Wave clock={clock} width={width} top={horizon} bottom={height} period={width / 2.4} swing={3} speed={5} color={sea.far} swell={4} />
        <Wave clock={clock} width={width} top={horizon + water * 0.16} bottom={height} period={width / 1.9} swing={5} speed={-6} color={sea.near} swell={7} />
        <Wave clock={clock} width={width} top={horizon + water * 0.84} bottom={height} period={width / 1.5} swing={6} speed={7} color={light.foam} swell={5} />
        <Animated.View style={[StyleSheet.absoluteFill, shade]}>
          <Wave clock={clock} width={width} top={horizon} bottom={height} period={width / 2.4} swing={3} speed={5} color={sea.duskWater} swell={4} />
        </Animated.View>
        {glints.map(([across, down, long], i) => !(clear && i === 0) && (
          <Glint key={i} clock={clock} up={up} index={i} x={width * across} top={horizon + water * down} width={radius * long} />
        ))}
      </Animated.View>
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
});
