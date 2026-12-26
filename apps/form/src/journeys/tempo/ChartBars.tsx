import React, { useEffect, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Squeeze } from './motion';
import { chart, p, type Inks } from './progress.tokens';
import { chosenState } from './todayBand';
import { spring } from './tokens';
import { T, useLayout } from './ui';

/**
 * A slanted mark that is pulled up from the floor: wide and leaning while it stretches,
 * thin as it overshoots, then settled. What rides on top moves with its leaning tip.
 */
export function Slant({ height, index = 0, seen, width, tint, topTint, top = 0, faint, children, rider, style }: {
  height: number; index?: number; seen: boolean; width: number | '100%'; tint: string;
  /** A second amount on top of the first, in the same mark. */
  top?: number; topTint?: string; faint?: boolean; children?: ReactNode; rider?: ReactNode; style?: object;
}) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet ? height : 0);
  useEffect(() => {
    if (quiet) at.value = height;
    else if (seen) at.value = withDelay(index * chart.step, withSpring(height, spring.stretch));
  }, [at, height, index, quiet, seen]);
  const body = useAnimatedStyle(() => {
    const tall = Math.max(0, at.value);
    const give = height > 0 ? Math.max(-chart.limit, Math.min(chart.limit, 1 - tall / height)) : 0;
    return { height: tall, transform: [{ skewX: `${chart.lean - give * chart.recoil}deg` }, { scaleX: 1 + give * chart.give }] };
  });
  const tip = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, at.value) * chart.slope }] }));
  const split = top > 0 && height - top > chart.gap;
  return <View style={[p.stand, { width, opacity: faint ? chart.faint : 1 }]}>
    {rider && <Animated.View style={tip}>{rider}</Animated.View>}
    <Animated.View style={[p.mark, { width }, body]}>
      {top > 0 && <View style={[p.segment, { height: split ? top : '100%', backgroundColor: topTint, marginBottom: split ? chart.gap : 0 }]} />}
      {(split || !top) && <View style={[p.segment, { flex: 1, backgroundColor: tint }, style]}>{children}</View>}
    </Animated.View>
  </View>;
}

export type Column = {
  key: string; label: string; spoken: string; main: number; snack: number; text: string; now?: boolean;
  /** An empty place: a pebble for rest, a ring for a workout that is still planned. */
  planned?: boolean;
};
/** Bars with their numbers on top. Tap one to read it out; tap it again to let go. */
export function ChartBars({ columns, inks, seen, picked, onPick, height = chart.plot, testID }: {
  columns: Column[]; inks: Inks; seen: boolean; picked?: string; onPick?(key: string | undefined): void; height?: number; testID?: string;
}) {
  const { large, scale } = useLayout();
  const peak = Math.max(1, ...columns.map(column => column.main + column.snack));
  const room = height - chart.cap * scale;
  const tall = (value: number) => value > 0 ? Math.max(chart.low, value / peak * room) : 0;
  const wide = columns.length <= 5 ? chart.wideBar : chart.bar;
  // Larger text keeps a full column for longer words and lets the row scroll sideways.
  const long = Math.max(...columns.map(column => Math.max(column.label.length, column.text.length)));
  const least = (long > 4 ? chart.column : chart.slimColumn) * scale;
  const marks = <View testID={testID} style={[p.plot, large && { minWidth: '100%' }]}>
    {columns.map((column, index) => {
      const main = tall(column.main), snack = tall(column.snack), total = main + snack;
      const on = picked === column.key;
      const look = on || column.now;
      return <Squeeze key={column.key} accessibilityRole={onPick ? 'button' : 'image'} accessibilityLabel={column.spoken}
        {...(onPick ? chosenState(on) : {})} disabled={!onPick}
        onPress={() => onPick?.(on ? undefined : column.key)} style={[p.column, large && [p.columnWide, { minWidth: least }]]}>
        <View style={[p.stand, { height }]}>
          {total > 0 ? <Slant height={total} top={snack} index={index} seen={seen} width={wide} tint={inks.main} topTint={inks.snack}
            faint={!!picked && !on} rider={<T kind="small" style={[p.number, { color: inks.text }]}>{column.text}</T>} />
            : <View style={column.planned ? [p.ring, { borderColor: inks.main }] : [p.pebble, { backgroundColor: inks.rest }]} />}
        </View>
        <View style={[p.foot, look && { backgroundColor: inks.now }]}>
          <T kind="small" style={{ color: look ? inks.onNow : inks.quiet }}>{column.label}</T>
        </View>
      </Squeeze>;
    })}
  </View>;
  return large ? <ScrollView horizontal showsHorizontalScrollIndicator={false}>{marks}</ScrollView> : marks;
}
