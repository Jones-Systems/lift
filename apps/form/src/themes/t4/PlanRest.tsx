// A rest day on the map: a still lake at evening, a tent, and smoke from a small fire. Nothing to do here.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { pinePath, ridgePath } from './kit';
import { c, sp } from './tokens';

export function PlanRest({ height, children }: { height: number; children: ReactNode }) {
  const { reduceMotion } = useDemo();
  const { width: w } = useRoom();
  const breath = useSharedValue(0);
  // Three slow breaths of smoke, then the evening is still.
  useEffect(() => {
    if (!reduceMotion) breath.value = withRepeat(withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }), 3, false);
    return () => cancelAnimation(breath);
  }, [breath, reduceMotion]);
  const smoke = useAnimatedStyle(() => ({ opacity: 0.7 - breath.value * 0.7, transform: [{ translateY: -breath.value * 46 }, { translateX: breath.value * 12 }, { scaleX: 1 + breath.value * 0.5 }] }));
  const shore = height * 0.56;
  const fire = w * 0.55;
  return (
    <View style={{ width: w, minHeight: height, overflow: 'hidden' }}>
      <Svg width={w} height={height} style={s.ground}>
        <Defs>
          <LinearGradient id="t4rest" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.mist} /><Stop offset="1" stopColor={c.dawn} /></LinearGradient>
          <LinearGradient id="t4water" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.dawn} /><Stop offset="0.5" stopColor={c.lakePale} /><Stop offset="1" stopColor={c.lake} /></LinearGradient>
        </Defs>
        <Rect width={w} height={shore} fill="url(#t4rest)" />
        <Circle cx={w * 0.72} cy={shore - 38} r={30} fill={c.sun} />
        <Path d={ridgePath(5, w, 62, 70, 3, 0.6)} fill={c.sage} transform={`translate(0 ${shore - 74})`} />
        <Path d={ridgePath(9, w, 34, 70, 2, 0.9)} fill={c.moss} transform={`translate(0 ${shore - 38})`} />
        <Rect y={shore} width={w} height={height - shore} fill="url(#t4water)" />
        <Path d={`M${w * 0.62} ${shore + 14} L${w * 0.82} ${shore + 14} M${w * 0.66} ${shore + 26} L${w * 0.78} ${shore + 26} M${w * 0.6} ${shore + 40} L${w * 0.74} ${shore + 40}`} stroke={c.sun} strokeWidth={4} strokeLinecap="round" />
        <Path d={`M0 ${height - 74} C${w * 0.24} ${height - 96} ${w * 0.5} ${height - 60} ${w * 0.66} ${height - 34} C${w * 0.8} ${height - 14} ${w * 0.9} ${height - 14} ${w} ${height - 22} L${w} ${height} L0 ${height} Z`} fill={c.fern} />
        {[[0.05, 78, 74], [0.13, 82, 56], [0.94, 16, 60]].map(([x, up, tall]) => <Path key={x} d={pinePath(w * x, height - up, tall)} fill={c.forest} />)}
        <Path d={`M${w * 0.2} ${height - 62} L${w * 0.31} ${height - 122} L${w * 0.44} ${height - 58} Z`} fill={c.ochre} />
        <Path d={`M${w * 0.31} ${height - 122} L${w * 0.27} ${height - 61} L${w * 0.35} ${height - 60} Z`} fill={c.bark} />
        <Ellipse cx={fire} cy={height - 43} rx={15} ry={4} fill={c.boot} />
        <Path d={`M${fire - 8} ${height - 44} Q${fire - 9} ${height - 57} ${fire} ${height - 66} Q${fire + 9} ${height - 56} ${fire + 8} ${height - 44} Z`} fill={c.clay} />
        <Path d={`M${fire - 4} ${height - 44} Q${fire} ${height - 58} ${fire + 4} ${height - 44} Z`} fill={c.sun} />
      </Svg>
      <Reanimated.View pointerEvents="none" style={[s.smoke, { left: fire - 12 }, smoke]}><Svg width={24} height={40}><Path d="M12 38 C4 28 20 22 11 12 C8 7 12 4 14 2" stroke={c.day} strokeWidth={5} strokeLinecap="round" fill="none" /></Svg></Reanimated.View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({ ground: { position: 'absolute', left: 0, bottom: 0 }, smoke: { position: 'absolute', bottom: sp[64] } });
