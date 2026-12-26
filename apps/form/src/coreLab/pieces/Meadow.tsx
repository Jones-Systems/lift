import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useBreeze } from './Wreath';

const art = v3.groveArt;

function Cloud({ clock, at, y, size, width }: { clock: SharedValue<number>; at: number; y: number; size: number; width: number }) {
  // The clock is still at 0 for a calm screen, where a cloud simply hangs in its place.
  const drift = useAnimatedStyle(() => ({ transform: [{ translateX: Math.sin(2 * Math.PI * (clock.value + at)) * 16 + at * width }] }));
  return (
    <Animated.View style={[s.cloud, { top: y }, drift]}>
      <Svg width={size} height={size * 0.42} viewBox="0 0 100 42">
        <Path d="M10 40C-2 38 0 24 12 25C12 12 28 8 35 17C40 3 63 2 66 19C78 12 90 20 87 28C99 27 100 40 90 40Z" fill={v3.studio.grove.card} />
      </Svg>
    </Animated.View>
  );
}

/** A tuft of grass, bending with the breeze from its root. */
function Tuft({ clock, x, size, phase }: { clock: SharedValue<number>; x: number; size: number; phase: number }) {
  const bend = useAnimatedStyle(() => ({
    transform: [{ rotate: `${3 * Math.sin(2 * Math.PI * (clock.value * 2 + phase)) + (clock.value > 0 ? 7 * Math.pow(Math.max(0, Math.cos(2 * Math.PI * (clock.value - phase))), 5) : 0)}deg` }],
  }));
  return (
    <Animated.View style={[s.tuft, { left: x - size / 2 }, bend]}>
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <Path d="M20 40C18 26 10 16 3 12C13 13 19 22 21 32C20 18 22 8 27 1C29 12 26 24 23 34C26 25 31 19 38 17C32 24 27 31 25 40Z" fill={art.fern} />
        <Path d="M21 40C20 30 15 22 9 18C16 21 20 28 22 36C24 30 28 25 33 23C28 28 25 34 24 40Z" fill={art.leaf} />
      </Svg>
    </Animated.View>
  );
}

const Hills = memo(function Hills({ paper }: { paper: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 400 120" preserveAspectRatio="none">
      <Path d="M0 44C60 14 120 20 180 40C250 62 320 20 400 30V120H0Z" fill={art.meadow} />
      <Path d="M0 70C70 48 150 62 220 66C300 70 350 50 400 56V120H0Z" fill={art.moss} />
      <Path d="M0 108C70 96 140 116 210 108C290 98 340 112 400 102V121H0Z" fill={paper} />
    </Svg>
  );
});

/**
 * Open air behind a screen: a light sky, two clouds that hardly move and a meadow at the foot of the page. It fills its
 * parent and takes no touches. `ground` is how tall the meadow is; 0 leaves only sky.
 */
export function Meadow({ width, ground, paper, alive, sun = false, clouds = sun ? [104, 134] : [66, 92] }: { width: number; ground: number; paper: string; alive: boolean; sun?: boolean; /** How far down the two clouds hang, or null for a clear sky. */ clouds?: readonly [number, number] | null }) {
  const id = 'meadow' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const slow = useBreeze(alive, 26000), breeze = useBreeze(alive);
  return (
    <View style={[StyleSheet.absoluteFill, s.air]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={paper} />
            <Stop offset="0.5" stopColor={v3.studio.grove.soft} />
            <Stop offset="1" stopColor={ground > 0 ? art.blossom : paper} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
        {sun && <Circle cx="86%" cy={128} r={30} fill={art.sun} />}
      </Svg>
      {clouds && <Cloud clock={slow} at={0.03} y={clouds[0]} size={84} width={width} />}
      {clouds && <Cloud clock={slow} at={0.76} y={clouds[1]} size={66} width={width} />}
      {ground > 0 && (
        <View style={[s.ground, { height: ground }]}>
          <Hills paper={paper} />
          {[0.05, 0.97, 0.88].map((x, i) => (
            <View key={x} style={[s.root, { bottom: ground * (0.12 + 0.08 * (i % 2)) }]}><Tuft clock={breeze} x={x * width} size={ground * (0.3 - 0.05 * i)} phase={x} /></View>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  air: { overflow: 'hidden' },
  cloud: { position: 'absolute', left: 0 },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  root: { position: 'absolute', left: 0 },
  tuft: { position: 'absolute', bottom: 0, transformOrigin: 'bottom' },
});
