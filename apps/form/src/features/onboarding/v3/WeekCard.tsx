// The Week screen's card: seven columns, Monday to Sunday, on the same grid as the ribbon (seven equal flex
// columns). A workout column shows its letter, date and a filled dot; the minutes appear once below ("Each workout
// · 35 min"). Cells have a minimum height, never a fixed one, so text sizes just below Large grow the row instead
// of clipping it. At Large the columns become seven rows whose text wraps beside the dot. Cells are Class A:
// colour only, no scale. Tapping is handled by the screen.
import { Pressable, StyleSheet, View } from 'react-native';
import { Txt } from '../../../variants/a/primitives';
import { useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import { actionText, L, t } from '../../shared/tokens';
import { surfaceStyle } from '../../shared/light';
import type { Weekday } from '../flow';
import { COPY } from './copy';
import { DayDot } from './WeekRibbon';
import { WEEKDAYS, WEEKDAY_LETTER, WEEKDAY_SHORT, longDate, shortDay, weekDates } from './weekPlacement';

export function WeekCard({ weekdays, minutes, today, picked, onCell }: {
  weekdays: readonly Weekday[]; minutes: number; today: Date; picked: Weekday | null; onCell: (day: Weekday) => void;
}) {
  const { large } = useTextScale();
  const outline = useEssentialOutline();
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
            <DayDot filled={on.has(day)} size={L.icon.inline} />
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
      <View style={s.columns}>
        {WEEKDAYS.map((day, index) => (
          <Pressable key={day} testID={`a-week-day-${day}`} accessibilityRole="button" accessibilityLabel={label(day)} accessibilityHint={hint(day)}
            accessibilityState={{ selected: picked === day }} onPress={() => onCell(day)}
            style={({ pressed }) => [s.cell, picked === day && s.picked, pressed && s.pressed]}>
            <Txt role="caption" tone="secondary">{WEEKDAY_LETTER[index]}</Txt>
            <Txt role="bodyStrong" style={s.date}>{dates[index].getDate()}</Txt>
            <DayDot filled={on.has(day)} size={L.icon.inline} />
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

const s = StyleSheet.create({
  card: { backgroundColor: t.color.surface, borderRadius: t.radius.field, borderWidth: t.stroke.control, borderColor: t.color.line, padding: t.space.s12, gap: t.space.s8, ...surfaceStyle('card') },
  columns: { flexDirection: 'row', alignItems: 'stretch' },
  cell: {
    flex: 1, minHeight: L.onboardingV3.weekDayMinHeight, alignItems: 'center', justifyContent: 'center', gap: t.space.s4, paddingVertical: t.space.s8,
    borderRadius: t.radius.small, borderWidth: t.stroke.selection, borderColor: t.color.transparent,
  },
  date: { textAlign: 'center' },
  row: {
    minHeight: L.onboardingV3.weekRowMinHeight, flexDirection: 'row', alignItems: 'center', gap: t.space.s12, paddingHorizontal: t.space.s8, paddingVertical: t.space.s8,
    borderRadius: t.radius.small, borderWidth: t.stroke.selection, borderColor: t.color.transparent,
  },
  rowText: { flex: 1, flexShrink: 1, gap: t.space.s2 },
  picked: { borderColor: actionText, backgroundColor: t.color.selection },
  pressed: { backgroundColor: t.color.selection },
  minutes: { textAlign: 'center' },
  range: { textAlign: 'center' },
});
