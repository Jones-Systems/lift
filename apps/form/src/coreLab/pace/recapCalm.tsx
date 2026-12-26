import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { Lane, run, useBreath, useStill } from './motion';
import { p } from './pace.tokens';
import { r } from './recap.tokens';
import { Strider, strideLength } from './recapStrider';

/**
 * One lane, one sun and room to breathe. The athlete walks in along the lane and stands where the day ended.
 * Without the athlete the sun rests on the horizon, for a day that is over.
 */
export function CalmScene({ width, height, share = 1, walk, athlete = true }: {
  width: number; height: number;
  /** How much of the workout was done. The lane is filled that far, up to the athlete's feet. */
  share?: number;
  walk?: boolean; athlete?: boolean;
}) {
  const still = useStill();
  const play = !!walk && !still;
  const ground = height - r.calm.lane / 2 - p.space.xs;
  const figure = Math.min(height * r.calm.figure, width * r.calm.wide);
  const place = share >= 1 || !athlete ? width / 2 : width * Math.min(r.calm.most, Math.max(r.calm.least, share));
  const disc = figure * (athlete ? r.calm.sun : r.calm.setting);
  const from = -figure / 2;

  const came = useSharedValue(play ? 0 : 1);
  const pace = useSharedValue(play ? 1 : 0);
  const none = useSharedValue(0);
  const breath = useBreath(!athlete);
  useEffect(() => {
    if (!play) return;
    came.value = withTiming(1, run(r.time.walk));
    pace.value = withDelay(r.time.walk * 0.62, withTiming(0, run(r.time.walk * 0.3)));
    return () => { cancelAnimation(came); cancelAnimation(pace); };
    // The walk plays once, for the size it opened at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const x = useDerivedValue(() => from + (place - from) * came.value);
  const phase = useDerivedValue(() => (x.value - place) / (figure * strideLength.stroll));
  const walking = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - figure / 2 }] }));
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - came.value) * figure * 0.14 }, { scale: athlete ? 1 : 0.985 + breath.value * 0.03 }] }));
  const drive = useMemo(() => ({ phase, pace, cheer: none, hop: none }), [none, pace, phase]);
  const edge = p.space.l;
  const long = width + edge * 2;
  return (
    <View style={[s.scene, { width, height }]} pointerEvents="none">
      <Animated.View style={[s.sun, { width: disc, height: disc, left: place - disc / 2, top: athlete ? ground - figure * 0.1 - disc : ground - disc / 2, backgroundColor: athlete ? p.color.sunBed : p.color.sun }, rising]} />
      <View style={[s.under, { top: ground }]} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Lane d={`M${-edge} ${ground}H${width + edge}`} length={long} width={r.calm.lane} color={p.color.sun} bed={p.theme.line} cap="butt"
          share={!athlete ? 0 : share >= 1 ? 1 : (place + edge) / long} duration={r.time.walk} />
      </Svg>
      {athlete && (
        <Animated.View style={[s.athlete, { top: ground - figure * r.calm.feet }, walking]}><Strider size={figure} gait="stroll" drive={drive} /></Animated.View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  scene: { overflow: 'hidden' },
  sun: { position: 'absolute', borderRadius: p.radius.pill },
  under: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: p.theme.paper },
  athlete: { position: 'absolute', left: 0 },
});
