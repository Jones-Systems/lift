import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { usePace } from './app';
import { p, Txt, useLarge, useTextScale } from './kit';
import { dayName, dayStart, plural, weekStart, type PacePlan, type PaceSession } from './model';
import { run, Tap, useStill } from './motion';
import { g } from './plan.tokens';

const w = g.week;

/** Which day a moved workout landed on, counted from today. The journey only keeps its label. */
export function movedAhead(moved: string | undefined, now: number) {
  if (!moved) return undefined;
  const date = moved.split(' · ')[0];
  if (date === 'Today') return 0;
  if (date === 'Tomorrow') return 1;
  for (let ahead = 2; ahead < 15; ahead++) {
    if (new Date(dayStart(now, ahead)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) === date) return ahead;
  }
  return undefined;
}

/** "Tomorrow · Morning" becomes "morning", and a start time stays as it is. */
export const movedPart = (moved?: string) => {
  const part = moved?.split(' · ')[1];
  return part && !/\d/.test(part) ? part.toLowerCase() : part;
};

/** Where today's workout waits after it was moved to another day. */
export function useMoved() {
  const { now, profile, plan, moved, latest, active } = usePace();
  const ahead = movedAhead(moved, now) ?? 0;
  const waiting = plan.total > 0 && profile.avoid !== 'pause' && (!latest || !!active);
  return waiting && ahead > 0 ? { at: dayStart(now, ahead), part: movedPart(moved) } : undefined;
}

export type Day = {
  at: number; today: boolean; past: boolean;
  /** Workouts and snacks saved on this day. */ saved: PaceSession[]; snacks: PaceSession[];
  /** Workouts still to do. `moved` marks today's workout after it was moved here, and `part` is its time of day. */
  planned: { plan: PacePlan; moved?: boolean; part?: string }[];
};

/** Monday to Sunday, with what was done and what is still to come on each day. */
export function useDays(): Day[] {
  const { now, history, profile, plan, upcoming, moved, latest, active } = usePace();
  return useMemo(() => {
    const monday = weekStart(now);
    const today = dayStart(now);
    const shift = movedAhead(moved, now) ?? 0;
    const landed = dayStart(now, shift);
    const waiting = plan.total > 0 && profile.avoid !== 'pause' && (!latest || !!active);
    return Array.from({ length: 7 }, (_, i) => {
      const at = dayStart(monday, i);
      const inside = history.filter(item => item.savedAt >= at && item.savedAt < dayStart(at, 1));
      return {
        at, today: at === today, past: at < today, saved: inside.filter(item => !item.snack), snacks: inside.filter(item => item.snack),
        planned: [
          ...waiting && at === landed ? [{ plan, moved: shift > 0, part: movedPart(moved) }] : [],
          ...upcoming.filter(item => item.at === at).map(item => ({ plan: item.plan })),
        ],
      };
    });
  }, [active, history, latest, moved, now, plan, profile, upcoming]);
}

/** What one day holds, in a few words. */
export const dayWord = (day: Day) => day.saved.length ? 'Workout done' : day.planned.length ? day.planned[0].moved ? 'Your moved workout' : 'Workout planned'
  : day.snacks.length ? plural(day.snacks.length, 'short session') : day.past ? 'No workout' : 'Rest day';

/** This week, one day to a column. Finished days are ticked and planned days carry a ring. Tapping a day shows it below. */
export function Week({ days, chosen, choose }: { days: readonly Day[]; chosen: number; choose(at: number): void }) {
  const still = useStill();
  const large = useLarge();
  const scale = Math.min(w.most, Math.max(1, useTextScale()));
  const [width, setWidth] = useState(0);
  const each = width / 7;
  const at = Math.max(0, days.findIndex(day => day.at === chosen));
  const place = useSharedValue(at);
  useEffect(() => { place.value = still ? at : withTiming(at, run(260)); }, [at, place, still]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: place.value * each }] }));
  const mark = w.mark * scale;
  return (
    <View style={s.week} accessibilityRole="radiogroup" accessibilityLabel="This week" onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && <Animated.View pointerEvents="none" style={[s.chosen, { width: each }, slide]} />}
      {days.map(day => {
        const date = new Date(day.at).getDate();
        const on = day.at === chosen;
        const done = day.saved.length > 0;
        return (
          <Tap key={day.at} role="radio" state={{ checked: on }} feel="selection" testID={`day-${new Date(day.at).getDay()}`} style={s.day} give={0.94} onPress={() => choose(day.at)}
            label={`${day.today ? 'Today, ' : ''}${dayName(day.at, 'long')} ${date}. ${dayWord(day)}`} hint="Shows this day">
            <Txt role="small" center color={day.today ? p.theme.accent : p.theme.muted} style={day.today && s.strong}>
              {day.today && !large ? 'Today' : dayName(day.at, large ? 'narrow' : 'short')}
            </Txt>
            <Txt role={large ? 'strong' : 'lead'} center color={day.past && !done ? p.theme.muted : p.theme.ink} style={s.date}>{date}</Txt>
            <View style={{ height: mark, justifyContent: 'center' }}>
              {done ? <View style={[s.done, { width: mark, height: mark, borderRadius: mark }]}><Icon name="check" size={w.icon * scale} color={p.color.chalk} /></View>
                : day.planned.length > 0 ? <View style={[s.planned, day.today && s.now]} /> : null}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

/** "2 done, 1 to come" for the week. */
export function weekWords(days: readonly Day[]) {
  const done = days.reduce((sum, day) => sum + day.saved.length, 0);
  const ahead = days.reduce((sum, day) => sum + day.planned.length, 0);
  return [done ? `${done} done` : '', ahead ? `${ahead} ${done ? 'to come' : 'planned'}` : ''].filter(Boolean).join(', ');
}

const s = StyleSheet.create({
  week: { flexDirection: 'row', marginHorizontal: -p.space.s },
  chosen: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: p.radius.l, backgroundColor: p.theme.card },
  day: { flex: 1, alignItems: 'center', paddingTop: p.space.s, paddingBottom: p.space.xs, gap: p.space.xxs },
  strong: { fontFamily: p.theme.bold },
  date: { fontFamily: p.font.figure },
  done: { backgroundColor: p.theme.action, alignItems: 'center', justifyContent: 'center' },
  planned: { width: w.dot, height: w.dot, borderRadius: w.dot / 2, backgroundColor: p.theme.muted },
  now: { backgroundColor: p.theme.accent },
});
