// The parts the movement picker and the movement library share: the three honest filters, the empty states and the row
// meta. `idPrefix` names the screen they sit in ("a-pick" for the picker sheet, "a-library" for the library screen), so
// every control keeps a testID that says where it is.
import { StyleSheet, View } from 'react-native';
import type { Exercise } from '../../api/domain';
import { InlineStatus } from '../shared/inline';
import { figureMovementFor } from '../shared/illustration';
import { t } from '../shared/tokens';
import { ChipChoice, ChipSet, PlainAction, Segmented, Txt } from '../shared/ui';
import { MC } from './copy';
import type { LibraryEmpty, LibraryFilter, LibraryRow } from './library';

/** A movement has a demo only if the figure library authored one for it (the name maps seeds the id table misses). */
export const demoFor = ({ id, name }: Pick<Exercise, 'id' | 'name'>) => figureMovementFor({ exerciseId: id, name });

/** The meta line of a row: the load, where it is used, whether it has a demo, and whether it is the one being swapped. */
export const rowMeta = (row: LibraryRow, planLabel: string): string[] => [
  row.exercise.loadLabel,
  ...(row.inPlan ? [planLabel] : []),
  ...(row.demo ? [MC.demo] : []),
  ...(row.current ? [MC.current] : []),
];

export function MovementFilters({ idPrefix, value, onChange, large, planLabel }: {
  idPrefix: string; value: LibraryFilter; onChange: (next: LibraryFilter) => void; large: boolean; planLabel: string;
}) {
  const items: readonly { value: LibraryFilter; label: string }[] = [
    { value: 'all', label: MC.filterAll }, { value: 'plan', label: planLabel }, { value: 'demo', label: MC.filterDemo },
  ];
  if (!large) return <Segmented testID={`${idPrefix}-filter`} items={items} selected={value} onSelect={onChange} />;
  return (
    <ChipSet>
      {items.map((item) => (
        <ChipChoice key={item.value} testID={`${idPrefix}-filter-${item.value}`} label={item.label} selected={value === item.value}
          onPress={() => onChange(item.value)} />
      ))}
    </ChipSet>
  );
}

export function MovementEmpty({ idPrefix, kind, query, filter, planEmpty, catalogError, onRetryCatalog, onClearSearch, onShowAll }: {
  idPrefix: string; kind: Exclude<LibraryEmpty, 'none'>; query: string; filter: LibraryFilter;
  /** What the plan filter says when it finds nothing. */
  planEmpty: string;
  catalogError?: string | null; onRetryCatalog?: () => void; onClearSearch: () => void; onShowAll: () => void;
}) {
  if (kind === 'no-match') {
    return (
      <View style={s.empty} testID={`${idPrefix}-empty`}>
        <Txt role="body" tone="secondary">{MC.noMatch(query.trim())}</Txt>
        <PlainAction label={MC.clearSearch} captureId={`${idPrefix}-clear`} chevron={null} onPress={onClearSearch} />
      </View>
    );
  }
  if (kind === 'filter-empty') {
    return (
      <View style={s.empty} testID={`${idPrefix}-empty`}>
        <Txt role="body" tone="secondary">{filter === 'plan' ? planEmpty : MC.filterEmptyDemo}</Txt>
        <PlainAction label={MC.filterAll} captureId={`${idPrefix}-show-all`} chevron={null} onPress={onShowAll} />
      </View>
    );
  }
  return (
    <View style={s.empty} testID={`${idPrefix}-empty`}>
      {catalogError
        ? <InlineStatus tone="error" message={catalogError} testID={`${idPrefix}-catalog-error`} onRetry={onRetryCatalog} />
        : <Txt role="body" tone="secondary">{MC.catalogEmpty}</Txt>}
    </View>
  );
}

const s = StyleSheet.create({
  empty: { gap: t.space.s8, alignItems: 'flex-start' },
});
