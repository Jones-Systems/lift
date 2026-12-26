// The studio's rest day: a warm cup, a closed flower and nothing to do.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useDemo } from '../t3t4-core/app';
import { c } from './tokens';

export function TodayTea({ width, height }: { width: number; height: number }) {
  const { reduceMotion } = useDemo();
  const rise = useSharedValue(0);
  useEffect(() => { if (!reduceMotion) rise.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }), 6, true); }, [reduceMotion, rise]);
  const steam = useAnimatedStyle(() => ({ transform: [{ translateY: rise.value * -7 }, { rotate: `${rise.value * 5 - 2}deg` }] }));
  return (
    <View pointerEvents="none" style={{ width, height }}>
      <Svg width={width} height={height} viewBox="0 0 240 300" style={StyleSheet.absoluteFill}>
        <Path d="M168 258 C172 210 188 178 176 120" stroke={c.leaf} strokeWidth={5} strokeLinecap="round" fill="none" />
        <Path d="M176 196 C196 182 214 184 224 194 C212 210 190 212 176 196 Z" fill={c.olive} />
        <Path d="M172 126 C146 112 148 76 172 52 C200 72 204 110 172 126 Z" fill={c.plum} />
        <Path d="M172 126 C156 108 158 84 172 66 C184 84 188 108 172 126 Z" fill={c.coral} />
        <Path d="M150 112 C156 134 192 134 196 110 C186 116 180 112 173 104 C166 112 160 118 150 112 Z" fill={c.leaf} />
        <Path d="M22 274 C40 292 178 294 204 272 C190 264 40 262 22 274 Z" fill={c.butter} />
        <Path d="M146 214 C178 202 190 246 142 250" stroke={c.terracotta} strokeWidth={12} fill="none" />
        <Path d="M42 200 C80 194 118 194 152 201 C152 240 138 274 98 275 C56 276 42 240 42 200 Z" fill={c.terracotta} />
        <Path d="M50 201 C82 196 116 196 144 202 C122 212 76 212 50 201 Z" fill={c.terracottaDeep} />
        <Circle cx={74} cy={238} r={7} fill={c.butter} /><Circle cx={98} cy={246} r={7} fill={c.butter} /><Circle cx={121} cy={237} r={7} fill={c.butter} />
      </Svg>
      <Reanimated.View style={[StyleSheet.absoluteFill, steam]}>
        <Svg width={width} height={height} viewBox="0 0 240 300">
          <Path d="M78 184 C66 168 92 158 80 140 M106 180 C94 162 120 150 108 128" stroke={c.paper} strokeWidth={8} strokeLinecap="round" fill="none" />
        </Svg>
      </Reanimated.View>
    </View>
  );
}
