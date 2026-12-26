// Every saved value of one part, newest first, strung on the same thread as the chart, turned on its side: further right
// is a larger number. Each row can be shown on the chart or deleted on its own.
import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { haptic } from '../../shared/motion';
import { IconButton, T } from '../kit';
import { formatDay, formatValue, fromCm, unitName, type LengthUnit, type SavedEntry } from './measureModel';
import { measure } from './measure.tokens';
import { Thread, threadLength, threadPath, usePen, type Pt } from './motion';
import { body } from './tokens';

const E = measure.entries;
const C = measure.color;

export const MeasureEntries = memo(function MeasureEntries({ entries, unit, selectedId, onShow, onDelete, testID }: {
  entries: readonly SavedEntry[]; unit: LengthUnit; selectedId: string | null; onShow: (id: string) => void; onDelete: (id: string) => void; testID: string;
}) {
  const newest = useMemo(() => [...entries].reverse(), [entries]);
  // Rows grow with large text, so the thread is strung through the heights they really have.
  const [heights, setHeights] = useState<Readonly<Record<string, number>>>({});
  const points = useMemo<Pt[]>(() => {
    const values = newest.map((entry) => entry.cm);
    const low = Math.min(...values);
    const span = Math.max(0.5, Math.max(...values) - low);
    let top = 0;
    return newest.map((entry) => {
      const row = heights[entry.id] ?? E.rowHeight;
      const x = newest.length === 1 ? E.rail / 2 : E.railPad + ((entry.cm - low) / span) * (E.rail - E.railPad * 2);
      const point: Pt = [x, top + row / 2];
      top += row;
      return point;
    });
  }, [newest, heights]);
  const drawn = usePen({ playKey: newest.map((entry) => entry.id).join('·'), durationMs: body.motion.penMs });
  const length = threadLength(points);
  const height = points.length ? points[points.length - 1][1] + E.rowHeight / 2 : 0;
  return (
    <View testID={testID}>
      <View style={s.rail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={E.rail} height={height}>
          <Thread key={Math.round(length)} drawn={drawn} length={length} d={threadPath(points)} stroke={C.thread} strokeWidth={E.line} />
          {newest.map((entry, index) => {
            const on = entry.id === selectedId;
            return (
              <Circle key={entry.id} cx={points[index][0]} cy={points[index][1]} r={on ? E.dot + 2 : E.dot} fill={on ? C.bead : C.beadEdge}
                stroke={on ? C.beadEdge : C.thread} strokeWidth={E.dotEdge} />
            );
          })}
        </Svg>
      </View>
      {newest.map((entry) => (
        <View key={entry.id} style={s.row}
          onLayout={(event) => { const next = event.nativeEvent.layout.height; if (next > 0 && Math.abs((heights[entry.id] ?? E.rowHeight) - next) > 0.5) setHeights((all) => ({ ...all, [entry.id]: next })); }}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: entry.id === selectedId }} testID={`${testID}-${entry.id}`}
            accessibilityLabel={`${formatDay(entry.day)}, ${formatValue(fromCm(entry.cm, unit))} ${unitName(unit)}. Show on chart.`}
            onPress={() => { haptic('selection'); onShow(entry.id); }} style={({ pressed }) => [s.words, pressed && s.pressed]}>
            <T role="bodyStrong" style={s.value}>{`${formatValue(fromCm(entry.cm, unit))}\u00a0${unit}`}</T>
            <T role="meta" tone="secondary">{formatDay(entry.day)}</T>
          </Pressable>
          <IconButton icon="trash-2" label={`Delete the entry from ${formatDay(entry.day)}`} testID={`measure-delete-${entry.id}`} onPress={() => onDelete(entry.id)} />
        </View>
      ))}
    </View>
  );
});

const s = StyleSheet.create({
  rail: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
  row: { flexDirection: 'row', alignItems: 'center', gap: E.gap, minHeight: E.rowHeight },
  words: { flex: 1, minWidth: 0, minHeight: E.rowHeight, paddingLeft: E.rail + E.gap, justifyContent: 'center' },
  pressed: { opacity: measure.pressed },
  value: { fontVariant: ['tabular-nums'] },
});
