import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import type { Crew } from './app';
import { p, Txt, useTextScale } from './kit';
import { bars, dayName, dayStart, type PaceSession } from './model';
import { Rise, Tap, useSeen } from './motion';
import { t } from './today.tokens';

/** This week in one line: today filled, days with a workout ticked, and a mark under the days still planned. */
export function WeekPath({ now, days, saved, moved = 0, onPress }: {
  now: number; days: readonly number[]; saved: readonly PaceSession[]; /** How many days ahead today's workout now waits. */ moved?: number; onPress(): void;
}) {
  const today = (new Date(now).getDay() + 6) % 7;
  const scale = useTextScale();
  const size = t.day * Math.max(1, Math.min(1.3, scale));
  const did = (i: number) => {
    const from = dayStart(now, i - today);
    return saved.some(item => item.savedAt >= from && item.savedAt < from + 86400000);
  };
  const count = Array.from({ length: 7 }, (_, i) => did(i)).filter(Boolean).length;
  return (
    <Tap onPress={onPress} testID="today-week" give={0.985} label={`This week. ${count === 1 ? '1 day' : `${count} days`} with a workout. Today is ${dayName(now, 'long')}`} hint="Opens your plan" style={s.week}>
      {Array.from({ length: 7 }, (_, i) => {
        const at = dayStart(now, i - today);
        const isToday = i === today;
        const planned = i > today && (days.includes(i) || i === today + moved);
        return (
          <View key={i} style={s.day}>
            <Txt role="small" color={isToday ? p.theme.ink : p.theme.muted}>{dayName(at).slice(0, scale > 1.2 ? 1 : 3)}</Txt>
            <View style={[s.date, { width: size, height: size, borderRadius: size }, isToday && s.today]}>
              {did(i) && !isToday ? <Icon name="check" size={18} color={p.theme.action} />
                : <Txt role="strong" color={isToday ? p.theme.onAction : planned ? p.theme.ink : p.theme.muted}>{new Date(at).getDate()}</Txt>}
            </View>
            <View style={[s.plan, planned && s.planned, isToday && did(i) && s.done]} />
          </View>
        );
      })}
    </Tap>
  );
}

/** Who in the group has checked in today: filled when they have, open when they have not. */
export function CrewLane({ crew }: { crew: Crew }) {
  const size = useWindowDimensions().width < t.narrow ? t.faceSmall : t.face;
  const order = [...crew.members].sort((a, b) => Number(b.done) - Number(a.done));
  return (
    <View style={s.crew} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {order.map(({ name, done, you }) => (
        <View key={name} style={[s.member, { width: size, height: size }, done ? s.here : s.open]}>
          <Txt role="small" color={done ? p.theme.onAction : p.theme.ink}>{you ? 'You' : name.slice(0, 1)}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Minutes for each day of this week, workouts and snacks together. */
export function WeekBars({ now, history }: { now: number; history: readonly PaceSession[] }) {
  const { ref, seen } = useSeen();
  const week = bars(history, 'week', now);
  const most = Math.max(20, ...week.map(day => day.minutes + day.snackMinutes));
  return (
    <View ref={ref} collapsable={false} style={s.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {week.map((day, i) => {
        const minutes = day.minutes + day.snackMinutes;
        return (
          <View key={i} style={s.slot}>
            {minutes > 0 ? <Rise play={seen} index={i} height={Math.max(4, minutes / most * t.barHigh)} style={[s.bar, { backgroundColor: day.current ? p.theme.action : p.color.teal }]} />
              : <View style={[s.bar, s.none]} />}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  week: { flexDirection: 'row', marginHorizontal: -p.space.s },
  day: { flex: 1, alignItems: 'center', gap: p.space.xxs },
  date: { alignItems: 'center', justifyContent: 'center' },
  today: { backgroundColor: p.theme.action },
  plan: { width: t.mark, height: t.markHigh, borderRadius: t.markHigh },
  planned: { backgroundColor: p.color.clay },
  done: { backgroundColor: p.theme.action },
  crew: { flexDirection: 'row', gap: p.space.xs },
  member: { borderRadius: t.face, alignItems: 'center', justifyContent: 'center' },
  here: { backgroundColor: p.color.teal },
  open: { borderWidth: p.size.ring - 0.5, borderColor: p.theme.ink },
  bars: { width: t.bars, height: t.barHigh, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  slot: { justifyContent: 'flex-end' },
  bar: { width: t.bar, borderRadius: t.bar / 2 },
  none: { height: t.bar / 2, backgroundColor: p.theme.line },
});
