import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { setLabel } from '../model';
import { lift, Rise, useFirstSight } from '../motion';
import { Still } from '../Turnable';
import { d, Txt, useGround, useLarge } from '../ui';
import { shortDay, type Best, type Step, type Unit } from './data';
import { g } from './tokens';

/** The best set of each exercise, with a small line of its last workouts. */
export function BestSets({ best, unit }: { best: readonly Best[]; unit: Unit }) {
  const large = useLarge();
  return (
    <View style={s.list}>
      {best.map(({ mover, set, at, line }, i) => (
        <Rise key={mover.id} index={i}>
          <View accessible accessibilityLabel={`${mover.name}. ${setLabel(set, unit)}. ${shortDay(at)}`} style={s.row}>
            <Still move={mover} size={g.still} />
            <View style={s.words}>
              <Txt role="strong">{mover.name}</Txt>
              <Txt>{setLabel(set, unit)}</Txt>
              <Txt role="small" tone="muted">{shortDay(at)}</Txt>
            </View>
            {!large && line.length > 2 && <Spark line={line} />}
          </View>
        </Rise>
      ))}
    </View>
  );
}

/** A quiet line from the first of these workouts to the newest, uncovered from the left. */
function Spark({ line }: { line: readonly Step[] }) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const [seen, see] = useState(reduced);
  const ref = useFirstSight(() => see(true), !reduced);
  const part = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    part.value = reduced ? 1 : withTiming(seen ? 1 : 0, { duration: g.time.grow, easing: lift });
    return () => cancelAnimation(part);
  }, [part, reduced, seen]);
  const { width, height, dot } = g.spark;
  const values = line.map(step => step.value), low = Math.min(...values), high = Math.max(...values);
  const points = line.map((step, i) => [
    dot + 1 + i / (line.length - 1) * (width - dot * 2 - 2), high === low ? height / 2 : dot + 1 + (1 - (step.value - low) / (high - low)) * (height - dot * 2 - 2),
  ] as const);
  const end = points[points.length - 1];
  const shown = useAnimatedStyle(() => ({ width: part.value * width }));
  return (
    <View ref={ref} collapsable={false} aria-hidden style={{ width, height }}>
      <Animated.View style={[s.clip, shown]}>
        <Svg width={width} height={height}>
          <Path d={points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')} stroke={ground.muted} strokeWidth={g.spark.line} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={end[0]} cy={end[1]} r={dot} fill={ground.mark} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: d.gap.lg, paddingTop: d.gap.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.lg },
  words: { flex: 1 },
  clip: { overflow: 'hidden' },
});
