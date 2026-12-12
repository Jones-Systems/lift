import React, { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';
import { motion } from './tokens';

type Props = {
  quiet: boolean;
  delay?: number;
  drop?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function Reveal({ quiet, delay = 0, drop, style, children }: Props) {
  const value = useRef(new Animated.Value(quiet ? 1 : 0)).current;
  useEffect(() => {
    if (quiet) {
      value.setValue(1);
      return;
    }
    const reveal = Animated.timing(value, {
      toValue: 1, duration: drop ? motion.sheet : motion.settle, delay,
      easing: Easing.bezier(...motion.ease), useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    reveal.start();
    return () => reveal.stop();
  }, [delay, drop, quiet, value]);

  const translateY = value.interpolate({ inputRange: [0, 1], outputRange: [drop ? motion.drop : motion.rise, 0] });
  return <Animated.View style={[style, !quiet && { opacity: value, transform: [{ translateY }] }]}>{children}</Animated.View>;
}
