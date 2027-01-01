// Activity calendar day strip: a radio group of civil days with the Adherence status glyph for each. A selection
// pill glides to the chosen day on the `snappy` spring once every cell is measured; until then, and under Reduce
// Motion, the pill is placed directly and crossfades in. Large text switches to a stacked list (DGR A-RN-03), and
// so does any width or text size that cannot give each day a full target (see dayStripFit).
// Status is never colour alone: each day carries a glyph and its words in the accessibility label.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { dayStripFit } from '../../features/shared/dayStripFit';
import { Icon } from '../../features/shared/icons';
import { fadeTiming, springConfig } from '../../features/shared/motion';
import { PressFeedback } from '../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { actionText, L, t } from '../../features/shared/tokens';
import { Txt } from '../../features/shared/ui';
import { tabular, useEssentialOutline, useTextScale } from '../../variants/a/theme';
import type { DayGlyph as GlyphName } from './model';
import { ACTIVITY_UI_COPY, type StripDay } from './presentation';

const D = L.dayPicker;

/** Status glyph for a day; `null` (not reported) and rest days reserve the space without a mark. */
export function DayGlyph({ glyph, size = D.statusSize, emphasis = false, testID }: {
  glyph: GlyphName | null; size?: number; emphasis?: boolean; testID?: string;
}) {
  const box = { width: size, height: size };
  switch (glyph) {
    case 'check': return <View testID={testID} style={[s.glyph, box]}><Icon name="check" size={size} color={t.color.success} /></View>;
    case 'ring': return <View testID={testID} style={[s.ring, box, emphasis && s.ringToday]} />;
    case 'shield-check': return <View testID={testID} style={[s.glyph, box]}><Icon name="shield-check" size={size} color={t.color.ink} /></View>;
    case 'minus': return <View testID={testID} style={[s.glyph, box]}><Icon name="minus" size={size} color={t.color.secondary} /></View>;
    case 'circle-question-mark':
      return <View testID={testID} style={[s.glyph, box]}><Icon name="circle-question-mark" size={size} color={t.color.secondary} /></View>;
    default: return <View testID={testID} style={box} />;
  }
}

type Box = { x: number; width: number };

export function DayStrip({ days, onSelect, label = ACTIVITY_UI_COPY.stripLabel, testID = 'activity-strip' }: {
  days: readonly StripDay[]; onSelect: (date: string) => void; label?: string; testID?: string;
}) {
  const { large, scaleFor } = useTextScale();
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  // Until the strip reports its own width, the page is the window less its gutters: true on a phone, corrected on layout in a preview frame.
  const fit = dayStripFit(measured ?? window.width - 2 * L.frame.gutter, days.length, t.type.caption.fontSize * scaleFor('caption'));
  const onWidth = (event: LayoutChangeEvent) => setMeasured(event.nativeEvent.layout.width);
  if (large || fit.list) return <DayList days={days} onSelect={onSelect} label={label} testID={testID} onWidth={onWidth} />;
  return <DayRow days={days} onSelect={onSelect} label={label} testID={testID} gap={fit.gap} onWidth={onWidth} />;
}

type StripProps = { days: readonly StripDay[]; onSelect: (date: string) => void; label: string; testID: string; onWidth: (event: LayoutChangeEvent) => void };

function DayRow({ days, onSelect, label, testID, gap, onWidth }: StripProps & { gap: number }) {
  const reduce = useReduceMotion();
  const outline = useEssentialOutline();
  const boxes = useRef(new Map<string, Box>());
  const [layoutVersion, setLayoutVersion] = useState(0);
  const placed = useRef(false);
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const opacity = useSharedValue(0);
  const selected = days.find(day => day.selected)?.date ?? null;
  const measured = days.length > 0 && days.every(day => boxes.current.has(day.date));

  useEffect(() => {
    const box = selected ? boxes.current.get(selected) : undefined;
    if (!measured || !box) {
      opacity.value = withTiming(0, fadeTiming(reduce));
      placed.current = false;
      return;
    }
    if (!placed.current || reduce) {
      // First placement (or Reduce Motion): no travel. Under Reduce Motion the pill crossfades in place.
      x.value = box.x;
      width.value = box.width;
      if (reduce) opacity.value = 0;
      opacity.value = withTiming(1, fadeTiming(reduce));
      placed.current = true;
      return;
    }
    x.value = withSpring(box.x, springConfig('snappy', reduce));
    width.value = withSpring(box.width, springConfig('snappy', reduce));
    opacity.value = withTiming(1, fadeTiming(reduce));
  }, [selected, measured, reduce, layoutVersion, x, width, opacity]);

  const pill = useAnimatedStyle(() => ({ opacity: opacity.value, width: width.value, transform: [{ translateX: x.value }] }));
  const onLayout = (date: string) => (event: LayoutChangeEvent) => {
    const { x: left, width: size } = event.nativeEvent.layout;
    const previous = boxes.current.get(date);
    if (previous && previous.x === left && previous.width === size) return;
    boxes.current.set(date, { x: left, width: size });
    setLayoutVersion(version => version + 1);
  };

  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} onLayout={onWidth} style={[s.row, { gap }]}>
      <Reanimated.View pointerEvents="none" testID={`${testID}-pill`} style={[s.pill, outline, pill]}
        accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      {days.map(day => (
        <PressFeedback key={day.date} testID={`${testID}-${day.date}`} kind="button" haptic={day.selected ? undefined : 'selection'}
          accessibilityRole="radio" accessibilityState={{ checked: day.selected }} accessibilityLabel={day.accessibilityLabel}
          onPress={() => { if (!day.selected) onSelect(day.date); }} onLayout={onLayout(day.date)}
          style={[s.cell, day.selected && !measured && s.cellSelected, day.selected && !measured && outline]}>
          <Txt role="caption" tone="secondary">{day.weekday}</Txt>
          <Txt role="bodyStrong" style={[tabular, day.isToday && !day.selected && s.todayText, day.isFuture && s.futureText]}>{day.dayNumber}</Txt>
          <DayGlyph glyph={day.status?.glyph ?? null} emphasis={day.isToday} testID={`${testID}-${day.date}-glyph`} />
          {day.isToday ? <View pointerEvents="none" testID={`${testID}-today`} style={s.todayBar} /> : null}
        </PressFeedback>
      ))}
    </View>
  );
}

