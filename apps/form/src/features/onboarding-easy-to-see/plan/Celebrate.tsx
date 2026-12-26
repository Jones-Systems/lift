// The finish: rounds of colour open one after another behind the figure, who stands tall and opens both arms, and the
// things for the next workout settle beside them. Held still, the same picture is simply there.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { Thing, type ThingName } from '../art/Thing';
import { BigFigure } from '../figure/BigFigure';
import { useLook } from '../look';
import type { ClipId } from '../model';
import { focus, type PageTone } from '../tokens';
import { useSpot } from './bits';
import { ready as R } from './plantokens';

const TONES: readonly PageTone[] = ['peach', 'mint', 'sky', 'cream'];
const THINGS: readonly ThingName[] = ['shoes', 'bottle'];

export function Celebrate({ clip }: { clip: ClipId }) {
  const { width, small, c, light } = useLook();
  const spot = useSpot();
  const side = width * (small ? 0.86 : 1);
  const figure = side * R.cheer;
  const glow = light === 'evening' ? ['#8C4A3466', '#2F857366', '#345E7899', c.page.sun] : null;
  return (
    <View style={[s.all, { height: side }]} testID="ets-celebrate">
      {R.rounds.map((share, i) => <Round key={share} index={i} size={side * share} color={glow ? glow[i] : spot(TONES[i])} />)}
      {THINGS.map((name, i) => <Beside key={name} name={name} index={i} side={side} />)}
      <View style={{ marginTop: side * R.cheerDrop }}><BigFigure clip={clip} size={figure} celebrate /></View>
    </View>
  );
}

function Round({ index, size, color }: { index: number; size: number; color: string }) {
  const { still, c } = useLook();
  const open = useSharedValue(still ? 1 : 0.05);
  useEffect(() => {
    open.value = still ? 1 : withDelay(index * R.irisStep, withTiming(1, { duration: R.irisMs, easing: Easing.bezier(0.22, 1, 0.36, 1) }));
  }, [index, open, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: open.value }] }));
  return <Reanimated.View style={[s.round, { width: size, height: size, borderRadius: size, marginLeft: -size / 2, marginTop: -size / 2, backgroundColor: color, borderColor: c.edge, borderWidth: c.edgeWidth }, motion]} />;
}

function Beside({ name, index, side }: { name: ThingName; index: number; side: number }) {
  const { still } = useLook();
  const size = side * R.settle;
  const [x, y] = R.land[index];
  const near = useSharedValue(still ? 1 : 0);
  useEffect(() => { near.value = still ? 1 : withDelay(R.settleWait + index * R.settleStep, withSpring(1, focus.spring)); }, [index, near, still]);
  const reachX = (side / 2 - size / 2) * x, reachY = (side / 2 - size / 2) * y;
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: reachX * (0.82 + 0.18 * near.value) }, { translateY: reachY }, { scale: R.settleFrom + (1 - R.settleFrom) * near.value }],
  }));
  return <Reanimated.View pointerEvents="none" aria-hidden style={[s.round, { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }, motion]}><Thing name={name} size={size} /></Reanimated.View>;
}

const s = StyleSheet.create({
  all: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center', width: '100%' },
  round: { position: 'absolute', left: R.middle, top: R.middle },
});
