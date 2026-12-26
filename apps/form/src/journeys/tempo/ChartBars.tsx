import React, { useEffect, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Squeeze } from './motion';
import { chart, p, type Inks } from './progress.tokens';
import { chosenState } from './todayBand';
import { spring, type } from './tokens';
import { T, useLayout } from './ui';

/**
 * A slanted mark that is pulled up from the floor: wide and leaning while it stretches,
 * thin as it overshoots, then settled. What rides on top moves with its leaning tip.
 */
export function Slant({ height, index = 0, seen, width, tint, topTint, topEdge, top = 0, faint, children, rider, style }: {
  height: number; index?: number; seen: boolean; width: number | '100%'; tint: string;
  /** A second amount on top of the first, in the same mark. */
  top?: number; topTint?: string; topEdge?: string; faint?: boolean; children?: ReactNode; rider?: ReactNode; style?: object;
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
      {top > 0 && <View style={[p.segment, { height: split ? top : '100%', backgroundColor: topTint, marginBottom: split ? chart.gap : 0 }, topEdge && [p.edged, { borderColor: topEdge }]]} />}
      {(split || !top) && <View style={[p.segment, { flex: 1, backgroundColor: tint }, style]}>{children}</View>}
    </Animated.View>
  </View>;
}

export type Column = {
  key: string; label: string; spoken: string; main: number; snack: number; text: string; now?: boolean;
  /** An empty place: a pebble for rest, a ring for a workout that is still planned. */
  planned?: boolean;
};
/** The browser would cut a line it counts; there the label's own style keeps it whole. */
const line = Platform.OS === 'web' ? undefined : 1;
/** Bars with their numbers on top. Tap one to read it out; tap it again to let go. */
export function ChartBars({ columns, inks, seen, picked, onPick, height = chart.plot, testID }: {
  columns: Column[]; inks: Inks; seen: boolean; picked?: string; onPick?(key: string | undefined): void; height?: number; testID?: string;
}) {
  const { large, scale, width } = useLayout();
  const peak = Math.max(1, ...columns.map(column => column.main + column.snack));
  const room = height - chart.cap * scale;
  const tall = (value: number) => value > 0 ? Math.max(chart.low, value / peak * room) : 0;
  const wide = columns.length <= 5 ? chart.wideBar : chart.bar;
  // Larger text grows only as far as the longest label or number still fits its column, so nothing is cut or runs into its neighbour.
  const long = Math.max(...columns.map(column => Math.max(column.label.length, column.text.length)));
  const size = type.small.fontSize * Math.min(scale, Math.max(1, (width - chart.margins) / columns.length / (long * chart.digit)));
  const words = large && { fontSize: size };
  return <View testID={testID} style={p.plot}>
    {columns.map((column, index) => {
      const main = tall(column.main), snack = tall(column.snack), total = main + snack;
      const on = picked === column.key;
      const look = on || column.now;
      return <Squeeze key={column.key} accessibilityRole={onPick ? 'button' : 'image'} accessibilityLabel={column.spoken}
        {...(onPick ? chosenState(on) : {})} disabled={!onPick}
        onPress={() => onPick?.(on ? undefined : column.key)} style={p.column}>
        <View style={[p.stand, { height }]}>
          {total > 0 ? <Slant height={total} top={snack} index={index} seen={seen} width={wide} tint={inks.main} topTint={inks.snack} topEdge={inks.edge}
            faint={!!picked && !on} rider={<T kind="small" numberOfLines={line} style={[p.number, p.oneLine, words, { color: inks.text }]}>{column.text}</T>} />
            : <View style={column.planned ? [p.ring, { borderColor: inks.main }] : [p.pebble, { backgroundColor: inks.rest }]} />}
        </View>
        <View style={[p.foot, look && { backgroundColor: inks.now }]}>
          <T kind="small" numberOfLines={line} style={[p.oneLine, words, { color: look ? inks.onNow : inks.quiet }]}>{column.label}</T>
        </View>
      </Squeeze>;
    })}
  </View>;
}
