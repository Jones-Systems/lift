// Seven cells, Monday to Sunday of the schedule's week. Sticky under the nav (Standard text only; Large text shows the
// compact line instead). Selecting a day previews it on the Today card; the Today chip returns.
import { StyleSheet, View } from 'react-native';
import { Icon } from '../shared/icons';
import { semanticIcon } from '../shared/icons';
import type { CivilDate } from '../schedule/dates';
import type { StripCell } from '../schedule/today';
import { L, t, variantTheme } from '../shared/tokens';
import { PressFeedback, Txt } from '../shared/ui';
import { HC } from './hubCopy';

function Marker({ marker, past }: { marker: StripCell['marker']; past: boolean }) {
  if (marker === 'planned') return <View style={[s.dot, past && s.dotPast]} />;
  if (marker === 'done') return <Icon name={semanticIcon.success} size="status" color={t.color.success} />;
  if (marker === 'skipped') return <View style={s.ring} />;
  return <View style={s.markerSpace} />;
}

export function WeekStrip({ cells, selected, onSelect, onToday, testID = 'a-week-strip' }: {
  cells: readonly StripCell[]; selected: CivilDate; onSelect(date: CivilDate): void; onToday(): void; testID?: string;
}) {
  const today = cells.find(cell => cell.isToday)?.date ?? null;
  const away = today !== null && selected !== today;
  return (
    <View testID={testID} style={s.strip}>
      <View style={s.header}>
        <View style={s.spacer} />
        {away ? <PressFeedback kind="row" haptic="selection" testID="a-week-today" accessibilityLabel="Back to today" onPress={onToday}
          style={s.chip}><Txt role="meta" tone="action">{HC.today}</Txt></PressFeedback> : null}
      </View>
      <View style={s.cells}>
        {cells.map(cell => {
          const on = cell.date === selected;
          return (
            <PressFeedback key={cell.date} kind="row" haptic="selection" testID={`a-week-day-${cell.date}`} accessibilityLabel={cell.label}
              accessibilityState={{ selected: on }} onPress={() => onSelect(cell.date)} style={[s.cell, on && s.cellSelected]}>
              <Txt role="meta" tone="secondary">{cell.narrow}</Txt>
              <View style={[s.number, cell.isToday && s.numberToday]}>
                <Txt role="bodyStrong" tone={cell.isPast ? 'secondary' : on ? 'action' : 'ink'}>{cell.dayNumber}</Txt>
              </View>
              <Marker marker={cell.marker} past={cell.isPast} />
            </PressFeedback>
          );
        })}
      </View>
    </View>
  );
}

const MARKER = L.dayPicker.statusSize / 2;
const s = StyleSheet.create({
  // Opaque and bordered below so content scrolling under the sticky strip never shows through.
  strip: { backgroundColor: t.color.canvas, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line, paddingBottom: L.dayPicker.padY },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', minHeight: t.space.s8, paddingHorizontal: t.space.s16 },
  spacer: { flex: 1 },
  chip: { minHeight: L.dayPicker.targetWidth, justifyContent: 'center', paddingHorizontal: t.space.s8 },
  cells: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: t.space.s16, gap: L.dayPicker.gap },
  cell: { flex: 1, minWidth: L.dayPicker.targetWidth, minHeight: L.dayPicker.minHeight, alignItems: 'center', justifyContent: 'center',
    gap: L.dayPicker.innerGap, paddingVertical: L.dayPicker.padY, borderRadius: t.radius.capsule },
  cellSelected: { backgroundColor: t.color.selection },
  number: { minWidth: t.space.s24, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.capsule, borderWidth: t.stroke.selection, borderColor: t.color.transparent },
  numberToday: { borderColor: variantTheme?.color.actionBorder ?? t.color.action },
  dot: { width: L.dayPicker.statusSize / 2 + MARKER / 2, height: L.dayPicker.statusSize / 2 + MARKER / 2, borderRadius: t.radius.capsule, backgroundColor: variantTheme?.color.actionBorder ?? t.color.action },
  dotPast: { opacity: 0.6 },
  ring: { width: L.dayPicker.statusSize / 2 + MARKER / 2, height: L.dayPicker.statusSize / 2 + MARKER / 2, borderRadius: t.radius.capsule, borderWidth: t.stroke.divider, borderColor: t.color.secondary },
  markerSpace: { width: L.dayPicker.statusSize / 2 + MARKER / 2, height: L.dayPicker.statusSize / 2 + MARKER / 2 },
});
