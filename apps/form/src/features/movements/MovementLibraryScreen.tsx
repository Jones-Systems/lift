// The Movements screen (Settings and Account "Movements"): every movement in the catalogue with a search box and the three
// honest filters. A row opens the movement's demo and cues in a sheet; Choose cues goes on to the Cues editor once that
// sheet has gone. Movements already in one of the account's plans come first. This screen reads and writes nothing itself:
// the shell hands it the catalogue and the cue loader.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { AppMode, Exercise, Plan } from '../../api/domain';
import { Icon } from '../shared/icons';
import { PressFeedback } from '../shared/motionPrimitives';
import { L, t } from '../shared/tokens';
import { Gutter, MetaLine, Nav, Screen, Section, Subtitle, TextAnswer, Title, Txt } from '../shared/ui';
import { useTextScale } from '../../variants/a/theme';
import { MC } from './copy';
import { libraryEmpty, libraryRows, type LibraryFilter, type LibraryRow } from './library';
import { MovementDetailSheet, type CueLoader } from './MovementDetail';
import { demoFor, MovementEmpty, MovementFilters, rowMeta } from './MovementList';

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
  const { large } = useTextScale();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');
  // The sheet keeps its movement while it slides away: `shown` is whether it is open, `openId` which movement it holds.
  const [openId, setOpenId] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const planExerciseIds = useMemo(() => new Set(plans.flatMap((plan) => plan.items.map((item) => item.exerciseId))), [plans]);
  const rows = useMemo(() => libraryRows({ exercises, query, filter, planExerciseIds, demoFor, order: 'plan-first' }),
    [exercises, query, filter, planExerciseIds]);
  const catalogCount = useMemo(() => exercises.filter((exercise) => !exercise.retired).length, [exercises]);
  const empty = libraryEmpty(rows.length, catalogCount, query, filter);
  const opened = openId ? exercises.find((exercise) => exercise.id === openId) ?? null : null;

  return (
    <Screen testID="screen-cues-index" nav={<Nav back={backLabel} onBack={onBack} />}>
      <Gutter><Title text={MC.libraryTitle} testID="a-library-title" /><Subtitle text={MC.librarySubtitle} /></Gutter>
      <Section>
        <View style={s.controls}>
          <TextAnswer value={query} onChangeText={setQuery} placeholder={MC.search} testID="a-library-search"
            autoCapitalize="none" autoComplete="off" />
          <MovementFilters idPrefix="a-library" value={filter} onChange={setFilter} large={large} planLabel={MC.filterPlans} />
        </View>
        {empty === 'none' ? (
          <View accessibilityRole="list">
            {rows.map((row) => (
              <LibraryRowItem key={row.exercise.id} row={row} onPress={() => { setOpenId(row.exercise.id); setShown(true); }} />
            ))}
          </View>
        ) : (
          <MovementEmpty idPrefix="a-library" kind={empty} query={query} filter={filter} planEmpty={MC.filterEmptyPlans}
            catalogError={catalogError} onRetryCatalog={onRetryCatalog} onClearSearch={() => setQuery('')} onShowAll={() => setFilter('all')} />
        )}
      </Section>
      <MovementDetailSheet exercise={opened} visible={shown} onClose={() => setShown(false)} loadCues={loadCues} appMode={appMode}
        planNote={opened && planExerciseIds.has(opened.id) ? MC.inPlans : null}
        onChooseCues={opened ? () => onChooseCues(opened.id) : undefined} onUnauthenticated={onUnauthenticated} />
    </Screen>
  );
}

function LibraryRowItem({ row, onPress }: { row: LibraryRow; onPress: () => void }) {
  const meta = rowMeta(row, MC.inPlans);
  const name = row.exercise.name;
  return (
    <PressFeedback kind="row" haptic="selection" testID={`a-library-${row.exercise.id}`} onPress={onPress}
      accessibilityLabel={`${name}, ${meta.join(', ')}`} accessibilityHint={MC.rowHintLibrary} style={s.row}>
      <View style={s.rowText}>
        <Txt role="bodyStrong">{name}</Txt>
        <MetaLine items={meta} />
      </View>
      <View style={s.chevron}><Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} /></View>
    </PressFeedback>
  );
}

const s = StyleSheet.create({
  controls: { gap: t.space.s16, marginBottom: t.space.s8 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.movementRow.minHeight,
    paddingVertical: L.movementRow.paddingY, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  rowText: { flex: 1, minWidth: t.space.s0, gap: L.movementRow.detailGap },
  chevron: { width: L.frame.minimumTarget, height: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center' },
});
