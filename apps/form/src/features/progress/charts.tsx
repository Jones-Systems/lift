// Trends charts on Open Mat tokens. One series each, so one hue: the current or chosen mark is darker, and every value is
// also available as text (direct labels, plus the full list in the accessibility label).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { tabular, useTextScale } from '../../variants/a/theme';
import { L, t } from '../shared/tokens';
import { PlainAction, Txt, useUiCustomization } from '../shared/ui';
import type { Bar, LiftPoint } from './model';

const plotHeight = L.chart.maxBarHeight;

export function PeriodBars({ bars, summary, testID }: { bars: readonly Bar[]; summary: string; testID?: string }) {
  const top = Math.max(1, ...bars.map(bar => bar.value ?? 0));
  const { large } = useTextScale();
  const { theme } = useUiCustomization();
  const color = (index: number) => index === bars.length - 1
    ? theme ? { backgroundColor: theme.chartSelected } : s.barCurrent
    : theme && { backgroundColor: theme.chart };
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={`${summary} ${bars.map(bar => `${bar.label}: ${bar.value === null ? 'not available' : bar.text}`).join(', ')}.`}
      style={large ? s.rows : s.bars}>
      {bars.map((bar, index) => large ? (
        // Side by side, the columns are too narrow for large words, so each bar lies under its own.
        <View key={bar.key} style={s.lying}>
          <View style={s.words}>
            <Txt role="caption" tone="secondary">{bar.label}</Txt>
            <Txt role="meta" style={tabular}>{bar.text}</Txt>
          </View>
          {bar.value ? <View style={[s.fill, color(index), { width: `${100 * bar.value / top}%` }]} /> : null}
        </View>
      ) : (
        <View key={bar.key} style={s.column}>
          <Txt role="meta" style={tabular} numberOfLines={1}>{bar.text}</Txt>
          <View style={s.plot}>
            {bar.value ? <View style={[s.bar, color(index), { height: Math.max(t.space.s4, plotHeight * bar.value / top) }]} /> : null}
          </View>
          <Txt role="caption" tone="secondary" numberOfLines={1}>{bar.label}</Txt>
        </View>
      ))}
    </View>
  );
}

