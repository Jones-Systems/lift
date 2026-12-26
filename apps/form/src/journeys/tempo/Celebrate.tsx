import React, { useEffect, type ReactNode } from 'react';
import { Image, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Move } from '../port';
import { portraits } from '../portraits';
import { r, ringing, show, still, tints } from './receipt.tokens';
import { color, spring } from './tokens';
import { Slashes, T, useLayout } from './ui';

/** What was done, one entry per exercise with at least one set. */
export type Done = { move: Move; sets: number };

/** A slanted mark thrown by the band. It arcs up, turns over and is gone. */
function Spark({ index, at }: { index: number; at: SharedValue<number> }) {
  const side = index % 2 ? 1 : -1, swing = ((index * 47) % 100) / 100;
  const far = side * (20 + swing * 176), up = 190 + ((index * 29) % 100) * 1.7, tall = 13 + (index % 4) * 5;
  const flying = useAnimatedStyle(() => {
    const t = at.value;
    return {
      opacity: interpolate(t, [0, 0.03, 0.72, 1], [0, 1, 1, 0]),
      transform: [{ translateX: far * t * (2 - t) }, { translateY: -up * t * 2.1 + show.gravity * t * t }, { rotate: `${side * t * 300}deg` }, { skewX: '-18deg' }],
    };
  });
  return <Animated.View style={[r.spark, { width: tall * 0.42, height: tall, backgroundColor: tints[index % tints.length] }, flying]} />;
}
/** A mark that is let go with the others and stays where it settles. */
function Resting({ index, out, wide }: { index: number; out: SharedValue<number>; wide: number }) {
  const { x, y, tall } = still[index];
  const settling = useAnimatedStyle(() => ({ transform: [{ translateX: x * wide * out.value }, { translateY: y * out.value }, { scale: Math.min(1.2, out.value) }, { skewX: '-18deg' }] }));
  return <Animated.View style={[r.spark, { width: tall * 0.42, height: tall, backgroundColor: tints[index % tints.length] }, settling]} />;
}

/** One exercise: thrown up when the band is let go, caught again, and left sitting on it with a tick for every set. */
function Landing({ done, more, index, x, share, size, room, sag }: {
  done?: Done; more?: number; index: number; x: number; share: number; size: number; room: number; sag: SharedValue<number>;
}) {
  const quiet = useReduceMotion();
  const hop = useSharedValue(0);
  useEffect(() => {
    if (quiet) { hop.value = 0; return; }
    hop.value = withDelay(show.hold + index * show.apart, withSequence(
      withTiming(-show.high - (index % 3) * show.higher, { duration: show.up, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: show.down, easing: Easing.in(Easing.quad) }),
      withTiming(-16, { duration: 90, easing: Easing.out(Easing.quad) }), withSpring(0, spring.snap)));
  }, [hop, index, quiet]);
  const lean = index % 2 ? 0.1 : -0.1;
  const flying = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value + sag.value * share }, { rotate: `${hop.value * lean}deg` }] }));
  const { movement } = done?.move ?? {};
  return <Animated.View style={[r.landed, { left: x - size / 2, width: size, height: room - show.thick / 2, justifyContent: 'flex-end' }, flying]}>
    {done && <View style={r.ticks}>{Array.from({ length: Math.min(6, done.sets) }, (_, i) => <View key={i} style={r.tick} />)}</View>}
    <View style={[r.plate, { width: size, height: size }, !done && r.more]}>
      {movement ? <Image accessible={false} source={portraits[movement]} resizeMode="contain" style={{ width: size * show.portrait, height: size * show.portrait }} />
        : done ? <Slashes size={size / 3} /> : <T kind="label" style={r.white}>{'+' + more}</T>}
    </View>
  </Animated.View>;
}

const Line = Animated.createAnimatedComponent(Path);
/**
 * The celebration. A band across the whole screen is held down, let go and rings;
 * everything that was done flies up off it and lands back on it.
 */
export function Celebrate({ done, low }: { done: Done[];
  /** Uses less height on a short screen, so the total stays in the first view. */
  low?: boolean }) {
  const quiet = useReduceMotion();
  const { width } = useLayout();
  const room = low ? show.lowRoom : show.room;
  const sag = useSharedValue<number>(quiet ? show.rest : show.pulled), flight = useSharedValue(1), out = useSharedValue(quiet ? 1 : 0);
  const shown = done.length > show.most ? done.slice(0, show.most - 1) : done, more = done.length - shown.length;
  const marks = shown.length + (more ? 1 : 0);
  const size = Math.max(show.smallest, Math.min(show.mark, (width - 44 - show.between * (marks - 1)) / Math.max(1, marks)));
  const middle = width / 2, across = (i: number) => middle + (i - (marks - 1) / 2) * (size + show.between);
  // The band is a parabola, so a mark knows how far it hangs from its place alone.
  const share = (x: number) => 1 - ((x - middle) / middle) ** 2;
  useEffect(() => {
    if (quiet) { sag.value = show.rest; out.value = 1; flight.value = 1; return; }
    const caught = show.up + show.down;
    sag.value = withDelay(show.hold, withSpring(0, ringing));
    const catching = setTimeout(() => { sag.value = withSequence(withTiming(show.dip, { duration: 90 + marks * show.apart }), withSpring(show.rest, { ...ringing, damping: 12 })); }, show.hold + caught);
    out.value = withDelay(show.hold, withSpring(1, spring.stretch));
    flight.value = 0;
    flight.value = withDelay(show.hold, withTiming(1, { duration: show.flight, easing: Easing.out(Easing.quad) }));
    return () => clearTimeout(catching);
  }, [flight, marks, out, quiet, sag]);
  const line = (pull: number) => {
    'worklet';
    return `M-20 ${room}Q${middle} ${room + pull * 2} ${width + 20} ${room}`;
  };
  const drawn = useAnimatedProps(() => ({ d: line(sag.value) }), [middle, room, width]);
  return <View style={[r.scene, { height: room + show.below }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
    <View style={[r.sky, { top: room }]}>{still.map((_, i) => <Resting key={i} index={i} out={out} wide={width / 390} />)}</View>
    <Svg style={r.cover} width={width} height={room + show.pulled * 2} fill="none">
      <Line animatedProps={drawn} d={line(quiet ? show.rest : show.pulled)} stroke={color.done} strokeWidth={show.thick} strokeLinecap="round" />
    </Svg>
    {shown.map((item, i) => <Landing key={item.move.key} done={item} index={i} x={across(i)} share={share(across(i))} size={size} room={room} sag={sag} />)}
    {more > 0 && <Landing more={more} index={marks - 1} x={across(marks - 1)} share={share(across(marks - 1))} size={size} room={room} sag={sag} />}
    {!quiet && <View style={[r.sky, { top: room }]}>{Array.from({ length: show.sparks }, (_, i) => <Spark key={i} index={i} at={flight} />)}</View>}
  </View>;
}

/** A record on a slanted ribbon that is pulled open from its middle. */
export function CelebrateRibbon({ index, label, children }: { index: number; label?: string; children: ReactNode }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0.86);
  useEffect(() => { at.value = quiet ? 1 : withDelay(show.ribbon + index * show.ribbonStep, withSpring(1, spring.snap)); }, [at, index, quiet]);
  const open = useAnimatedStyle(() => ({ transform: [{ skewX: `${-9 - (1 - at.value) * 60}deg` }, { scaleX: at.value }] }));
  return <View style={r.ribbon} accessible accessibilityLabel={label}>
    <Animated.View style={[r.ribbonBack, open]} />
    <View style={r.ribbonText}>{children}</View>
  </View>;
}
