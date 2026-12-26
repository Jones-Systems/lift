import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { flecks, sea } from './tokens';

const hour = 3600;
/** Seconds that pass only while `running`. One long run keeps every loop continuous across a pause. */
export function useClock(running: boolean): SharedValue<number> {
  const seconds = useSharedValue(0);
  useEffect(() => {
    if (!running) return;
    seconds.value = withTiming(seconds.value + hour, { duration: hour * 1000, easing: Easing.linear });
    return () => cancelAnimation(seconds);
  }, [running, seconds]);
  return seconds;
}

const shapes = [
  'M4 1Q14 -2 17 7Q19 16 9 19Q0 16 1 8Z', 'M1 4L16 1L19 13L6 19Z', 'M10 0C17 5 18 13 10 20C2 13 3 5 10 0Z', 'M2 9Q9 -1 18 3Q17 15 7 18Z',
];
type Piece = { angle: number; reach: number; fall: number; spin: number; size: number; shape: string; color: string; wait: number };

/** Paper petals thrown from one point. They fly out, turn over and drift down, then they are gone. */
export function Petals({ x, y, count, reach, seed = 0, delay = 0, spread = 150, size = 15, duration = 1900, lean = 0 }: {
  x: number; y: number; count: number; reach: number; seed?: number; delay?: number; spread?: number; size?: number; duration?: number;
  /** Degrees the whole throw leans away from straight up. */
  lean?: number;
}) {
  const at = useSharedValue(0);
  useEffect(() => {
    at.value = withDelay(delay, withTiming(1, { duration, easing: Easing.linear }));
    return () => cancelAnimation(at);
  }, [at, delay, duration]);
  const pieces = useMemo(() => Array.from({ length: count }, (_, i): Piece => {
    // A fixed scatter that looks loose but repeats exactly, so the scene never jumps between renders.
    const loose = (n: number) => Math.abs(Math.sin((i + 1) * n + seed * 7.3) * 43.7) % 1;
    return {
      angle: (lean - 90 - spread / 2 + spread * (i + 0.2 + loose(3.1) * 0.6) / count) * Math.PI / 180,
      reach: reach * (0.55 + loose(5.7) * 0.45), fall: reach * (0.45 + loose(2.3) * 0.7), spin: (loose(9.1) - 0.5) * 320,
      size: size * (0.7 + loose(4.9) * 0.6), shape: shapes[i % shapes.length], color: flecks[(i + seed) % flecks.length], wait: loose(6.7) * 0.12,
    };
  }), [count, lean, reach, seed, size, spread]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, i) => <PaperPiece key={i} at={at} x={x} y={y} {...piece} />)}
    </View>
  );
}

function PaperPiece({ at, x, y, angle, reach, fall, spin, size, shape, color, wait }: Piece & { at: SharedValue<number>; x: number; y: number }) {
  const motion = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (at.value - wait) / (1 - wait)));
    const out = 1 - (1 - p) ** 3;
    return {
      transform: [
        { translateX: Math.cos(angle) * reach * out + Math.sin(p * 9 + angle) * 9 * p },
        { translateY: Math.sin(angle) * reach * out + fall * p * p },
        { rotate: `${spin * p}deg` },
        { scaleY: 0.45 + 0.55 * Math.abs(Math.cos(p * 8 + angle)) },
        { scale: p <= 0 ? 0 : Math.min(1, p * 9, (1 - p) * 5) },
      ],
    };
  });
  return (
    <Animated.View style={[s.piece, { left: x - size / 2, top: y - size / 2, width: size, height: size }, motion]}>
      <Svg width={size} height={size} viewBox="0 0 20 20"><Path d={shape} fill={color} /></Svg>
    </Animated.View>
  );
}

/** A small paper bird. Its wings follow the clock and rest open when the clock stands still. */
export function Bird({ clock, size, phase = 0, color = sea.bird }: { clock: SharedValue<number>; size: number; phase?: number; color?: string }) {
  const wings = useAnimatedStyle(() => {
    // Three quick beats, then a glide.
    const beat = (clock.value + phase) % 3.2;
    return { transform: [{ scaleY: beat < 1.5 ? 0.62 + 0.38 * Math.cos(beat / 1.5 * Math.PI * 6) : 1 }] };
  });
  return (
    <Animated.View style={[{ width: size, height: size * 0.5 }, wings]}>
      <Svg width={size} height={size * 0.5} viewBox="0 0 40 20">
        <Path fill={color} d="M0 7Q10 -3 19 9L20 11L21 9Q30 -3 40 7Q30 3 23 15Q20 19 17 15Q10 3 0 7Z" />
      </Svg>
    </Animated.View>
  );
}

const s = StyleSheet.create({ piece: { position: 'absolute' } });
