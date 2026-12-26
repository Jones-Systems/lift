// The crew's own landscape. Its sun stands as high as today's hellos have lifted it, and each hello opens one ray.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Birds, Clouds, Hills } from './HorizonHills';
import { horizon, scenery } from './horizon.tokens';
import type { Landscape } from './model';

/** Slower than `lift`: a sun has some weight to it. */
export const sunrise = { stiffness: 46, damping: 10, mass: 1 } as const;

function Ray({ index, total, open, color }: { index: number; total: number; open: boolean; color: string }) {
  const reduced = useReduceMotion();
  const reach = useSharedValue(open && reduced ? 1 : 0);
  useEffect(() => {
    const target = open ? 1 : 0;
    reach.value = reduced ? target : withDelay(open ? 220 + index * 70 : 0, withSpring(target, sunrise));
    return () => cancelAnimation(reach);
  }, [open, reduced, index, reach]);
  const spread = 150 / total;
  const angle = -75 + spread * (index + 0.5);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle}deg` }, { scale: Math.max(0.001, reach.value) }] }));
  const { ray } = horizon;
  const half = ray * Math.tan(spread * 0.27 * Math.PI / 180);
  return (
    <Animated.View style={[styles.ray, style]}>
      <Svg width={ray * 2} height={ray * 2}>
        <Path d={`M${ray} ${ray}L${ray - half} 0H${ray + half}Z`} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** Where the light stands, from 0 (just peeking over the hill) to 1 (all the way up). */
export const height01 = (count: number, goal: number) => Math.max(0, Math.min(1, count / Math.max(1, goal)));

export function useSunrise(level: number, from = 0): SharedValue<number> {
  const reduced = useReduceMotion();
  const sun = useSharedValue(reduced ? level : from);
  const first = useRef(true);
  useEffect(() => {
    const wait = first.current ? 160 : 0;
    first.current = false;
    if (reduced) sun.value = level;
    else sun.value = withDelay(wait, withSpring(level, sunrise));
    return () => cancelAnimation(sun);
  }, [level, reduced, sun]);
  return sun;
}

/**
 * Fills its parent, or takes `height` on its own. The sky is one flat, calm color so words can sit on it: put them in
 * the upper left. The land ends in a curve of the page's own paper.
 */
export function Horizon({ theme, art, count, goal, height, short = false, from = 0, birds = true, children, style }: {
  theme: Theme; art: Landscape; count: number; goal: number;
  height?: number; short?: boolean;
  /** The count the sun last stood at. Give today's count to show it already up. */
  from?: number; birds?: boolean; children?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReduceMotion();
  const colors = scenery(theme.id, art);
  const size = short ? horizon.short : horizon.tall;
  const sun = useSunrise(height01(count, goal), height01(from, goal));
  const travel = size.high - size.low;
  const climbing = useAnimatedStyle(() => ({ transform: [{ translateY: -sun.value * travel }] }));
  const rays = Math.max(goal, Math.min(count, 7));
  const r = size.sun;
  return (
    <View style={[{ backgroundColor: colors.sky }, styles.scene, height === undefined ? StyleSheet.absoluteFill : { height }, style]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[styles.sun, { bottom: size.low, left: art === 'summit' ? horizon.sunAt.summit : short ? horizon.sunAt.short : horizon.sunAt.tall }, climbing]}>
          {Array.from({ length: rays }, (_, i) => <Ray key={i} index={i} total={rays} open={i < count} color={colors.ray} />)}
          <View style={{ position: 'absolute', left: -r, top: -r }}>
            <Svg width={r * 2} height={r * 2} viewBox="0 0 60 60">
              {art === 'moon' ? <Path d="M34 3A27 27 0 1 0 56 38Q30 41 34 3" fill={colors.sun} /> : <Circle cx={30} cy={30} r={30} fill={colors.sun} />}
            </Svg>
          </View>
        </Animated.View>
        <Clouds colors={colors} art={art} />
        {birds && art !== 'moon' && <Birds beat={count} color={colors.ink} still={reduced} short={short} />}
        <Hills colors={colors} art={art} paper={theme.paper} height={size.hills} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { overflow: 'hidden' },
  sun: { position: 'absolute', width: 0, height: 0 },
  ray: { position: 'absolute', left: -horizon.ray, top: -horizon.ray, width: horizon.ray * 2, height: horizon.ray * 2 },
});
