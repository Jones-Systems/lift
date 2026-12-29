import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { Journey } from '../model';
import type { Unit, Weighing } from '../port';
import { kgFromDisplay } from '../../features/training/model';
import { shownLoad } from '../weight';
import { Quantity } from '../wheel';
import { displayNumber } from '../wheel/model';
import { dateText } from './records';
import { chart, type Styles } from './tokens';

const shown = (kg: number, unit: Unit) => Number(shownLoad(kg, unit).toFixed(1));

/** A quiet line through the check-ins in range. It reads as a trend, never as a target. */
function Line({ s, entries, unit }: { s: Styles; entries: Weighing[]; unit: Unit }) {
  const [width, setWidth] = useState(chart.width);
  const values = entries.map(entry => shown(entry.kg, unit));
  const low = Math.min(...values), high = Math.max(...values);
  const spread = Math.max(high - low, chart.bodySpread);
  const { inset, body: height } = chart;
  const points = values.map((value, i) => ({
    x: inset + (width - inset * 2) * (values.length > 1 ? i / (values.length - 1) : 0.5),
    y: inset + (height - inset * 2) * (1 - (value - (low + high - spread) / 2) / spread),
  }));
  const path = points.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ');
  const last = points[points.length - 1];
  return <View accessible accessibilityRole="image" onLayout={({ nativeEvent: { layout } }) => {
    if (layout.width > inset * 2) setWidth(layout.width);
  }} accessibilityLabel={`Body weight trend, ${entries.length} check-ins, from ${displayNumber(values[0])} to ${displayNumber(values[values.length - 1])} ${unit}`}>
    <Svg width={chart.stretch} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Path d={`M${inset} ${height - inset}H${width - inset}`} stroke={s.c.rule} strokeWidth={chart.grid} />
      <Path d={path} fill="none" stroke={s.c.line} strokeWidth={s.stroke} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={last.x} cy={last.y} r={s.harbor ? chart.picked : chart.cursor} fill={s.c.accent} stroke={s.c.line} strokeWidth={s.harbor ? 0 : s.stroke} />
    </Svg>
  </View>;
}

export function BodyWeight({ j, s, start, today }: { j: Journey; s: Styles; start: string; today: string }) {
  const body = j.data.body;
  const unit = j.data.prefs.unit;
  const [draft, setDraft] = useState<number | null>(null);
  if (!body) return null;
  const entries = body.entries;
  const latest = entries[entries.length - 1];
  const range = entries.filter(entry => entry.date >= start && entry.date <= today);
  const first = range[0];
  const value = draft ?? (latest ? shown(latest.kg, unit) : unit === 'kg' ? chart.startKg : chart.startLb);
  const change = range.length > 1 && latest ? shown(latest.kg, unit) - shown(first.kg, unit) : null;
  const checkedToday = latest?.date === today;
  const changeText = change === null ? '' : ` · ${change > 0 ? '+' : change < 0 ? '−' : '±'}${displayNumber(Number(Math.abs(change).toFixed(1)))} ${unit} since ${dateText(first.date)}`;
  const unchanged = draft === null && checkedToday;
  return <View style={s.rule}>
    <Text accessibilityRole="header" style={s.section}>Body weight</Text>
    {latest ? <View style={s.stacked}>
      <View style={s.flow}>
        <Text style={s.figure}>{displayNumber(shown(latest.kg, unit))}</Text>
        <Text style={s.label}>{unit}</Text>
      </View>
      <Text style={s.meta}>{(checkedToday ? 'Checked in today' : 'Last check-in ' + dateText(latest.date)) + changeText}</Text>
    </View> : <Text style={s.body}>Check in now and then. A few check-ins start a trend.</Text>}
    {range.length > 1 && <Line s={s} entries={range} unit={unit} />}
    <View style={s.weigh}>
      <Text style={s.label}>{checkedToday ? 'Today’s check-in' : 'Check in today'}</Text>
      <View style={s.weighField}>
        <Quantity variant={j.variant} kind="load" label="Body weight" value={value} unit={unit} onChange={setDraft}
          accent={s.c.action} ink={s.c.ink} surface={s.c.soft} />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={checkedToday ? 'Update today’s check-in' : 'Save check-in'}
        accessibilityState={{ disabled: unchanged }} disabled={unchanged}
        onPress={() => { body.log(kgFromDisplay(value, unit)); setDraft(null); j.notify('Body weight saved for today.'); }}
        style={({ pressed }) => [s.button, s.cta, (pressed || unchanged) && s.feedback]}>
        <Text style={[s.label, s.link, s.centered]}>{checkedToday ? 'Update today’s check-in' : 'Save check-in'}</Text>
      </Pressable>
    </View>
    <Text style={s.meta}>Weight moves day to day. The trend matters more than any one reading.{j.data.sample ? ' Kept on this device with your sample.' : ''}</Text>
  </View>;
}
