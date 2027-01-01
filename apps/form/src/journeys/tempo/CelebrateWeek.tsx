import React, { useEffect } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { dayText } from '../dates';
import type { Day, Journey } from '../model';
import { count } from '../progress/records';
import { Icon } from './Icon';
import { r, show } from './receipt.tokens';
import { color, mist, s } from './tokens';
import { T } from './ui';

/** A day fills from its base when it has a workout in it. Today comes last, as the total arrives. */
function DayMark({ day, index, low }: { day: Day; index: number; low: boolean }) {
  const quiet = useReduceMotion();
  const at = useSharedValue(quiet && day.done ? 1 : 0);
  useEffect(() => {
    const to = Number(day.done);
    at.value = quiet ? to : withDelay(day.today ? show.today : index * show.day, withTiming(to, { duration: show.fill, easing: Easing.out(Easing.cubic) }));
  }, [at, day.done, day.today, index, quiet]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleY: at.value }] }));
  const mark = useAnimatedStyle(() => ({ opacity: at.value }));
  return <View style={r.day} accessible accessibilityLabel={`${dayText(day.iso, { weekday: 'long' })}, ${day.done ? 'done' : day.planned ? 'planned' : 'no workout'}${day.today ? ', today' : ''}`}>
    <View style={[r.dayMark, low && r.dayMarkShort, !day.done && day.planned && r.dayPlanned]}>
      <Animated.View style={[r.dayFill, fill]} />
      {day.done && <Animated.View style={mark}><Icon name="check" size={20} tint={color.surface} /></Animated.View>}
    </View>
    <T kind="tab" maxFontSizeMultiplier={1.2} style={{ color: day.today ? mist.ink : mist.soft }}>{day.name}</T>
  </View>;
}

/** The week with this workout in it. */
export function CelebrateWeek({ j }: { j: Journey }) {
  const low = useWindowDimensions().height < show.short;
  const { target, completed, days } = j.week;
  return <View style={[r.week, low && r.weekLow]}>
    <View style={r.weekHead}>
      <T kind="label" accessibilityRole="header" accessibilityLabel="This week">This week</T>
      <T kind="label" style={s.soft}>{target && completed <= target ? `${completed} of ${count(target, 'day')} done` : `${count(completed, 'day')} done`}</T>
    </View>
    <View style={r.days}>{days.map((day, i) => <DayMark key={day.iso} day={day} index={i} low={low} />)}</View>
  </View>;
}

/** What comes next in the plan, so the workout ends with a day to look forward to. */
export function CelebrateNext({ j }: { j: Journey }) {
  const { value } = j.data.schedule ?? {};
  const next = value?.days.filter(day => day.status === 'planned' && day.date > value.today).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!next) return null;
  return <View style={r.next}>
    <Icon name="plan" size={22} tint={color.action} />
    <T style={s.shrink}>{`Next is ${next.planName} on ${dayText(next.date, { weekday: 'long', month: 'long', day: 'numeric' })}.`}</T>
  </View>;
}
