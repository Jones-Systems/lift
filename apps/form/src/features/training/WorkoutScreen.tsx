// workout (settings-training v2 DESIGN #training, #remove-set; contracts.md#mode-matrix). Logs one active server session.
// Both modes log sets as confirmed. Required-constraint cues and unknown/conflict notices look the same in both modes.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import type { AppMode, Cue, CuePreferences, Exercise, History, PerformedSet, Preferences, Stats, StoredWorkoutSession, WorkoutSession } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { SetChips, type ChipState } from '../../variants/a/components';
import { useTextScale, usePrefs } from '../../variants/a/theme';
import { FormCheckEntry, SessionCheckNotice } from '../movement/FormCheckEntry';
import { mapExerciseKind } from '../movement/exerciseMapping';
import type { MovementPorts } from '../movement/ports';
import { useSessionAssessments } from '../movement/useSessionAssessments';
import { useAnnounce } from '../shared/announce';
import { movementWord } from '../shared/copy';
import { Icon } from '../shared/icons';
import { useScreenHidden } from '../shared/screenFocus';
import { Settled } from '../shared/Settled';
import { L, t } from '../shared/tokens';
import {
  Art, Fields, Gutter, MetaLine, Nav, Notice, PlainAction, PrimaryAction, Screen, Section, Sheet, Spinner, StepperField, Txt, useScreenTitle, useShowWorkoutCues,
} from '../shared/ui';
import { TC, trainingErrorCopy } from './copy';
import {
  displayLoad, formatNumber, kgFromDisplay, keptCues, lastWorkoutActivity, loadLabel, loadStep, nextSetNumber, orderedOccurrences, plannedSets, plural,
  repsRange, sessionTotals, setsOf, starredCues, toServerError, type Remote,
} from './model';
import { loadKind, startGuide, targetLoad } from '../shared/copy';
import { liftRecords, lightestKg, nextLine, nextTarget, stepKg } from './progression';
import { rowStatus, SetLogRow, TargetTable, type TargetRow } from './parts';
import type { SetCommand, useWorkout } from './useWorkout';
import { useWorkoutSpeech } from './workoutSpeech';

type Workout = ReturnType<typeof useWorkout>;
type LoadUnit = Preferences['loadUnit'];
type Draft = { occurrenceId: string; reps: number; weightKg: number };

