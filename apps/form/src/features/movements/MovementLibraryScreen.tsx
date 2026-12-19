// The Movements screen (Settings and Account "Movements"): every movement in the catalogue with a search box and the three
// honest filters. A row opens the movement's demo and cues in a sheet; Choose cues goes on to the Cues editor once that
// sheet has gone. Movements already in one of the account's plans come first. This screen reads and writes nothing itself:
// the shell hands it the catalogue and the cue loader.
//
// The list is windowed against the page's own scroll: only the rows near the viewport are drawn, measured rows keep their
// real height and spacers stand in for the rest, so searching and scrolling a large catalogue draws a screenful at a time.
// Typing updates the field at once; the list follows as a deferred render that a further keystroke can interrupt.
import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { AppMode, Exercise, Plan } from '../../api/domain';
import { Icon } from '../shared/icons';
import { PressFeedback } from '../shared/motionPrimitives';
import { L, t } from '../shared/tokens';
import { Gutter, MetaLine, Nav, Screen, Section, Subtitle, Title, Txt } from '../shared/ui';
import { useTextScale } from '../../variants/a/theme';
import { MC } from './copy';
import { libraryEmpty, libraryRows, type LibraryFilter, type LibraryRow } from './library';
import { MovementDetailSheet, type CueLoader } from './MovementDetail';
import { demoFor, MovementCount, MovementEmpty, MovementFilters, MovementSearch, rowMeta, sameRow } from './MovementList';
import { useScrollWindow } from './useWindowedRows';

const rowKey = (row: LibraryRow) => row.exercise.id;

export function MovementLibraryScreen({
  plans, exercises, backLabel, appMode, loadCues, catalogError, onRetryCatalog, onBack, onChooseCues, onUnauthenticated,
}: {
  plans: readonly Plan[];
  exercises: readonly Exercise[];
  backLabel: string;
  appMode: AppMode;
  loadCues: CueLoader;
  /** Why the catalogue could not be read, when it could not. */
  catalogError?: string | null;
  onRetryCatalog?: () => void;
  onBack: () => void;
  /** Called after the movement sheet has finished leaving. */
  onChooseCues: (exerciseId: string) => void;
  onUnauthenticated: () => void;
}) {
  const { large, fontScale } = useTextScale();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const listQuery = useDeferredValue(query);
  // The sheet keeps its movement while it slides away: `shown` is whether it is open, `openId` which movement it holds.
  const [openId, setOpenId] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const planExerciseIds = useMemo(() => new Set(plans.flatMap((plan) => plan.items.map((item) => item.exerciseId))), [plans]);
  const rows = useMemo(() => libraryRows({ exercises, query: listQuery, filter, planExerciseIds, demoFor, order: 'plan-first' }),
    [exercises, listQuery, filter, planExerciseIds]);
  const catalogCount = useMemo(() => exercises.filter((exercise) => !exercise.retired).length, [exercises]);
  const empty = libraryEmpty(rows.length, catalogCount, listQuery, filter);
  const opened = openId ? exercises.find((exercise) => exercise.id === openId) ?? null : null;

  // A row's height before it is measured: the row's minimum, grown with the text size.
  const estimate = L.movementRow.minHeight * Math.max(1, fontScale);
  const list = useScrollWindow(rows, rowKey, estimate);
  const { range } = list;
  const open = useCallback((id: string) => { setOpenId(id); setShown(true); }, []);
  const onRowLayout = list.onRowLayout;

  return (
    <Screen testID="screen-cues-index" nav={<Nav back={backLabel} onBack={onBack} />} onScroll={list.onScroll}>
      <Gutter><Title text={MC.libraryTitle} testID="a-library-title" /><Subtitle text={MC.librarySubtitle} /></Gutter>
      <Section>
        <View style={s.controls}>
          <MovementSearch idPrefix="a-library" value={query} onChange={setQuery} />
          <MovementFilters idPrefix="a-library" value={filter} onChange={setFilter} large={large} planLabel={MC.filterPlans} />
        </View>
        {empty === 'none' ? <MovementCount idPrefix="a-library" count={rows.length} /> : null}
      </Section>
      {/* A direct child of the scrolling content, so its layout is where the list starts on the page. */}
      <View style={s.list} testID="a-library-list-frame" onLayout={list.onListLayout}>
        {empty === 'none' ? (
          <View accessibilityRole="list" testID="a-library-list">
            {range.padTop > 0 ? <View style={{ height: range.padTop }} /> : null}
            {rows.slice(range.start, range.end).map((row) => (
              <LibraryRowItem key={row.exercise.id} row={row} onOpen={open} onRowLayout={onRowLayout} />
            ))}
            {range.padBottom > 0 ? <View style={{ height: range.padBottom }} /> : null}
          </View>
        ) : (
          <MovementEmpty idPrefix="a-library" kind={empty} query={listQuery} filter={filter} planLabel={MC.filterPlans}
            planEmpty={MC.filterEmptyPlans} catalogError={catalogError} onRetryCatalog={onRetryCatalog}
            onClearSearch={() => setQuery('')} onShowAll={() => setFilter('all')} />
        )}
      </View>
      <MovementDetailSheet exercise={opened} visible={shown} onClose={() => setShown(false)} loadCues={loadCues} appMode={appMode}
        planNote={opened && planExerciseIds.has(opened.id) ? MC.inPlans : null}
        onChooseCues={opened ? () => onChooseCues(opened.id) : undefined} onUnauthenticated={onUnauthenticated} />
    </Screen>
  );
}

const LibraryRowItem = memo(function LibraryRowItem({ row, onOpen, onRowLayout }: {
  row: LibraryRow; onOpen: (id: string) => void; onRowLayout: (key: string, event: LayoutChangeEvent) => void;
}) {
  const meta = rowMeta(row, MC.inPlans);
  const { id, name } = row.exercise;
  return (
    <PressFeedback kind="row" haptic="selection" testID={`a-library-${id}`} onPress={() => onOpen(id)}
      onLayout={(event) => onRowLayout(id, event)}
      accessibilityLabel={`${name}, ${meta.join(', ')}`} accessibilityHint={MC.rowHintLibrary} style={s.row}>
      <View style={s.rowText}>
        <Txt role="bodyStrong">{name}</Txt>
        <MetaLine items={meta} />
      </View>
      <View style={s.chevron}><Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} /></View>
    </PressFeedback>
  );
}, (a, b) => sameRow(a.row, b.row) && a.onOpen === b.onOpen && a.onRowLayout === b.onRowLayout);

const s = StyleSheet.create({
  controls: { gap: t.space.s16 },
  list: { paddingHorizontal: L.frame.gutter, marginTop: t.space.s8 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.movementRow.minHeight,
    paddingVertical: L.movementRow.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  rowText: { flex: 1, minWidth: t.space.s0, gap: L.movementRow.detailGap },
  chevron: { width: L.frame.minimumTarget, height: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center' },
});
