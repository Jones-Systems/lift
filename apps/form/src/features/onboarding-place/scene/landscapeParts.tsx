// The view's moving parts share these: a group that travels with the camera, a sprite placed in it, and the way
// things arrive, leave and idle.
import { memo, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, runOnJS, useSharedValue, withRepeat, withTiming, type AnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { LinearGradient, Path, Stop } from 'react-native-svg';
import type { Palette } from '../paletteTokens';
import { time } from './landscapeTokens';
import { Layer, Timed, useStage, type Box } from './stage';

const ORIGIN: Box = { x: 195, y: 0, w: 1, h: 1 };
const nothing = () => null;
/** Holds sprites at one depth without a sheet of its own. */
export function Group({ depth = 1, children }: { depth?: number; children: ReactNode }) {
  return <Layer box={ORIGIN} depth={depth} over={children}>{nothing}</Layer>;
}

/** A small drawing placed in world units inside a Group. `pivot` is the point it turns and grows around, 0..1. */
export const Sprite = memo(function Sprite({ box, pivot = [0.5, 0.5], style, children }: {
  box: Box; pivot?: readonly [number, number]; style?: AnimatedStyle<ViewStyle>; children: (p: Palette) => ReactNode;
}) {
  const { unit } = useStage();
  const place = {
    left: (box.x - ORIGIN.x) * unit, top: box.y * unit, width: box.w * unit, height: box.h * unit,
    transformOrigin: `${pivot[0] * 100}% ${pivot[1] * 100}%`,
  };
  return (
    <Reanimated.View pointerEvents="none" style={[s.sprite, place, style]}>
      <Timed>{(p) => <Svg width={place.width} height={place.height} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}>{children(p)}</Svg>}</Timed>
    </Reanimated.View>
  );
});
const s = StyleSheet.create({ sprite: { position: 'absolute' } });

/** A shape filled from top colour to bottom colour, each instance with its own gradient. */
export function Wash({ d, top, bottom, mid, fadeTop = 1, fadeBottom = 1, opacity = 1 }: {
  d: string; top: string; bottom: string; mid?: readonly [number, string]; fadeTop?: number; fadeBottom?: number; opacity?: number;
}) {
  const id = `lw${useId().replace(/[^a-zA-Z0-9]/g, '')}${top.slice(1)}`;
  return (
    <>
      <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={top} stopOpacity={fadeTop} />
        {mid ? <Stop offset={mid[0]} stopColor={mid[1]} /> : null}
        <Stop offset="1" stopColor={bottom} stopOpacity={fadeBottom} />
      </LinearGradient>
      <Path d={d} fill={`url(#${id})`} opacity={opacity} />
    </>
  );
}

/** Goes 0 to 1 when `on` turns true and back when it turns false; stays in the tree until it has left. */
export function usePresence(on: boolean, arrive: number, leave: number = time.leave): { t: SharedValue<number>; shown: boolean } {
  const { calm } = useStage();
  const t = useSharedValue(on ? 1 : 0);
  const [shown, setShown] = useState(on);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    cancelAnimation(t);
    if (on) {
      setShown(true);
      t.value = calm ? 1 : withTiming(1, { duration: arrive * (1 - t.value), easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    } else if (calm) {
      t.value = 0;
      setShown(false);
    } else {
      t.value = withTiming(0, { duration: leave, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (done) => { if (done) runOnJS(setShown)(false); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, calm]);
  return { t, shown: shown || on };
}

/** A steady 0..1 clock for idle movement; `there` goes back and forth, otherwise it starts over. Still when calm. */
export function useIdle(duration: number, { there = true, on = true, rest = 0.5 }: { there?: boolean; on?: boolean; rest?: number } = {}): SharedValue<number> {
  const { calm } = useStage();
  const v = useSharedValue(rest);
  useEffect(() => {
    if (calm || !on) { cancelAnimation(v); v.value = rest; return undefined; }
    v.value = 0;
    v.value = withRepeat(withTiming(1, { duration, easing: there ? Easing.inOut(Easing.sin) : Easing.linear, reduceMotion: ReduceMotion.Never }), -1, there, undefined, ReduceMotion.Never);
    return () => cancelAnimation(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, on, duration]);
  return v;
}

/* Shapes of movement, each reading a stretch [a, b] of one shared 0..1. */
export function span(t: number, a: number, b: number): number {
  'worklet';
  return t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a);
}
export function easeOut(u: number): number {
  'worklet';
  return 1 - (1 - u) ** 3;
}
export function easeInOut(u: number): number {
  'worklet';
  return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
}
/** Overshoots a little, then settles. */
export function spring(u: number): number {
  'worklet';
  const c = 1.9;
  return u <= 0 ? 0 : u >= 1 ? 1 : 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2;
}
/** Falls and bounces twice, like something heavy. */
export function drop(u: number): number {
  'worklet';
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (u < 0.55) return (u / 0.55) ** 2;
  if (u < 0.82) { const k = (u - 0.685) / 0.135; return 1 - 0.09 * (1 - k * k); }
  const k = (u - 0.91) / 0.09;
  return 1 - 0.025 * (1 - k * k);
}
