import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';

const art = v3.groveArt;
const colours = [art.berry, art.sun, art.blossom, art.sprout, art.berry, art.leaf];
const shapes = ['M10 1C17 4 17 14 10 19C3 14 3 4 10 1Z', 'M4 3C12 0 19 7 16 17C7 17 1 11 4 3Z'];

/** The same scatter every time, so a picture of the screen can be compared with the last one. */
const spread = (i: number, salt: number) => { const n = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return n - Math.floor(n); };

type Piece = { x: number; size: number; start: number; span: number; sway: number; spin: number; colour: string; shape: string };

const Petal = memo(function Petal({ piece, width, height, clock, from }: { piece: Piece; width: number; height: number; clock: SharedValue<number>; from: number }) {
  const { x, size, start, span, sway, spin } = piece;
  const drift = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (clock.value - start) / span));
    // Thrown up a little from where it starts, then it falls like paper: side to side, turning over.
    const burst = from > 0 ? Math.sin(Math.min(1, t * 2.4) * Math.PI / 2) : 1;
    const left = from > 0 ? width / 2 + (x - 0.5) * width * 1.05 * burst : x * width;
    const top = from > 0 ? from - from * 0.75 * burst * (1 - t * 0.4) + height * 1.05 * t * t : -size * 2 + (height + size * 3) * t;
    return {
      opacity: t <= 0 || t >= 1 ? 0 : 1,
      transform: [{ translateX: left + Math.sin(t * 9 + spin) * sway }, { translateY: top }, { rotate: `${spin * 60 + t * 420}deg` }, { scaleX: Math.cos(t * 11 + spin) }],
    };
  });
  return (
    <Animated.View style={[s.petal, drift]}>
      <Svg width={size} height={size} viewBox="0 0 20 20"><Path d={piece.shape} fill={piece.colour} /></Svg>
    </Animated.View>
  );
});

/**
 * One shower of paper petals over its parent, then nothing. With `from` they are thrown up from that height. It takes no
 * touches, and with reduced motion it does not appear.
 */
export function Petals({ width, height, count = 26, from = 0, delay = 0, seconds = 5 }: {
  width: number; height: number; count?: number; from?: number; delay?: number; seconds?: number;
}) {
  const calm = useReduceMotion();
  const clock = useSharedValue(0);
  useEffect(() => {
    if (calm) return undefined;
    clock.value = 0;
    clock.value = withDelay(delay, withTiming(1, { duration: seconds * 1000, easing: Easing.linear }));
    return () => cancelAnimation(clock);
  }, [calm, clock, delay, seconds]);
  const pieces = useMemo(() => Array.from({ length: count }, (_, i): Piece => ({
    x: spread(i, 1), size: 9 + 9 * spread(i, 2), start: 0.42 * spread(i, 3) * (from > 0 ? 0.35 : 1), span: 0.45 + 0.13 * spread(i, 4), sway: 8 + 18 * spread(i, 5),
    spin: 6 * spread(i, 6), colour: colours[i % colours.length], shape: shapes[i % shapes.length],
  })), [count, from]);
  if (calm || !width || !height) return null;
  return (
    <View style={[StyleSheet.absoluteFill, s.air]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {pieces.map((piece, i) => <Petal key={i} piece={piece} width={width} height={height} clock={clock} from={from} />)}
    </View>
  );
}

const s = StyleSheet.create({ air: { overflow: 'hidden' }, petal: { position: 'absolute', left: 0, top: 0 } });
