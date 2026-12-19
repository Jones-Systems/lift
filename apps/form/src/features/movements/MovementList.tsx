// The parts the movement picker and the movement library share: the search field, the three honest filters, the empty
// states and the row meta. `idPrefix` names the screen they sit in ("a-pick" for the picker sheet, "a-library" for the
// library screen), so every control keeps a testID that says where it is.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { Exercise } from '../../api/domain';
import { Icon } from '../shared/icons';
import { InlineStatus } from '../shared/inline';
import { figureMovementFor } from '../shared/illustration';
import { haptic, springConfig } from '../shared/motion';
import { PressFeedback } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { ChipChoice, ChipSet, PlainAction, TextAnswer, Txt } from '../shared/ui';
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

/** Rows that report the same movement in the same state draw the same thing, so a memoised row can skip a render. */
export const sameRow = (a: LibraryRow, b: LibraryRow) =>
  a.exercise === b.exercise && a.inPlan === b.inPlan && a.demo === b.demo && a.current === b.current;

const filterItems = (planLabel: string): readonly { value: LibraryFilter; label: string }[] => [
  { value: 'all', label: MC.filterAll }, { value: 'plan', label: planLabel }, { value: 'demo', label: MC.filterDemo },
];

/** The search box: a search glyph while empty, and a clear button the moment there is something to clear. */
export function MovementSearch({ idPrefix, value, onChange }: { idPrefix: string; value: string; onChange: (next: string) => void }) {
  const testID = `${idPrefix}-search`;
  return (
    <TextAnswer value={value} onChangeText={onChange} placeholder={MC.search} testID={testID} autoCapitalize="none" autoComplete="off"
      trailing={value.length ? (
        <Pressable testID={`${testID}-clear`} accessibilityRole="button" accessibilityLabel={MC.searchClear} hitSlop={t.space.s8}
          onPress={() => onChange('')} style={({ pressed }) => [s.searchIcon, pressed && s.pressed]}>
          <Icon name="circle-x" size={L.icon.standard} color={t.color.secondary} />
        </Pressable>
      ) : (
        <View style={s.searchIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon name="search" size={L.icon.standard} color={t.color.secondary} />
        </View>
      )} />
  );
}

/**
 * All, plan membership and Has a demo. At standard text sizes a segmented pill whose thumb slides to the chosen filter
 * (it moves at once under Reduce Motion); at large text sizes separate choices that wrap.
 */
export function MovementFilters({ idPrefix, value, onChange, large, planLabel }: {
  idPrefix: string; value: LibraryFilter; onChange: (next: LibraryFilter) => void; large: boolean; planLabel: string;
}) {
  const items = filterItems(planLabel);
  if (!large) return <FilterPills testID={`${idPrefix}-filter`} items={items} value={value} onChange={onChange} />;
  return (
    <ChipSet>
      {items.map((item) => (
        <ChipChoice key={item.value} testID={`${idPrefix}-filter-${item.value}`} label={item.label} selected={value === item.value}
          onPress={() => onChange(item.value)} />
      ))}
    </ChipSet>
  );
}

type Frame = { x: number; width: number };

function FilterPills({ testID, items, value, onChange }: {
  testID: string; items: readonly { value: LibraryFilter; label: string }[]; value: LibraryFilter; onChange: (next: LibraryFilter) => void;
}) {
  const reduce = useReduceMotion();
  const [frames, setFrames] = useState<Partial<Record<LibraryFilter, Frame>>>({});
  const frame = frames[value];
  const thumbX = useSharedValue(0);
  const thumbWidth = useSharedValue(0);
  const placed = useRef(false);

  useEffect(() => {
    if (!frame) return;
    if (reduce || !placed.current) {
      // First placement and Reduce Motion: the thumb is simply where the choice is.
      cancelAnimation(thumbX);
      cancelAnimation(thumbWidth);
      thumbX.value = frame.x;
      thumbWidth.value = frame.width;
    } else {
      thumbX.value = withSpring(frame.x, springConfig('snappy', false));
      thumbWidth.value = withSpring(frame.width, springConfig('snappy', false));
    }
    placed.current = true;
  }, [frame, reduce, thumbX, thumbWidth]);

  const thumbStyle = useAnimatedStyle(() => ({ width: thumbWidth.value, transform: [{ translateX: thumbX.value }] }));
  const measure = (item: LibraryFilter) => (event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    setFrames((known) => {
      const was = known[item];
      return was && Math.abs(was.x - x) < 1 && Math.abs(was.width - width) < 1 ? known : { ...known, [item]: { x, width } };
    });
  };

  return (
    <View testID={testID} accessibilityRole="radiogroup" style={s.track}>
      {frame ? <Reanimated.View testID={`${testID}-thumb`} pointerEvents="none" style={[s.thumb, thumbStyle]} /> : null}
      {items.map((item) => {
        const on = item.value === value;
        return (
          <PressFeedback key={item.value} testID={`${testID}-${item.value}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
            onLayout={measure(item.value)} onPress={() => { if (on) return; haptic('selection'); onChange(item.value); }}
            style={[s.pill, on && !frame && s.pillSelected]}>
            <Txt role="bodyStrong" tone={on ? 'ink' : 'secondary'}>{item.label}</Txt>
          </PressFeedback>
        );
      })}
    </View>
  );
}

/** The live count above a list, so a search or filter says at once how much it found. */
export function MovementCount({ idPrefix, count }: { idPrefix: string; count: number }) {
  return (
    <Txt role="meta" tone="secondary" testID={`${idPrefix}-count`} accessibilityLiveRegion="polite">{MC.count(count)}</Txt>
  );
}

export function MovementEmpty({ idPrefix, kind, query, filter, planLabel, planEmpty, catalogError, onRetryCatalog, onClearSearch, onShowAll }: {
  idPrefix: string; kind: Exclude<LibraryEmpty, 'none'>; query: string; filter: LibraryFilter;
  /** What the plan filter is called on this screen. */
  planLabel: string;
  /** What the plan filter says when it finds nothing. */
  planEmpty: string;
  catalogError?: string | null; onRetryCatalog?: () => void; onClearSearch: () => void; onShowAll: () => void;
}) {
  if (kind === 'no-match') {
    const filterLabel = filter === 'all' ? null : filterItems(planLabel).find((item) => item.value === filter)?.label ?? null;
    return (
      <View style={s.empty} testID={`${idPrefix}-empty`}>
        <View style={s.emptyIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icon name="search" size={L.icon.standard} color={t.color.secondary} />
        </View>
        <Txt role="bodyStrong">{MC.noMatch(query.trim())}</Txt>
        <Txt role="body" tone="secondary">{filterLabel ? MC.noMatchFiltered(filterLabel) : MC.noMatchHint}</Txt>
        <View style={s.emptyActions}>
          <PlainAction label={MC.clearSearch} captureId={`${idPrefix}-clear`} chevron={null} lead="x" onPress={onClearSearch} />
          {filterLabel ? <PlainAction label={MC.showAll} captureId={`${idPrefix}-show-all`} chevron={null} onPress={onShowAll} /> : null}
        </View>
      </View>
    );
  }
  if (kind === 'filter-empty') {
    return (
      <View style={s.empty} testID={`${idPrefix}-empty`}>
        <Txt role="body" tone="secondary">{filter === 'plan' ? planEmpty : MC.filterEmptyDemo}</Txt>
        <PlainAction label={MC.showAll} captureId={`${idPrefix}-show-all`} chevron={null} onPress={onShowAll} />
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
  searchIcon: {
    width: L.textAnswer.micTarget, height: L.textAnswer.micTarget, borderRadius: t.radius.capsule,
    alignItems: 'center', justifyContent: 'center',
  },
  pressed: { backgroundColor: t.color.selection },
  track: {
    height: L.segmented.height, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    padding: L.segmented.padding, flexDirection: 'row', alignSelf: 'flex-start',
  },
  thumb: {
    position: 'absolute', top: L.segmented.padding, bottom: L.segmented.padding, left: t.space.s0,
    borderRadius: t.radius.capsule, backgroundColor: t.color.surface, borderWidth: t.stroke.selection, borderColor: t.color.ink,
  },
  pill: {
    minWidth: L.segmented.segmentMinWidth, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: t.space.s16,
  },
  pillSelected: { backgroundColor: t.color.surface, borderWidth: t.stroke.selection, borderColor: t.color.ink },
  empty: { gap: t.space.s8, alignItems: 'flex-start', paddingVertical: t.space.s8 },
  emptyIcon: {
    width: L.frame.minimumTarget, height: L.frame.minimumTarget, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    alignItems: 'center', justifyContent: 'center',
  },
  emptyActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s8 },
});