export function WorkoutScreen({ resources, appMode, workout, exercises, exerciseCatalogFailed, loadUnit, stats, history = null, onLeave, onOpenCues, cueEdits = 0, movement = null, returnSnoozes }: {
  resources: FormResources;
  appMode: AppMode;
  workout: Workout;
  exercises: Record<string, Exercise>;
  exerciseCatalogFailed?: boolean;
  loadUnit: LoadUnit;
  stats: Stats | null;
  /** Loaded finished workouts, newest first; null while unknown, when nothing is said about last time. */
  history?: History | null;
  onLeave: () => void;
  onOpenCues: (exerciseId: string) => void;
  /** Changes when cues were edited elsewhere, so this screen reads them again. */
  cueEdits?: number;
  /** Form Check seams; absent means no Check form entry is shown. */
  movement?: MovementPorts | null;
  returnSnoozes?: Map<string, number>;
}) {
  const { session, commands, notice, complete } = workout;
  const advanced = appMode === 'advanced';
  const { large } = useTextScale();
  const { reduceMotion } = usePrefs();
  const occurrences = useMemo(() => orderedOccurrences(session), [session]);
  const [focusId, setFocusId] = useState<string>(() => firstOpen(session) ?? occurrences[0]?.id ?? '');
  const occurrence = occurrences.find((o) => o.id === focusId) ?? occurrences[0];
  const index = occurrence ? occurrences.indexOf(occurrence) : 0;
  const exercise = occurrence ? exercises[occurrence.exerciseId] : undefined;
  const exerciseName = exercise?.name ?? 'Movement';
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<PerformedSet | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  // The set on the screen can be logged once. Every drawing shows what is next, so it starts over.
  const tapped = useRef(false);
  useLayoutEffect(() => { tapped.current = false; });
  const showCues = useShowWorkoutCues();
  const cues = useCues(resources, occurrence?.exerciseId ?? null, cueEdits);
  const { required, unavailable } = useRequiredConstraints(occurrences, exercises, occurrence?.exerciseId, exerciseCatalogFailed, cues);
  const voidAvailable = typeof resources.voidSet === 'function';
  const formChecks = useSessionAssessments(movement?.assessments ?? null, movement ? session.id : null);
  const active = session.status === 'active';
  // The queue refuses set writes until a finish settles, so entry is held here instead of being accepted and lost.
  const finishState = complete?.state.status;
  const finishUnresolved = finishState === 'pending' || finishState === 'unknown';
  const writable = active && !finishUnresolved;
  useWorkoutSpeech(session, commands, exercises, occurrence?.id);
  useAnnounce(finishState === 'pending' ? TC.finishPending : null);

  if (!occurrence) {
    return (
      <Screen testID="screen-workout" nav={<Nav back="Workout" onBack={onLeave} />}>
        <Section><Notice kind="info" pageTitle text="This workout has no movements." /></Section>
      </Screen>
    );
  }

  const commandFor = (setId: string) => commands.find((c) => c.payload.kind !== 'add' && c.payload.setId === setId) ?? null;
  // A change that still has to be saved shows the numbers it changes the set to.
  const performed = setsOf(session, occurrence.id).map((set) => {
    const change = commandFor(set.id)?.payload;
    return change?.kind === 'edit' ? { ...set, reps: change.changes.reps, weightKg: change.changes.weightKg } : set;
  });
  const confirmed = performed.filter((s) => s.status === 'confirmed');
  const queuedAdds = commands.filter((c) => c.payload.kind === 'add' && c.payload.set.occurrenceId === occurrence.id);
  const queuedSets = queuedAdds.flatMap((c) => (c.payload.kind === 'add' ? [c.payload.set] : []));
  const target = occurrence.target;
  const doneCount = confirmed.length;
  // A set that still has to be saved is logged too: the screen moves on with the tap, not with the server's answer.
  const loggedCount = doneCount + queuedSets.length;
  const reachedTarget = loggedCount >= target.setTarget;
  const last = confirmed.at(-1);
  // With no weight set on the plan, last time's result fills in the weight; the person can always change it.
  const kind = loadKind(exercise?.loadLabel);
  const records = history && exercise && active && target.targetKg === 0
    ? liftRecords(history.items.filter((x) => x.id !== session.id), occurrence.exerciseId) : [];
  const suggested = records.length ? nextTarget(target, kind, records, Date.now(), stepKg(exercise?.loadLabel, loadUnit), lightestKg(exercise?.loadLabel, loadUnit)) : null;
  const suggestion = suggested && nextLine(suggested, kind, target, records.at(-1)!, (kg) => loadLabel(kg, loadUnit));
  // Prefill from the last logged set of this occurrence, otherwise the suggestion or the snapshot target.
  const lastLogged = queuedSets.at(-1) ?? last;
  const baseReps = lastLogged?.reps ?? suggested?.aim ?? target.repMax;
  const baseKg = lastLogged?.weightKg ?? suggested?.weightKg ?? target.targetKg;
  const entered = draft?.occurrenceId === occurrence.id ? draft : null;
  const current = entered ?? { occurrenceId: occurrence.id, reps: baseReps, weightKg: baseKg };
  const next = occurrences[index + 1];
  // An unset weight must be chosen, or the first set would be saved as 0 kg.
  const needsWeight = !!exercise && kind === 'weight' && target.targetKg === 0 && !last && current.weightKg === 0;

  const unknownNotice = notice?.kind === 'warning' ? notice : null;

  const logSet = () => {
    if (tapped.current) return;
    const queued = commands.flatMap((c) => (c.payload.kind === 'add' ? [c.payload.set] : []));
    const accepted = workout.logSet({
      occurrenceId: occurrence.id, setNumber: nextSetNumber(session, occurrence.id, queued),
      reps: current.reps, weightKg: current.weightKg, status: 'confirmed',
    });
    if (accepted) { tapped.current = true; setDraft(null); }
  };
  const focus = (id: string) => { setFocusId(id); setDraft(null); setListOpen(false); };

  const primary = (() => {
    if (!active) return null;
    if (reachedTarget && next) return { label: `Next: ${exercises[next.exerciseId]?.name ?? 'Movement'}`, onPress: () => focus(next.id) };
    if (reachedTarget) return { label: 'Finish workout', onPress: () => setFinishOpen(true) };
    return { label: TC.confirm, onPress: logSet, disabled: finishUnresolved || needsWeight };
  })();

  const stepReps = (d: -1 | 1) => setDraft({ ...current, reps: Math.min(100, Math.max(0, current.reps + d)) });
  const stepWeight = (d: -1 | 1) => {
    const shown = displayLoad(current.weightKg, loadUnit) + d * loadStep(loadUnit);
    setDraft({ ...current, weightKg: Math.min(500, Math.max(0, kgFromDisplay(Math.max(0, shown), loadUnit))) });
  };

  const best = advanced ? stats?.byExercise.find((b) => b.exerciseId === occurrence.exerciseId) : undefined;
  const totals = sessionTotals(session);
  const personalCues = showCues && cues.status === 'ready' ? cues.value : null;
  const kept = personalCues ? keptCues(personalCues) : [];
  const starred = personalCues ? starredCues(personalCues) : [];
  // Without a star the first kept cue stands in, and the person is invited to choose.
  const shownCues = starred.length ? starred : kept.slice(0, 1);
  const otherCues = kept.filter((text) => !shownCues.includes(text));
  const chooseCue = !!personalCues?.primary && !starred.length && kept.length > 0;

  // With every planned set logged, only numbers the person entered are a set that is not logged.
  const fields = finishUnresolved ? (entered || !reachedTarget) && (
    <Txt role="bodyStrong" testID="a-workout-held">
      {TC.notLogged(`${plural(current.reps, 'rep', 'reps')} · ${loadLabel(current.weightKg, loadUnit)}`)}
    </Txt>
  ) : (
    <Fields>
      <StepperField label="Reps" value={String(current.reps)} testID="a-workout-reps" onStep={stepReps} />
      <StepperField label={`Weight, ${loadUnit}`} value={formatNumber(displayLoad(current.weightKg, loadUnit))}
        testID="a-workout-weight" onStep={stepWeight} />
    </Fields>
  );

  const loggedRows = [
    ...performed.map((set) => {
      const command = commandFor(set.id);
      return (
        <SetLogRow key={set.id} n={set.setNumber} reps={set.reps} weightKg={set.weightKg} unit={loadUnit}
          testID={`a-setlog-${set.setNumber}`}
          status={rowStatus(set, command?.state ?? null, command?.payload.kind === 'void')}
          onPress={writable && set.status !== 'voided' && !command ? () => setEditing(set) : undefined}
          onRetry={command ? () => workout.retryCommand(command.key) : undefined}
          onConfirm={writable && set.status === 'draft' && !command
            ? () => workout.editSet(set, { reps: set.reps, weightKg: set.weightKg, status: 'confirmed' }) : undefined} />
      );
    }),
    ...queuedAdds.map((c) => c.payload.kind === 'add' ? (
      <SetLogRow key={c.key} n={c.payload.set.setNumber} reps={c.payload.set.reps} weightKg={c.payload.set.weightKg} unit={loadUnit}
        status={rowStatus(null, c.state, false)} onRetry={() => workout.retryCommand(c.key)} />
    ) : null),
  ];

  const tableRows: TargetRow[] = [
    ...performed.map((set) => {
      const command = commandFor(set.id);
      return { n: set.setNumber, set, status: rowStatus(set, command?.state ?? null, command?.payload.kind === 'void'), current: false };
    }),
    ...queuedAdds.flatMap((c) => (c.payload.kind === 'add'
      ? [{ n: c.payload.set.setNumber, set: null, status: rowStatus(null, c.state, false), current: false,
        reps: c.payload.set.reps, weightKg: c.payload.set.weightKg }] : [])),
  ];
  const nextN = nextSetNumber(session, occurrence.id, queuedAdds.flatMap((c) => (c.payload.kind === 'add' ? [c.payload.set] : [])));
  if (active && !reachedTarget) tableRows.push({ n: nextN, set: null, status: 'saved', current: true });

  const chips: ChipState[] = Array.from({ length: target.setTarget }, (_, i) =>
    (i < doneCount ? 'done' : i < loggedCount ? 'waiting' : i === loggedCount ? 'current' : 'not-started'));

  const requiredBlock = required?.length ? (
    <View style={s.cues} testID="a-workout-required">
      {required.map((c) => (
        <View key={c.id} style={s.locked}>
          <Icon name="lock" size={L.icon.notice} color={t.color.ink} />
          <Txt role="body" style={s.flex}>{c.text}</Txt>
        </View>
      ))}
    </View>
  ) : null;

  return (
    <>
      <Screen testID="screen-workout" nav={(
        <Nav back="Workout" onBack={onLeave} trailing={active
          ? <PlainAction label="Finish" captureId="a-workout-finish" chevron={null} placement="trailing" onPress={() => setFinishOpen(true)} />
          : undefined} />
      )}>
        <Gutter>
          <Txt role="bodyStrong">{session.planSnapshot.name}</Txt>
          {movement ? <SessionCheckNotice session={session} assessments={formChecks} /> : null}
          <Txt role="meta" tone="secondary">{`Movement ${index + 1} of ${occurrences.length}`}</Txt>
          <ExerciseTitle text={exerciseName} />
        </Gutter>
        {!advanced && !large ? <Gutter style={s.gap24}><Art /></Gutter> : null}
        <Section tight>
          {active && unavailable ? (
            <Notice kind="warning" captureId="a-workout-constraints-unavailable" announce
              text="Current safety constraints are unavailable for this movement." />
          ) : null}
          {requiredBlock}
          {shownCues.length ? (
            <View style={s.cues} testID="a-workout-cues">
              <Txt role="sectionTitle" testID="a-workout-cue">{shownCues[0]}</Txt>
              {shownCues[1] ? <Txt role="body" testID="a-workout-cue-second">{shownCues[1]}</Txt> : null}
              {chooseCue ? <PlainAction label={TC.chooseCue} captureId="a-workout-choose-cue" onPress={() => onOpenCues(occurrence.exerciseId)} /> : null}
            </View>
          ) : null}
          <Txt role="bodyStrong" testID="a-workout-target">
            {`${plural(target.setTarget, 'set', 'sets')} · ${repsRange(target.repMin, target.repMax)} · ${targetLoad(target.targetKg, loadUnit, exercise?.loadLabel)}`}
          </Txt>
          {suggestion ? <Txt role="body" testID="a-workout-next">{suggestion}</Txt> : null}
          {target.targetKg === 0 && doneCount === 0 && (!suggested || suggested.action === 'find_weight')
            ? <Txt role="body" testID="a-workout-start-guide">{startGuide(kind, target.repMin, target.repMax)}</Txt> : null}
          {advanced && best && best.maxWeightKg > 0 ? (
            <Txt role="meta" tone="secondary">{`Best confirmed: ${loadLabel(best.maxWeightKg, loadUnit)}`}</Txt>
          ) : null}
          {advanced
            ? <TargetTable target={target} rows={tableRows} unit={loadUnit} loadLabel={exercise?.loadLabel}
              onPress={writable ? (row) => row.set && !commandFor(row.set.id) && setEditing(row.set) : undefined}
              onRetry={(row) => {
                const c = row.set ? commandFor(row.set.id) : queuedAdds.find((q) => q.payload.kind === 'add' && q.payload.set.setNumber === row.n);
                if (c) workout.retryCommand(c.key);
              }} />
            : <SetChips label={`Set ${Math.min(loggedCount + 1, target.setTarget)} of ${target.setTarget}`} chips={chips} reduceMotion={reduceMotion} register={false} />}
        </Section>
        {active && fields ? <Section tight>{fields}</Section> : null}
        {workout.notice && workout.notice.kind !== 'warning' ? (
          <Section tight>
            <Notice kind={workout.notice.kind} text={workout.notice.text} announce
              action={workout.notice.retryKey ? { label: TC.tryAgain, onPress: () => workout.retryCommand(workout.notice!.retryKey!) } : null} />
          </Section>
        ) : null}
        {unknownNotice ? (
          <Section tight>
            <Notice kind="warning" text={unknownNotice.text} announce
              action={{ label: TC.tryAgain, onPress: () => unknownNotice.retryKey && workout.retryCommand(unknownNotice.retryKey) }} />
            <PlainAction label="Check what saved" chevron={null} onPress={() => void workout.reconcile()} />
          </Section>
        ) : null}
        {finishState === 'unknown' ? (
          <Section tight>
            <Notice kind="warning" text={TC.finishUnknown} announce={!finishOpen}
              action={{ label: TC.tryAgain, captureId: 'a-finish-retry', onPress: () => void workout.finish() }} />
            <PlainAction label="Check what saved" captureId="a-finish-check" chevron={null} onPress={() => void workout.reconcile()} />
          </Section>
        ) : null}
        {finishState === 'pending' ? (
          <Section tight>
            <View style={s.row}><Spinner /><Txt role="meta" tone="secondary" style={s.flex}>{TC.finishPending}</Txt></View>
          </Section>
        ) : null}
        {primary ? (
          // The same button asks for the next set, movement or step, and can lie under a sheet that closes.
          <Settled page={[occurrence.id, loggedCount, listOpen, finishOpen, !!editing].join()}>
            <Section tight>
              <PrimaryAction label={primary.label} captureId="a-workout-primary" onPress={primary.onPress} disabled={primary.disabled} />
              {reachedTarget ? <PlainAction label="Log another set" captureId="a-log-another" chevron={null} disabled={finishUnresolved} onPress={logSet} /> : null}
            </Section>
          </Settled>
        ) : null}
        {advanced ? (
          <Section tight>
            {otherCues.length ? (
              <View style={s.cues}>
                <Txt role="bodyStrong">Other cues</Txt>
                {otherCues.map((text) => <Txt key={text} role="body">{text}</Txt>)}
              </View>
            ) : null}
            <PlainAction label="Cue settings" captureId="a-cue-settings" onPress={() => onOpenCues(occurrence.exerciseId)} />
            <View style={s.cues} testID="a-workout-totals">
              <Txt role="bodyStrong">This workout</Txt>
              <MetaLine items={[plural(totals.confirmedSets, 'confirmed set', 'confirmed sets'), plural(totals.repetitions, 'rep', 'reps'),
                ...(totals.volumeKg > 0 ? [`${loadLabel(totals.volumeKg, loadUnit)} volume`] : [])]} />
            </View>
          </Section>
        ) : (
          <Section tight>{loggedRows}</Section>
        )}
        {movement ? (
          <Section tight>
            <FormCheckEntry key={occurrence.id} ports={movement} assessments={formChecks} testID="a-form-check"
              sets={confirmed.map((x) => ({ id: x.id, setNumber: x.setNumber }))}
              target={{ exerciseKind: mapExerciseKind(exercise?.name, occurrence.exerciseId), exerciseLabel: exerciseName,
                workoutSessionId: session.id, exerciseOccurrenceId: occurrence.id, setId: last?.id, setRevision: last?.revision }} />
          </Section>
        ) : null}
        <Section tight>
          <Txt role="meta" tone="secondary">{TC.confirmedOnly}</Txt>
          <PlainAction label={`See ${occurrences.length === 1 ? '' : 'all '}${movementWord(occurrences.length)}`} captureId="a-all-movements" onPress={() => setListOpen(true)} />
        </Section>
        {workout.refresh.error ? (
          <Section tight>
            <Notice kind="error" announce text={trainingErrorCopy(workout.refresh.error, false)} action={{ label: TC.tryAgain, onPress: () => void workout.reconcile() }} />
          </Section>
        ) : null}
      </Screen>

      <Sheet visible={listOpen} title={movementWord(occurrences.length)} onClose={() => setListOpen(false)}>
        {occurrences.map((o) => {
          const done = setsOf(session, o.id).filter((x) => x.status === 'confirmed').length;
          return (
            <PlainAction key={o.id} label={`${exercises[o.exerciseId]?.name ?? 'Movement'} · ${done} of ${o.target.setTarget}`}
              tone={o.id === occurrence.id ? 'ink' : 'action'} onPress={() => focus(o.id)} />
          );
        })}
      </Sheet>

      <EditSetSheet set={editing} unit={loadUnit} voidAvailable={voidAvailable && active} onClose={() => setEditing(null)}
        onSave={workout.editSet} onRemove={workout.voidSet} />

      {/* Finished elsewhere meanwhile: there is nothing left to finish, and the screen says what was not saved. */}
      <FinishSheet open={finishOpen} workout={workout} returnSnoozes={returnSnoozes} canOfferReturn={!listOpen && !editing}
        onClose={() => setFinishOpen(false)} />
    </>
  );
}

