import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { figureCanCelebrate, PaperFigure } from '../../../../features/shared/illustration';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { SnackIdea } from '../model';
import { hop, settle } from '../motion';
import { d, light, theme } from '../ui';

const g = d.snack;
const rays = Array.from({ length: 9 }, (_, i) => i);

/**
 * A short break as one sunrise. `share` is how much of the time has passed: the sun climbs from behind
 * the hill, its rays open one by one, and the sky clears. It holds still whenever `running` is false.
 */
export function SnackSky({ idea, share, left, running, showing, done, top, foot }: {
  idea: SnackIdea; share: number; left: number;
  running: boolean; /** Moves the figure before the clock starts. */ showing: boolean; done: boolean;
  top: ReactNode; foot: ReactNode;
}) {
  const reduced = useReduceMotion();
  const [stage, setStage] = useState({ y: 0, width: 0, height: 0 });
  const figure = Math.min(stage.width * g.figure, stage.height);
  const sun = Math.min(stage.width * g.sun, figure * 1.2, (stage.height - figure * 0.34) * 1.2);
  // The hill's crest sits behind her knees, and the sun's middle ends level with her shoulders.
  const crest = stage.y + stage.height - figure * 0.34;
  const p = useSharedValue(share);
  const bounce = useSharedValue(0);
  // The clock is the truth. Each start sets off from it, so a pause or a trip to another app never drifts.
  useEffect(() => {
    if (done) p.value = reduced ? 1 : withSpring(1, settle);
    else {
      p.value = share;
      if (running && !reduced) p.value = withTiming(1, { duration: left * 1000, easing: Easing.linear });
    }
    return () => cancelAnimation(p);
    // `share` and `left` move every second. Only a start, a stop or a reduced-motion step may restart the climb.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, done, reduced, reduced ? share : 0, idea, p]);
  const quarter = Math.floor(share * 4);
  useEffect(() => {
    if (reduced || (!quarter && !done)) return;
    bounce.value = withSequence(withTiming(1, { duration: 160, easing: Easing.out(Easing.quad) }), withSpring(0, hop));
    return () => cancelAnimation(bounce);
  }, [quarter, done, reduced, bounce]);

  const rise = useAnimatedStyle(() => ({
    transform: [{ translateY: crest - sun * 0.78 + (1 - p.value) * sun * 0.52 - bounce.value * d.gap.lg }, { scale: 1 + bounce.value * 0.06 }],
  }));
  const early = useAnimatedStyle(() => ({ opacity: 1 - p.value }));
  return (
    <View style={s.sky}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        <Sky id="dawn-snack-day" top={light.sky} low={light.glow} />
        <Animated.View style={[StyleSheet.absoluteFill, early]}><Sky id="dawn-snack-early" top={light.cream} low={light.blush} /></Animated.View>
        {!!stage.width && (
          <>
            {figure >= g.least && (
              <Animated.View style={[s.sun, { left: (stage.width - sun) / 2, width: sun, height: sun }, rise]}>
                {rays.map(i => <Ray key={i} index={i} p={p} />)}
                <Svg width="100%" height="100%" viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
                  <Defs>
                    <RadialGradient id="dawn-snack-sun" cx="40%" cy="30%" r="75%">
                      <Stop offset="0" stopColor={light.glow} /><Stop offset="0.5" stopColor={light.sun} /><Stop offset="1" stopColor={light.goldDeep} />
                    </RadialGradient>
                  </Defs>
                  <Circle cx={100} cy={100} r={64} fill={light.rim} />
                  <Circle cx={100} cy={100} r={59} fill="url(#dawn-snack-sun)" />
                  <Path d="M41 103Q104 116 156 82C166 119 142 156 104 159C67 160 42 135 41 103Z" fill={light.sunDeep} opacity={0.7} />
                </Svg>
              </Animated.View>
            )}
            <View style={[s.ground, { top: crest - d.gap.xxl }]}>
              <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                <Path d="M0 17Q22 2 48 6T100 13V100H0Z" fill={light.water} />
                <Path d="M0 27Q30 12 56 16T100 24V100H0Z" fill={light.leaf} />
              </Svg>
            </View>
          </>
        )}
      </View>
      {top}
      <View style={s.stage} onLayout={event => setStage(event.nativeEvent.layout)}>
        {figure >= g.least && (
          <PaperFigure movement={idea.movement} size={figure} decorative
            state={done && figureCanCelebrate(idea.movement) ? 'celebrate' : running || showing ? 'demo' : 'still'} />
        )}
      </View>
      {foot}
    </View>
  );
}

function Sky({ id, top, low }: { id: string; top: string; low: string }) {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={theme.paper} /><Stop offset="0.3" stopColor={top} /><Stop offset="0.85" stopColor={low} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

function Ray({ index, p }: { index: number; p: SharedValue<number> }) {
  const motion = useAnimatedStyle(() => {
    const open = Math.min(1, Math.max(0, (p.value * rays.length - index) * 1.6));
    return { transform: [{ rotate: `${index * 30 - 120}deg` }, { scale: 0.62 + open * 0.38 }] };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, motion]}>
      <Svg width="100%" height="100%" viewBox="0 0 200 200">
        <Path d="M92 42L87 4Q98 -1 113 3L108 42Z" fill={index % 2 ? light.gold : light.ember} />
        <Path d="M100 42L98 1Q106 0 113 3L108 42Z" fill={index % 2 ? light.goldDeep : light.emberDeep} />
      </Svg>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  sky: { flex: 1, minHeight: 0, overflow: 'hidden' },
  sun: { position: 'absolute', top: 0 },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  stage: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'flex-end' },
});
