// Choose a movement from the catalogue for a plan: Add (a new movement) or Swap (replace one). A sheet with a search box,
// three honest filters and the list; the info button on a row opens an About page (demo and cues) inside the same sheet,
// never a second modal. Choosing a movement reports it and leaves everything else to the caller.
import { tokens as v3 } from '../shared/editions.tokens';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { AppMode, Exercise } from '../../api/domain';
import { FlowStep, type FlowDirection } from '../shared/flowStep';
import { Icon } from '../shared/icons';
import { PressFeedback } from '../shared/motionPrimitives';
import { L, t } from '../shared/tokens';
import { MetaLine, PlainAction, PrimaryAction, Sheet, TextAnswer, Txt } from '../shared/ui';
import { useTextScale } from '../../variants/a/theme';
import { MC } from './copy';
import { libraryEmpty, libraryRows, type LibraryFilter, type LibraryRow } from './library';
import { MovementDetailBody, type CueLoader } from './MovementDetail';
import { demoFor, MovementEmpty, MovementFilters, rowMeta } from './MovementList';

export function MovementPicker({
  visible, mode, exercises, planExerciseIds, currentExerciseId, swapName, loadCues, appMode, catalogError, onRetryCatalog,
  onUnauthenticated, onPick, onClose, onDismissed,
}: {
  visible: boolean;
  mode: 'add' | 'swap';
  exercises: readonly Exercise[];
  planExerciseIds: ReadonlySet<string>;
  /** Swap: the movement being replaced. Its row cannot be chosen and says "Current". */
  currentExerciseId?: string | null;
  /** Swap: the name shown in the title. */
  swapName?: string;
  loadCues?: CueLoader;
  appMode: AppMode;
  catalogError?: string | null;
  onRetryCatalog?: () => void;
  /** A cue read answered 401 on the About page. */
  onUnauthenticated?: () => void;
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
  /** After the sheet has finished leaving (iOS). The caller opens whatever comes next from here. */
  onDismissed?: () => void;
}) {
  const { large } = useTextScale();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [aboutId, setAboutId] = useState<string | null>(null);
  const [aboutSeq, setAboutSeq] = useState(0);
  const direction = useRef<FlowDirection>('forward');

  // Each opening starts from the whole list. Layout effect: the reset lands before the sheet is drawn.
  useLayoutEffect(() => {
    if (!visible) return;
    setQuery('');
    setFilter('all');
    setAboutId(null);
  }, [visible]);

  const rows = useMemo(() => libraryRows({
    exercises, query, filter, planExerciseIds, currentExerciseId, demoFor, order: 'alphabetical',
  }), [exercises, query, filter, planExerciseIds, currentExerciseId]);
  const catalogCount = useMemo(() => exercises.filter((exercise) => !exercise.retired).length, [exercises]);
  const empty = libraryEmpty(rows.length, catalogCount, query, filter);

  const about = aboutId ? exercises.find((exercise) => exercise.id === aboutId) ?? null : null;
  const aboutCurrent = !!about && about.id === currentExerciseId;
  const title = mode === 'swap' ? MC.pickerSwap(swapName ?? '') : MC.pickerAdd;
  const openAbout = (exercise: Exercise) => { direction.current = 'forward'; setAboutSeq((n) => n + 1); setAboutId(exercise.id); };
  const closeAbout = () => { direction.current = 'back'; setAboutId(null); };

  return (
    <Sheet visible={visible} large title={title} onClose={onClose} onDismissed={onDismissed} closeTestID="a-pick-close" testID="a-pick-sheet"
      actions={about ? (
        <PrimaryAction label={mode === 'swap' ? MC.swapIn : MC.addToPlan} captureId="a-pick-confirm" disabled={aboutCurrent}
          onPress={() => onPick(about)} />
      ) : undefined}>
      <FlowStep stepKey={about ? 'about' : 'list'} direction={direction.current} style={s.step}>
        {about ? (
          <View style={s.page}>
            <PlainAction label={MC.back} captureId="a-pick-back" lead="chevron-left" chevron={null} onPress={closeAbout} />
            <MovementDetailBody exercise={about} presented={visible} arrivalSeq={aboutSeq} appMode={appMode} loadCues={loadCues}
              planNote={planExerciseIds.has(about.id) ? MC.inPlan : null} onUnauthenticated={onUnauthenticated} />
          </View>
        ) : (
          <View style={s.page}>
            <TextAnswer value={query} onChangeText={setQuery} placeholder={MC.search} testID="a-pick-search"
              autoCapitalize="none" autoComplete="off" />
            <MovementFilters idPrefix="a-pick" value={filter} onChange={setFilter} large={large} planLabel={MC.filterPlan} />
            {empty === 'none' ? (
              <View accessibilityRole="list">
                {rows.map((row) => (
                  <PickRow key={row.exercise.id} row={row} mode={mode} onPick={() => onPick(row.exercise)} onAbout={() => openAbout(row.exercise)} />
                ))}
              </View>
            ) : (
              <MovementEmpty idPrefix="a-pick" kind={empty} query={query} filter={filter} planEmpty={MC.filterEmptyPlan}
                catalogError={catalogError} onRetryCatalog={onRetryCatalog} onClearSearch={() => setQuery('')} onShowAll={() => setFilter('all')} />
            )}
          </View>
        )}
      </FlowStep>
    </Sheet>
  );
}

function PickRow({ row, mode, onPick, onAbout }: { row: LibraryRow; mode: 'add' | 'swap'; onPick: () => void; onAbout: () => void }) {
  const { exercise } = row;
  const meta = rowMeta(row, MC.inPlan);
  const disabled = row.current;
  const name = exercise.name;
  return (
    <View style={s.row}>
      <PressFeedback kind="row" haptic="selection" testID={`a-pick-${exercise.id}`} disabled={disabled} onPress={onPick}
        accessibilityLabel={`${name}, ${meta.join(', ')}`} accessibilityHint={mode === 'swap' ? MC.rowHintSwap : MC.rowHintAdd}
        accessibilityActions={[{ name: 'about', label: MC.about(name) }]}
        onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === 'about') onAbout(); }}
        style={[s.rowMain, disabled && s.rowDisabled]}>
        <Txt role="bodyStrong" tone={disabled ? 'secondary' : 'ink'}>{name}</Txt>
        <MetaLine items={meta} />
      </PressFeedback>
      <Pressable testID={`a-pick-about-${exercise.id}`} accessibilityRole="button" accessibilityLabel={MC.about(name)}
        importantForAccessibility="no" accessibilityElementsHidden onPress={onAbout}
        style={({ pressed }) => [s.info, pressed && s.pressed]}>
        <Icon name="info" size={L.icon.standard} color={t.color.secondary} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  // A step inside a scrolling sheet takes its height from its content; flex 1 would collapse it.
  step: { flex: 0 },
  page: { gap: t.space.s16 },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line },
  rowMain: { flex: 1, minWidth: t.space.s0, minHeight: L.movementRow.minHeight, paddingVertical: L.movementRow.paddingY, gap: L.movementRow.detailGap, justifyContent: 'center' },
  rowDisabled: { opacity: v3.alpha.a60 },
  info: { width: L.frame.minimumTarget, height: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.small },
  pressed: { backgroundColor: t.color.selection },
});
