// The finish: the three stretches of the count close into one ring, and the figure stands tall inside it with a hand on
// the hip. It settles within half a second and stays. Held still, the same picture is simply there.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { BigFigure } from '../figure/BigFigure';
import { useLook } from '../look';
import type { ClipId } from '../model';
import { useSpot } from './bits';
import { ready as R } from './plantokens';

const Closing = Reanimated.createAnimatedComponent(Path);
const TURN = Math.PI * 2;

/** The ring as `parts` stretches with a gap between them; with no gap left it is whole. */
function ringOf(middle: number, r: number, parts: number, gap: number): string {
  'worklet';
  let d = '';
  for (let i = 0; i < parts; i += 1) {
    const from = (i / parts) * TURN + gap, to = ((i + 1) / parts) * TURN - gap;
    d += `M${middle + r * Math.sin(from)} ${middle - r * Math.cos(from)}A${r} ${r} 0 0 1 ${middle + r * Math.sin(to)} ${middle - r * Math.cos(to)}`;
  }
  return d;
}

export function Celebrate({ clip, parts }: { clip: ClipId; parts: number }) {
  const { width, height, small, c, light, still } = useLook();
  const spot = useSpot();
  const side = Math.min(width * R.finish, height * (small ? R.finishShort : R.finishTall));
  const middle = side / 2, r = middle - R.countRing;
  const gap = useSharedValue<number>(still ? 0 : R.countGap);
  useEffect(() => { gap.value = still ? 0 : withTiming(0, { duration: R.finishMs, easing: Easing.out(Easing.cubic) }); }, [gap, still]);
  const ring = useAnimatedProps(() => ({ d: ringOf(middle, r, parts, gap.value) }));
  return (
    <View style={[s.all, { width: side, height: side }]} testID="ets-celebrate">
      <Svg width={side} height={side} viewBox={`0 0 ${side} ${side}`} style={s.under}>
        <Circle cx={middle} cy={middle} r={r - R.countRing} fill={light === 'evening' ? c.page.sun : spot('mint')} />
        <Closing animatedProps={ring} d={ringOf(middle, r, parts, still ? 0 : R.countGap)} stroke={c.action} strokeWidth={R.countRing} strokeLinecap="round" fill="none" />
      </Svg>
      <BigFigure clip={clip} size={side * R.finishFigure} celebrate />
    </View>
  );
}

const s = StyleSheet.create({
  under: { position: 'absolute' },
  all: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
