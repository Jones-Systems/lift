// Neutral trend chart: saved values in order, one line in the chart colour, the highest and lowest values
// labelled. There is no target line, no fill and no colour for direction: the chart shows what was saved and
// leaves the meaning to the person. Each point is a 44 pt target; the selected one is read out below as text.
import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { flow } from '../tokens';
import { formatDay, formatValue, fromCm, unitName, type LengthUnit, type SavedEntry } from './measureModel';

const C = flow.chart;

export function TrendChart({ entries, unit, selectedId, onSelect, testID }: {
  entries: readonly SavedEntry[]; unit: LengthUnit; selectedId: string | null; onSelect: (id: string) => void; testID: string;
}) {
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const values = entries.map((entry) => fromCm(entry.cm, unit));
  const high = Math.max(...values);
  const low = Math.min(...values);
  const span = Math.max(0.1, high - low);
  const left = C.padX + C.labelWidth + C.labelPad;
  const plotWidth = Math.max(1, width - left - C.padX);
  const plotHeight = C.height - C.padTop - C.padBottom;
  const x = (index: number) => left + (entries.length === 1 ? plotWidth / 2 : (index / (entries.length - 1)) * plotWidth);
  const y = (value: number) => C.padTop + (1 - (value - low) / span) * plotHeight;
  const points = values.map((value, index) => ({ x: x(index), y: y(value), entry: entries[index], value }));
  const chosen = points.find((point) => point.entry.id === selectedId) ?? null;
  const baseline = C.height - C.padBottom;
  const summary = `Trend of ${entries.length} saved values in ${unitName(unit)}, from ${formatValue(values[0])} on ${formatDay(entries[0].day)} `
    + `to ${formatValue(values[values.length - 1])} on ${formatDay(entries[entries.length - 1].day)}.`;

  return (
    <View testID={testID} style={s.chart} onLayout={onLayout}>
      {width > 0 ? (
        <Svg width={width} height={C.height} accessible accessibilityRole="image" accessibilityLabel={summary}>
          {[high, low].map((value) => (
            <Line key={value} x1={left} x2={width - C.padX} y1={y(value)} y2={y(value)} stroke={flow.color.chartGrid} strokeWidth={C.gridWidth} strokeDasharray={C.gridDash} />
          ))}
          <SvgText x={C.padX} y={y(high) + C.labelSize / 3} fontSize={C.labelSize} fontFamily={flow.font.numeral} fill={flow.color.chartLine}>{formatValue(high)}</SvgText>
          {high === low ? null : (
            <SvgText x={C.padX} y={y(low) + C.labelSize / 3} fontSize={C.labelSize} fontFamily={flow.font.numeral} fill={flow.color.chartLine}>{formatValue(low)}</SvgText>
          )}
          <SvgText x={left} y={C.height - C.labelSize / 2} fontSize={C.labelSize} fontFamily={flow.font.label} fill={flow.color.chartLine}>{formatDay(entries[0].day)}</SvgText>
          {entries.length > 1 ? (
            <SvgText x={width - C.padX} y={C.height - C.labelSize / 2} fontSize={C.labelSize} fontFamily={flow.font.label} fill={flow.color.chartLine} textAnchor="end">
              {formatDay(entries[entries.length - 1].day)}
            </SvgText>
          ) : null}
          {chosen ? (
            <Line x1={chosen.x} x2={chosen.x} y1={chosen.y} y2={baseline} stroke={flow.color.chartLine} strokeWidth={C.gridWidth}
              strokeDasharray={C.guideDash} />
          ) : null}
          <Polyline points={points.map((point) => `${point.x},${point.y}`).join(' ')} fill="none" stroke={flow.color.chartLine}
            strokeWidth={C.lineWidth} strokeLinecap="round" strokeLinejoin="round" />
          {points.map((point) => {
            const on = point.entry.id === selectedId;
            return (
              <Circle key={point.entry.id} cx={point.x} cy={point.y} r={on ? C.pointSelected : C.point}
                fill={on ? flow.color.chartSelected : flow.color.chartPoint} stroke={on ? flow.color.chartPoint : flow.color.chartLine} strokeWidth={C.pointStroke} />
            );
          })}
        </Svg>
      ) : null}
      {width > 0 ? points.map((point) => (
        <Pressable key={point.entry.id} testID={`${testID}-point-${point.entry.id}`} accessibilityRole="button"
          accessibilityState={{ selected: point.entry.id === selectedId }}
          accessibilityLabel={`${formatDay(point.entry.day)}, ${formatValue(point.value)} ${unitName(unit)}`}
          onPress={() => { haptic('selection'); onSelect(point.entry.id); }}
          style={[s.target, { left: point.x - C.target / 2, top: Math.min(C.height - C.target, Math.max(0, point.y - C.target / 2)) }]} />
      )) : null}
    </View>
  );
}

const s = StyleSheet.create({
  chart: { height: C.height, alignSelf: 'stretch' },
  target: { position: 'absolute', width: C.target, height: C.target, cursor: 'pointer' },
});
