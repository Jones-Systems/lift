// Loose paper for the workout: scraps that fly when petals are snipped, confetti for the finish, numbers that count up,
// and an easel that lets a picture fill the height left on the screen.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { rng } from '../t3t4-core/draw';
import { c } from './tokens';

/** True when a person's text is big enough that pictures and words should stack instead of sharing a row. */
export const useBigText = () => useRoom().fontScale > 1.3;

/** Takes whatever height is left on the screen, never less than `least`, and draws its picture to that height. */
export function Easel({ least, most, guess, children }: { least: number; most: number; guess: number; children: (height: number) => ReactNode }) {
  const [room, setRoom] = useState(guess);
  const fitted = Math.max(least, Math.min(most, room));
  return (
    <View onLayout={(event) => setRoom(Math.round(event.nativeEvent.layout.height))} style={{ flex: 1, minHeight: least, justifyContent: 'center' }}>
      <View style={{ height: fitted }}>{children(fitted)}</View>
    </View>
  );
}

const CUTS = ['M1 3 L13 0 L15 9 L4 12 Z', 'M0 2 L12 4 L6 14 Z', 'M2 0 C9 1 15 5 14 11 C8 13 1 9 2 0 Z', 'M0 5 L16 1 L15 6 L1 10 Z'] as const;
const PAINTS = [c.terracotta, c.butter, c.blue, c.coral, c.leaf, c.plum, c.peach] as const;
const CUT = 16;

type Fleck = { x: number; y: number; dx: number; dy: number; spin: number; size: number; late: number; color: string; cut: string };
function Scrap({ fleck, t, fall }: { fleck: Fleck; t: SharedValue<number>; fall: number }) {
  const moved = useAnimatedStyle(() => {
    const at = Math.min(1, Math.max(0, (t.value - fleck.late) / (1 - fleck.late)));
    const out = fall ? at : 1 - (1 - at) * (1 - at);
    const shrink = at > 0.78 ? (1 - at) / 0.22 : Math.min(1, at * 12);
    return { transform: [
      { translateX: fleck.dx * out + (fall ? Math.sin(at * 9 + fleck.spin) * 16 : 0) }, { translateY: fleck.dy * out + (fall ? fall * at : 90 * at * at) },
      { rotate: `${fleck.spin * out}deg` }, { scaleX: shrink * fleck.size }, { scaleY: shrink * fleck.size * (fall ? 0.35 + Math.abs(Math.cos(at * 7 + fleck.spin)) * 0.65 : 1) },
    ] };
  }, [fleck, fall]);
  return (
    <Reanimated.View style={[{ position: 'absolute', left: fleck.x - CUT / 2, top: fleck.y - CUT / 2 }, moved]}>
      <Svg width={CUT} height={CUT} viewBox="0 0 16 14"><Path d={fleck.cut} fill={fleck.color} /></Svg>
    </Reanimated.View>
  );
}
/** Runs once, then takes its pieces away. Nothing is drawn under Reduce Motion. */
function Flecks({ flecks, ms, fall = 0 }: { flecks: readonly Fleck[]; ms: number; fall?: number }) {
  const { reduceMotion } = useDemo();
  const t = useSharedValue(0);
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (reduceMotion) return undefined;
    t.value = withTiming(1, { duration: ms, easing: Easing.linear });
    const timer = setTimeout(() => setOver(true), ms + 60);
    return () => { clearTimeout(timer); cancelAnimation(t); };
  }, [ms, reduceMotion, t]);
  if (over || reduceMotion) return null;
  return <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>{flecks.map((fleck, i) => <Scrap key={i} fleck={fleck} t={t} fall={fall} />)}</View>;
}
/** Offcuts that fly out from (x, y), as if petals had just been snipped. */
export function Offcuts({ x, y, colors, seed, reach = 130, count = 14 }: { x: number; y: number; colors: readonly string[]; seed: number; reach?: number; count?: number }) {
  const flecks = useMemo(() => {
    const next = rng(seed * 31 + 7);
    return Array.from({ length: count }, (_, i): Fleck => {
      const angle = ((i + next() * 0.8) / count) * Math.PI * 2;
      const far = reach * (0.55 + next() * 0.6);
      return { x, y, dx: Math.cos(angle) * far, dy: Math.sin(angle) * far - 30, spin: (next() - 0.5) * 620, size: 0.8 + next() * 0.9, late: next() * 0.08, color: colors[i % colors.length], cut: CUTS[i % CUTS.length] };
    });
  }, [x, y, colors, seed, reach, count]);
  return <Flecks flecks={flecks} ms={1100} />;
}
/** Painted paper drifting down the whole screen, once. */
export function Confetti({ width, height, count = 26 }: { width: number; height: number; count?: number }) {
  const flecks = useMemo(() => {
    const next = rng(83);
    return Array.from({ length: count }, (_, i): Fleck => ({ x: ((i + next()) / count) * width, y: -30, dx: (next() - 0.5) * 70, dy: 0, spin: (next() - 0.5) * 900, size: 1 + next() * 0.9, late: next() * 0.45, color: PAINTS[i % PAINTS.length], cut: CUTS[i % CUTS.length] }));
  }, [width, count]);
  return <Flecks flecks={flecks} ms={4200} fall={height + 60} />;
}

/** Counts from nothing to `value` in about a second. The final number is the only one a screen reader hears. */
export function useCountUp(value: number, wait = 0): number {
  const { reduceMotion } = useDemo();
  const [shown, setShown] = useState(reduceMotion ? value : 0);
  useEffect(() => {
    if (reduceMotion) { setShown(value); return undefined; }
    const began = Date.now() + wait;
    let frame = requestAnimationFrame(function tick() {
      const k = Math.min(1, Math.max(0, (Date.now() - began) / 1000));
      setShown(value * (1 - (1 - k) ** 3));
      if (k < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, wait, reduceMotion]);
  return shown;
}