function ExerciseTitle({ text }: { text: string }) {
  return <Txt ref={useScreenTitle()} role="exerciseTitle" accessibilityRole="header" style={s.title}>{text}</Txt>;
}

function firstOpen(session: WorkoutSession): string | null {
  const open = orderedOccurrences(session).find((o) =>
    setsOf(session, o.id).filter((x) => x.status === 'confirmed').length < o.target.setTarget);
  return open?.id ?? null;
}

function mergeConstraints(cached: Cue[] = [], catalog: Cue[] = [], fromCues: Cue[] = []) {
  const byId = new Map(cached.map(c => [c.id, c]));
  for (const c of catalog) byId.set(c.id, c);
  for (const c of fromCues) if (!byId.has(c.id)) byId.set(c.id, c);
  return [...byId.values()];
}

/** Keep this workout's known constraints through partial reads. Only a current catalog can clear them. */
function useRequiredConstraints(occurrences: WorkoutSession['occurrences'], exercises: Record<string, Exercise>,
  exerciseId: string | undefined, catalogFailed: boolean | undefined, cues: Remote<CuePreferences>) {
  const known = useRef(new Map<string, Exercise['requiredConstraints']>());
  const catalog = exerciseId ? exercises[exerciseId]?.requiredConstraints : undefined;
  const unavailable = catalogFailed || !catalog;
  const cached = exerciseId ? known.current.get(exerciseId) : undefined;
  const fromCues = cues.status === 'ready' && cues.value.exerciseId === exerciseId ? cues.value.requiredConstraints : undefined;
  const required = unavailable ? mergeConstraints(cached, catalog, fromCues) : catalog;
  useLayoutEffect(() => {
    for (const item of occurrences) {
      const constraints = exercises[item.exerciseId]?.requiredConstraints;
      if (constraints) known.current.set(item.exerciseId, catalogFailed
        ? mergeConstraints(known.current.get(item.exerciseId), constraints) : constraints);
    }
  }, [occurrences, exercises, catalogFailed]);
  useLayoutEffect(() => {
    if (unavailable && exerciseId && required) known.current.set(exerciseId, required);
  }, [unavailable, exerciseId, required]);
  return { required, unavailable };
}

