import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { dayText } from '../dates';
import type { Move } from '../port';
import { Slant } from './ChartBars';
import { Figure } from './Figure';
import { chart, p } from './progress.tokens';
import type { Step, Story } from './stats';
import { color, spring } from './tokens';
import { Slashes, T, useLayout } from './ui';

const date = (step: Step) => dayText(step.day, { month: 'short', day: 'numeric' });

/** The athlete hops up once the last stair is there. */
function OnTop({ move, seen, delay, bottom }: { move: Move; seen: boolean; delay: number; bottom: number }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    if (quiet) at.value = 1;
    else if (seen) at.value = withDelay(delay, withSpring(1, spring.snap));
  }, [at, delay, quiet, seen]);
  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * chart.stair }, { scaleY: 1 + (1 - at.value) * chart.give }] }));
  const wide = move.movement === 'floor-press' || move.movement === 'dead-bug' || move.movement === 'glute-bridge' || move.movement === 'push-up' || move.movement === 'supported-row';
  const size = wide ? chart.figureWide : chart.figure;
  return <Animated.View style={[p.figure, { width: size, height: size, right: 0, bottom: bottom - chart.stand }, hop]}>
    {move.movement && seen && <Figure movement={move.movement} name={move.name} turn={false} />}
  </Animated.View>;
}

/** Each stair is a moment something went up, with the athlete on the latest one. It climbs even when the weight stayed the same. */
export function ChartStairs({ story, move, seen }: { story: Story; move: Move; seen: boolean }) {
  const { large } = useLayout();
  const steps = large && story.steps.length > 3 ? [story.steps[0], ...story.steps.slice(-2)] : story.steps;
  const last = steps.length - 1;
  if (last < 0) return <Slashes />;
  const peak = steps[last].value || 1;
  const height = (step: Step) => Math.max(chart.stairFoot, step.value / peak * chart.stair);
  const flex = (i: number) => ({ flexGrow: i === last ? chart.stairLast : 1, flexBasis: 0 });
  return <View accessible accessibilityRole="image" accessibilityLabel={`${move.name}. ${story.line}. ${steps.map(step => `${date(step)}, ${step.text}`).join('. ')}.`}>
    <View style={[p.stairs, { height: chart.stair + chart.figure - chart.stand }]}>
      {steps.map((step, i) => <View key={step.day + i} style={flex(i)}>
        <Slant height={height(step)} index={i} seen={seen} width="100%" tint={i === last ? color.action : color.plan} style={p.stair}>
          <T kind="label" style={[p.stairText, { top: chart.stairLabel / 3 }, i === last && p.white]}>{i === last || i === 0 ? step.text : step.text.split(' ')[0]}</T>
        </Slant>
      </View>)}
      <OnTop move={move} seen={seen} delay={steps.length * chart.step} bottom={chart.stair} />
    </View>
    <View style={p.stairDates}>
      {steps.map((step, i) => <View key={step.day + i} style={flex(i)}>
        <T kind="small" style={[p.number, { color: color.muted }]}>{date(step)}</T>
      </View>)}
    </View>
  </View>;
}
