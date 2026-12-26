// The finish: rounds of colour open one after another behind the cheering figure, and the everyday things from the
// earlier pages hop out of the middle. Held still, the same picture is simply there.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Thing, type ThingName } from '../art/Thing';
import { BigFigure } from '../figure/BigFigure';
import { useLook } from '../look';
import type { ClipId } from '../model';
import { focus, type PageTone } from '../tokens';
import { ready as R } from './plantokens';

const TONES: readonly PageTone[] = ['peach', 'mint', 'sky', 'cream'];
const THINGS: readonly ThingName[] = ['lemon', 'sun', 'mug', 'kite', 'shoes', 'bottle'];

export function Celebrate({ clip }: { clip: ClipId }) {
  const { width, small, c, light } = useLook();
  const side = width * (small ? 0.86 : 1);
  const figure = side * R.cheer;
  const glow = light === 'evening' ? ['#8C4A3466', '#2F857366', '#345E7899', c.page.sun] : null;
  return (
    <View style={[s.all, { height: side }]} testID="ets-celebrate">
      {R.rounds.map((share, i) => <Round key={share} index={i} size={side * share} color={glow ? glow[i] : c.page[TONES[i]]} />)}
      {THINGS.map((name, i) => <Hopper key={name} name={name} index={i} side={side} />)}
      <View style={{ marginTop: side * R.cheerDrop }}><BigFigure clip={clip} size={figure} celebrate /></View>
    </View>
  );
}

function Round({ index, size, color }: { index: number; size: number; color: string }) {
  const { still, c } = useLook();
  const open = useSharedValue(still ? 1 : 0.05);
  useEffect(() => {
    open.value = still ? 1 : withDelay(index * R.irisStep, withTiming(1, { duration: R.irisMs, easing: Easing.bezier(0.3, 1.3, 0.4, 1) }));
  }, [index, open, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: open.value }] }));
  return <Reanimated.View style={[s.round, { width: size, height: size, borderRadius: size, marginLeft: -size / 2, marginTop: -size / 2, backgroundColor: color, borderColor: c.edge, borderWidth: c.edgeWidth }, motion]} />;
}

function Hopper({ name, index, side }: { name: ThingName; index: number; side: number }) {
  const { still, zoom } = useLook();
  const size = Math.min(side * 0.21, R.hopThing * Math.min(1.25, zoom));
  const [x, y] = R.land[index];
  const out = useSharedValue(still ? 1 : 0);
  const hop = useSharedValue(0);
  useEffect(() => {
    if (still) { out.value = 1; hop.value = 0; return; }
    const wait = 180 + index * R.hopStep;
    out.value = withDelay(wait, withSpring(1, focus.hop));
    hop.value = withDelay(wait + 620, withRepeat(withSequence(withTiming(-R.hopHeight, { duration: R.hopMs, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: R.hopMs, easing: Easing.in(Easing.quad) }), withTiming(0, { duration: 420 })), 3, false));
  }, [hop, index, out, still]);
  const reachX = (side / 2 - size / 2) * x, reachY = (side / 2 - size / 2) * y;
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: reachX * out.value }, { translateY: reachY * out.value + hop.value }, { scale: 0.4 + 0.6 * out.value }, { rotate: `${(1 - out.value) * -40}deg` }],
  }));
  return <Reanimated.View pointerEvents="none" aria-hidden style={[s.round, { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }, motion]}><Thing name={name} size={size} /></Reanimated.View>;
}

const s = StyleSheet.create({
  all: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center', width: '100%' },
  round: { position: 'absolute', left: R.middle, top: R.middle },
});