/** Equally spaced observations. Touch or drag to read one, or step through them with a screen reader. */
export function LiftLine({ points, name, testID, correction }: {
  points: readonly LiftPoint[]; name: string; testID?: string; correction?: { enabled: boolean; select(key: string): void };
}) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const found = points.findIndex(point => point.key === picked);
  const index = found < 0 ? points.length - 1 : found;
  const point = points[index]!;
  const inset = t.space.s12, inner = Math.max(0, width - inset * 2);
  const values = points.map(item => item.value), low = Math.min(...values), high = Math.max(...values);
  const x = (i: number) => inset + (points.length === 1 ? inner / 2 : inner * i / (points.length - 1));
  const y = (value: number) => inset + (plotHeight - inset * 2) * (high === low ? 0.5 : (high - value) / (high - low));
  const step = (by: number) => setPicked(points[Math.max(0, Math.min(points.length - 1, index + by))]!.key);
  const pick = (at: number) => {
    if (inner <= 0) return;
    setPicked(points[Math.max(0, Math.min(points.length - 1, Math.round((at - inset) / inner * (points.length - 1))))]!.key);
  };
  const reading = `${point.date}: ${point.text}${point.record ? ', a best at the time' : ''}`;
  const chart = (
    <View testID={testID} style={s.line} accessible accessibilityRole="adjustable"
      accessibilityLabel={correction ? `${name}, entry ${index + 1} of ${points.length}` : `${name} for the last ${points.length === 1 ? 'session' : `${points.length} sessions`}. ${points.map(item => `${item.date}: ${item.text}`).join(', ')}.`}
      accessibilityValue={{ text: reading }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <View style={s.reading}>
        <Txt role="value" testID={correction ? 'a-weight-value' : 'a-trends-lift-value'}>{point.text}</Txt>
        <Txt role="meta" tone="secondary">{point.record ? `${point.date} · Best at the time` : point.date}</Txt>
      </View>
      <View style={s.linePlot} onLayout={event => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={event => pick(event.nativeEvent.locationX)} onResponderMove={event => pick(event.nativeEvent.locationX)}>
        {width > 0 ? (
          <Svg width={width} height={plotHeight} pointerEvents="none">
            <Line x1={x(index)} x2={x(index)} y1={0} y2={plotHeight} stroke={t.color.line} strokeWidth={t.stroke.selection} />
            {points.length > 1 ? <Polyline points={points.map((item, i) => `${x(i)},${y(item.value)}`).join(' ')} fill="none"
              stroke={t.color.chart} strokeWidth={t.stroke.selection} strokeLinejoin="round" strokeLinecap="round" /> : null}
            {points.map((item, i) => points.length > 100 && i !== index ? null : (
              <Circle key={item.key} cx={x(i)} cy={y(item.value)} r={i === index ? t.space.s8 : t.space.s4}
                fill={item.record || i === index ? t.color.chartSelected : t.color.canvas}
                stroke={i === index ? t.color.canvas : item.record ? t.color.chartSelected : t.color.chart} strokeWidth={t.stroke.selection} />
            ))}
          </Svg>
        ) : null}
      </View>
      {points.length > 1 ? (
        <View style={s.ends}>
          <Txt role="caption" tone="secondary">{points[0]!.date}</Txt>
          <Txt role="caption" tone="secondary">{points[points.length - 1]!.date}</Txt>
        </View>
      ) : null}
    </View>
  );
  if (!correction) return chart;
  return <View style={s.line}>
    {chart}
    {points.length > 1 ? <View style={s.ends}>
      <PlainAction label="Previous" chevron={null} disabled={index === 0} onPress={() => step(-1)} />
      <PlainAction label="Next" chevron={null} disabled={index === points.length - 1} onPress={() => step(1)} />
    </View> : null}
    <PlainAction label="Correct this entry" captureId="a-weight-correct" disabled={!correction.enabled}
      onPress={() => correction.select(point.key)} chevron={null} />
  </View>;
}

/** Sets this week on a shared scale, with the typical range as a light band behind the bar. */
export function RangeBar({ value, min, max, scale }: { value: number; min: number; max: number; scale: number }) {
  const percent = (part: number) => `${Math.min(100, part / scale * 100)}%` as const;
  return (
    <View style={s.track}>
      <View style={[s.band, { left: percent(min), width: percent(max - min) }]} />
      {value > 0 ? <View style={[s.fill, { width: percent(value) }]} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end' },
  rows: { gap: t.space.s12 },
  lying: { gap: t.space.s4 },
  words: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: t.space.s12 },
  column: { flex: 1, minWidth: 0, alignItems: 'center', gap: t.space.s4 },
  plot: {
    height: plotHeight, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end',
    borderBottomWidth: L.chart.baselineWidth, borderBottomColor: t.color.controlBorder,
  },
  bar: {
    width: t.space.s24, backgroundColor: t.color.chart, borderTopLeftRadius: t.space.s4, borderTopRightRadius: t.space.s4,
  },
  barCurrent: { backgroundColor: t.color.chartSelected },
  line: { gap: t.space.s8 },
  reading: { gap: t.space.s4 },
  linePlot: { height: plotHeight, borderBottomWidth: L.chart.baselineWidth, borderBottomColor: t.color.controlBorder },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: t.space.s12, justifyContent: 'center' },
  band: { position: 'absolute', top: t.space.s0, bottom: t.space.s0, backgroundColor: t.color.line, borderRadius: t.space.s4 },
  fill: { height: t.space.s8, backgroundColor: t.color.chart, borderTopRightRadius: t.space.s4, borderBottomRightRadius: t.space.s4 },
});
