// The trend of one part: the chosen number and its date, the line, what changed over the time shown, and every entry.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { MeasureEntries } from './MeasureEntries';
import {
  chartScale, describeScale, describeTrend, formatDay, formatValue, fromCm, inRange, kindLabel, PART_GUIDE, rangeWorthwhile, RECENT_WEEKS, unitName, weeksOf,
  type LengthUnit, type MeasureKind, type MeasureRange, type SavedEntry,
} from './measureModel';
import { measure } from './measure.tokens';
import { Guide, PartChoices, StageFrame, UnitToggle } from './MeasureStage';
import { Num } from './MeasureNumber';
import { TrendChart } from './TrendChart';
import { Button, Choices, Sheet, W } from './ui';

const G = measure.chart;

export function MeasureTrend({ testID, tabs, kind, onKind, unit, onUnit, entries, selectedId, onSelect, onDelete, gone, onUndo, startAtList, onAdd }: {
  testID: string; tabs: ReactNode; kind: MeasureKind; onKind: (kind: MeasureKind) => void; unit: LengthUnit; onUnit: (unit: LengthUnit) => void;
  entries: readonly SavedEntry[]; selectedId: string | null; onSelect: (id: string) => void; onDelete: (id: string) => void;
  gone: readonly SavedEntry[]; onUndo: (id: string) => void; /** Open with the list in view. */ startAtList: boolean; onAdd: () => void;
}) {
  const { width, height, large, compact, gutter } = useFlowEnv(), { bottom } = useSafeAreaInsets(), reduce = useReduceMotion();
  const [range, setRange] = useState<MeasureRange>('all');
  const scroller = useRef<ScrollView>(null), listTop = useRef(0), brought = useRef(!startAtList);
  const name = kindLabel(kind), offered = rangeWorthwhile(entries), shown = inRange(entries, offered ? range : 'all');
  const selected = shown.find((entry) => entry.id === selectedId) ?? shown.at(-1) ?? null;
  const chartHeight = Math.round(Math.min(G.most, Math.max(G.least, height * G.share)));
  const showOnChart = useCallback((id: string) => { setRange((now) => (inRange(entries, now).some((entry) => entry.id === id) ? now : 'all')); onSelect(id); scroller.current?.scrollTo({ y: 0, animated: !reduce }); }, [entries, onSelect, reduce]);
  useEffect(() => { setRange('all'); }, [kind]);
  const add = <Button label={large ? 'Add a number' : entries.length ? 'Add a measurement' : `Measure your ${name.toLowerCase()}`} icon="plus" testID="measure-add" onPress={onAdd} />;
  return (
    <ScrollView ref={scroller} testID={`${testID}-scroll`} style={s.fill} contentContainerStyle={[s.page, { minHeight: height }]} keyboardShouldPersistTaps="handled">
      <View style={{ paddingHorizontal: gutter }}>{tabs}</View>
      <PartChoices kind={kind} onKind={onKind} />
      {selected ? (
        <View testID="measure-trend-card">
          <View style={[s.reading, { paddingHorizontal: gutter }]}>
            <View testID="measure-selected" accessible accessibilityLiveRegion="polite" accessibilityLabel={`${name}, ${formatDay(selected.day)}, ${formatValue(fromCm(selected.cm, unit))} ${unitName(unit)}`} style={[s.figures, compact && s.figuresTight]}>
              <Num kind="huge" cap={compact ? 1 : 1.15} value={formatValue(fromCm(selected.cm, unit))} />
              <W kind={compact && !large ? 'strong' : 'heading'} ink="soft" cap={1.4} testID="measure-trend-title">{formatDay(selected.day)}</W>
            </View>
            <UnitToggle atEnd unit={unit} onChange={onUnit} testID="measure-trend-unit" />
          </View>
          <TrendChart key={kind} testID="measure-chart" entries={shown} unit={unit} selectedId={selected.id} onSelect={onSelect} width={width} height={chartHeight} />
          <View style={{ paddingHorizontal: gutter }}>
            {large ? <View style={s.add}>{add}</View> : null}
            {offered ? <Choices testID="measure-range" label="Time shown" value={range} onChange={setRange} style={s.ranges}
              items={[{ value: 'recent', label: `Last ${RECENT_WEEKS} weeks` }, { value: 'all', label: `All ${weeksOf(entries)} weeks` }]} /> : null}
            <View style={s.saying}>
              <W kind="body" testID="measure-trend-summary">{describeTrend(shown, unit)}</W>
              <W kind="small" ink="soft" testID="measure-scale-note">{describeScale(chartScale(shown.map((entry) => fromCm(entry.cm, unit)), unit), unit)}</W>
            </View>
            {large ? null : <View style={s.add}>{add}</View>}
          </View>
        </View>
      ) : (
        <View testID="measure-trend-empty" style={s.empty}>
          <StageFrame kind={kind} least={measure.stage.leastLarge}
            above={() => <W kind="heading" cap={1.3} accessibilityRole="header">{`Nothing saved for your ${name.toLowerCase()} yet`}</W>}
            below={() => <View style={s.how}><Guide place={PART_GUIDE[kind].place} hold={PART_GUIDE[kind].hold} /></View>} />
          <View style={[s.add, { paddingHorizontal: gutter, paddingBottom: gone.length ? 0 : measure.space.s20 + bottom }]}>{add}</View>
        </View>
      )}
      {entries.length || gone.length ? (
        <View style={s.grow} onLayout={(event) => {
          listTop.current = event.nativeEvent.layout.y;
          if (!brought.current) { brought.current = true; scroller.current?.scrollTo({ y: Math.max(0, listTop.current - height * 0.2), animated: false }); }
        }}>
          <Sheet style={[s.list, { paddingHorizontal: gutter, paddingBottom: measure.space.s32 + bottom }]}>
            <W kind="heading" ink="ink" accessibilityRole="header">{entries.length === 1 ? 'Your entry' : entries.length ? `All ${entries.length} entries` : 'No entries'}</W>
            {entries.length > 1 ? <W kind="small" ink="inkSoft">Each is compared with the one before.</W> : null}
            <MeasureEntries testID="measure-history" entries={entries} unit={unit} selectedId={selected?.id ?? null} gone={gone} onShow={showOnChart} onDelete={onDelete} onUndo={onUndo} />
          </Sheet>
        </View>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { flexGrow: 1, paddingTop: measure.space.s8 }, grow: { flexGrow: 1, marginTop: measure.space.s20 },
  reading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: measure.space.s12, marginTop: measure.space.s8 },
  figures: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: measure.space.s12, flexShrink: 1 },
  /** On a small screen the longest date still fits beside the number, so that choosing a point moves nothing. */ figuresTight: { columnGap: measure.space.s6 },
  ranges: { columnGap: measure.space.s28 }, saying: { gap: measure.space.s6, marginTop: measure.space.s8 },
  empty: { flexGrow: 1 }, how: { paddingTop: measure.space.s12 }, add: { marginTop: measure.space.s16 },
  list: { flexGrow: 1, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, gap: measure.space.s8 },
});
