import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Ask } from '../ask/Ask';
import type { Live, PlannedWorkout } from '../contract';
import { movementById } from '../data/movements';
import type { Topic } from '../data/notes';
import { Round } from '../paper/controls';
import { glide, native, Roll, Tap } from '../paper/motion';
import { useCalm, useSkin, Words } from '../theme';
import { h } from './home.tokens';
import { n } from './session.tokens';

/** One number of a set, with less and more. */
export function Tune({ label, value, less, more, count, ask }: { label: string; value: string; count: number; less?: () => void; more(): void; /** A "?" beside the number. */ ask?: Topic }) {
  const skin = useSkin();
  return <View style={[h.tuneOne, { backgroundColor: skin.surface }]}>
    <Words as="small" soft center>{label}</Words>
    <Roll value={count}><Words as="label" bold live>{value}</Words></Roll>
    {ask && <View style={h.tuneAsk}><Ask topic={ask} /></View>}
    <View style={h.tuneRow}><Round label={`Less, ${label.toLowerCase()}`} icon="minus" color={skin.quiet} onPress={less ?? (() => undefined)} disabled={!less} /><Round label={`More, ${label.toLowerCase()}`} icon="plus" color={skin.quiet} onPress={more} /></View>
  </View>;
}


function Step({ on, now }: { on: boolean; now: boolean }) {
  const skin = useSkin();
  const calm = useCalm();
  const fill = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { fill.setValue(on ? 1 : 0); return; }
    const move = Animated.timing(fill, { toValue: on ? 1 : 0, duration: 420, easing: glide, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [on, calm, fill]);
  return <View style={[n.step, { backgroundColor: now ? skin.idle : skin.line }]}>
    <Animated.View style={[n.stepFill, { backgroundColor: skin.sun, transform: [{ scaleX: fill }] }]} /></View>;
}
/** One long mark for each movement, made of a short step for every set. Press one to go to that movement. */
export function Steps({ plan, live, go }: { plan: PlannedWorkout; live: Live; go?(at: number): void }) {
  return <View style={n.steps}>{plan.moves.map((move, i) => {
    const done = live.done[move.key]?.length ?? 0;
    const marks = <View style={[n.group, go && n.groupTall]}>{move.sets.map((_, s) => <Step key={s} on={s < done} now={i === live.at} />)}</View>;
    return go ? <Tap key={move.key} label={`Go to ${movementById[move.id].name}, ${done} of ${move.sets.length} sets done`} state={{ selected: i === live.at }} onPress={() => go(i)} style={[n.share, { flexGrow: move.sets.length }]} lift={0.4}>{marks}</Tap>
      : <View key={move.key} style={[n.share, { flexGrow: move.sets.length }]}>{marks}</View>;
  })}</View>;
}

/** A soft light that widens and settles at the pace of an easy breath: four seconds each way. */
export function Breath({ onTurn }: { onTurn(inward: boolean): void }) {
  const skin = useSkin();
  const calm = useCalm();
  const air = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let live = true, way = true;
    onTurn(true);
    const go = () => {
      if (!live) return;
      Animated.timing(air, { toValue: way ? 1 : 0, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: native, isInteraction: false }).start(({ finished }) => {
        if (!finished || !live) return;
        way = !way;
        onTurn(way);
        go();
      });
    };
    if (!calm) go();
    return () => { live = false; air.stopAnimation(); };
  }, [air, calm]);
  return <Animated.View pointerEvents="none" style={[n.breath, { transform: [{ scale: air.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1.25] }) }] }]}>
    <Svg width="100%" height="100%"><Defs><RadialGradient id="breath" cx="50%" cy="50%" r="50%">
      <Stop offset="0" stopColor={skin.sun} stopOpacity={0.42} /><Stop offset="0.55" stopColor={skin.sun} stopOpacity={0.14} /><Stop offset="1" stopColor={skin.sun} stopOpacity={0} />
    </RadialGradient></Defs><Rect width="100%" height="100%" fill="url(#breath)" /></Svg>
  </Animated.View>;
}

/** Warm light rises through the whole screen once, when the last set is done. */
export function Rise() {
  const skin = useSkin();
  const calm = useCalm();
  const up = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (calm) return;
    const move = Animated.timing(up, { toValue: 1, duration: 1500, easing: glide, useNativeDriver: native, isInteraction: false });
    move.start();
    return () => move.stop();
  }, [calm, up]);
  return <Animated.View pointerEvents="none" style={[n.rise, { opacity: up.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }), transform: [{ scaleY: up.interpolate({ inputRange: [0, 1], outputRange: [0.15, 1] }) }] }]}>
    <Svg width="100%" height="100%"><Defs><RadialGradient id="rise" cx="50%" cy="100%" r="100%">
      <Stop offset="0" stopColor={skin.sun} stopOpacity={0.8} /><Stop offset="0.3" stopColor={skin.bar} stopOpacity={0.5} /><Stop offset="1" stopColor={skin.bar} stopOpacity={0} />
    </RadialGradient></Defs><Rect width="100%" height="100%" fill="url(#rise)" /></Svg>
  </Animated.View>;
}

/** Counts up to a number once. */
export function CountUp({ to, say }: { to: number; say(value: number): string }) {
  const calm = useCalm();
  const [now, set] = React.useState(calm ? to : 0);
  useEffect(() => {
    if (calm) { set(to); return; }
    const value = new Animated.Value(0);
    const watch = value.addListener(v => set(Math.round(v.value)));
    Animated.timing(value, { toValue: to, duration: 1300, easing: glide, useNativeDriver: false, isInteraction: false }).start(() => set(to));
    return () => { value.removeListener(watch); value.stopAnimation(); };
  }, [to, calm]);
  return <Words as="display" style={n.big}>{say(now)}</Words>;
}
