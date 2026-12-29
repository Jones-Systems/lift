import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { WEEKDAY_SHORT, WEEKDAY_LONG, shortDay, longDate } from '../../features/onboarding/v3/weekPlacement';
import { Icon } from '../../features/shared/icons';
import { haptic } from '../../features/shared/motion';
import type { Plan, Profile, Theme } from '../contract';
import { Type } from '../kit';
import { WeekList } from '../pace/setupWeek';
import { useStudioFontScale } from '../typeScale';
import { LinkRow } from './Choices';
import { comingWeek, countLabel, dayNames, workoutSize } from './model';

type ScheduleProps = { theme: Theme; profile: Profile };

export function WeekStrip({ theme, profile, today }: ScheduleProps & { today: Date }) {
  const { days } = profile;
  const week = comingWeek(today);
  const { width } = useWindowDimensions();
  const fontScale = useStudioFontScale();
  const grove = theme.id === 'grove';
  const selectedDates = week.filter(({ day }) => days.includes(day));
  const label = `Today, ${longDate(today)}. Workout days, ${selectedDates.map(({ date }) => longDate(date)).join(', ')}`;
  if (fontScale > 1.15 || width < 365) {
    return (
      <View accessible accessibilityLabel={label} style={s.list}>
        {week.map(({ date, day }, index) => {
          const on = days.includes(day);
          if (!on && index !== 0) return null;
          return (
            <View key={day} style={s.date}>
              <Icon name={on ? 'dumbbell' : 'circle-dashed'} color={on ? theme.action : theme.muted} size={21} />
              <Type theme={theme} style={s.shrink}>{index === 0 ? 'Today · ' : ''}{shortDay(date)}{!on ? ' · Open' : ''}</Type>
            </View>
          );
        })}
      </View>
    );
  }
  return (
    <View style={s.strip} accessible accessibilityLabel={label}>
      {week.map(({ day }, index) => {
        const selected = days.includes(day);
        return (
          <View key={day} style={[s.day, index === 0 && s.today]}>
            <Type theme={theme} role="caption" color={selected ? theme.ink : theme.muted}
              style={index === 0 ? { fontFamily: theme.bold } : undefined}>{index === 0 ? 'Today' : WEEKDAY_SHORT[day]}</Type>
            <View style={[s.marker, grove && s.groveMarker, {
              backgroundColor: selected ? theme.action : theme.paper,
              borderColor: selected ? theme.action : theme.line,
            }]}>
              {selected && <Icon name="dumbbell" size={15} color={theme.onAction} />}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function WeekTotal({ theme, profile }: ScheduleProps) {
  const { days, minutes } = profile;
  return (
    <View accessibilityLiveRegion="polite" aria-live="polite" style={s.summary}>
      <Type theme={theme} role="strong">{countLabel(days.length, 'workout')} a week</Type>
      <Type theme={theme} color={theme.muted}>{days.length * minutes} min total</Type>
    </View>
  );
}

type WeekProps = ScheduleProps & {
  today: Date;
  plan: Plan;
  change(days: number[]): void;
  edit(step: 'days' | 'minutes'): void;
};

// While moving a workout, keep its original slot in the plan until a destination
// is picked. Leaving the screen with an open selection never removes a workout.
export function Week({ theme, profile, plan, today, change, edit }: WeekProps) {
  const { days, minutes } = profile;
  const fontScale = useStudioFontScale();
  const [origin, setOrigin] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [before, setBefore] = useState<number[]>();

  function pick(day: number) {
    let message: string;
    setBefore(origin !== null && !days.includes(day) ? days : undefined);
    if (day === origin) {
      setOrigin(null);
      message = `Kept ${WEEKDAY_LONG[day]}.`;
    } else if (days.includes(day)) {
      setOrigin(day);
      message = `Move ${WEEKDAY_LONG[day]} to an open day. Tap it again to cancel.`;
    } else if (origin !== null) {
      change(days.map(d => d === origin ? day : d).sort((a, b) => a - b));
      setOrigin(null);
      message = `Moved ${WEEKDAY_LONG[origin]} to ${WEEKDAY_LONG[day]}.`;
    } else {
      message = 'Pick the workout you want to move first.';
    }
    setNotice(message);
    haptic('selection');
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }

  if (theme.id === 'pace') return <WeekList profile={profile} today={today} origin={origin} notice={notice} pick={pick} edit={edit}
    undo={before && (() => { change(before); setBefore(undefined); setNotice('Back to how it was.'); haptic('selection'); })} />;

  return (
    <View style={s.week}>
      <WeekTotal theme={theme} profile={profile} />
      {profile.avoid !== 'pause' && plan.total > 0 && (
        <Type theme={theme}>{plan.name} · {workoutSize(plan)} per workout</Type>
      )}
      <View accessibilityLiveRegion="polite" aria-live="polite">
        <Type theme={theme} color={notice ? theme.action : theme.muted}>
          {notice || 'To move a workout, tap it and then an open day.'}
        </Type>
      </View>
      <View>
        {comingWeek(today).map(({ day, date }, index) => {
          const selected = origin === day;
          const on = days.includes(day);
          const movable = !on && origin !== null;
          const action = selected ? 'Cancel move' : on ? `${minutes} min` : movable ? 'Move here' : 'Open';
          const hint = on ? selected ? 'Keep this workout here' : 'Select this workout to move it'
            : movable ? 'Place the selected workout here' : 'Select a workout first to move it here';
          return (
            <Pressable key={day} testID={`intake-week-${day}`} accessibilityRole="button"
              accessibilityState={{ selected }} accessibilityHint={hint}
              {...(Platform.OS === 'web' && { 'aria-pressed': selected })}
              accessibilityLabel={`${index === 0 ? 'Today, ' : ''}${longDate(date)}, ${action}`} onPress={() => pick(day)}
              style={({ pressed }) => [
                s.row, fontScale > 1.25 && s.stacked,
                { borderColor: theme.line, borderRadius: selected ? theme.radius : 0 },
                (pressed || selected) && { backgroundColor: theme.soft },
              ]}>
              <View style={s.date}>
                <Icon name={on ? 'dumbbell' : movable ? 'circle-plus' : 'circle-dashed'}
                  color={on || movable ? theme.action : theme.muted} size={21} />
                <Type theme={theme} role={on ? 'strong' : 'body'} color={on ? theme.ink : theme.muted}
                  style={s.shrink}>{index === 0 ? 'Today · ' : ''}{shortDay(date)}</Type>
              </View>
              <Type theme={theme} color={selected || movable ? theme.action : on ? theme.ink : theme.muted}>
                {action}
              </Type>
            </Pressable>
          );
        })}
        <LinkRow theme={theme} title="Workout days" text={dayNames(days, today)} onPress={() => edit('days')}
          action="Edit" testID="intake-edit-days" />
        <LinkRow theme={theme} title="Time per workout" text={`${minutes} min`} onPress={() => edit('minutes')}
          action="Edit" testID="intake-edit-minutes" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  week: { gap: v3.space.s12 },
  list: { gap: v3.space.s8 },
  strip: { flexDirection: 'row', justifyContent: 'space-between', gap: v3.space.s4 },
  day: { flex: 1, gap: v3.space.s6, alignItems: 'center' },
  today: { flex: 1.35 },
  marker: { width: v3.size.pt28, height: v3.size.pt28, borderRadius: v3.radius.r14, borderWidth: v3.stroke.outline, alignItems: 'center', justifyContent: 'center' },
  groveMarker: { borderTopRightRadius: v3.radius.r4, borderBottomLeftRadius: v3.radius.r4 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: v3.space.s8 },
  row: { minHeight: v3.size.pt49, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: v3.space.s8, paddingVertical: v3.space.s8, gap: v3.space.s4, borderBottomWidth: v3.stroke.line },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  date: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, maxWidth: '100%' },
  shrink: { flexShrink: 1 },
});
