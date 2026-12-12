// Seven cells, Monday to Sunday of the schedule's week, sticky under the nav. Selecting a day previews it on the Today
// card; the Today pill returns. The strip measures the width it is given: seven ≥44 pt cells share it when they fit
// (the gaps, then the side padding, give way first), and a horizontal scroller keeps full-size cells when they do not
// (a narrow phone, or Large text). The header row is always the same height, so the Today pill appearing or leaving
// never moves the page under the sticky strip. The selected day is one pill that slides between cells.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Reanimated, { FadeIn, FadeOut, ZoomIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTextScale } from '../../variants/a/theme';
import { Icon, semanticIcon } from '../shared/icons';
import { SC } from '../schedule/copy';
import { formatRange, type CivilDate } from '../schedule/dates';
import { useScheduleLanding } from '../schedule/landing';
import type { StripCell } from '../schedule/today';
import { haptic, motionDuration, motionSpring, springConfig } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { PressFeedback, Txt } from '../shared/ui';
import { HC } from './hubCopy';

const CELL = L.dayPicker.targetWidth;
const GAP = L.dayPicker.gap;
const GAP_MIN = t.space.s2;
const PAD = t.space.s16;
const PAD_TIGHT = t.space.s8;
const DAYS = 7;

/** `fit`: the cells share the width (each ≥ CELL). `scroll`: full-size cells in a horizontal scroller. */
export type StripGeometry = Readonly<{ mode: 'fit' | 'scroll'; pad: number; gap: number }>;

/**
 * How seven cells use `width`. The gaps shrink (to GAP_MIN) before the side padding does; when even tight padding
 * leaves less than seven touch targets, or the text is Large, the strip scrolls instead of clipping.
 */
export function stripGeometry(width: number, large: boolean): StripGeometry {
  if (!large && Number.isFinite(width) && width > 0) {
    for (const pad of [PAD, PAD_TIGHT]) {
      const room = (width - 2 * pad - DAYS * CELL) / (DAYS - 1);
      if (room >= GAP_MIN) return { mode: 'fit', pad, gap: Math.min(GAP, Math.floor(room * 2) / 2) };
    }
  }
  return { mode: 'scroll', pad: PAD, gap: GAP };
}

type Frame = Readonly<{ x: number; width: number }>;

function Marker({ cell, landing }: { cell: StripCell; landing: boolean }) {
  if (landing) return <View testID={`a-week-landing-${cell.date}`} style={s.landing} />;
  if (cell.marker === 'planned') return <View style={[s.dot, cell.isPast && s.dotPast]} />;
  if (cell.marker === 'done') return <Icon name={semanticIcon.success} size="status" color={t.color.success} />;
  if (cell.marker === 'skipped') return <View style={s.ring} />;
  return <View style={s.markerSpace} />;
}

