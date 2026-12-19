// The seven-day ribbon under the stage (Equipment, Days, Length) and the dots both it and the Week card draw.
// Both lay out as seven equal flex columns, the `weekGrid` contract, so a day sits at the same x on the ribbon and
// on the card. Columns never have a fixed height: the row grows with the text, so larger sizes below Large never
// clip a letter or overlap the weekly total. It is one accessibility element with no action. At Large it becomes
// one text line.
//
// The first visit plays: the chosen days pop in left to right on the stagger, and the weekly minutes roll up the
// moment a length is first chosen. A return visit simply shows the week.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { WEEKDAYS, WEEKDAY_LETTER, weekLabel, weekLongLabel } from './weekPlacement';

/** The ribbon row's minimum height: a caption letter over a 24 pt dot. It grows with the text. */
export const RIBBON_HEIGHT = 44;
const DOT = 24;

/**
 * A day dot. It fills `action` over quick 160 and, when it was newly chosen, pops 0.6 to 1 on `snappy` after its
 * stagger step. A removed day returns to `line` with no scale. `enter` plays the same pop on mount for a filled
 * dot (the ribbon's first visit). Reduce Motion: colour only, all together.
 */
export function DayDot({ filled, order = 0, size = DOT, ring, enter = false }: { filled: boolean; order?: number; size?: number; ring?: boolean; enter?: boolean }) {
  const reduce = useReduceMotion();
  const entering = enter && filled;
  const fill = useSharedValue(filled && !entering ? 1 : 0);
  const scale = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    const mount = first.current;
    first.current = false;
    if (mount && !entering) return;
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
  const on = new Set(weekdays);
  const chosen = [...weekdays].sort((a, b) => a - b);
  const label = chosen.length ? COPY.week.ribbon(weekLongLabel(chosen)) : 'Your week';
  // The weekly minutes roll up from zero the moment a length is first chosen; a later change rolls from the shown
  // total. The count of days rolls between choices (2 to 5, never through a singular).
  const knewMinutes = useRef(minutes !== undefined);
  const total = days !== undefined ? (
    minutes === undefined
      ? <AnimatedNumber key="days" value={days} role="bodyStrong" testID="a-week-total"
          format={shown => formatWeekTotal(Math.round(shown))} accessibilityLabel={formatWeekTotal(days)} />
      : <AnimatedNumber key="minutes" value={days * minutes} role="bodyStrong" testID="a-week-total" from={knewMinutes.current ? undefined : 0}
          format={shown => formatWeekTotal(days, minutes, shown)} accessibilityLabel={formatWeekTotal(days, minutes)} />
  ) : null;
  return (
    <Entrance from="up" play={play} style={s.wrap} testID="a-week-ribbon-entrance">
      {large ? (
        <View accessible accessibilityLabel={label} testID="a-week-ribbon">
          <Txt role="bodyStrong">{chosen.length ? weekLabel(chosen) : 'Your week'}</Txt>
        </View>
      ) : (
        <View accessible accessibilityRole="text" accessibilityLabel={label} testID="a-week-ribbon" style={s.ribbon}>
          {WEEKDAYS.map((day, index) => (
            <View key={day} style={s.column}>
              <Txt role="caption" tone="secondary">{WEEKDAY_LETTER[index]}</Txt>
              <DayDot filled={on.has(day)} order={chosen.indexOf(day)} ring={day === today} enter={play} />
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
  ribbon: { flexDirection: 'row', minHeight: RIBBON_HEIGHT },
  column: { flex: 1, alignItems: 'center', gap: t.space.s2 },
  todayRing: { borderWidth: L.onboardingV3.todayRing, borderColor: t.color.controlBorder },
});
