import React from 'react';
import { View } from 'react-native';
import { dayText } from '../dates';
import type { Move } from '../port';
import { Bar } from './ChartBars';
import { chart, p } from './progress.tokens';
import type { Step, Story } from './stats';
import { color } from './tokens';
import { T, useLayout } from './ui';

const date = (step: Step) => dayText(step.day, { month: 'short', day: 'numeric' });

/** Each step is a moment something went up, the latest one in full colour. It climbs even when the weight stayed the same. */
export function ChartStairs({ story, move, seen }: { story: Story; move: Move; seen: boolean }) {
  const { large } = useLayout();
  const steps = large && story.steps.length > 3 ? [story.steps[0], ...story.steps.slice(-2)] : story.steps;
  const last = steps.length - 1;
  if (last < 0) return null;
  const peak = steps[last].value || 1;
  const height = (step: Step) => Math.max(chart.stairFoot, step.value / peak * chart.stair);
  const flex = (i: number) => ({ flexGrow: i === last ? chart.stairLast : 1, flexBasis: 0 });
  return <View accessible accessibilityRole="image" accessibilityLabel={`${move.name}. ${story.line}. ${steps.map(step => `${date(step)}, ${step.text}`).join('. ')}.`}>
    <View style={[p.stairs, { height: chart.stair + (large ? 0 : chart.stairRoom) }]}>
      {steps.map((step, i) => <View key={step.day + i} style={flex(i)}>
        <Bar height={height(step)} index={i} seen={seen} width="100%" tint={i === last ? color.action : color.plan} style={p.stair}>
          <T kind="label" style={[p.stairText, { top: chart.stairLabel / 3 }, i === last && p.white]}>{i === last || i === 0 ? step.text : step.text.split(' ')[0]}</T>
        </Bar>
      </View>)}
    </View>
    <View style={p.stairDates}>
      {steps.map((step, i) => <View key={step.day + i} style={flex(i)}>
        <T kind="small" style={[p.number, { color: color.muted }]}>{date(step)}</T>
      </View>)}
    </View>
  </View>;
}