/** Cue preferences for the focused movement, fetched lazily. A failed load simply shows no personal cue. */
function useCues(resources: FormResources, exerciseId: string | null, edits = 0): Remote<CuePreferences> {
  const [byId, setById] = useState<Record<string, Remote<CuePreferences>>>({});
  const entry = `${edits}:${exerciseId}`;
  useEffect(() => {
    if (!exerciseId || (byId[entry] && byId[entry].status !== 'loading')) return;
    let alive = true;
    setById((m) => ({ ...m, [entry]: { status: 'loading' } }));
    resources.cues(exerciseId)
      .then((value) => { if (alive) setById((m) => ({ ...m, [entry]: { status: 'ready', value, refreshing: false, refreshError: null } })); })
      .catch((error) => { if (alive) setById((m) => ({ ...m, [entry]: { status: 'error', error: toServerError(error) } })); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, resources]);
  return exerciseId ? byId[entry] ?? { status: 'loading' } : { status: 'loading' };
}

/* ---------------- edit-set sheet with Remove (active sessions only) ---------------- */

function EditSetSheet({ set, unit, voidAvailable, onClose, onSave, onRemove }: {
  set: PerformedSet | null; unit: LoadUnit; voidAvailable: boolean; onClose: () => void;
  /** Both return false when the change was not taken; the sheet then stays open with the entry intact. */
  onSave: (set: PerformedSet, changes: { reps: number; weightKg: number; status: 'draft' | 'confirmed' }) => boolean;
  onRemove: (set: PerformedSet) => boolean;
}) {
  const [reps, setReps] = useState<number | null>(null);
  const [kg, setKg] = useState<number | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const close = () => { setReps(null); setKg(null); setConfirmRemove(false); onClose(); };
  if (!set) return <Sheet visible={false} title="" onClose={close}>{null}</Sheet>;
  const r = reps ?? set.reps;
  const w = kg ?? set.weightKg; // unchanged weight is written back exactly, never through display rounding
  if (confirmRemove) {
    return (
      <Sheet visible title={`Set ${set.setNumber}`} onClose={close} testID="a-remove-sheet"
        actions={(
          <>
            <PrimaryAction label={TC.removePrimary} captureId="a-set-remove-confirm" onPress={() => { if (onRemove(set)) close(); }} />
            <PlainAction label={TC.removeCancel} chevron={null} placement="centered" onPress={() => setConfirmRemove(false)} />
          </>
        )}>
        <Txt role="body">{TC.removeConfirm(set.setNumber)}</Txt>
      </Sheet>
    );
  }
  return (
    <Sheet visible title={`Set ${set.setNumber}`} onClose={close} testID="a-edit-set"
      actions={(
        <>
          {/* A draft set logged elsewhere is confirmed here ("Not confirmed" → Confirm); both modes log confirmed sets. */}
          <PrimaryAction label={set.status === 'draft' ? TC.confirm : 'Save changes'} captureId="a-set-save"
            disabled={set.status !== 'draft' && reps === null && kg === null}
            onPress={() => { if (onSave(set, { reps: r, weightKg: w, status: 'confirmed' })) close(); }} />
          {voidAvailable ? (
            <PlainAction label={TC.removePrimary} captureId="a-set-remove" tone="ink" chevron={null} placement="centered" onPress={() => setConfirmRemove(true)} />
          ) : null}
        </>
      )}>
      <Fields>
        <StepperField label="Reps" value={String(r)} onStep={(d) => setReps(Math.min(100, Math.max(0, r + d)))} />
        <StepperField label={`Weight, ${unit}`} value={formatNumber(displayLoad(w, unit))}
          onStep={(d) => setKg(Math.min(500, Math.max(0, kgFromDisplay(Math.max(0, displayLoad(w, unit) + d * loadStep(unit)), unit))))} />
      </Fields>
    </Sheet>
  );
}

/* ---------------- finish sheet ---------------- */

const WAITING = 'Waiting for your sets to save first.';
const RETURN_AFTER_MS = 3 * 60 * 60_000;
type WorkoutVisit = { id: string; at: number };

export function FinishSheet({ workout, open = false, onClose, returnSnoozes, canOfferReturn = true }: {
  workout: Pick<Workout, 'complete' | 'notice' | 'resetFinish' | 'finish' | 'finishFromReturn' | 'returnReady' | 'checkReturn' | 'canFinishFromReturn'> & {
    session: WorkoutSession | StoredWorkoutSession; commands: readonly unknown[];
    retryCommand(key: string): void;
  };
  open?: boolean; onClose?: () => void;
  returnSnoozes?: Map<string, number>; canOfferReturn?: boolean;
}) {
  const { session, commands, complete, notice } = workout;
  const hidden = useScreenHidden(), active = session.status === 'active';
  const [visit, setVisit] = useState<WorkoutVisit | null>(null);
  const currentVisit = useRef<WorkoutVisit | null>(null);
  const attempted = useRef<WorkoutVisit | null>(null);
  const [checked, setChecked] = useState<{ visit: WorkoutVisit; revision: number } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const watchReturn = !hidden && active && !!returnSnoozes;
  useLayoutEffect(() => {
    if (!watchReturn) { setVisit(null); setSubmitted(false); return; }
    // Sample on arrival. Time passing while the screen is open does not put up a sheet.
    let foreground = false;
    const arrived = (state: typeof AppState.currentState) => {
      const shown = state === 'active';
      if (shown === foreground) return;
      foreground = shown;
      currentVisit.current = shown ? { id: session.id, at: Date.now() } : null;
      setVisit(currentVisit.current);
    };
    arrived(AppState.currentState);
    const listener = AppState.addEventListener('change', arrived);
    return () => { currentVisit.current = null; listener.remove(); };
  }, [watchReturn, session.id, returnSnoozes]);

  const eligible = watchReturn && canOfferReturn && !open && !submitted && visit?.id === session.id && workout.returnReady()
    && visit.at - Math.max(lastWorkoutActivity(session), returnSnoozes?.get(session.id) ?? 0) >= RETURN_AFTER_MS;
  const { checkReturn } = workout;
  useEffect(() => {
    if (!eligible || !visit || currentVisit.current !== visit || attempted.current === visit) return;
    attempted.current = visit;
    void checkReturn(() => currentVisit.current === visit).then(revision => {
      if (revision !== null && currentVisit.current === visit) setChecked({ visit, revision });
    });
  }, [eligible, visit, checkReturn]);

  const offered = eligible && checked?.visit === visit && workout.canFinishFromReturn(checked.revision);
  const visible = !hidden && active && (open || submitted || offered);
  const latestOffer = useRef<typeof checked>(null);
  latestOffer.current = offered ? checked : null;
  const currentOffer = () => currentVisit.current === visit && latestOffer.current === checked;
  const dismissOffer = () => {
    latestOffer.current = null; currentVisit.current = null;
    returnSnoozes?.set(session.id, Date.now()); setVisit(null);
  };
  const close = () => {
    if (offered) { if (!currentOffer()) return; dismissOffer(); }
    setSubmitted(false); onClose?.(); workout.resetFinish();
  };
  const finish = () => {
    if (!offered) { void workout.finish(); return; }
    if (!currentOffer() || !workout.finishFromReturn(session.revision)) return;
    dismissOffer(); setSubmitted(true);
  };
  const done = session.sets.filter((x) => x.status === 'confirmed').length;
  const settling = commands.length > 0;
  const state = complete?.state;
  useAnnounce(visible && settling ? WAITING : null);
  return (
    <Sheet visible={visible} title={TC.finishTitle} onClose={close} testID="a-finish-sheet"
      actions={(
        <>
          <Settled page={visible}>
            <PrimaryAction label={offered && done ? 'Finish at last set' : 'Finish workout'} captureId="a-finish-confirm" disabled={settling}
              loading={state?.status === 'pending'} onPress={finish} />
          </Settled>
          <PlainAction label={TC.keepGoing} chevron={null} placement="centered" onPress={close} />
        </>
      )}>
      <Txt role="body">{offered ? TC.returnToWorkout : TC.finishBody(done, plannedSets(session))}</Txt>
      {notice && !state ? (
        <Notice kind={notice.kind} text={notice.text} captureId="a-finish-notice"
          action={notice.retryKey ? { label: TC.tryAgain, onPress: () => workout.retryCommand(notice.retryKey!) } : null} />
      ) : null}
      {settling ? (
        <View style={s.row}><Spinner /><Txt role="meta" tone="secondary" style={s.flex}>{WAITING}</Txt></View>
      ) : null}
      {state?.status === 'unknown' ? <Notice kind="warning" text={TC.finishUnknownSheet} announce /> : null}
      {state?.status === 'failed' || state?.status === 'conflict' ? <Notice kind="error" text={trainingErrorCopy(state.error, true)} announce /> : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  title: { marginTop: t.space.s8 },
  gap24: { marginTop: t.space.s24 },
  cues: { gap: t.space.s8 },
  locked: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
});
