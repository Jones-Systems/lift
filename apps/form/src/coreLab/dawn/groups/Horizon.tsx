// The crew's own landscape. Its sun stands as high as today's check-ins have lifted it, and its light opens with it.
import { useEffect, useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, type SharedValue,
} from 'react-native-reanimated';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import type { Give } from './HorizonGive';
import { Birds, Clouds, Hills } from './HorizonHills';
import { Beams, Disc, Halo } from './HorizonLight';
import { horizon, scenery } from './horizon.tokens';
import type { Landscape } from './model';

/** Slower than `lift`, and it settles without a bounce: a sun has some weight to it. */
export const sunrise = { stiffness: 40, damping: 12.5, mass: 1 } as const;

const { light } = horizon;
const spokes = Array.from({ length: light.beams }, (_, i) => i * 360 / light.beams);

/** Where the light stands, from 0 (just over the hill) to 1 (all the way up). */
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

/** Fills the header. The sky is one flat, calm color so words can sit on it. The land ends in a curve of the page's own paper. */
export function Horizon({ theme, art, count, goal, short, from, birds, give, slimAt }: {
  theme: Theme; art: Landscape; count: number; goal: number; short: boolean;
  /** The count the sun last stood at. Give today's count to show it already up. */
  from: number; birds: boolean; give: Give;
  /** Where the sun stands across the slim bar, in the space the name leaves. */
  slimAt: number;
}) {
  const reduced = useReduceMotion();
  const { width } = useWindowDimensions();
  const colors = scenery(theme.id, art);
  const size = short ? horizon.short : horizon.tall;
  const sun = useSunrise(height01(count, goal), height01(from, goal));
  const { slim, land, writing, tall, bar, under } = give;
  const small = horizon.slim, open = horizon.writing;
  const at = art === 'summit' ? horizon.sunAt.summit : short ? horizon.sunAt.short : horizon.sunAt.tall;
  const across = slimAt - at * width;

  const frame = useAnimatedStyle(() => {
    const back = Math.max(0, land.value - 2);
    const low = bar + size.overlap + (under - bar - size.overlap) * writing.value;
    const edge = tall + (low - tall) * slim.value;
    // However far the sky still reaches, the land never lets go of the tabs that rest on it.
    const reach = Math.max(edge, under + (edge - under) * back);
    return { opacity: Math.min(1, Math.max(0, land.value)), transform: [{ translateY: Math.min(0, reach - tall) }] };
  });
  const hills = useAnimatedStyle(() => {
    const low = small.hills + (open.hills - small.hills) * writing.value;
    const high = size.hills + (low - size.hills) * slim.value;
    const tallness = high / size.hills * Math.min(1, Math.max(0, land.value - 1));
    // The last sliver fades, because land this flat is only a line.
    return { opacity: Math.min(1, tallness * 5), transform: [{ scaleY: Math.max(0.001, tallness) }] };
  });
  const climbing = useAnimatedStyle(() => {
    const go = (from: number, to: number) => from + sun.value * (to - from);
    const [full, bare] = [go(size.low, size.high), go(small.low, small.high)];
    const up = full + (bare + (go(open.low, open.high) - bare) * writing.value - full) * slim.value;
    const back = Math.max(0, land.value - 2);
    const scale = (small.sun + (open.sun - small.sun) * writing.value) / size.sun;
    return { opacity: Math.min(1, back * 8), transform: [
      { translateX: across * slim.value }, { translateY: size.sun - (up + size.sun) * back }, { scale: 1 + (scale - 1) * slim.value },
    ] };
  });
  // Clouds and birds are high in the sky, so they are out of the picture before they could cross the buttons.
  const high = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - 2.5 * slim.value) }));
  // The light opens a little wider with every check-in.
  const opening = useAnimatedStyle(() => ({ transform: [{ scale: 0.5 + 0.5 * sun.value }] }));
  const r = size.sun;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.scene, frame]}
      pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.sky, { backgroundColor: colors.sky }]} />
      <Animated.View style={[styles.sun, { left: at * width }, climbing]}>
        <Animated.View style={[styles.point, opening]}>
          <Halo r={r * light.halo} color={colors.ray} solid={0.38} />
          <Beams angles={spokes} from={r * light.from} reach={r * light.reach} half={r * light.half} color={colors.ray} />
        </Animated.View>
        <Disc r={r} color={colors.sun} moon={art === 'moon'} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, high]}>
        <Clouds colors={colors} art={art} />
        {birds && art !== 'moon' && <Birds color={colors.ink} still={reduced} short={short} />}
      </Animated.View>
      <Animated.View style={[styles.hills, { height: size.hills * horizon.drawn }, hills]}>
        <Hills colors={colors} art={art} paper={theme.paper} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scene: { overflow: 'hidden' },
  // Stops just short of the edge, where only land is, so no thread of sky shows along it while it moves.
  sky: { position: 'absolute', left: 0, right: 0, top: 0, bottom: horizon.tuck },
  sun: { position: 'absolute', bottom: 0, width: 0, height: 0 },
  point: { position: 'absolute', width: 0, height: 0 },
  hills: { position: 'absolute', left: 0, right: 0, bottom: 0, transformOrigin: 'bottom' },
});
