import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { settle } from '../motion';
import { Button, d, light, Txt } from '../ui';

const rays = [-66, -33, 0, 33, 66];

/** Before the first workout: the sun waits, just showing, for someone to begin. */
export function Waiting({ start, title, words }: { start(): void; title: string; words: string }) {
  const reduced = useReduceMotion();
  const { width } = useWindowDimensions();
  const tall = Math.min(d.progress.waiting, width * 0.62);
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withDelay(160, withSpring(1, settle));
    return () => cancelAnimation(up);
  }, [reduced, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 56 }] }));
  return (
    <View style={s.wrap}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: tall }}>
        <View style={[s.sky, { height: tall * 0.72 }]}>
          <Animated.View style={[StyleSheet.absoluteFill, motion]}>
            <Svg width="100%" height="100%" viewBox="0 0 390 170">
              <Circle cx={195} cy={190} r={168} fill={light.halo} /><Circle cx={195} cy={190} r={136} fill={light.glow} />
              {rays.map(turn => (
                <G key={turn} transform={`translate(195 196) rotate(${turn})`}>
                  <Path d="M-7 -96L-13 -136Q-10 -141 13 -140L7 -96Z" fill={light.unlit} stroke={light.unlitEdge} strokeWidth={1.6} strokeDasharray="5 5" />
                </G>
              ))}
              <Circle cx={195} cy={196} r={90} fill={light.rim} /><Circle cx={195} cy={196} r={82} fill={light.sun} />
              <Path d="M113 192Q210 204 268 152Q280 176 276 204H114Z" fill={light.sunDeep} />
            </Svg>
          </Animated.View>
        </View>
        <View style={s.sea}>
          <Svg width="100%" height="100%" viewBox="0 0 390 66" preserveAspectRatio="none">
            <Path d="M0 4Q90 -2 190 3T390 2V66H0Z" fill={light.water} /><Path d="M0 26Q120 18 230 27T390 24V66H0Z" fill={light.mist} />
            <Path d="M150 12H240M170 20H220M184 30H206" stroke={light.sunDeep} strokeWidth={3} strokeLinecap="round" />
            <Ellipse cx={62} cy={44} rx={30} ry={1.6} fill={light.rim} /><Ellipse cx={318} cy={38} rx={36} ry={1.6} fill={light.rim} />
          </Svg>
        </View>
      </View>
      <View style={s.words}>
        <Txt role="big" header center>{title}</Txt>
        <Txt role="lead" center tone="muted">{words}</Txt>
        <Button label="Start workout" onPress={start} style={s.button} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center' },
  sky: { overflow: 'hidden' },
  sea: { flexGrow: 1, marginTop: -d.gap.xs },
  words: { alignItems: 'center', paddingHorizontal: d.gap.xxl, paddingVertical: d.gap.lg, gap: d.gap.md },
  button: { alignSelf: 'stretch', marginTop: d.gap.sm },
});
