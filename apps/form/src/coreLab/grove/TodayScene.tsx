import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import { figureCycleMs, PaperFigure, type FigureMovement } from '../../features/shared/illustration';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Tree } from './Tree';
import { MeadowEdge, Sky, Swifts, Valley } from './Vista';

type Props = {
  height: number; reduced: boolean; count: number; total: number;
  /** Today's exercise. Without it the tree has the meadow to itself. */ movement?: FigureMovement;
  /** Plays the arrival once: the tree grows to its size, the birds come in and the figure does one repeat. */ greeting: boolean;
};

/** Today's meadow. The tree is as large as the week, or as the open workout. */
export const TodayScene = memo(function TodayScene({ height, reduced, count, total, movement, greeting }: Props) {
  const calm = useReduceMotion() || reduced;
  // Decided as the page opens, so a change of the page never cuts the arrival short.
  const [alive] = useState(greeting && !calm);
  const size = useSharedValue(alive ? 0.45 : 1);
  const flight = useSharedValue(alive ? 1 : 0);
  const repeat = useSharedValue(0);
  useEffect(() => {
    if (!alive) return undefined;
    size.value = withDelay(80, withSpring(1, { stiffness: 70, damping: 11, mass: 1 }));
    flight.value = withTiming(0, { duration: 1500, easing: Easing.out(Easing.cubic) });
    if (movement) repeat.value = withDelay(420, withTiming(1, { duration: figureCycleMs(movement), easing: Easing.linear }));
    return () => { cancelAnimation(size); cancelAnimation(flight); cancelAnimation(repeat); };
    // The figure greets with the exercise it had when the page opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alive, flight, repeat, size]);
  const growing = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  const flying = useAnimatedStyle(() => ({ transform: [{ translateX: -0.5 * height * flight.value }, { translateY: 0.16 * height * flight.value }] }));
  const growth = Math.min(1, Math.max(0, count / Math.max(1, total)));
  const root = movement ? '13%' : '38%';
  const figure = height * 0.82;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.scene, { height }]}>
      <Sky time="noon" height={height} />
      <Valley time="noon" />
      <Animated.View style={[s.birds, { height: height * 0.122, width: height * 0.23 }, !movement && s.aside, flying]}><Swifts /></Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${root} 77%` }, growing]}>
        <Tree height={height} center={root} growth={growth} animate={alive} />
      </Animated.View>
      <MeadowEdge lush={growth >= 0.5} />
      {movement && (
        <View style={[s.figure, { marginLeft: -figure / 2 }]}>
          <PaperFigure movement={movement} size={figure} decorative progress={repeat} state={calm ? 'still' : 'demo'} />
        </View>
      )}
    </View>
  );
});

const s = StyleSheet.create({
  scene: { width: '100%', overflow: 'hidden' },
  birds: { position: 'absolute', left: '29%' as const, top: `${v3.percent.p7}%` as const },
  aside: { left: `${v3.percent.p46}%` as const },
  figure: { position: 'absolute', left: `${v3.percent.p50}%` as const, bottom: `${v3.percent.p12}%` as const },
});
