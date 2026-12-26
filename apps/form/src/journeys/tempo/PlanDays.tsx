import React, { useEffect, useId, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { civil, dayText, shift, timeText } from '../dates';
import type { Journey } from '../model';
import { routineFor } from '../sample/routine';
import { Icon } from './Icon';
import { Squeeze } from './motion';
import { planMotion, planStyle as p, ring, upcoming } from './plan.tokens';
import { Pulled, Toss } from './PlanMotion';
import { band, color, pigments, s } from './tokens';
import { T, useLayout } from './ui';

export type PlanDay = { date: string; today: boolean; planned: boolean; done: boolean; name: string; minutes: number; time?: string; from?: string };

/** Today, then the next planned days. Today is always offered, even when nothing is planned. */
export function planDays(j: Journey): PlanDay[] {
  const { schedule, plan, prefs, history, sample } = j.data;
  const today = schedule?.value?.today ?? civil();
  const rows = schedule?.value?.days ?? [];
  const usual = sample ? routineFor(sample.setup, prefs.restSeconds, history, today) : plan;
  const now = rows.find(row => row.date === today);
  const time = (row: typeof now) => row?.time && row.time.kind !== 'any' ? timeText(row.time) : undefined;
  const first: PlanDay = { date: today, today: true, planned: now?.status === 'planned', done: now?.status === 'done',
    name: (j.data.paused?.routine ?? plan)?.name ?? '', minutes: (j.data.paused?.routine ?? plan)?.minutes ?? 0, time: time(now), from: now?.movedFrom };
  return [first, ...rows.filter(row => row.date > today && row.status === 'planned').slice(0, upcoming - 1).map(row => ({
    date: row.date, today: false, planned: true, done: false, name: row.planName, minutes: usual?.minutes ?? 0, time: time(row), from: row.movedFrom }))];
}

const hues = ['blue', 'lime', 'ice'] as const;
const shape = { x: ring.x, y: ring.y, width: ring.w, height: ring.h, rx: ring.r, fill: 'none' } as const;
/** The grip marks at the foot of the band follow its curve. */
const grips = [-30, -18, -6, 6, 18, 30].map(degrees => {
  const x = Math.sin(degrees * Math.PI / 180), y = Math.cos(degrees * Math.PI / 180);
  const point = (reach: number) => `${ring.x + ring.w / 2 + x * reach} ${ring.y + ring.h - ring.r + y * reach}`;
  return `M${point(ring.r - 3.5)}L${point(ring.r + 3.5)}`;
}).join('');
function Ring({ hue, on }: { hue: (typeof hues)[number]; on: boolean }) {
  const id = 'day' + useId().replace(/[^a-z0-9]/gi, '');
  const stops = (rows: readonly (readonly [number, string, number?])[]) => rows.map(([offset, tint, opacity = 1]) =>
    <Stop key={offset} offset={offset} stopColor={tint} stopOpacity={opacity} />);
  return <Svg width="100%" height="100%" viewBox={`0 0 ${ring.width} ${ring.height}`} accessible={false}>
    <Defs>
      <LinearGradient id={id + 'body'} x1="0" y1="0" x2="1" y2="0.25">{stops(pigments[hue])}</LinearGradient>
      <LinearGradient id={id + 'rim'} x1="0" y1="0" x2="1" y2="1">{stops(pigments.rim)}</LinearGradient>
    </Defs>
    <Rect {...shape} fill={on ? color.action : color.surface} />
    <Rect {...shape} stroke={`url(#${id}body)`} strokeWidth={ring.band} />
    <G transform="translate(-3.4 -3.4)"><Rect {...shape} x={ring.x + 0.6} y={ring.y + 0.6} width={ring.w + 5.6} height={ring.h + 5.6} rx={ring.r + 3}
      stroke={`url(#${id}rim)`} strokeWidth={ring.rim} /></G>
    <Path d={grips} stroke={band.grip} strokeOpacity={0.22} strokeWidth={ring.rim} strokeLinecap="round" />
  </Svg>;
}

const state = (day: PlanDay) => day.done ? 'Done' : day.today && !day.planned ? 'Rest day' : day.name;
/** A workout is always ready on a rest day, but nobody is expected to do it. */
const length = (day: PlanDay) => day.today && !day.planned && !day.done ? 'Optional' : day.minutes + ' min';
const spoken = (day: PlanDay) => length(day) === 'Optional' ? `Rest day. ${day.name} is ready if you want it, ${day.minutes} minutes` : `${state(day)}, ${day.minutes} minutes`;
/** Upcoming workouts as a row of bands. The small slanted marks between them are the rest days. */
export function PlanDays({ days, chosen, choose }: { days: PlanDay[]; chosen: string; choose(date: string): void }) {
  const { large } = useLayout();
  const row = useRef<ScrollView>(null);
  const at = days.findIndex(day => day.date === chosen);
  useEffect(() => { row.current?.scrollTo({ x: Math.max(0, at - 1) * planMotion.dayStep, animated: true }); }, [at]);
  return <ScrollView horizontal ref={row} style={[p.bleed, s.fit]} contentContainerStyle={p.days} showsHorizontalScrollIndicator={false}
    accessibilityRole="tablist" accessibilityLabel="Upcoming workouts" testID="plan-days">
    {days.map((day, index) => {
      const on = day.date === chosen;
      const before = days[index - 1];
      let rests = 0;
      while (before && shift(before.date, rests + 1) < day.date) rests++;
      return <Toss key={day.date} index={index} style={p.dayPair}>
        {index > 0 && <View aria-hidden style={[p.between, large && p.betweenLarge]}>
          {Array.from({ length: Math.min(rests, 4) }, (_, i) => <View key={i} style={p.restMark} />)}
        </View>}
        <Squeeze accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} onPress={() => choose(day.date)}
          accessibilityLabel={`${day.today ? 'Today, ' : ''}${dayText(day.date)}. ${spoken(day)}`}
          style={[p.day, large && p.dayLarge]}>
          <View style={[p.ring, large && p.ringLarge]}>
            <Pulled on={on} style={StyleSheet.absoluteFill}><Ring hue={hues[index % hues.length]} on={on} /></Pulled>
            <T kind="small" style={on && s.white}>{day.today ? 'Today' : dayText(day.date, { weekday: 'short' })}</T>
            <T kind="sub" style={[s.tabular, on && s.white]}>{Number(day.date.slice(-2))}</T>
          </View>
          <View style={p.dayWords}>
            {day.done ? <View style={s.inline}><Icon name="check" size={14} tint={color.limeInk} /><T kind="small">Done</T></View>
              : <T kind="small" numberOfLines={1}>{state(day)}</T>}
            <T kind="small" style={s.muted}>{length(day)}</T>
          </View>
        </Squeeze>
      </Toss>;
    })}
  </ScrollView>;
}
