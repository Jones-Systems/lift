import { tokens as v3 } from '../../shared/editions.tokens';
import { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { Theme } from '../../../coreLab/contract';
import { useLiveDesign } from '../../../coreLab/live/context';
import { Txt } from '../../../variants/a/primitives';
import { useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { motionDistance, springConfig } from '../../shared/motion';
import { PressFeedback } from '../../shared/motionPrimitives';
import { useReduceMotion } from '../../shared/motionProvider';
import { actionText, L, t } from '../../shared/tokens';
import { surfaceStyle } from '../../shared/light';
import type { Weekday } from '../flow';
import { COPY } from './copy';
import { DayDot, useGridWidth } from './WeekRibbon';
import { WEEKDAYS, WEEKDAY_LETTER, WEEKDAY_LONG, WEEKDAY_SHORT, firstWeek, longDate, shortDay, weekDates, weekGrid } from './weekPlacement';

type WeekCardProps = {
  weekdays: readonly Weekday[]; minutes: number; today: Date; picked: Weekday | null; onCell: (day: Weekday) => void;
};

export function WeekCard(props: WeekCardProps) {
  const design = useLiveDesign();
  return design ? <LiveWeekCard {...props} theme={design.theme} /> : <OriginalWeekCard {...props} />;
}

// Keep the original ribbon's Monday-first grid and Class A press feedback outside a live edition.
function OriginalWeekCard({ weekdays, minutes, today, picked, onCell }: WeekCardProps) {
  const { large } = useTextScale();
  const outline = useEssentialOutline();
  const grid = useGridWidth();
  const centres = weekGrid(grid.width);
  const dates = weekDates(today);
  const on = new Set(weekdays);
  const label = (day: Weekday) => {
    const date = longDate(dates[day - 1]);
    if (picked === day) return `${COPY.week.moving(date)}. ${COPY.week.pickedHint}`;
    return on.has(day) ? `${date}, workout, ${minutes} minutes` : `${date}, rest day`;
  };
  const hint = (day: Weekday) => (picked === null && on.has(day) ? COPY.week.cellHint : undefined);

  if (large) {
    return (
      <View testID="a-week-card" style={[s.card, outline]}>
        {WEEKDAYS.map(day => (
          <Pressable key={day} testID={`a-week-day-${day}`} accessibilityRole="button" accessibilityLabel={label(day)} accessibilityHint={hint(day)}
            accessibilityState={{ selected: picked === day }} onPress={() => onCell(day)}
            style={({ pressed }) => [s.row, picked === day && s.picked, pressed && s.pressed]}>
            <DayDot filled={on.has(day)} size={16} />
            <View style={s.rowText}>
              <Txt role="bodyStrong">{shortDay(dates[day - 1])}</Txt>
              <Txt role="meta" tone="secondary">{on.has(day) ? COPY.week.workout(minutes) : COPY.week.rest}</Txt>
            </View>
          </Pressable>
        ))}
      </View>
    );
  }
  return (
    <View testID="a-week-card" style={[s.card, outline]}>
      <View onLayout={grid.onLayout} style={s.columns}>
        {WEEKDAYS.map((day, index) => (
          <Pressable key={day} testID={`a-week-day-${day}`} accessibilityRole="button" accessibilityLabel={label(day)} accessibilityHint={hint(day)}
            accessibilityState={{ selected: picked === day }} onPress={() => onCell(day)}
            style={({ pressed }) => [s.cell, { left: centres[index] - grid.width / 14, width: grid.width / 7 }, picked === day && s.picked, pressed && s.pressed]}>
            <Txt role="caption" tone="secondary">{WEEKDAY_LETTER[index]}</Txt>
            <Txt role="bodyStrong">{dates[index].getDate()}</Txt>
            <DayDot filled={on.has(day)} size={16} />
          </Pressable>
        ))}
      </View>
      <Txt role="meta" tone="secondary" testID="a-week-minutes" style={s.minutes}>{COPY.week.eachWorkout(minutes)}</Txt>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Txt role="caption" tone="secondary" style={s.range}>{`${WEEKDAY_SHORT[0]} ${dates[0].getDate()} – ${WEEKDAY_SHORT[6]} ${dates[6].getDate()}`}</Txt>
      </View>
    </View>
  );
}

function DayMark({ theme, workout, selected, target }: {
  theme: Theme; workout: boolean; selected: boolean; target: boolean;
}) {
  const reduce = useReduceMotion();
  // Rest markers stay still. A workout lifts on selection and settles from the same height at its destination.
  const lift = useSharedValue(workout ? 0 : -motionDistance.valueTick);
  useEffect(() => {
    if (reduce || !workout) {
      lift.value = reduce ? 0 : -motionDistance.valueTick;
      return;
    }
    lift.value = withSpring(selected ? -motionDistance.valueTick : 0, springConfig('snappy', reduce));
  }, [workout, selected, reduce, lift]);
  const position = useAnimatedStyle(() => ({ transform: [{ translateY: workout && !reduce ? lift.value : 0 }] }));
  return (
    <Reanimated.View style={[s.mark, theme.id === 'pace' && s.square, theme.id === 'grove' && s.leaf,
      { backgroundColor: workout ? theme.action : target ? theme.soft : theme.paper,
        borderColor: workout || target ? theme.action : theme.line }, position]}>
      <Icon name={workout ? 'dumbbell' : target ? 'plus' : 'minus'} size={18}
        color={workout ? theme.onAction : target ? theme.action : theme.muted} />
    </Reanimated.View>
  );
}

function LiveWeekCard({ theme, weekdays, minutes, today, picked, onCell }: WeekCardProps & { theme: Theme }) {
  const { large, fontScale } = useTextScale();
  const outline = useEssentialOutline();
  const grid = useGridWidth();
  const rows = large || grid.width / 7 < Math.max(L.frame.minimumTarget, 42 * fontScale);
  const { days, range } = useMemo(() => firstWeek(today, weekdays), [today, weekdays]);
  const strong = { fontFamily: theme.bold, color: theme.ink };
  const detail = { fontFamily: theme.body, color: theme.muted };
  const origin = picked === null ? null : WEEKDAY_LONG[picked - 1];
  const previous = useRef({ picked, weekdays });
  useEffect(() => {
    const prior = previous.current;
    previous.current = { picked, weekdays };
    if (prior.picked === null || picked !== null || weekdays.includes(prior.picked)) return;
    const destination = days.find(d => d.workout && !prior.weekdays.includes(d.day));
    if (destination) AccessibilityInfo.announceForAccessibility(`Workout moved to ${longDate(destination.date)}.`);
  }, [days, picked, weekdays]);

  return (
    <View testID="a-week-card" style={[s.liveCard, { backgroundColor: theme.card, borderColor: theme.line, borderRadius: theme.radius }, outline]}>
      <View style={[s.heading, { borderBottomColor: theme.line }]}>
        <Txt role="bodyStrong" style={strong}>Week 1</Txt>
        <Txt role="meta" style={[detail, s.dateRange]} testID="a-week-range">{range}</Txt>
      </View>
      <View onLayout={grid.onLayout} style={!rows && s.strip}>
        {days.map(({ day, date, isToday, workout }) => {
          const selected = day === picked;
          const target = !workout && picked !== null;
          const status = selected ? 'Moving' : workout ? COPY.week.workout(minutes) : target ? 'Move here' : COPY.week.rest;
          const label = `${isToday ? 'Today, ' : ''}${longDate(date)}, ${workout ? `workout, ${minutes} minutes` : 'rest day'}`;
          const hint = selected ? 'Double-tap to cancel the move.'
            : target ? `Double-tap to move ${origin}’s workout here.`
            : workout ? COPY.week.cellHint : COPY.week.hint;
          const mark = <DayMark theme={theme} workout={workout} selected={selected} target={target} />;
          return (
            <PressFeedback key={day} testID={`a-week-day-${day}`} kind={rows ? 'row' : 'button'}
              accessibilityLabel={selected ? `${label}, moving` : target ? `${label}, move here` : label}
              accessibilityHint={hint} accessibilityState={{ selected }} onPress={() => onCell(day)}
              style={[s.day, rows ? s.dayRow : s.dayColumn, { borderRadius: theme.radius / 2 },
                (isToday || selected) && { backgroundColor: theme.soft }, selected && { borderColor: theme.action }]}>
              {rows ? (
                <>
                  {mark}
                  <View style={s.rowText}>
                    <Txt role="bodyStrong" style={strong}>{isToday ? 'Today · ' : ''}{shortDay(date)}</Txt>
                    <Txt role="meta" style={detail}>{status}</Txt>
                  </View>
                </>
              ) : (
                <>
                  <Txt role="caption" style={[strong, { color: isToday ? theme.action : theme.muted }]}>
                    {isToday ? 'Today' : WEEKDAY_SHORT[day - 1]}
                  </Txt>
                  <Txt role="sectionTitle" style={[s.dateNumber, { fontFamily: theme.display, color: theme.ink }]}>{date.getDate()}</Txt>
                  {mark}
                </>
              )}
            </PressFeedback>
          );
        })}
      </View>
      {origin ? (
        <Txt role="meta" style={[s.minutes, strong]} testID="a-week-moving">
          {`Tap a rest day to move ${origin}’s workout. Tap ${origin} again to cancel.`}
        </Txt>
      ) : !rows && (
        <View style={s.legend}>
          <View style={s.key}>
            <Icon name="dumbbell" size={18} color={theme.action} />
            <Txt role="meta" style={detail} testID="a-week-minutes">{COPY.week.workout(minutes)}</Txt>
          </View>
          <View style={s.key}>
            <Icon name="minus" size={18} color={theme.muted} />
            <Txt role="meta" style={detail}>{COPY.week.rest}</Txt>
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  liveCard: { paddingHorizontal: v3.space.s8, paddingVertical: v3.space.s14, borderWidth: v3.stroke.outline, gap: v3.space.s12 },
  heading: {
    marginHorizontal: v3.space.s8, paddingBottom: v3.space.s10, borderBottomWidth: v3.stroke.line, flexDirection: 'row',
    alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: v3.space.s8,
  },
  dateRange: { maxWidth: '100%' },
  strip: { flexDirection: 'row' },
  day: { alignItems: 'center', borderWidth: v3.stroke.focus, borderColor: v3.color.transparent, paddingVertical: v3.space.s8 },
  dayColumn: { flex: 1, gap: v3.space.s4 },
  dayRow: { flexDirection: 'row', minHeight: v3.size.pt60, gap: v3.space.s12, paddingHorizontal: v3.space.s8 },
  dateNumber: { fontVariant: ['tabular-nums'], marginBottom: v3.space.s4 },
  mark: { alignItems: 'center', justifyContent: 'center', width: v3.size.pt32, height: v3.size.pt32, borderRadius: v3.radius.r16, borderWidth: v3.stroke.outline },
  square: { borderRadius: v3.radius.r7 },
  leaf: { borderTopRightRadius: v3.radius.r5, borderBottomLeftRadius: v3.radius.r5 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: v3.space.s20 },
  key: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s6 },
  card: { backgroundColor: t.color.surface, borderRadius: t.radius.field, borderWidth: t.stroke.control, borderColor: t.color.line, padding: t.space.s12, gap: t.space.s8, ...surfaceStyle('card') },
  columns: { height: v3.size.pt96, position: 'relative' },
  cell: {
    position: 'absolute', top: 0, minHeight: v3.size.pt96, alignItems: 'center', justifyContent: 'center', gap: t.space.s4,
    borderRadius: t.radius.small, borderWidth: t.stroke.selection, borderColor: t.color.transparent,
  },
  row: {
    minHeight: v3.size.pt56, flexDirection: 'row', alignItems: 'center', gap: t.space.s12, paddingHorizontal: t.space.s8,
    borderRadius: t.radius.small, borderWidth: t.stroke.selection, borderColor: t.color.transparent,
  },
  rowText: { flex: 1 },
  picked: { borderColor: actionText, backgroundColor: t.color.selection },
  pressed: { backgroundColor: t.color.selection },
  minutes: { textAlign: 'center' },
  range: { textAlign: 'center' },
});
