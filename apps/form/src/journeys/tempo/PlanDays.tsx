import React, { useEffect, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { civil, dayText, timeText } from '../dates';
import type { Journey } from '../model';
import { routineFor } from '../sample/routine';
import { Icon } from './Icon';
import { planMotion, planStyle as p, upcoming } from './plan.tokens';
import { Choice, Toss } from './PlanMotion';
import { color, deep, s } from './tokens';
import { T, useLayout } from './ui';
import { spentText } from './WeekBand';

export type PlanDay = { date: string; today: boolean; planned: boolean; done: boolean; name: string; minutes: number; /** What a finished day really took. */ spent?: string; time?: string; from?: string; /** Just turned into a rest day here. */ rest?: boolean };

/** Today, then the next planned days. Today is always offered, even when nothing is planned. */
export function planDays(j: Journey, rested?: string | null): PlanDay[] {
  const { schedule, plan, prefs, history, sample } = j.data;
  const today = schedule?.value?.today ?? civil();
  const rows = schedule?.value?.days ?? [];
  const usual = sample ? routineFor(sample.setup, prefs.restSeconds, history, today) : plan;
  const now = rows.find(row => row.date === today);
  const time = (row: typeof now) => row?.time && row.time.kind !== 'any' ? timeText(row.time) : undefined;
  const sessions = j.week.days.find(day => day.today)?.sessions ?? [];
  const first: PlanDay = { date: today, today: true, planned: now?.status === 'planned', done: now?.status === 'done',
    name: (j.data.paused?.routine ?? plan)?.name ?? '', minutes: (j.data.paused?.routine ?? plan)?.minutes ?? 0, time: time(now), from: now?.movedFrom,
    spent: sessions.length ? spentText(sessions) : undefined };
  return [first, ...rows.filter(row => row.date > today && (row.status === 'planned' || row.date === rested)).slice(0, upcoming - 1).map(row => ({
    date: row.date, today: false, planned: true, rest: row.status !== 'planned', done: false, name: row.planName, minutes: usual?.minutes ?? 0, time: time(row), from: row.movedFrom }))];
}

const state = (day: PlanDay) => day.done ? 'Done' : day.rest || day.today && !day.planned ? 'Rest day' : day.name;
/** A workout is always ready on a rest day, but nobody is expected to do it. */
const length = (day: PlanDay) => day.rest ? '' : day.done ? day.spent ?? '' : day.today && !day.planned && !day.done ? 'Optional' : day.minutes + ' min';
const spoken = (day: PlanDay) => length(day) === 'Optional' ? `Rest day. ${day.name} is ready if you want it, ${day.minutes} minutes` : [state(day), day.done ? day.spent : day.rest ? '' : day.minutes + ' minutes'].filter(Boolean).join(', ');
/** Upcoming workouts, side by side. The chosen day turns deep, like the screens you move on. */
export function PlanDays({ days, chosen, choose }: { days: PlanDay[]; chosen: string; choose(date: string): void }) {
  const { large } = useLayout();
  const row = useRef<ScrollView>(null);
  const at = days.findIndex(day => day.date === chosen);
  useEffect(() => { row.current?.scrollTo({ x: Math.max(0, at - 1) * planMotion.dayStep, animated: true }); }, [at]);
  return <ScrollView horizontal ref={row} style={[p.bleed, s.fit]} contentContainerStyle={p.days} showsHorizontalScrollIndicator={false}
    accessibilityRole="tablist" accessibilityLabel="Upcoming workouts" testID="plan-days">
    {days.map((day, index) => {
      const on = day.date === chosen;
      return <Toss key={day.date} index={index}>
        <Choice accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} onPress={() => choose(day.date)}
          accessibilityLabel={`${day.today ? 'Today, ' : ''}${dayText(day.date)}. ${spoken(day)}`}
          style={[p.day, large && p.dayLarge, on && p.dayOn]}>
          <T kind="small" style={on ? s.honey : s.muted}>{day.today ? 'Today' : dayText(day.date, { weekday: 'short' })}</T>
          <T kind="value" style={on && s.white}>{Number(day.date.slice(-2))}</T>
          {day.done ? <View style={p.dayDone}><Icon name="check" size={14} tint={on ? deep.honey : color.limeInk} /><T kind="small" style={on && s.white}>Done</T></View>
            : <T kind="small" numberOfLines={1} style={on && s.white}>{state(day)}</T>}
          <T kind="small" style={on ? s.soft : s.muted}>{length(day)}</T>
        </Choice>
      </Toss>;
    })}
  </ScrollView>;
}
