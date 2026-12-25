import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { ChipChoice, ChipSet, ChoiceRow, Notice, Segmented, TextAnswer, Txt } from '../../features/shared/ui';
import { useAnnounce } from '../../features/shared/announce';
import { t } from '../../features/shared/tokens';
import type { Preferences } from '../../api/domain';
import type { ActivityItemInput, Distance, Load, Pace, Speed } from '../contracts';
import type { DraftItem, DraftLoad, DraftResult } from '../drafts/model';
import { parseCivilDate } from '../drafts/dates';
import { ACTIVITY_COPY, formatCivilDate, thisYear } from '../screens/model';
import { addItem, addSet, addSplit, changeDate, changeItem, changeLoad, changeSet, changeSplit, editDraft,
  optionalNumber, removeItem, removeSet, removeSplit, typedNumber } from './draftEditing';
import { ActivityAction, exerciseName } from './ActivityScreens';
import type { ActivityActions, ActivitySnapshot } from './presentation';

/** "Exercise 2" when an activity has several, so a repeated "Set 1 reps" says which exercise it belongs to. */
const Owner = createContext<string | undefined>(undefined);
function useOwned(label: string) {
  const owner = useContext(Owner);
  return owner && !label.startsWith(owner) ? `${label}, ${owner}` : label;
}

/** Says how many there are once that changes: what a button adds appears above it, and what it removes is just gone. */
function useSpokenCount(count: number, noun: string, about?: string) {
  const last = useRef<{ count: number; text: string | null }>({ count, text: null });
  if (last.current.count !== count) last.current = { count, text: `${count} ${noun}${count === 1 ? '' : 's'}${about ? `, ${about}` : ''}` };
  useAnnounce(last.current.text);
}

