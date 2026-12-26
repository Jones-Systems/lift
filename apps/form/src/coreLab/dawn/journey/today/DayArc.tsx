import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { light, theme } from '../ui';

/** Seven days as the sun crosses them. `crest` is how far down its highest point is, `dip` how much lower the ends are. */
type Arc = { width: number; crest: number; dip: number };
/** How far below the crest a day sits. Past the last day the path keeps falling, so a sun that leaves the week sets. */
export function dipAt(day: number, dip: number) {
  'worklet';
  return dip * ((day - 3) / 3) ** 2;
}

/** The dotted path, open wherever a day's number stands. */
export function ArcLine({ width, crest, dip, open = 0, color = light.shade }: Arc & { open?: number; color?: string }) {
  const step = width / 7;
  const low = crest + dip;
  return (
    <Svg pointerEvents="none" width={width} height={low + open + dip} style={s.line}>
      <Path d={`M${step / 2} ${low}Q${width / 2} ${crest - dip} ${width - step / 2} ${low}`}
        fill="none" stroke={color} strokeWidth={2.5} strokeDasharray="1 7" strokeLinecap="round" />
      {!!open && Array.from({ length: 7 }, (_, i) => <Circle key={i} cx={step * (i + 0.5)} cy={crest + dipAt(i, dip)} r={open} fill={theme.paper} />)}
    </Svg>
  );
}

/** The day's own sun. When its workout moves to another day, it travels there along the arc. */
export function ArcSun({ at, width, crest, dip, size, children }: Arc & { at: number; size: number; children: ReactNode }) {
  const reduced = useReduceMotion();
  const day = useSharedValue(at);
  const glow = useSharedValue(0);
  const last = useRef(at);
  const step = width / 7;
  useEffect(() => {
    const days = Math.abs(at - last.current);
    last.current = at;
    if (reduced || !days) { day.value = at; glow.value = 0; return; }
    const duration = 620 + Math.min(days, 6) * 90;
    day.value = withTiming(at, { duration, easing: Easing.inOut(Easing.cubic) });
    glow.value = withSequence(withTiming(1, { duration: duration * 0.45 }), withTiming(0, { duration: duration * 0.75, easing: Easing.out(Easing.quad) }));
    return () => { cancelAnimation(day); cancelAnimation(glow); };
  }, [at, reduced, day, glow]);
  const ride = useAnimatedStyle(() => ({
    transform: [{ translateX: (day.value + 0.5) * step - size / 2 }, { translateY: crest + dipAt(day.value, dip) - size / 2 }],
  }));
  const shine = useAnimatedStyle(() => ({ transform: [{ scale: 0.8 + glow.value * 0.85 }] }));
  return (
    <Animated.View pointerEvents="none" style={[s.sun, { width: size, height: size }, ride]}>
      <Animated.View style={[StyleSheet.absoluteFill, shine]}>
        <Svg width="100%" height="100%" viewBox="0 0 40 40"><Circle cx={20} cy={20} r={19} fill={light.glow} opacity={0.75} /></Svg>
      </Animated.View>
      <View style={StyleSheet.absoluteFill}>{children}</View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  line: { position: 'absolute', left: 0, top: 0 },
  sun: { position: 'absolute', left: 0, top: 0 },
});
