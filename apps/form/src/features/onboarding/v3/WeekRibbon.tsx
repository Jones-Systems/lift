// The seven-day ribbon under the stage (Equipment, Days, Length) and the dots both it and the Week card draw.
// Both lay out on `weekGrid(contentWidth)`, so a day sits at the same x on the ribbon and on the card.
// It is one accessibility element with no action. At Large it becomes one text line.
import { tokens as v3 } from '../../shared/editions.tokens';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Txt } from '../../../variants/a/primitives';
import { useTextScale } from '../../../variants/a/theme';
import { fadeTiming, motionScale, springConfig, staggerDelay } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { AnimatedNumber, Entrance } from '../../shared/motionPrimitives';
import { L, t } from '../../shared/tokens';
import type { Weekday } from '../flow';
import { COPY } from './copy';
import { formatWeekTotal } from './readyModel';
import { WEEKDAYS, WEEKDAY_LETTER, weekGrid, weekLabel, weekLongLabel } from './weekPlacement';

export const RIBBON_HEIGHT = 44;
const DOT = 24;

/** The measured width of a grid container, with the design's content width until it has been measured. */
export function useGridWidth(): { width: number; onLayout: (event: LayoutChangeEvent) => void } {
  const [width, setWidth] = useState<number>(L.frame.contentWidth);
  return { width, onLayout: event => { const next = event.nativeEvent.layout.width; if (next > 0) setWidth(next); } };
}

/**
 * A day dot. It fills `action` over quick 160 and, when it was newly chosen, pops 0.6 to 1 on `snappy` after its
 * stagger step. A removed day returns to `line` with no scale. Reduce Motion: colour only, all together.
 */
export function DayDot({ filled, order = 0, size = DOT, ring }: { filled: boolean; order?: number; size?: number; ring?: boolean }) {
  const reduce = useReduceMotion();
  const fill = useSharedValue(filled ? 1 : 0);
  const scale = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!filled) { fill.value = withTiming(0, fadeTiming(reduce)); scale.value = 1; return; }
    const wait = staggerDelay(order, reduce);
    fill.value = withDelay(wait, withTiming(1, fadeTiming(reduce)));
    if (!reduce) scale.value = withDelay(wait, withSequence(withTiming(motionScale.pop, { duration: 0 }), withSpring(1, springConfig('snappy', reduce))));
  }, [filled, reduce]);
  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(fill.value, [0, 1], [t.color.line, t.color.action]),
    transform: [{ scale: scale.value }],
  }));
  return <Reanimated.View style={[{ width: size, height: size, borderRadius: size / 2 }, ring && s.todayRing, style]} />;
}

export function WeekRibbon({ weekdays, today, days, minutes, play = true }: {
  weekdays: readonly Weekday[]; today: Weekday;
  /** The chosen count and length, for the running weekly total. */
  days?: number; minutes?: number;
  /** False on a return visit: the ribbon is simply there. */
  play?: boolean;
}) {
  const { large } = useTextScale();
  const grid = useGridWidth();
  const centres = weekGrid(grid.width);
  const on = new Set(weekdays);
  const chosen = [...weekdays].sort((a, b) => a - b);
  const label = chosen.length ? COPY.week.ribbon(weekLongLabel(chosen)) : 'Your week';
  const total = days !== undefined ? (
    minutes === undefined
      ? <Txt role="bodyStrong" testID="a-week-total">{formatWeekTotal(days)}</Txt>
      : <AnimatedNumber value={days * minutes} role="bodyStrong" testID="a-week-total" format={shown => formatWeekTotal(days, minutes, shown)}
          accessibilityLabel={formatWeekTotal(days, minutes)} />
  ) : null;
  return (
    <Entrance from="up" play={play} style={s.wrap} testID="a-week-ribbon-entrance">
      {large ? (
        <View accessible accessibilityLabel={label} testID="a-week-ribbon">
          <Txt role="bodyStrong">{chosen.length ? weekLabel(chosen) : 'Your week'}</Txt>
        </View>
      ) : (
        <View accessible accessibilityRole="text" accessibilityLabel={label} testID="a-week-ribbon" onLayout={grid.onLayout} style={s.ribbon}>
          {WEEKDAYS.map((day, index) => (
            <View key={day} style={[s.column, { left: centres[index] - grid.width / 14, width: grid.width / 7 }]}>
              <Txt role="caption" tone="secondary">{WEEKDAY_LETTER[index]}</Txt>
              <DayDot filled={on.has(day)} order={chosen.indexOf(day)} ring={day === today} />
            </View>
          ))}
        </View>
      )}
      {total}
    </Entrance>
  );
}

const s = StyleSheet.create({
  wrap: { gap: t.space.s8 },
  ribbon: { height: RIBBON_HEIGHT, position: 'relative' },
  column: { position: 'absolute', top: 0, alignItems: 'center', gap: t.space.s2 },
  todayRing: { borderWidth: v3.stroke.outline, borderColor: t.color.controlBorder },
});