/** Keeps what the person typed while it still means the stored value, so "1." never collapses to "1". */
export function NumberAnswer({ label, value, onChange, id }: { label: string; value: number | undefined; onChange: (text: string) => void; id?: string }) {
  const spokenLabel = useOwned(label);
  const format = (number: number | undefined) => number === undefined || !Number.isFinite(number) ? '' : String(number);
  const [text, setText] = useState(() => format(value));
  useEffect(() => { setText(current => current.trim() && typedNumber(current) === value ? current : value !== undefined && Number.isNaN(value) ? current : format(value)); }, [value]);
  return <TextAnswer label={label} spokenLabel={spokenLabel} value={text} onChangeText={next => { setText(next); onChange(next); }}
    keyboardType="decimal-pad" testID={id} error={text.trim() !== '' && value !== undefined && !Number.isFinite(value)} />;
}
const minutes = (seconds: number | undefined) => seconds === undefined ? undefined : Math.round(seconds / 60 * 100) / 100;
const secondsText = (text: string) => text.trim() ? String(Math.round(typedNumber(text) * 60)) : '';
function Units<T extends string>({ label, values, value, onChange }: { label: string; values: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return <Segmented<T> label={useOwned(label)} items={values} selected={value} onSelect={onChange} />;
}
type LoadUnit = Preferences['loadUnit'];
type Basis = Extract<Load, { state: 'knownValue' }>['basis'];
const BASES: readonly { value: Basis; label: string }[] = [{ value: 'total', label: 'Total' }, { value: 'perImplement', label: 'Each weight' },
  { value: 'perSide', label: 'Each side' }, { value: 'assistance', label: 'Assistance' }];
function LoadEditor({ value, onChange, label, advanced, timed, loadUnit }: { value: DraftLoad; onChange: (load: DraftLoad) => void; label: string; advanced: boolean; timed: boolean; loadUnit: LoadUnit }) {
  const group = useOwned(label);
  return <View style={{ gap: t.space.s8 }}>
    <Txt role="meta" tone="secondary">{label}</Txt>
    <ChipSet label={group}>
      <ChipChoice label={ACTIVITY_COPY.loadEnter} selected={value.state === 'knownValue'}
        onPress={() => { if (value.state !== 'knownValue') onChange({ state: 'knownValue', value: NaN, unit: loadUnit, basis: 'unspecified' }); }} />
      <ChipChoice label={ACTIVITY_COPY.loadNone} selected={value.state === 'notApplicable'}
        onPress={() => onChange({ state: 'notApplicable', reason: timed ? 'timedActivity' : 'bodyweight' })} />
      <ChipChoice label={ACTIVITY_COPY.loadUnknown} selected={value.state === 'unknown'} onPress={() => onChange({ state: 'unknown', confirmed: true })} />
    </ChipSet>
    {value.state === 'knownValue' ? <>
      <NumberAnswer label={`${label} (${value.unit})`} value={value.value} onChange={text => onChange({ ...value, value: text.trim() ? typedNumber(text) : NaN })} />
      <Units<'kg' | 'lb'> label={`${label} unit`} values={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} value={value.unit} onChange={unit => onChange({ ...value, unit })} />
      {advanced || !['unspecified', 'total'].includes(value.basis) ? <ChipSet label={group}>{BASES.map(basis => <ChipChoice key={basis.value} label={basis.label}
        selected={value.basis === basis.value} onPress={() => onChange({ ...value, basis: value.basis === basis.value ? 'unspecified' : basis.value })} />)}</ChipSet> : null}
    </> : null}
  </View>;
}
type Metrics = Pick<ActivityItemInput, 'durationSeconds' | 'distance' | 'pace' | 'speed'>;
function MetricsEditor({ value, onChange, duration = true, label, advanced }: { value: Metrics; onChange: (value: Metrics) => void; duration?: boolean; label: string; advanced: boolean }) {
  const metric = <K extends 'distance' | 'pace' | 'speed'>(key: K, next: Metrics[K]) => {
    const result = { ...value };
    if (next === undefined) delete result[key]; else result[key] = next;
    onChange(result);
  };
  return <View style={{ gap: t.space.s8 }}>
    {duration ? <NumberAnswer label={`${label} time (minutes)`} value={minutes(value.durationSeconds)}
      onChange={text => onChange(optionalNumber(value, 'durationSeconds', secondsText(text)))} /> : null}
    <NumberAnswer label={`${label} distance`} value={value.distance?.value} onChange={text => metric('distance', text.trim()
      ? { value: typedNumber(text), unit: value.distance?.unit ?? 'km' } : undefined)} />
    {value.distance ? <Units<Distance['unit']> label={`${label} distance unit`} values={[{ value: 'm', label: 'm' }, { value: 'km', label: 'km' }, { value: 'mi', label: 'miles' }]} value={value.distance.unit}
      onChange={unit => metric('distance', { value: value.distance!.value, unit })} /> : null}
    {advanced || value.pace ? <NumberAnswer label={`${label} pace (seconds per ${value.pace?.unit === 'mi' ? 'mile' : 'km'})`} value={value.pace?.secondsPerUnit}
      onChange={text => metric('pace', text.trim() ? { secondsPerUnit: typedNumber(text), unit: value.pace?.unit ?? 'km' } : undefined)} /> : null}
    {value.pace ? <Units<Pace['unit']> label={`${label} pace unit`} values={[{ value: 'km', label: 'Per km' }, { value: 'mi', label: 'Per mile' }]} value={value.pace.unit}
      onChange={unit => metric('pace', { secondsPerUnit: value.pace!.secondsPerUnit, unit })} /> : null}
    {advanced || value.speed ? <NumberAnswer label={`${label} speed`} value={value.speed?.value} onChange={text => metric('speed', text.trim()
      ? { value: typedNumber(text), unit: value.speed?.unit ?? 'km/h' } : undefined)} /> : null}
    {value.speed ? <Units<Speed['unit']> label={`${label} speed unit`} values={[{ value: 'm/s', label: 'm/s' }, { value: 'km/h', label: 'km/h' }, { value: 'mi/h', label: 'mph' }]} value={value.speed.unit}
      onChange={unit => metric('speed', { value: value.speed!.value, unit })} /> : null}
  </View>;
}
function replaceMetrics<T extends Metrics>(item: T, metrics: Metrics): T {
  const next = { ...item }; delete next.durationSeconds; delete next.distance; delete next.pace; delete next.speed;
  return { ...next, ...metrics };
}
function metricsOf(item: Metrics): Metrics {
  return { ...(item.durationSeconds !== undefined ? { durationSeconds: item.durationSeconds } : {}),
    ...(item.distance ? { distance: item.distance } : {}), ...(item.pace ? { pace: item.pace } : {}), ...(item.speed ? { speed: item.speed } : {}) };
}
const SEARCH_FROM = 8;
function ExercisePicker({ item, index, snapshot, actions, onDone }: { item: DraftItem; index: number; snapshot: ActivitySnapshot; actions: ActivityActions; onDone: () => void }) {
  const [search, setSearch] = useState('');
  const searchLabel = useOwned('Find an exercise');
  const catalog = snapshot.consumer!.catalog;
  if (catalog.status !== 'ready') return catalog.status === 'loading' ? <Txt role="body" tone="secondary">Loading exercises…</Txt>
    : <Notice announce kind="warning" text="The exercise list didn’t load." action={{ label: 'Try again', onPress: () => { void actions.reloadCatalog(); } }} />;
  if (!catalog.value.selectionUses.includes(snapshot.consumer!.draft.result!.candidate.source))
    return <Notice kind="warning" text="Exercises can’t be chosen for this activity right now." />;
  const chosen = item.exercise.state === 'selected' ? item.exercise.ref : null;
  const wanted = search.trim().toLowerCase();
  const matches = catalog.value.items.filter(exercise => exercise.name.toLowerCase().includes(wanted));
  return <>
    {catalog.value.items.length > SEARCH_FROM ? <TextAnswer label="Find an exercise" spokenLabel={searchLabel} value={search} onChangeText={setSearch} testID={`activity-search-${index}`} autoCapitalize="none" /> : null}
    {(wanted ? matches : matches.slice(0, SEARCH_FROM)).map(exercise => <ChoiceRow key={`${exercise.ref.source}-${exercise.ref.id}-${exercise.ref.source === 'personal' ? exercise.ref.revision : ''}`}
      title={exercise.name} detail={exercise.guidance === 'userDefinedUnassessed' ? ACTIVITY_COPY.customUnassessed : null}
      selected={!!chosen && chosen.source === exercise.ref.source && chosen.id === exercise.ref.id
        && (chosen.source !== 'personal' || (exercise.ref.source === 'personal' && chosen.revision === exercise.ref.revision))}
      onPress={() => { onDone(); void actions.chooseExercise(item.id, exercise.ref); }} />)}
    {!wanted && matches.length > SEARCH_FROM ? <Txt role="meta" tone="secondary">{`Search to see all ${matches.length} exercises.`}</Txt> : null}
    {wanted && !matches.length ? <Txt role="body" tone="secondary">No exercise matches that.</Txt> : null}
  </>;
}
function ItemEditor({ item, index, only, snapshot, actions, advanced, loadUnit }: { item: DraftItem; index: number; only: boolean; snapshot: ActivitySnapshot; actions: ActivityActions; advanced: boolean; loadUnit: LoadUnit }) {
  const [expanded, setExpanded] = useState(false);
  const [changing, setChanging] = useState(false);
  // The count has to match any sets listed before saving, so once entered it stays in view, even while it is being retyped.
  const [counted, setCounted] = useState(item.reportedSetCount !== undefined);
  const populated = item.reportedSetCount !== undefined || !!item.sets?.length || !!item.splits?.length
    || item.durationSeconds !== undefined || !!item.distance || !!item.pace || !!item.speed;
  const selected = item.exercise.state === 'selected' ? item.exercise.snapshot : null;
  const run = selected?.kind === 'run', timed = run || selected?.kind === 'timed';
  const edit = (change: (result: DraftResult) => DraftResult) => { void actions.edit(change); };
  const name = `Exercise ${index + 1}`, about = only ? undefined : name;
  useSpokenCount(item.sets?.length ?? 0, 'set', about);
  useSpokenCount(item.splits?.length ?? 0, 'split', about);
  return <Owner.Provider value={about}><View style={{ gap: t.space.s16 }}>
    <Txt role="sectionTitle" accessibilityRole="header">{selected ? selected.name : name}</Txt>
    {!selected && item.exercise.state !== 'selected' && item.exercise.mention ? <Txt role="body">{`You said “${exerciseName(item)}”. Choose the exercise below.`}</Txt> : null}
    {selected && !changing ? <ActivityAction secondary label="Change exercise" about={about} onPress={() => setChanging(true)} />
      : <ExercisePicker item={item} index={index} snapshot={snapshot} actions={actions} onDone={() => setChanging(false)} />}
    {selected ? <>
      <LoadEditor label={`${name} weight`} value={item.load} advanced={advanced} timed={timed} loadUnit={loadUnit} onChange={load => edit(result => changeLoad(result, item.id, load))} />
      {run ? <NumberAnswer label={`${name} time (minutes)`} value={minutes(item.durationSeconds)}
        onChange={text => edit(result => changeItem(result, item.id, current => optionalNumber(current, 'durationSeconds', secondsText(text)), 'durationSeconds'))} /> : null}
      {!advanced && !populated && !expanded ? <ActivityAction secondary label="Add sets, time or distance" about={about} id={`activity-details-${index}`} onPress={() => setExpanded(true)} /> : <>
        {!item.sets?.length || counted ? <NumberAnswer label={`${name} sets (optional)`} value={item.reportedSetCount}
          onChange={text => { setCounted(true); edit(result => changeItem(result, item.id, current => optionalNumber(current, 'reportedSetCount', text), 'reportedSetCount')); }} /> : null}
        {(item.sets ?? []).map((set, setIndex) => <View key={set.id} style={{ gap: t.space.s8 }}>
          <Txt role="bodyStrong">{`Set ${setIndex + 1}`}</Txt>
          <NumberAnswer label={`Set ${setIndex + 1} reps`} value={set.repetitions}
            onChange={text => edit(result => changeSet(result, item.id, set.id, current => optionalNumber(current, 'repetitions', text)))} />
          {advanced || set.durationSeconds !== undefined ? <NumberAnswer label={`Set ${setIndex + 1} time (seconds)`} value={set.durationSeconds}
            onChange={text => edit(result => changeSet(result, item.id, set.id, current => optionalNumber(current, 'durationSeconds', text)))} /> : null}
          <LoadEditor label={`Set ${setIndex + 1} weight`} value={set.load} advanced={advanced} timed={timed} loadUnit={loadUnit} onChange={load => edit(result => changeLoad(result, item.id, load, set.id))} />
          <ActivityAction secondary label={`Remove set ${setIndex + 1}`} about={about} onPress={() => edit(result => removeSet(result, item.id, set.id))} />
        </View>)}
        <ActivityAction secondary label="Add a set" about={about} id={`activity-add-set-${index}`} onPress={() => { void actions.edit((result, key) => addSet(result, item.id, key)); }} />
        <MetricsEditor label={name} value={metricsOf(item)} duration={!run} advanced={advanced}
          onChange={metrics => edit(result => changeItem(result, item.id, current => replaceMetrics(current, metrics)))} />
        {(item.splits ?? []).map(split => <View key={split.id} style={{ gap: t.space.s8 }}>
          <Txt role="bodyStrong">{`Split ${split.sequence}`}</Txt>
          <MetricsEditor label={`Split ${split.sequence}`} value={metricsOf(split)} advanced={advanced} onChange={metrics => edit(result => changeSplit(result, item.id, split.id,
            current => ({ ...replaceMetrics(current, metrics), durationSeconds: metrics.durationSeconds ?? NaN })))} />
          <ActivityAction secondary label={`Remove split ${split.sequence}`} about={about} onPress={() => edit(result => removeSplit(result, item.id, split.id))} />
        </View>)}
        {item.splits?.length ? <ChipSet label={about}>
          <ChipChoice label="These splits cover the whole run" selected={item.splitCoverage === 'complete'}
            onPress={() => edit(result => changeItem(result, item.id, current => ({ ...current, splitCoverage: item.splitCoverage === 'complete' ? 'partial' : 'complete' }), 'splitCoverage'))} />
        </ChipSet> : null}
        {(advanced && run) || item.splits?.length ? <ActivityAction secondary label="Add a split" about={about} onPress={() => { void actions.edit((result, key) => addSplit(result, item.id, key)); }} /> : null}
      </>}
    </> : null}
    {!only ? <ActivityAction secondary label={`Remove exercise ${index + 1}`} onPress={() => edit(result => removeItem(result, item.id))} /> : null}
  </View></Owner.Provider>;
}
export function ActivityEditor({ snapshot, actions, advanced, loadUnit }: { snapshot: ActivitySnapshot; actions: ActivityActions; advanced: boolean; loadUnit: LoadUnit }) {
  const result = snapshot.consumer!.draft.result;
  const [date, setDate] = useState(result?.candidate.date?.localDate ?? '');
  const [editingDate, setEditingDate] = useState(false);
  useSpokenCount(result?.candidate.items.length ?? 0, 'exercise');
  if (!result) return <Notice kind="warning" text="This draft is no longer available. Go back and start again." />;
  // ActivityStatus explains the conflict and offers the latest version; the old revision cannot be saved.
  if (snapshot.consumer!.draft.phase === 'stale') return null;
  const validDate = parseCivilDate(date);
  return <>
    <Segmented<'workout' | 'exerciseSnack'> label="Kind of activity" items={[{ value: 'workout', label: 'Workout' }, { value: 'exerciseSnack', label: 'Exercise snack' }]} selected={result.candidate.kind}
      onSelect={kind => { void actions.edit(current => editDraft(current, value => ({ ...value, candidate: { ...value.candidate, kind } }), ['kind'])); }} />
    {editingDate || !validDate || !result.candidate.date ? <TextAnswer label="Day (YYYY-MM-DD)" value={date} testID="activity-draft-date" autoCapitalize="none"
      errorMessage={validDate ? null : 'Use the form 2026-01-31.'} onChangeText={value => {
        setDate(value); setEditingDate(true);
        void actions.edit(current => parseCivilDate(value) ? changeDate(current, value) : editDraft(current, next => ({ ...next, candidate: { ...next.candidate,
          date: next.candidate.date ? { ...next.candidate.date, localDate: value, source: 'selected' } : null } }), ['date']));
      }} /> : <View><Txt role="bodyStrong">{formatCivilDate(date, { long: true, currentYear: thisYear() })}</Txt>
      <ActivityAction secondary label="Change day" onPress={() => setEditingDate(true)} /></View>}
    {result.candidate.date?.spokenDates.length ? <Txt role="body">{`You mentioned ${result.candidate.date.spokenDates.map(day => formatCivilDate(day, { currentYear: thisYear() })).join(' and ')}.`}</Txt> : null}
    {result.candidate.items.map((item, index) => <ItemEditor key={item.id} item={item} index={index} only={result.candidate.items.length === 1}
      snapshot={snapshot} actions={actions} advanced={advanced} loadUnit={loadUnit} />)}
    <ActivityAction secondary label="Add another exercise" onPress={() => { void actions.edit((current, key) => addItem(current, key)); }} id="activity-add-item" />
    <ActivityAction label="Review" onPress={() => { void actions.review(); }} id="activity-review" />
  </>;
}
