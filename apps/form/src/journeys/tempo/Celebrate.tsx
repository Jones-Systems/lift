import React, { useEffect, type ReactNode } from 'react';
import { Image, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Move } from '../port';
import { portraits } from '../portraits';
import { r, show, still } from './receipt.tokens';
import { color, spring } from './tokens';
import { Slashes, T, useLayout } from './ui';

/** What was done, one entry per exercise with at least one set. */
export type Done = { move: Move; sets: number };

/** A slanted mark that leaves the band once, as it rises, and stays where it stops. */
function Rising({ index, out, room, wide }: { index: number; out: SharedValue<number>; room: number; wide: number }) {
  const { x, y, tall, tint } = still[index];
  const rising = useAnimatedStyle(() => ({ opacity: Math.min(1, out.value * 2),
    transform: [{ translateX: x * wide }, { translateY: y * room * out.value }, { scale: 0.6 + out.value * 0.4 }, { skewX: '-18deg' }] }));
  return <Animated.View style={[r.rising, { width: tall * 0.42, height: tall, backgroundColor: tint }, rising]} />;
}

/** One exercise, set down on the band with a tick for every set. From then on it moves only as the band does. */
function Weight({ done, more, index, x, share, size, room, sag }: {
  done?: Done; more?: number; index: number; x: number; share: number; size: number; room: number; sag: SharedValue<number>;
}) {
  const quiet = useReduceMotion();
  const down = useSharedValue(quiet ? 1 : 0);
  // It starts with its ticks at the top of the scene, never above it.
  const lift = Math.max(0, room - size - show.thick / 2 - show.tickRoom);
  useEffect(() => {
    down.value = quiet ? 1 : withDelay(index * show.apart, withTiming(1, { duration: show.lower, easing: Easing.inOut(Easing.quad) }));
  }, [down, index, quiet]);
  const lowered = useAnimatedStyle(() => ({ opacity: Math.min(1, down.value * 3), transform: [{ translateY: (down.value - 1) * lift + sag.value * share }] }));
  const { movement } = done?.move ?? {};
  return <Animated.View style={[r.weight, { left: x - size / 2, width: size, height: room - show.thick / 2 }, lowered]}>
    {done && <View style={r.ticks}>{Array.from({ length: Math.min(6, done.sets) }, (_, i) => <View key={i} style={r.tick} />)}</View>}
    <View style={[r.plate, { width: size, height: size }, !done && r.more]}>
      {movement ? <Image accessible={false} source={portraits[movement]} resizeMode="contain" style={{ width: size * show.portrait, height: size * show.portrait }} />
        : done ? <Slashes size={size / 3} /> : <T kind="label" style={r.white}>{'+' + more}</T>}
    </View>
  </Animated.View>;
}

const Line = Animated.createAnimatedComponent(Path);
/**
 * The celebration. A band across the whole screen takes the weight of everything that was done:
 * it gives once under the load, then carries it back up.
 */
export function Celebrate({ done, low }: { done: Done[];
  /** Uses less height on a short screen, so the total stays in the first view. */
  low?: boolean }) {
  const quiet = useReduceMotion();
  const { width } = useLayout();
  const room = low ? show.lowRoom : show.room;
  const sag = useSharedValue<number>(quiet ? show.rest : 0), out = useSharedValue(quiet ? 1 : 0);
  const shown = done.length > show.most ? done.slice(0, show.most - 1) : done, more = done.length - shown.length;
  const marks = shown.length + (more ? 1 : 0);
  const size = Math.max(show.smallest, Math.min(show.mark, (width - 44 - show.between * (marks - 1)) / Math.max(1, marks)));
  const middle = width / 2, across = (i: number) => middle + (i - (marks - 1) / 2) * (size + show.between);
  // The band is a parabola, so a weight knows how far it hangs from its place alone.
  const share = (x: number) => 1 - ((x - middle) / (middle + show.over)) ** 2;
  useEffect(() => {
    if (quiet) { sag.value = show.rest; out.value = 1; return; }
    sag.value = withSequence(withTiming(show.dip, { duration: show.sink, easing: Easing.inOut(Easing.quad) }),
      withTiming(show.rest, { duration: show.rise, easing: Easing.inOut(Easing.cubic) }));
    out.value = withDelay(show.sink, withTiming(1, { duration: show.rise, easing: Easing.out(Easing.cubic) }));
  }, [out, quiet, sag]);
  const line = (pull: number) => {
    'worklet';
    return `M${-show.over} ${room}Q${middle} ${room + pull * 2} ${width + show.over} ${room}`;
  };
  const drawn = useAnimatedProps(() => ({ d: line(sag.value) }), [middle, room, width]);
  return <View style={[r.scene, { height: room + show.below }]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
    <View style={[r.sky, { top: room }]}>{still.map((_, i) => <Rising key={i} index={i} out={out} room={room} wide={width / 390} />)}</View>
    <Svg style={r.cover} width={width} height={room + show.below} fill="none">
      <Line animatedProps={drawn} d={line(quiet ? show.rest : 0)} stroke={color.done} strokeWidth={show.thick} strokeLinecap="round" />
    </Svg>
    {shown.map((item, i) => <Weight key={item.move.key} done={item} index={i} x={across(i)} share={share(across(i))} size={size} room={room} sag={sag} />)}
    {more > 0 && <Weight more={more} index={marks - 1} x={across(marks - 1)} share={share(across(marks - 1))} size={size} room={room} sag={sag} />}
  </View>;
}

/** A record on a slanted ribbon that is pulled open from its middle. */
export function CelebrateRibbon({ index, label, children }: { index: number; label?: string; children: ReactNode }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0.9);
  useEffect(() => { at.value = quiet ? 1 : withDelay(show.ribbon + index * show.ribbonStep, withSpring(1, spring.settle)); }, [at, index, quiet]);
  const open = useAnimatedStyle(() => ({ transform: [{ skewX: '-9deg' }, { scaleX: at.value }] }));
  return <View style={r.ribbon} accessible accessibilityLabel={label}>
    <Animated.View style={[r.ribbonBack, open]} />
    <View style={r.ribbonText}>{children}</View>
  </View>;
}
