import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { kgFromDisplay } from '../../features/training/model';
import { dayText } from '../dates';
import type { Journey } from '../model';
import type { BodyLog, Unit } from '../port';
import { shownLoad } from '../weight';
import { Quantity } from '../wheel';
import { displayNumber } from '../wheel/model';
import { ChartLine } from './ChartLine';
import { Pop, useCount, useSeen } from './motion';
import { chart, inks, p } from './progress.tokens';
import { color, s } from './tokens';
import { Action, T, useLayout } from './ui';

const shown = (kg: number, unit: Unit) => Number(shownLoad(kg, unit).toFixed(1));
const short = (day: string) => dayText(day, { month: 'short', day: 'numeric' });
/** Each reading softened by its neighbours, so one odd day never looks like news. */
const smooth = (values: number[]) => values.map((_, i) => {
  const near = values.slice(Math.max(0, i - 1), i + 2);
  return near.reduce((sum, value) => sum + value, 0) / near.length;
});

function Weight({ j, body, today }: { j: Journey; body: BodyLog; today: string }) {
  const { large, width } = useLayout();
  const unit = j.data.prefs.unit;
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  const number = useRef<View>(null);
  const reached = useSeen(number);
  const [draft, setDraft] = useState<number | null>(null);
  const [picked, pick] = useState<string>();
  const entries = body.entries.slice(-16), values = entries.map(entry => shown(entry.kg, unit));
  const latest = entries[entries.length - 1], first = entries[0];
  const open = entries.findIndex(entry => entry.date === picked);
  const at = open < 0 ? values.length - 1 : open;
  const counted = useCount(values[at] ?? 0, reached);
  const checked = latest?.date === today;
  const value = draft ?? (latest ? values[values.length - 1] : unit === 'kg' ? chart.startKg : chart.startLb);
  const gap = Number(((values[at] ?? 0) - (values[0] ?? 0)).toFixed(1));
  const line = open >= 0 ? `Your check-in on ${short(entries[open].date)}`
    : entries.length < 2 ? (checked ? 'Checked in today' : `Checked in ${latest ? short(latest.date) : ''}`)
      : !gap ? `Steady since ${short(first.date)}` : `Gently ${gap < 0 ? 'down' : 'up'} ${displayNumber(Math.abs(gap))} ${unit} since ${short(first.date)}`;
  const trend = smooth(values);
  const low = Math.min(...values), high = Math.max(...values);
  const spread = Math.max(high - low, unit === 'kg' ? chart.spreadKg : chart.spreadLb), middle = (high + low) / 2;
  const stacked = large || width < 350;
  const unchanged = draft === null && checked;
  return <View ref={ref}>
    {latest ? <View style={p.weight}>
      <View>
        <View ref={number} style={p.weightNow} accessible accessibilityLabel={`${displayNumber(values[at])} ${unit}`}>
          <T kind="display">{counted === values[at] ? displayNumber(values[at]) : counted.toFixed(1)}</T>
          <T kind="label">{unit}</T>
        </View>
        <T kind="detail" style={s.muted}>{line}</T>
      </View>
    </View> : <T style={s.top8}>Check in now and then, whenever it suits you. A few check-ins start a trend.</T>}
    {entries.length > 1 && <View style={s.top12}>
      <ChartLine height={chart.bodyPlot} low={middle - spread / 2} high={middle + spread / 2} inks={inks.page} seen={seen} dots={values}
        layers={[{ values: trend, tint: color.action }]} picked={picked} onPick={pick}
        points={entries.map((entry, i) => ({ key: entry.date, label: i === 0 || (entries.length > 5 && i === Math.floor(entries.length / 2)) ? short(entry.date) : '',
          spoken: `${dayText(entry.date)}, ${displayNumber(values[i])} ${unit}` }))} />
    </View>}
    <View style={[p.weighRow, stacked && p.weighTall]}>
      <View style={!stacked && p.weighField}>
        <Quantity variant={j.variant} kind="load" label="Body weight" value={value} unit={unit} onChange={setDraft}
          accent={color.action} ink={color.ink} surface={color.field} />
      </View>
      <Pop mark={checked}><Action kind="secondary" label={checked ? 'Update today' : 'Save check-in'}
        hint={unchanged ? 'Change the weight first.' : undefined}
        onPress={() => {
          if (unchanged) return j.notify('Already saved for today. Change the weight to update it.');
          body.log(kgFromDisplay(value, unit));
          setDraft(null);
          pick(undefined);
          j.notify('Body weight saved for today.');
        }} /></Pop>
    </View>
    <T kind="detail" style={[s.muted, s.top12]}>{entries.length > 1 ? 'Weight moves from day to day. The line shows the slower story.' : 'Weight moves from day to day, so one number is never the whole story.'}{j.data.sample ? ' Kept on this device with your sample.' : ''}</T>
  </View>;
}
/** Body weight over time, with today's check-in right below it. */
export function Body({ j, today }: { j: Journey; today: string }) {
  if (!j.data.body) return null;
  return <View style={p.section}>
    <T kind="title" accessibilityRole="header">Body weight</T>
    <Weight j={j} body={j.data.body} today={today} />
  </View>;
}
