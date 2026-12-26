import { useEffect, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Plan } from '../../../contract';
import { Equipment, Mat } from '../../Studio';
import { settle } from '../motion';
import { d, light, theme } from '../ui';
import { SetSun, sunHeight } from './SetSun';

/**
 * The sun waits half under the water until the workout starts. `lift` brings it up: 0 waits, 1 is risen.
 * The mat is out, and the dumbbells only when this workout asks for them.
 */
export function WaitingSun({ plan, height, lift, sunRef, lit }: { plan: Plan; height: number; lift: SharedValue<number>; sunRef: Ref<View>; lit: boolean }) {
  const reduced = useReduceMotion();
  const come = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    come.value = reduced ? 1 : withSpring(1, settle);
    return () => cancelAnimation(come);
  }, [come, reduced]);
  const shore = height * 0.7;
  // A risen sun is drawn smaller, so all of its rays clear the top of the picture.
  const size = height * (lit ? 1.24 : 1.5), travel = shore * (lit ? 0.14 : 0.34);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - come.value) * shore * 0.5 - lift.value * travel }] }));
  const glints = useAnimatedStyle(() => ({ transform: [{ scaleX: 0.6 + come.value * 0.4 + lift.value * 0.5 }, { scaleY: 0.7 + come.value * 0.3 }] }));
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.scene, { height }]}>
      <View style={[s.sky, { height: shore }]}>
        <Animated.View style={[s.sun, { top: shore - sunHeight(size) + d.gap.md }, sun]}>
          <View ref={sunRef} collapsable={false}><SetSun plan={plan} width={size} out={0.5} lift={lift} held={lit ? 'all' : undefined} /></View>
        </Animated.View>
      </View>
      <Svg style={s.sea} width="100%" height={height * 0.42} viewBox="0 0 390 88" preserveAspectRatio="none">
        <Path fill={light.blush} d="M0 6Q30 -6 74 8Q104 18 130 14V30H0ZM390 4Q352 -8 312 8Q286 18 262 14V30H390Z" />
        <Path fill={light.water} d="M0 14Q100 8 196 13Q300 18 390 12V88H0Z" />
        <Path fill={light.mist} d="M0 34Q120 26 224 35Q320 42 390 32V88H0Z" />
      </Svg>
      <Animated.View style={[s.glints, { top: shore, height: height * 0.16 }, glints]}>
        <Svg width="100%" height="100%" viewBox="0 0 160 32" preserveAspectRatio="none">
          <Ellipse cx={80} cy={5} rx={52} ry={3} fill={light.sun} />
          <Ellipse cx={74} cy={13} rx={36} ry={2.6} fill={light.gold} />
          <Ellipse cx={86} cy={21} rx={24} ry={2.2} fill={light.sun} />
        </Svg>
      </Animated.View>
      <Svg style={s.sea} width="100%" height={height * 0.36} viewBox="0 212 400 100" preserveAspectRatio="xMidYMax meet">
        <Ellipse cx={200} cy={290} rx={196} ry={21} fill={light.dusk} />
        <G transform="translate(30 40) scale(.85)"><Mat /></G>
        {plan.moves.some(move => move.weighted && (move.targets ?? [move]).some(set => set.kg > 0)) && <G transform="translate(-6 28)"><Equipment /></G>}
      </Svg>
      <Svg style={s.sea} width="100%" height={d.gap.xl} viewBox="0 0 390 20" preserveAspectRatio="none">
        <Path fill={theme.paper} d="M0 8Q92 -4 196 9Q300 22 390 6V20H0Z" />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  scene: { overflow: 'hidden' },
  sky: { overflow: 'hidden' },
  sun: { position: 'absolute', alignSelf: 'center' },
  sea: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  glints: { position: 'absolute', alignSelf: 'center', width: d.plan.hero * 0.72 },
});
