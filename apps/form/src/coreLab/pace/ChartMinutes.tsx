import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Sideways } from './ChartLanes';
import { p, Txt, useTextScale } from './kit';
import { longMinutes } from './model';
import { Counter, run, Tap, useSeen, useStill } from './motion';
import type { Column } from './progressData';
import { g } from './progress.tokens';
import { previewText } from './textSize';

const t = g.time;
/** Workouts and snacks keep these two colours on Progress and in History. */
export const timeInk = { workouts: p.color.denim, snacks: p.color.sun };

/** Minutes, as filled height. A few minutes still show, however tall the others are. */
const filled = (minutes: number, peak: number) => minutes ? Math.max(t.least, Math.round(minutes / peak * t.high)) : 0;

/** One tall glass of time. Workouts fill it from the bottom, and snacks rest on top of them. */
function Well({ workouts, snacks, play, delay, later }: { workouts: number; snacks: number; play: boolean; delay: number; later: boolean }) {
  const still = useStill();
  const [work, all] = [useSharedValue(still ? workouts : 0), useSharedValue(still ? workouts + snacks : 0)];
  useEffect(() => {
    if (still) { work.value = workouts; all.value = workouts + snacks; return; }
    if (!play) return;
    work.value = withDelay(delay, withTiming(workouts, run(620)));
    all.value = withDelay(delay, withTiming(workouts + snacks, run(820)));
  }, [all, delay, play, snacks, still, work, workouts]);
  const below = useAnimatedStyle(() => ({ transform: [{ translateY: t.high - work.value }] }));
  const above = useAnimatedStyle(() => ({ transform: [{ translateY: t.high - all.value }] }));
  return (
    <View style={[s.well, later && s.later]}>
      <Animated.View style={[s.fill, s.snacks, above]} />
      {/* A thin line of the glass keeps the two apart, so they never rely on colour alone. */}
      <Animated.View style={[s.fill, s.workouts, workouts > 0 && snacks > 0 && s.apart, below]} />
    </View>
  );
}

/**
 * Time spent moving, for each day, week or month on screen. Every number sits on one line above the glasses, so
 * they read across like a row of figures. A chosen bar is chosen in the weight chart too.
 */
