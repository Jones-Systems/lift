import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

const art = v3.groveArt;
/** The bird is drawn in a 32 by 28 box, standing on its bottom edge and looking right. */
const SHAPE = 28 / 32;

/**
 * A small paper robin that keeps someone company through a workout. `lift` runs from 0 (standing) to 1 (highest point
 * of a hop) and opens the wing.
 */
export const Bird = memo(function Bird({ size, lift }: { size: number; lift?: SharedValue<number> }) {
  const box = { width: size, height: size * SHAPE };
  const wing = useAnimatedStyle(() => ({ transform: [{ rotate: `${-62 * (lift?.value ?? 0)}deg` }] }));
  return (
    <View style={box}>
      <Svg {...box} viewBox="0 0 32 28" style={StyleSheet.absoluteFill}>
        <Path d="M12.5 22.5V27.5M16.5 22.5V27.5" stroke={art.bark} strokeWidth={1.6} strokeLinecap="round" />
        <Path d="M8 14L0.8 9.5L1.2 15.2L8.5 19Z" fill={art.canopy} />
        <Path d="M6 16C6 8.5 12 3 19.5 3C25 3 28 6.5 27.5 11C27 18.5 21 24 14 23.5C9.5 23.2 6 20.5 6 16Z" fill={art.canopy} />
        <Path d="M27.3 12.5C25.8 19.5 20.5 24 14 23.5C12.5 23.4 11.2 23 10 22.3C16 21 18.5 16.5 19.5 11.5C22 10.5 25.5 11 27.3 12.5Z" fill={art.berry} />
        <Path d="M27 7.2L31.6 9.3L27.2 11Z" fill={art.sun} />
        <Circle cx={22.6} cy={8} r={1.5} fill={art.bark} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, s.shoulder, wing]}>
        <Svg {...box} viewBox="0 0 32 28">
          <Path d="M17.5 10.5C17 16 12.5 19.5 5 18.5C8 17 9.5 14.5 10.5 11.5C12.5 9 16 8.8 17.5 10.5Z" fill={art.fern} />
          <Path d="M16 11C15 14.5 11.5 17 8.5 17.4C10 16 11.3 14 12 11.8Z" fill={art.sprout} />
        </Svg>
      </Animated.View>
    </View>
  );
});

const s = StyleSheet.create({ shoulder: { transformOrigin: '50% 38%' } });
