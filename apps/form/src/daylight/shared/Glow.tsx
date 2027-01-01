// Soft daylight behind a screen: one tone into another, with a low sun when asked for. Nothing in it moves or means anything by itself.
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { wash, type Wash } from './tokens';

export function Glow({ from = 'aqua', to = 'sun', end = 'paper', sun, x = 0.5, y = 0.35 }: {
  from?: Wash; to?: Wash; /** What it fades into at the bottom. */ end?: Wash; /** A warm light behind a person. */ sun?: boolean; x?: number; y?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={wash[from]} /><Stop offset="0.72" stopColor={wash[to]} /><Stop offset="1" stopColor={wash[end]} /></LinearGradient>
        <RadialGradient id={`${id}b`} cx={x} cy={y} r="0.5" fx={x} fy={y}><Stop offset="0" stopColor={wash.glow} stopOpacity={1} /><Stop offset="0.45" stopColor={wash.glow} stopOpacity={0.9} /><Stop offset="1" stopColor={wash.glow} stopOpacity={0} /></RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id}a)`} />
      {sun ? <Rect width="100%" height="100%" fill={`url(#${id}b)`} /> : null}
    </Svg>
  </View>;
}
