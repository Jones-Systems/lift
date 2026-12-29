import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Sideways } from './ChartWeight';
import { p, Txt, useTextScale } from './kit';
import { longMinutes, type Span } from './model';
import { Counter, run, Tap, useSeen, useStill } from './motion';
import type { Column, Needle } from './progressData';
import { g, ink } from './progress.tokens';
import { previewText } from './textSize';

const t = g.time;
/** Workouts and snacks keep these two colours on Progress and in History. */
export const timeInk = { workouts: ink.workouts, snacks: ink.snacks };

/** One stretch of time as a fine upright line. Snacks stand on top of a workout, with a small gap between them. */
function Line({ needle, peak, high, delay, play }: { needle: Needle; peak: number; high: number; delay: number; play: boolean }) {
  const still = useStill();
  const size = (minutes: number) => minutes ? Math.max(t.least, Math.round(minutes / peak * (high - t.gap))) : 0;
  const grown = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (still) grown.value = 1; else if (play) grown.value = withDelay(delay, withTiming(1, run(520))); }, [delay, grown, play, still]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: grown.value }] }));
  if (!needle.work && !needle.snack) return <View style={s.empty} />;
  return (
    <Animated.View style={[s.needle, grow]}>
      {needle.snack > 0 && <View style={[s.line, { height: size(needle.snack), backgroundColor: timeInk.snacks }]} />}
      {needle.work > 0 && <View style={[s.line, { height: size(needle.work), backgroundColor: timeInk.workouts }]} />}
    </Animated.View>
  );
}

/**
 * Time spent moving, day by day as fine lines, gathered under the same days, weeks or months as the weight above.
 * Choosing one here chooses it there too.
 */
export function ChartMinutes({ columns, needles, chosen, onChoose, span, stretch, note, children }: {
  columns: readonly Column[]; needles: readonly (readonly Needle[])[]; chosen: number; onChoose(index: number): void; span: Span; stretch: string; note?: string; children?: ReactNode;
}) {
  const { width: screen } = useWindowDimensions();
  const { ref, seen } = useSeen();
  const [measured, setMeasured] = useState(Math.min(screen, 440) - p.space.l * 2);
  const scale = Math.min(1.4, Math.max(1, useTextScale()));
  const slot = Math.max(measured / Math.max(1, columns.length), t.slot * Math.min(1.3, scale));
  const sum = (key: 'minutes' | 'snackMinutes') => columns.reduce((total, column) => total + column[key], 0);
  const [workouts, snacks] = [sum('minutes'), sum('snackMinutes')];
  const peak = Math.max(1, ...needles.flat().map(needle => needle.work + needle.snack));
  const words = (column: Column) => column.later ? 'Still ahead of you.' : column.minutes + column.snackMinutes === 0 ? 'No minutes here.'
    : [column.minutes ? `${longMinutes(column.minutes)} of workouts` : '', column.snackMinutes ? `${longMinutes(column.snackMinutes)} of short sessions` : ''].filter(Boolean).join(', ') + '.';
  const size = Math.min(p.type.small[0] * previewText, p.type.small[0] * 1.3);
  const part = (label: string, minutes: number, color: string, shown = label) => (
    <View style={s.part} accessible accessibilityLabel={`${label}, ${longMinutes(minutes)}`}>
      <View style={[s.key, { backgroundColor: color }]} />
      <Txt role="detail">{longMinutes(minutes)} <Txt role="detail" color={p.theme.muted}>{shown}</Txt></Txt>
    </View>
  );
  let nth = 0;
  const chart = (
    <View style={[s.row, { width: slot * columns.length }]} accessibilityRole="radiogroup" accessibilityLabel="Minutes. Choose a part to read it.">
      {columns.map((column, i) => {
        const total = column.minutes + column.snackMinutes;
        const on = i === chosen;
        return (
          <Tap key={column.from} role="radio" label={`${column.name}. ${words(column)}`} state={{ checked: on }} feel="selection" give={0.97} onPress={() => onChoose(i)}
            style={[s.slot, { width: slot }, on && s.slotOn]} testID={`time-${i}`}>
            <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[s.number, { fontSize: size }, on && s.on]}>{total ? total.toLocaleString('en-US') : '\u00a0'}</Text>
            <View style={s.needles}>
              {needles[i].map(needle => <Line key={needle.from} needle={needle} peak={peak} high={t.high} play={seen} delay={nth++ * 16} />)}
            </View>
            <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[s.axis, { fontSize: size }, column.current && s.now, on && s.axisOn]}>{column.label}</Text>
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
          <Counter key={span} value={longMinutes(workouts + snacks)} size={t.total} label={`${longMinutes(workouts + snacks)} moving, ${stretch}`} testID="time-total" />
          <Txt role="strong" style={s.unit}>moving {stretch}</Txt>
        </View>
        <View style={s.parts}>{part('workouts', workouts, timeInk.workouts)}{part('snacks', snacks, timeInk.snacks, 'short sessions')}</View>
        <Txt role="small" color={p.theme.muted}>{span === 'lifetime' ? 'Minutes. Each line is about a week.' : 'Minutes. Each line is a day.'}{note ? ` ${note}` : ''}</Txt>
      </View>
      <View ref={ref} collapsable={false} onLayout={event => setMeasured(event.nativeEvent.layout.width)}>
        {slot * columns.length > measured + 1 ? <Sideways>{chart}</Sideways> : chart}
      </View>
      {picked && <Txt role="detail" live><Txt role="detail" style={s.bold}>{picked.name}. </Txt>{words(picked)}</Txt>}
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { gap: p.space.m },
  words: { gap: p.space.xs },
  total: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.space.s },
  unit: { paddingBottom: p.space.xs },
  bold: { fontFamily: p.theme.bold },
  parts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.l },
  part: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, flexShrink: 1 },
  key: { width: t.key, height: t.key, borderRadius: t.key / 2 },
  row: { flexDirection: 'row' },
  slot: { alignItems: 'center', gap: p.space.xs, paddingVertical: p.space.s, borderRadius: p.radius.l },
  slotOn: { backgroundColor: p.theme.card },
  number: { fontFamily: p.font.figure, color: p.theme.muted, textAlign: 'center' },
  on: { color: p.theme.ink, fontFamily: p.font.strong },
  needles: { height: t.high, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-evenly', paddingHorizontal: p.space.xs },
  needle: { gap: t.gap, transformOrigin: 'bottom' },
  line: { width: t.line, borderRadius: t.line / 2 },
  empty: { width: t.line, height: p.size.ring, borderRadius: p.size.ring, backgroundColor: p.theme.line },
  axis: { fontFamily: p.theme.body, color: p.theme.muted, textAlign: 'center' },
  now: { color: p.theme.accent },
  axisOn: { fontFamily: p.theme.bold, color: p.theme.ink },
});
