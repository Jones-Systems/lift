// The light on the Together page: the sun, one beam for each person who came, and the full morning.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { crew } from './crew.tokens';
import { sunrise, useSunrise } from './Horizon';
import { Beams, Disc, Halo } from './HorizonLight';
import { together, type Scenery } from './horizon.tokens';

const upward = [0] as const;

/** Runs to 1 once `open`, slowly and without a bounce. */
function useOpening(open: boolean, duration: number, wait: number) {
  const reduced = useReduceMotion();
  const light = useSharedValue(open && reduced ? 1 : 0);
  useEffect(() => {
    const to = open ? 1 : 0;
    light.value = reduced ? to : withDelay(open ? wait : 0, withTiming(to, { duration: open ? duration : 420, easing: Easing.out(Easing.cubic) }));
    return () => cancelAnimation(light);
  }, [open, reduced, duration, wait, light]);
  return light;
}

/**
 * The warmth over the land, a little wider with every check-in. On a full morning it opens over the whole sky, and every
 * beam reaches on past the faces. Until then the rays wait, unseen, behind the dome.
 */
export function Daybreak({ level, full, base, colors, angles, half }: {
  level: number; full: boolean; base: number; colors: Scenery; angles: readonly number[]; half: number;
}) {
  const { reach, low, near, wide } = together.daybreak;
  const light = useOpening(full, 1500, 260);
  const sun = useSunrise(level);
  const radius = base * reach;
  const spread = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(light.value, low + (near - low) * Math.min(1, sun.value)) }, { scaleX: wide }] }));
  const rays = useAnimatedStyle(() => ({ transform: [{ scale: near + (1 - near) * light.value }] }));
  return (
    <>
      <Animated.View style={[styles.point, spread]}><Halo r={radius} color={colors.daybreak} solid={0.55} /></Animated.View>
      <Animated.View style={[styles.point, rays]}><Beams angles={angles} from={base * 0.9} reach={radius} half={half * reach} color={colors.beam} /></Animated.View>
    </>
  );
}

/** One person's beam. It opens as they arrive and turns to them if the places move. */
export function Beam({ angle, open, length, half, color }: { angle: number; open: boolean; length: number; half: number; color: string }) {
  const reduced = useReduceMotion();
  const reach = useSharedValue(open && reduced ? 1 : 0);
  const turn = useSharedValue(angle);
  useEffect(() => {
    const to = open ? 1 : 0;
    reach.value = reduced ? to : withDelay(open ? 160 : 0, withSpring(to, sunrise));
    return () => cancelAnimation(reach);
  }, [open, reduced, reach]);
  useEffect(() => {
    turn.value = reduced ? angle : withSpring(angle, sunrise);
    return () => cancelAnimation(turn);
  }, [angle, reduced, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }, { scale: Math.max(0.001, reach.value) }] }));
  return <Animated.View style={[styles.point, style]}><Beams angles={upward} from={length * 0.3} reach={length} half={half} color={color} /></Animated.View>;
}

/** Each check-in lifts it a little. On a full morning it leaves the hills and stands clear. */
export function BigSun({ level, r, full, moon, colors }: { level: number; r: number; full: boolean; moon: boolean; colors: Scenery }) {
  const sun = useSunrise(level);
  const ring = useOpening(full, 1100, 360);
  const climb = useAnimatedStyle(() => {
    const at = sun.value;
    // Four fifths of the way it is still resting on the ridge. The last step carries it clear of the hills.
    return { transform: [{ translateY: r * (at < 0.8 ? 0.55 - 0.94 * at : -0.2 - 4 * (Math.min(1.02, at) - 0.8)) }] };
  });
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: 0.8 + 0.2 * ring.value }] }));
  return (
    <Animated.View style={[styles.point, climb]}>
      <Animated.View style={[styles.point, halo]}><Halo r={r * 1.5} color={crew.color.path} solid={0.72} /></Animated.View>
      <Disc r={r} color={colors.sun} moon={moon} />
    </Animated.View>
  );
}

/** Warmth where a person could be. */
export function Warmth({ radius }: { radius: number }) {
  return <Halo r={radius} color={crew.color.sun} solid={0.3} />;
}

const styles = StyleSheet.create({ point: { position: 'absolute', width: 0, height: 0 } });
