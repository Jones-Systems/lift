// Every saved number of one part, newest first. Each can be shown on the chart or deleted on its own; where one was just
// deleted, the line that says so stands in its place with Undo beside it.
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { formatDay, formatValue, fromCm, toStep, unitName, type LengthUnit, type SavedEntry } from './measureModel';
import { measure } from './measure.tokens';
import { Num } from './MeasureNumber';
import { Changed, W } from './ui';

export const MeasureEntries = memo(function MeasureEntries({ entries, unit, selectedId, gone, onShow, onDelete, onUndo, testID }: {
  entries: readonly SavedEntry[]; unit: LengthUnit; selectedId: string | null;
  /** Entries just deleted here, which can still come back. */ gone: readonly SavedEntry[]; onShow: (id: string) => void; onDelete: (id: string) => void; onUndo: (id: string) => void; testID: string;
}) {
  const rows = useMemo(() => {
    const kept = new Set(entries.map((entry) => entry.id)); let before: SavedEntry | null = null;
    return [...entries, ...gone].sort((a, b) => (a.day < b.day ? -1 : 1)).map((entry) => { const row = { entry, before, left: !kept.has(entry.id) }; if (!row.left) before = entry; return row; }).reverse();
  }, [entries, gone]);
  return (
    <View testID={testID} style={s.list}>
      {rows.map(({ entry, before, left }) => {
        const value = `${formatValue(fromCm(entry.cm, unit))}\u00a0${unit}`, day = formatDay(entry.day);
        if (left) return <View key={entry.id} style={s.gone} testID="measure-deleted"><Changed on="sheet" testID={`measure-undo-${entry.id}`} text={`${value} from ${day} deleted`} onUndo={() => onUndo(entry.id)} /></View>;
        const change = before ? toStep(fromCm(entry.cm, unit) - fromCm(before.cm, unit)) : null, on = entry.id === selectedId;
        const difference = change === null ? 'the first one' : change === 0 ? 'no change' : `${formatValue(Math.abs(change))} ${change < 0 ? 'lower' : 'higher'}`;
        return (
          <View key={entry.id} style={[s.row, on && s.rowOn]}>
            <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} testID={`${testID}-${entry.id}`} onPress={() => { haptic('selection'); onShow(entry.id); }}
              accessibilityLabel={`${day}, ${formatValue(fromCm(entry.cm, unit))} ${unitName(unit)}, ${difference}. Show on the chart.`} style={({ pressed }) => [s.words, pressed && s.pressed]}>
              <Num kind="heading" ink="ink" cap={1.35} value={formatValue(fromCm(entry.cm, unit))} unit={unit} />
              <W kind="small" ink="inkSoft" cap={1.6}>{`${day}, ${difference}`}</W>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${formatValue(fromCm(entry.cm, unit))} ${unitName(unit)} from ${day}`} testID={`measure-delete-${entry.id}`}
              onPress={() => { haptic('selection'); onDelete(entry.id); }} style={({ pressed }) => [s.trash, pressed && s.pressed]}>
              <Icon name="trash-2" size={measure.space.s20} color={measure.color.inkSoft} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
});

const s = StyleSheet.create({
  list: { gap: measure.space.s2, marginHorizontal: -measure.space.s10 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: measure.entries.row, borderRadius: measure.radius.soft, borderCurve: 'continuous' }, rowOn: { backgroundColor: measure.color.sheetLow },
  words: { flex: 1, minWidth: 0, minHeight: measure.entries.row, justifyContent: 'center', paddingLeft: measure.space.s10, paddingVertical: measure.space.s6 },
  trash: { width: measure.entries.trash, height: measure.entries.trash, borderRadius: measure.radius.pill, alignItems: 'center', justifyContent: 'center', marginRight: measure.space.s2 },
  pressed: { opacity: measure.opacity.pressed },
  gone: { minHeight: measure.entries.row, justifyContent: 'center', paddingHorizontal: measure.space.s10 },
});
