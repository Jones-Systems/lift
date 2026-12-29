import React, { useEffect, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import { kgFromDisplay } from '../../features/training/model';
import { dayText } from '../dates';
import type { Journey } from '../model';
import type { BodyLog, Unit } from '../port';
import { shownLoad } from '../weight';
import { displayNumber, parseEntry } from '../wheel/model';
import { ChartLine } from './ChartLine';
import { haptic } from '../../features/shared/motion';
import { Icon } from './Icon';
import { Squeeze, useCount, useSeen } from './motion';
import { chart, inks, p } from './progress.tokens';
import { color, s } from './tokens';
import { Action, T, useLayout } from './ui';

const inUnit = (kg: number, unit: Unit) => Number(shownLoad(kg, unit).toFixed(1));
const short = (day: string) => dayText(day, { month: 'short', day: 'numeric' });
/** Each reading softened by its neighbours, so one odd day never looks like news. */
const smooth = (values: number[]) => values.map((_, i) => {
  const near = values.slice(Math.max(0, i - 1), i + 2);
  return near.reduce((sum, value) => sum + value, 0) / near.length;
});

/** Today's weight: large minus and plus that repeat while held, and a number that can be typed. */
function Scale({ value, unit, onChange }: { value: number; unit: Unit; onChange(value: number): void }) {
  const { scale } = useLayout();
  const { min, max, step } = chart.weigh[unit];
  const [typed, enter] = useState<string | null>(null);
  const latest = useRef(value);
  latest.current = value;
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => clearInterval(timer.current);
  useEffect(() => stop, []);
  const set = (next: number) => { latest.current = Math.min(max, Math.max(min, Number(next.toFixed(1)))); onChange(latest.current); };
  const nudge = (by: number) => { enter(null); haptic('selection'); set(latest.current + by * step); };
  const settle = () => {
    const entry = typed === null ? null : parseEntry(typed, { min, max, step, suffix: unit });
    if (entry !== null) set(entry);
    enter(null);
  };
  const shown = typed ?? displayNumber(value), size = p.scaleInput.fontSize * scale;
  const key = (by: 1 | -1) => <Squeeze accessibilityRole="button" accessibilityLabel={`${by < 0 ? 'Decrease' : 'Increase'} body weight`} onPress={() => nudge(by)}
    delayLongPress={350} onLongPress={() => { stop(); timer.current = setInterval(() => nudge(by), chart.repeat); }} onPressOut={stop} style={p.scaleKey}>
    <Icon name={by < 0 ? 'minus' : 'plus'} tint={color.action} />
  </Squeeze>;
  return <View style={p.scaleField}>
    {key(-1)}
    <View style={p.scaleValue}>
      <TextInput accessibilityLabel={`Body weight, ${unit}`} value={shown} inputMode="decimal" returnKeyType="done" selectTextOnFocus
        onChangeText={enter} onBlur={settle} onSubmitEditing={settle} style={[p.scaleInput, { fontSize: size, width: (Math.max(3, shown.length) + 0.4) * size * chart.inputDigit }]} />
      <T kind="label">{unit}</T>
    </View>
    {key(1)}
  </View>;
}

function Weight({ j, body, today }: { j: Journey; body: BodyLog; today: string }) {
  const unit = j.data.prefs.unit;
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  const number = useRef<View>(null);
  const reached = useSeen(number);
  const [draft, setDraft] = useState<number | null>(null);
  const [picked, pick] = useState<string>();
  /** What today's check-in said before the last update, to go back to. */
  const [before, setBefore] = useState<number | 'none' | null>(null);
  const entries = body.entries.slice(-16), values = entries.map(entry => inUnit(entry.kg, unit));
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
      <ChartLine label="Body weight" height={chart.bodyPlot} low={middle - spread / 2} high={middle + spread / 2} inks={inks.page} seen={seen} dots={values}
        layers={[{ values: trend, tint: color.action }]} picked={picked} onPick={pick} ends={[displayNumber(values[0]), displayNumber(values[values.length - 1])]}
        points={entries.map((entry, i) => ({ key: entry.date, label: i === 0 || i === entries.length - 1 ? short(entry.date) : '',
          spoken: `${dayText(entry.date)}, ${displayNumber(values[i])} ${unit}` }))} />
    </View>}
    <View style={p.weigh}>
      <Scale value={value} unit={unit} onChange={setDraft} />
      <Action kind="secondary" label={checked ? 'Update today’s check-in' : 'Save today’s check-in'} reason={unchanged ? 'Saved for today. Change the weight to update it.' : undefined}
        onPress={() => {
          setBefore(checked ? latest.kg : 'none');
          body.log(kgFromDisplay(value, unit));
          setDraft(null);
          pick(undefined);
        }} />
      {unchanged && before !== null && (before !== 'none' || body.remove) && <Action kind="chip" icon="replay"
        label={before === 'none' ? 'Undo today’s check-in' : `Back to ${displayNumber(inUnit(before, unit))} ${unit}`}
        style={s.start} onPress={() => { if (before === 'none') body.remove?.(); else body.log(before); setBefore(null); setDraft(null); }} />}
    </View>
    <T kind="detail" style={[s.muted, s.top12]}>{entries.length > 1 ? 'Weight moves from day to day. The line smooths out the daily ups and downs.' : 'Weight moves from day to day, so one number is never the whole story.'}{j.data.sample ? ' It stays on this device.' : ''}</T>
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
