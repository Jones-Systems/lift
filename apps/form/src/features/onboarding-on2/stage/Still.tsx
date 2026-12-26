// The room and the host as a still picture: shown while the 3D figure loads, and in its place where 3D is not available.
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { MoveId } from '../moves';
import { LIGHTS, type LightId } from './looks';
import { STILLS } from './stills';

export function Still({ act, top, bottom, light }: { act: MoveId; top: number; bottom: number; light: LightId }) {
  const { width, height } = useWindowDimensions(), l = LIGHTS[light], tall = Math.max(120, height - top - bottom), wall = height - bottom - tall * 0.1;
  const picture = STILLS[act] ?? STILLS.rest;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="on2wall" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={l.wall[0]} /><Stop offset="1" stopColor={l.wall[1]} /></LinearGradient>
          <LinearGradient id="on2floor" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={l.floor[0]} /><Stop offset="1" stopColor={l.floor[1]} /></LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height={wall + 1} fill="url(#on2wall)" />
        <Circle cx="50%" cy={height - bottom - tall * 0.62} r={Math.min(width * 0.4, tall * 0.4)} fill={l.sun} />
        <Rect x="0" y={wall} width="100%" height={Math.max(1, height - wall)} fill="url(#on2floor)" />
      </Svg>
      {picture ? <Image source={picture} resizeMode="contain" style={{ position: 'absolute', left: 0, right: 0, width: '100%', top, height: tall }} accessibilityIgnoresInvertColors /> : null}
    </View>
  );
}
