import React, { memo, useEffect, useId, useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Image as Picture, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { play } from '../shared/alive';
import { ease } from '../shared/alive.tokens';
import { boat, clouds, glints, gulls, hills, lamp, mist, opacity, pace, painting, scenes, sun, tint } from './bay.tokens';

const dawn = require('../../../assets/journeys/dawn.jpg');
const day = require('../../../assets/journeys/day.jpg');
const fill = StyleSheet.absoluteFill;
/** Anything below the horizon is behind the hills and the water. */
const sky = { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' } as const;
const nest = [0, 0] as const;
export const bayRatio = painting.width / painting.height;

/** The painted sailboat, drawn so it can move. It rocks about its hull. */
export function Sailboat({ width, wake, still, sail = tint.sail, jib = tint.jib }: {
  width: number; wake?: boolean; still?: boolean; sail?: string; jib?: string;
}) {
  const quiet = useReduceMotion();
  const height = width * boat.height / boat.width;
  return <Animated.View style={[{ width, height, transformOrigin: '50% 66%' },
    !still && play(scenes.rock, pace.rock, { quiet, loop: 'sway', ease: ease.swell })]}>
    <Svg width={width} height={height} viewBox={boat.box}>
      <Path d={boat.mainsail} fill={sail} />
      <Path d={boat.jib} fill={jib} />
      <Path d={boat.mast} fill={tint.mast} />
      <Path d={boat.hull} fill={tint.hull} />
      {wake && <Path d={boat.wake} fill={tint.glint} />}
    </Svg>
  </Animated.View>;
}

function Sun({ id, size, stops }: { id: string; size: number; stops: readonly (readonly [string, string])[] }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100">
    <Defs><LinearGradient id={id} x1="0" x2="0" y1="0" y2="1">
      {stops.map(([at, color]) => <Stop key={at} offset={at} stopColor={color} />)}
    </LinearGradient></Defs>
    <Circle cx={50} cy={50} r={50} fill={`url(#${id})`} />
  </Svg>;
}

export type Light = {
  /** 0 is first light; 1 is full day. A change is a slow climb, never a jump. */
  light?: number;
  /** Where the light was on the screen before this one. */
  from?: number;
  /** The sun comes up from behind the hills when the scene first appears. */
  sunrise?: boolean;
  /** Water, gulls, boat and lamp keep a small, slow life of their own. */
  alive?: boolean;
  /** Leave the painted boat out where another one is sailing. */
  moored?: boolean;
  /** Moves the gulls clear of words in the sky, in painting units. */
  flock?: readonly [number, number];
};
type Props = Light & { width: number };

export const Bay = memo(function Bay({ width, light = 0, from, sunrise, alive, moored = true, flock = nest }: Props) {
  const quiet = useReduceMotion();
  const id = 'bay' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const k = width / painting.width;
  const height = painting.height * k;
  const level = useSharedValue(quiet ? light : from ?? light);
  useEffect(() => {
    level.value = quiet ? light : withTiming(light, { duration: pace.day, easing: Easing.bezier(0.3, 0.1, 0.2, 1) });
  }, [level, light, quiet]);
  const climb = (sun.dawn - sun.day) * k;
  const voyage = (boat.day - boat.dawn) * k;
  const daylight = useAnimatedStyle(() => ({ opacity: level.value }));
  const climbing = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - level.value) * climb }] }), [climb]);
  const sailing = useAnimatedStyle(() => ({ transform: [{ translateX: level.value * voyage }] }), [voyage]);
  const rise = useMemo(() => ({ from: { transform: [{ translateY: sun.below * k }] }, to: { transform: [{ translateY: 0 }] } }), [k]);
  const size = sun.radius * 2 * k;
  const box = `0 0 ${painting.width} ${painting.height}`;
  const lit = alive && !quiet;
  const glow = lamp.radius * 2 * k;
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width, height }}>
    <Image accessible={false} source={dawn} style={{ width, height }} fadeDuration={0} />
    <Animated.View style={[fill, daylight]}><Image accessible={false} source={day} style={{ width, height }} fadeDuration={0} /></Animated.View>
    <View style={[sky, { height: sun.horizon * k }]}>
      <Animated.View style={[{ position: 'absolute', left: (sun.x - sun.radius) * k, top: (sun.day - sun.radius) * k, width: size, height: size },
        sunrise && play(rise, pace.sunrise, { quiet })]}>
        <Animated.View style={climbing}>
          <Sun id={id + 'a'} size={size} stops={sun.first} />
          <Animated.View style={[fill, daylight]}><Sun id={id + 'b'} size={size} stops={sun.full} /></Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
    <Svg width={width} height={height} viewBox={box} style={fill}>
      <Defs>
        <ClipPath id={id + 'h'}><Path d={hills} /></ClipPath>
        <LinearGradient id={id + 'c'} gradientUnits="userSpaceOnUse" x1={mist.from} x2={mist.to} y1={0} y2={0}>
          <Stop offset="0" stopColor={tint.cloud} stopOpacity={0} /><Stop offset="1" stopColor={tint.cloud} stopOpacity={opacity.cloud} />
        </LinearGradient>
      </Defs>
      <Path d={clouds} fill={`url(#${id}c)`} />
      <Picture href={dawn} x={0} y={0} width={painting.width} height={painting.height} clipPath={`url(#${id}h)`} />
    </Svg>
    {glints.map((path, i) => <Animated.View key={i} style={[fill, { opacity: opacity.glint / 2 },
      lit && play(scenes.shimmer, pace.shimmer, { loop: 'sway', ease: ease.swell, delay: -i * pace.shimmer })]}>
      <Svg width={width} height={height} viewBox={box}>
        <Path d={path} stroke={tint.glint} strokeWidth={3.2} strokeLinecap="round" />
      </Svg>
    </Animated.View>)}
    {lit && <Animated.View style={[{ position: 'absolute', left: lamp.x * k - glow / 2, top: lamp.y * k - glow / 2 },
      play(scenes.glow, pace.glow, { loop: 'sway', ease: ease.swell })]}>
      <Svg width={glow} height={glow} viewBox="0 0 100 100">
        <Defs><RadialGradient id={id + 'l'}>
          <Stop offset="0" stopColor={lamp.core} stopOpacity={0.95} /><Stop offset="1" stopColor={lamp.core} stopOpacity={0} />
        </RadialGradient></Defs>
        <Circle cx={50} cy={50} r={50} fill={`url(#${id}l)`} />
      </Svg>
    </Animated.View>}
    <Animated.View style={[fill, lit && play(scenes.glide, pace.glide, { loop: 'sway', ease: ease.swell })]}>
      {gulls.map((gull, i) => <Animated.View key={i} style={[{ position: 'absolute', left: (gull.x + flock[0]) * k, top: (gull.y + flock[1]) * k },
        lit && play(scenes.flap, pace.flap, { loop: 'sway', ease: ease.swell, delay: -i * 260 })]}>
        <Svg width={gull.width * k} height={gull.height * k} viewBox={`0 0 ${gull.width} ${gull.height}`}><Path d={gull.path} fill={tint.gull} /></Svg>
      </Animated.View>)}
    </Animated.View>
    {moored && <Animated.View style={[{ position: 'absolute', left: boat.dawn * k, top: boat.top * k }, sailing]}>
      <Animated.View style={sunrise && play(scenes.sailIn, pace.sailIn, { quiet })}>
        <Sailboat width={boat.width * k} wake still={!alive} />
      </Animated.View>
    </Animated.View>}
  </View>;
});
