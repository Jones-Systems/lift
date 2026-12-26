import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Session } from '../../../contract';
import { hop, useFirstSight } from '../motion';
import { light } from '../ui';

const petals = [[light.gold, light.horizon], [light.ember, light.emberDeep], [light.sun, light.goldDeep], [light.mat, light.matDeep]] as const;
type Beam = { share: number; petal: number };

/** A small paper sunrise. Each beam is as long as its share; a share of zero is a beam still to be lit. */
export const RaySun = memo(function RaySun({ beams, width }: { beams: readonly Beam[]; width: number }) {
  const turn = 168 / beams.length, wide = Math.min(8, 62 / beams.length);
  return (
    <Svg width={width} height={width * 0.58} viewBox="0 0 100 58">
      {beams.map(({ share, petal }, i) => {
        const [lit, fold] = petals[petal % petals.length], tip = share ? -26 - share * 27 : -40;
        const outline = `M${-wide * 0.55} -20L${-wide} ${tip + 3}Q${-wide * 0.5} ${tip} ${wide} ${tip}L${wide * 0.55} -20Z`;
        return (
          <G key={i} transform={`translate(50 57) rotate(${(i + 0.5) * turn - 84})`}>
            {share ? <G><Path d={outline} fill={lit} /><Path d={`M0 -20L${wide * 0.1} ${tip + 0.6}L${wide} ${tip}L${wide * 0.55} -20Z`} fill={fold} /></G>
              : <Path d={outline} fill={light.unlit} stroke={light.unlitEdge} strokeWidth={1} strokeDasharray="3 2.6" />}
          </G>
        );
      })}
      <Path d="M26 58A24 24 0 0 1 74 58Z" fill={light.rim} />
      <Path d="M29 58A21 21 0 0 1 71 58Z" fill={light.sun} />
      <Path d="M29 57Q50 60 68.6 47A21 21 0 0 1 71 58Z" fill={light.sunDeep} />
    </Svg>
  );
});

/** One beam for each set, colored by movement and longer for more reps. Sets left for another day wait as unlit paper. */
export function beamsOf(session: Session): Beam[] {
  const most = Math.max(1, ...session.entries.map(entry => entry.reps));
  const petal = (id: string) => Math.max(0, session.plan.moves.findIndex(move => move.id === id));
  return Array.from({ length: Math.max(session.plan.total, session.entries.length) }, (_, i) => {
    const entry = session.entries[i];
    return { share: entry ? entry.reps / most : 0, petal: entry ? petal(entry.moveId) : 0 };
  });
}

/** Comes up over the edge it stands on when it is first seen, and hops when its workout opens. */
export function Rising({ beams, width, index = 0, open }: { beams: readonly Beam[]; width: number; index?: number; open?: boolean }) {
  const reduced = useReduceMotion();
  const height = width * 0.58;
  const y = useSharedValue(reduced ? 0 : height * 0.8);
  const [seen, see] = useState(reduced);
  const ref = useFirstSight(() => see(true), !reduced);
  const was = useRef(open);
  useEffect(() => {
    if (reduced) { y.value = 0; return; }
    if (seen) y.value = withDelay(index * 70, withSpring(0, hop));
    return () => cancelAnimation(y);
  }, [index, reduced, seen, y]);
  useEffect(() => {
    if (was.current === open) return;
    was.current = open;
    if (!reduced) y.value = withSequence(withTiming(height * 0.45, { duration: 110 }), withSpring(0, hop));
  }, [open, reduced, height, y]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View ref={ref} collapsable={false} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.clip, { width, height }]}>
      <Animated.View style={motion}><RaySun beams={beams} width={width} /></Animated.View>
    </View>
  );
}

const s = StyleSheet.create({ clip: { overflow: 'hidden' } });