export function WeekStrip({ cells, selected, onSelect, onToday, testID = 'a-week-strip' }: {
  cells: readonly StripCell[]; selected: CivilDate; onSelect(date: CivilDate): void; onToday(): void; testID?: string;
}) {
  const reduce = useReduceMotion();
  const { large } = useTextScale();
  const window = useWindowDimensions();
  const landing = useScheduleLanding();
  const [measured, setMeasured] = useState<number | null>(null);
  const width = measured ?? window.width;
  const geometry = stripGeometry(width, large);
  const scrolling = geometry.mode === 'scroll';

  const today = cells.find(cell => cell.isToday)?.date ?? null;
  const away = today !== null && selected !== today;
  const range = cells.length ? formatRange(cells[0].date, cells[cells.length - 1].date) : '';

  // Cell frames (relative to the cell row) place the one selection pill; until the selected one is known the cell
  // draws its own background, so the first frame (and a renderer without layout) is already right.
  const [frames, setFrames] = useState<Readonly<Record<string, Frame>>>({});
  const frame = frames[selected];
  const pillX = useSharedValue(0);
  const pillWidth = useSharedValue(0);
  const pillOpacity = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (!frame) return;
    if (!placed.current) {
      placed.current = true;
      pillX.value = frame.x; pillWidth.value = frame.width; pillOpacity.value = 1;
      return;
    }
    pillX.value = withSpring(frame.x, springConfig('snappy', reduce));
    pillWidth.value = withSpring(frame.width, springConfig('snappy', reduce));
  }, [frame?.x, frame?.width, reduce]);
  const pillStyle = useAnimatedStyle(() => ({ opacity: pillOpacity.value, width: pillWidth.value, transform: [{ translateX: pillX.value }] }));

  // Scrolling: keep the selected day in view (centred when it can be).
  const scroller = useRef<ScrollView>(null);
  useEffect(() => {
    if (!scrolling || !frame) return;
    scroller.current?.scrollTo({ x: Math.max(0, frame.x - (width - frame.width) / 2), animated: !reduce });
  }, [scrolling, frame?.x, frame?.width, width, reduce]);

  const onStripLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width;
    setMeasured(previous => (previous !== null && Math.abs(previous - next) < 0.5 ? previous : next));
  };
  const onCellLayout = (date: CivilDate) => (event: LayoutChangeEvent) => {
    const { x, width: w } = event.nativeEvent.layout;
    setFrames(previous => {
      const old = previous[date];
      return old && Math.abs(old.x - x) < 0.5 && Math.abs(old.width - w) < 0.5 ? previous : { ...previous, [date]: { x, width: w } };
    });
  };

  const row = [s.row, { gap: geometry.gap, paddingHorizontal: geometry.pad }];
  const items = (
    <>
      <Reanimated.View pointerEvents="none" testID={`${testID}-pill`} style={[s.pill, pillStyle]} />
      {cells.map(cell => {
        const on = cell.date === selected;
        const landingHere = !!landing && landing.toDate === cell.date && landing.fromDate !== cell.date;
        const label = landingHere ? `${cell.label}, ${SC.movingHereLabel}` : cell.label;
        return (
          <PressFeedback key={cell.date} kind="button" testID={`a-week-day-${cell.date}`} accessibilityLabel={label}
            accessibilityState={{ selected: on }} onLayout={onCellLayout(cell.date)}
            onPress={() => {
              // One selection tick per change of day; pressing the day already shown does nothing.
              if (on) return;
              haptic('selection');
              onSelect(cell.date);
            }}
            style={[s.cell, scrolling ? (large ? s.cellGrow : s.cellFixed) : s.cellFit, on && !frame && s.cellSelected]}>
            <Txt role="meta" tone="secondary">{cell.narrow}</Txt>
            <View style={[s.number, cell.isToday && s.numberToday]}>
              <Txt role="bodyStrong" tone={on ? 'action' : cell.isPast ? 'secondary' : 'ink'}>{cell.dayNumber}</Txt>
            </View>
            <Marker cell={cell} landing={landingHere} />
          </PressFeedback>
        );
      })}
    </>
  );

  return (
    <View testID={testID} style={s.strip} onLayout={onStripLayout}>
      <View testID={`${testID}-header`} style={[s.header, { paddingHorizontal: geometry.pad }]}>
        <Txt role="meta" tone="secondary" numberOfLines={1} style={s.range} testID={`${testID}-range`}>{range}</Txt>
        {/* The slot keeps its height whether or not the pill is drawn: no jump under the sticky strip. */}
        <View testID={`${testID}-slot`} style={s.slot}>
          {away ? (
            <Reanimated.View
              entering={reduce ? FadeIn.duration(motionDuration.reduced)
                : ZoomIn.springify().stiffness(motionSpring.snappy.stiffness).damping(motionSpring.snappy.damping)}
              exiting={FadeOut.duration(reduce ? motionDuration.reduced : motionDuration.quick)}>
              <PressFeedback kind="button" testID="a-week-today" accessibilityLabel="Back to today"
                onPress={() => { haptic('selection'); onToday(); }} style={s.chip}>
                <View style={s.chipFace}><Txt role="meta" tone="action">{HC.today}</Txt></View>
              </PressFeedback>
            </Reanimated.View>
          ) : null}
        </View>
      </View>
      {scrolling ? (
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} testID={`${testID}-scroll`}
          contentContainerStyle={row} decelerationRate="fast">
          {items}
        </ScrollView>
      ) : (
        <View testID={`${testID}-row`} style={row}>{items}</View>
      )}
    </View>
  );
}

const MARKER = L.dayPicker.statusSize / 2;
const MARK = L.dayPicker.statusSize / 2 + MARKER / 2;
const s = StyleSheet.create({
  // Opaque and bordered below so content scrolling under the sticky strip never shows through.
  strip: { backgroundColor: t.color.canvas, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line, paddingBottom: L.dayPicker.padY },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: L.dayPicker.targetWidth, gap: t.space.s8 },
  range: { flex: 1 },
  slot: { minWidth: L.dayPicker.targetWidth, minHeight: L.dayPicker.targetWidth, alignItems: 'flex-end', justifyContent: 'center' },
  chip: { minHeight: L.dayPicker.targetWidth, minWidth: L.dayPicker.targetWidth, alignItems: 'center', justifyContent: 'center' },
  chipFace: { minHeight: t.space.s32, paddingHorizontal: t.space.s12, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  pill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: t.radius.capsule, backgroundColor: t.color.selection },
  cell: { minHeight: L.dayPicker.minHeight, alignItems: 'center', justifyContent: 'center', gap: L.dayPicker.innerGap,
    paddingVertical: L.dayPicker.padY, borderRadius: t.radius.capsule },
  cellFit: { flex: 1, minWidth: CELL },
  cellFixed: { width: CELL },
  cellGrow: { minWidth: CELL, paddingHorizontal: t.space.s8 },
  cellSelected: { backgroundColor: t.color.selection },
  number: { minWidth: t.space.s24, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.capsule, borderWidth: t.stroke.selection, borderColor: t.color.transparent },
  numberToday: { borderColor: t.color.action },
  dot: { width: MARK, height: MARK, borderRadius: t.radius.capsule, backgroundColor: t.color.action },
  dotPast: { backgroundColor: t.color.secondary },
  ring: { width: MARK, height: MARK, borderRadius: t.radius.capsule, borderWidth: t.stroke.divider, borderColor: t.color.secondary },
  // A move being sent lands here: a hollow action ring, quieter than a planned dot, until the server answers.
  landing: { width: MARK, height: MARK, borderRadius: t.radius.capsule, borderWidth: t.stroke.selection, borderColor: t.color.action },
  markerSpace: { width: MARK, height: MARK },
});