export function ChartMinutes({ columns, chosen, onChoose, each, stretch, note, children }: {
  columns: readonly Column[]; chosen: number; onChoose(index: number): void; /** What one bar stands for. */ each: 'day' | 'week' | 'month'; stretch: string; note?: string; children?: ReactNode;
}) {
  const { width: screen } = useWindowDimensions();
  const { ref, seen } = useSeen();
  const [measured, setMeasured] = useState(Math.min(screen, 440) - p.space.l * 2);
  const scale = Math.min(1.4, Math.max(1, useTextScale()));
  const size = t.slot * Math.min(1.2, scale);
  const width = Math.max(measured, columns.length * size);
  const sum = (key: 'minutes' | 'snackMinutes') => columns.reduce((total, column) => total + column[key], 0);
  const [workouts, snacks] = [sum('minutes'), sum('snackMinutes')];
  const peak = Math.max(1, ...columns.map(column => column.minutes + column.snackMinutes));
  const words = (column: Column) => column.later ? 'Still ahead of you.' : column.minutes + column.snackMinutes === 0 ? 'No minutes here.'
    : [column.minutes ? `${longMinutes(column.minutes)} of workouts` : '', column.snackMinutes ? `${longMinutes(column.snackMinutes)} of snacks` : ''].filter(Boolean).join(', ') + '.';
  const drawn = p.type.small[0] * previewText;
  const part = (label: string, minutes: number, color: string) => (
    <View style={s.part} accessible accessibilityLabel={`${label}, ${longMinutes(minutes)}`}>
      <View style={[s.key, { backgroundColor: color }]} />
      <Txt role="detail"><Txt role="strong">{longMinutes(minutes)}</Txt> {label}</Txt>
    </View>
  );
  const chart = (
    <View style={[s.row, { width }]} accessibilityRole="radiogroup" accessibilityLabel="Minutes. Choose a bar to read it.">
      {columns.map((column, i) => {
        const total = column.minutes + column.snackMinutes;
        const on = i === chosen;
        return (
          <Tap key={column.from} role="radio" label={`${column.name}. ${words(column)}`} state={{ checked: on }} feel="selection" give={0.95} onPress={() => onChoose(i)} style={s.slot} testID={`time-${i}`}>
            <Text maxFontSizeMultiplier={1.4} numberOfLines={1} style={[s.number, { fontSize: Math.min(drawn, p.type.small[0] * 1.4) }, on && s.on]}>{total ? total.toLocaleString('en-US') : '\u00a0'}</Text>
            <Well workouts={filled(column.minutes, peak)} snacks={filled(column.snackMinutes, peak)} play={seen} delay={i * 45} later={column.later} />
            <View style={[s.day, on && s.dayOn]}>
              <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[s.axis, { fontSize: Math.min(drawn, p.type.small[0] * 1.3) }, column.current && s.now, on && s.axisOn]}>{column.label}</Text>
            </View>
          </Tap>
        );
      })}
    </View>
  );
  const picked = columns[chosen];
  return (
    <View style={s.panel}>
      <View style={s.words}>
        <View style={s.total}>
          <Counter value={longMinutes(workouts + snacks)} size={t.total} label={`${longMinutes(workouts + snacks)} moving, ${stretch}`} testID="time-total" />
          <Txt role="strong" style={s.unit}>moving {stretch}</Txt>
        </View>
        {!!note && <Txt role="detail" color={p.theme.muted}>{note}</Txt>}
        <View style={s.parts}>{part('workouts', workouts, timeInk.workouts)}{part('snacks', snacks, timeInk.snacks)}</View>
      </View>
      <Txt role="small" color={p.theme.muted} style={s.each}>Minutes each {each}</Txt>
      <View ref={ref} collapsable={false} onLayout={event => setMeasured(event.nativeEvent.layout.width)}>
        {width > measured + 1 ? <Sideways>{chart}</Sideways> : chart}
      </View>
      {picked && <Txt role="detail" live><Txt role="strong">{picked.name}. </Txt>{words(picked)}</Txt>}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { marginHorizontal: -p.space.l, paddingHorizontal: p.space.l, paddingTop: p.space.ml, paddingBottom: p.space.xl, gap: p.space.m, backgroundColor: p.color.skyBed, borderTopRightRadius: t.bend },
  words: { gap: p.space.xs },
  total: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: p.space.s },
  unit: { paddingBottom: p.space.xs + p.space.xxs },
  each: { marginBottom: -p.space.s },
  parts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.l },
  part: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, flexShrink: 1 },
  key: { width: t.key, height: t.key, borderRadius: t.key / 2 },
  row: { flexDirection: 'row' },
  slot: { flex: 1, alignItems: 'center' },
  number: { fontFamily: p.font.figure, color: p.theme.muted, textAlign: 'center', paddingBottom: p.space.xs },
  on: { color: p.theme.ink },
  well: { width: t.well, height: t.high, borderRadius: t.well / 2, backgroundColor: p.theme.card, overflow: 'hidden' },
  later: { opacity: t.later },
  fill: { position: 'absolute', left: 0, right: 0, top: 0, height: t.high },
  workouts: { backgroundColor: timeInk.workouts },
  snacks: { backgroundColor: timeInk.snacks },
  apart: { borderTopWidth: t.gap, borderTopColor: p.theme.card },
  day: { marginTop: p.space.xs, paddingHorizontal: p.space.s, paddingVertical: p.space.xxs, borderRadius: p.radius.pill },
  dayOn: { backgroundColor: p.theme.ink },
  axis: { fontFamily: p.theme.body, color: p.theme.muted, textAlign: 'center' },
  now: { fontFamily: p.theme.bold, color: p.theme.accent },
  axisOn: { fontFamily: p.theme.bold, color: p.theme.paper },
});
