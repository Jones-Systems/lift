// The celebration: the workout's colours spring outward as rings around the cheering figure, who jumps while balls and
// ribbons in the same colours fly up, fall and bounce to a stop on the ground. Tap to do it again.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Cheer, springOf, Squash, useCalm } from './kit';
import { sp, type Hue } from './tokens';

const never = { reduceMotion: ReduceMotion.Never } as const;
/** Points per second squared, so a piece thrown at 700 peaks at about 160. */
const GRAVITY = 1500;
const FLIGHT_S = 2.6;
const BALLS = 0;
const RIBBONS = 16;
/** The same scatter every time: a cheap repeatable 0..1. */
const chance = (n: number) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5; return x - Math.floor(x); };

export function Burst({ hues, width, height }: { hues: readonly Hue[]; width: number; height: number }) {
  const calm = useCalm();
  const [again, setAgain] = useState(0);
  const t = useSharedValue(calm ? FLIGHT_S : 0);
  const jump = useSharedValue(0);
  useEffect(() => {
    if (calm) { t.value = FLIGHT_S; return; }
    t.value = 0;
    t.value = withTiming(FLIGHT_S, { duration: FLIGHT_S * 1000, easing: Easing.linear, ...never });
    const hop = (up: number, ms: number) => [withTiming(up, { duration: ms, easing: Easing.out(Easing.quad), ...never }), withTiming(0, { duration: ms, easing: Easing.in(Easing.quad), ...never })];
    jump.value = withDelay(90, withSequence(...hop(1, 260), ...hop(0.55, 200), withSpring(0, springOf('bounce'))));
  }, [again, calm, t, jump]);
  const figure = Math.min(height * 0.78, sp[210]);
  const leap = useAnimatedStyle(() => ({ transform: [{ translateY: -jump.value * figure * 0.16 }, { scaleY: 1 + jump.value * 0.05 }, { scaleX: 1 - jump.value * 0.04 }] }));
  const ground = height - sp[14];
  const middle = hues[hues.length - 1];
  // The innermost disc holds the figure; the others share what is left out to past the corners.
  const inner = figure * 0.62;
  // Both upper corners stay in the first colour, where the status bar's text is.
  const outer = Math.hypot(width / 2 - sp[88], ground - sp[36]);
  /** Each colour sweeps further up and to the right than the last, like a trail behind the jump, not an arch over it. */
  const sweep = (n: number) => {
    const k = (hues.length - 2 - n) / Math.max(1, hues.length - 2);
    const r = inner + (outer - inner) * k;
    return { x: width / 2 + (r - inner) * 0.62, y: ground - inner * 0.62 + (r - inner) * 0.42, r };
  };
  return (
    <View style={[s.art, { height, backgroundColor: hues[0].base }]}>
      {hues.slice(1).map((tone, n) => (
        <Disc key={`${tone.name}-${again}`} order={n} color={tone.base} {...sweep(n)} />
      ))}
      <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
        {Array.from({ length: BALLS + RIBBONS }, (_, n) => (
          <Piece key={n} n={n} t={t} tone={hues[n % hues.length]} width={width} height={height} ground={ground} chest={figure * 0.6} />
        ))}
      </View>
      <Reanimated.View pointerEvents="none" style={[s.figure, { left: (width - figure) / 2, top: ground - figure * 0.945 }, leap]}><Cheer key={again} size={figure} hue={middle} /></Reanimated.View>
      <Squash label="Celebrate again" onPress={() => setAgain((n) => n + 1)} give={0} style={{ width, height }} />
    </View>
  );
}

function Disc({ order, color, x, y, r }: { order: number; color: string; x: number; y: number; r: number }) {
  const calm = useCalm();
  const at = useSharedValue(calm ? 1 : 0.1);
  useEffect(() => { at.value = calm ? 1 : withDelay(order * 70, withSpring(1, springOf('swing'))); }, [at, calm, order]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: at.value }] }));
  return <Reanimated.View style={[s.disc, { left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: color }, grow]} />;
}

/** One thing thrown from the figure's chest. Balls land and bounce; ribbons spin and fall out of sight. */
function Piece({ n, t, tone, width, height, ground, chest }: { n: number; t: SharedValue<number>; tone: Hue; width: number; height: number; ground: number; chest: number }) {
  const ball = n < BALLS;
  const size = ball ? sp[14] + Math.round(chance(n) * 14) : sp[30] + Math.round(chance(n) * 22);
  // Balls are spread evenly along the ground so they never settle in a heap.
  const land = ball ? ((n * 5) % BALLS + 0.5) / BALLS + (chance(n + 20) - 0.5) * 0.04 : -0.1 + chance(n + 40) * 1.2;
  const up = Math.sqrt(2 * GRAVITY * (height * (0.16 + 0.36 * chance(n + 60))));
  const delay = chance(n + 80) * 0.16;
  const startY = ground - chest;
  const floor = ground - size / 2 + chance(n + 100) * sp[6];
  const fall = floor - startY;
  const flight = (up + Math.sqrt(up * up + 2 * GRAVITY * fall)) / GRAVITY;
  const spin = (chance(n + 120) - 0.5) * 900;
  const move = useAnimatedStyle(() => {
    const at = Math.max(0, t.value - delay);
    const air = Math.min(at, flight);
    const x = width / 2 + (land - 0.5) * width * (air / flight);
    let y = startY - up * air + (GRAVITY * air * air) / 2;
    let flat = 0;
    if (at > flight) {
      if (!ball) y = height + size * 2;
      else {
        // Two shrinking hops, then still.
        const since = at - flight;
        const first = since / 0.34;
        const second = (since - 0.34) / 0.2;
        if (first < 1) y = floor - 26 * 4 * first * (1 - first);
        else if (second < 1) y = floor - 7 * 4 * second * (1 - second);
        else y = floor;
        flat = Math.max(0, 1 - since / 0.07) + (first >= 1 ? Math.max(0, 1 - (since - 0.34) / 0.06) * 0.5 : 0);
      }
    }
    return { transform: [{ translateX: x - size / 2 }, { translateY: y - size / 2 }, { rotate: `${ball ? 0 : spin * at}deg` }, { scaleX: 1 + flat * 0.3 }, { scaleY: 1 - flat * 0.35 }, { scale: Math.min(1, 0.2 + at * 5) }] };
  });
  return (
    <Reanimated.View style={[s.piece, { width: size, height: size }, move]}>
      {ball ? <View style={[s.ball, { borderRadius: size / 2, backgroundColor: n % 4 ? tone.base : tone.tint }]} />
        : <Svg width={size} height={size} viewBox="0 0 36 36"><Path d={n % 2 ? 'M5 24C11 6 20 34 31 12' : 'M6 26A14 14 0 0 1 30 22'} stroke={n % 3 ? tone.base : tone.tint} strokeWidth={8} strokeLinecap="round" fill="none" /></Svg>}
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  art: { overflow: 'hidden' },
  disc: { position: 'absolute' },
  figure: { position: 'absolute' },
  piece: { position: 'absolute', left: 0, top: 0 },
  ball: { flex: 1 },
});