function DayList({ days, onSelect, label, testID, onWidth }: StripProps) {
  const outline = useEssentialOutline();
  const { scaleFor } = useTextScale();
  // The mark sits on the first line of its words, so a status that wraps keeps its mark beside where it starts.
  const firstLine = { marginTop: Math.max(0, (t.type.meta.lineHeight * scaleFor('meta') - L.icon.inline) / 2) };
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} onLayout={onWidth} style={s.list}>
      {days.map(day => (
        <PressFeedback key={day.date} testID={`${testID}-${day.date}`} kind="row" haptic={day.selected ? undefined : 'selection'}
          accessibilityRole="radio" accessibilityState={{ checked: day.selected }} accessibilityLabel={day.accessibilityLabel}
          onPress={() => { if (!day.selected) onSelect(day.date); }}
          style={[s.listRow, outline, day.selected && s.cellSelected]}>
          <View style={s.listDate}>
            <Txt role="bodyStrong">{`${day.weekday} ${day.dayNumber}`}</Txt>
            {day.isToday ? <Txt role="meta" tone="action">{ACTIVITY_UI_COPY.today}</Txt> : null}
          </View>
          <View style={s.listStatus}>
            <View style={firstLine}><DayGlyph glyph={day.status?.glyph ?? null} size={L.icon.inline} emphasis={day.isToday} /></View>
            <Txt role="meta" tone="secondary" style={s.shrink}>{day.status?.words ?? ACTIVITY_UI_COPY.statusNotLoaded}</Txt>
          </View>
        </PressFeedback>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'stretch' },
  pill: {
    position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: t.radius.day, borderCurve: 'continuous',
    backgroundColor: t.color.selection, borderWidth: t.stroke.selection, borderColor: t.color.ink,
  },
  cell: {
    flex: 1, minWidth: D.targetWidth, minHeight: D.minHeight, paddingVertical: D.padY, alignItems: 'center',
    gap: D.innerGap, borderRadius: t.radius.day, borderCurve: 'continuous',
    borderWidth: t.stroke.selection, borderColor: t.color.transparent,
  },
  cellSelected: { backgroundColor: t.color.selection, borderColor: t.color.ink },
  todayText: { color: actionText },
  futureText: { color: t.color.secondary },
  todayBar: {
    position: 'absolute', bottom: t.space.s4, width: D.statusSize, height: t.stroke.selection,
    borderRadius: t.radius.capsule, backgroundColor: actionText,
  },
  glyph: { alignItems: 'center', justifyContent: 'center' },
  ring: { borderRadius: t.radius.capsule, borderWidth: t.stroke.focus, borderColor: t.color.controlBorder },
  ringToday: { borderColor: actionText },
  list: { gap: t.space.s8, alignSelf: 'stretch' },
  // The status drops under the date when the two cannot share a line, rather than wrapping in a sliver beside it.
  listRow: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: t.space.s12, rowGap: t.space.s4,
    minHeight: L.frame.minimumTarget, paddingVertical: t.space.s8, paddingHorizontal: t.space.s16,
    borderRadius: t.radius.day, borderCurve: 'continuous', borderWidth: t.stroke.selection, borderColor: t.color.transparent,
  },
  listDate: { gap: t.space.s2 },
  listStatus: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8, flexShrink: 1 },
  shrink: { flexShrink: 1 },
});
