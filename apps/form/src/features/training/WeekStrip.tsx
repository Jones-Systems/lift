// Seven cells, Monday to Sunday of the schedule's week. Sticky under the nav (Standard text only; Large text shows the
// compact line instead). Selecting a day previews it on the Today card; the Today chip returns.
import { tokens as v3 } from '../shared/editions.tokens';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Theme } from '../../coreLab/contract';
import { useLiveDesign } from '../../coreLab/live/context';
import type { CivilDate } from '../schedule/dates';
import type { StripCell } from '../schedule/today';
import { Icon, semanticIcon } from '../shared/icons';
import { L, t } from '../shared/tokens';
import { PressFeedback, Txt } from '../shared/ui';
import { HC } from './hubCopy';

function Marker({ marker, past, theme }: { marker: StripCell['marker']; past: boolean; theme?: Theme }) {
  if (marker === 'planned') return <View style={[s.dot, theme && { backgroundColor: theme.action }, past && s.dotPast]} />;
  if (marker === 'done') return <Icon name={semanticIcon.success} size="status" color={theme?.action ?? t.color.success} />;
  if (marker === 'skipped') return <View style={[s.ring, theme && { borderColor: theme.muted }]} />;
  return <View style={s.markerSpace} />;
}

export function WeekStrip({ cells, selected, onSelect, onToday, testID = 'a-week-strip' }: {
  cells: readonly StripCell[]; selected: CivilDate; onSelect(date: CivilDate): void; onToday(): void; testID?: string;
}) {
  const theme = useLiveDesign()?.theme;
  const [rowWidth, setRowWidth] = useState(0);
  // Share only the space left after reserving a full touch target for each day.
  const spare = Math.max(0, Math.floor(rowWidth) - cells.length * L.dayPicker.targetWidth);
  const inset = Math.min(t.space.s16, Math.floor(spare / 2));
  const gap = Math.min(L.dayPicker.gap, Math.floor((spare - 2 * inset) / Math.max(1, cells.length - 1)));
  const selection = theme ? { backgroundColor: theme.soft } : s.cellSelected;
  const todayRing = theme ? { borderColor: theme.action } : s.numberToday;
  const today = cells.find(cell => cell.isToday)?.date ?? null;
  const away = today !== null && selected !== today;
  return (
    <View testID={testID} style={[s.strip, theme && { backgroundColor: theme.paper, borderBottomColor: theme.line }]}>
      <View style={s.header}>
        <View style={s.spacer} />
        {away ? <PressFeedback kind="row" haptic="selection" testID="a-week-today" accessibilityLabel="Back to today" onPress={onToday}
          style={s.chip}><Txt role="meta" tone="action" style={theme && { color: theme.action }}>{HC.today}</Txt></PressFeedback> : null}
      </View>
      <View onLayout={theme ? event => setRowWidth(event.nativeEvent.layout.width) : undefined}
        style={[s.cells, theme && { paddingHorizontal: inset, gap }]}>
        {cells.map(cell => {
          const on = cell.date === selected;
          const tone = cell.isPast ? 'secondary' : on ? 'action' : 'ink';
          return (
            <PressFeedback key={cell.date} kind="row" haptic="selection" testID={`a-week-day-${cell.date}`} accessibilityLabel={cell.label}
              accessibilityState={{ selected: on }} onPress={() => onSelect(cell.date)} style={[s.cell, on && selection]}>
              <Txt role="meta" tone="secondary" style={theme && { color: theme.muted }}>{cell.narrow}</Txt>
              <View style={[s.number, cell.isToday && todayRing]}>
                <Txt role="bodyStrong" tone={tone} style={theme && { color: tone === 'secondary' ? theme.muted : theme[tone] }}>
                  {cell.dayNumber}
                </Txt>
              </View>
              <Marker marker={cell.marker} past={cell.isPast} theme={theme} />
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
  numberToday: { borderColor: t.color.action },
  dot: { width: L.dayPicker.statusSize / 2 + MARKER / 2, height: L.dayPicker.statusSize / 2 + MARKER / 2, borderRadius: t.radius.capsule, backgroundColor: t.color.action },
  dotPast: { opacity: v3.alpha.a60 },
  ring: { width: L.dayPicker.statusSize / 2 + MARKER / 2, height: L.dayPicker.statusSize / 2 + MARKER / 2, borderRadius: t.radius.capsule, borderWidth: t.stroke.divider, borderColor: t.color.secondary },
  markerSpace: { width: L.dayPicker.statusSize / 2 + MARKER / 2, height: L.dayPicker.statusSize / 2 + MARKER / 2 },
});
