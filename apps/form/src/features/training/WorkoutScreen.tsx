// workout (settings-training v2 DESIGN #training, #remove-set; contracts.md#mode-matrix). Logs one active server session.
// Both modes log sets as confirmed. Required-constraint cues and unknown/conflict notices look the same in both modes.
//
// Workout delight (D3 "Ledger & Stage"): Confirm and the value tiles sit in a dock above the tab bar, reps and load
// can be typed, the authored PaperFigure demonstrates matched movements, a compact rest timer runs after each
// confirm, and a check draws on a set chip only once the server has acknowledged it (I1). Nothing here changes the
// command queue in useWorkout (I2); leaving stays gated by ActiveWorkout (I3).
//
// Movement-to-movement choreography (FPL-11): a movement change is one motion, never two competing ones. When the
// page is scrolled away from the heading, the scroll back to the top carries the new movement into view and the
// heading appears in place; when the heading is already in view, it rises in. The figure stays mounted across
// movements and replays its arrival demo through `arrivalKey` instead of being remounted with the heading. Scrolling
// is sampled into refs; React state changes only when the figure crosses the edge of the viewport.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, findNodeHandle, Keyboard, Platform, StatusBar, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import type { AppMode, CuePreferences, Exercise, PerformedSet, Preferences, Stats, WorkoutSession } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { SetChips } from '../../variants/a/components';
import { useTextScale } from '../../variants/a/theme';
import { FormCheckEntry } from '../movement/FormCheckEntry';
import { mapExerciseKind } from '../movement/exerciseMapping';
import type { MovementPorts } from '../movement/ports';
import { useSessionAssessments } from '../movement/useSessionAssessments';
import { Icon } from '../shared/icons';
import { ContinuityTarget } from '../shared/motionContinuity';
import { Entrance } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t, variantTheme } from '../shared/tokens';
import { SurfaceWash } from '../shared/light';
import {
  Fields, Gutter, MetaLine, Nav, Notice, PlainAction, PrimaryAction, Screen, Section, Sheet, Spinner, StepperField, Txt,
} from '../shared/ui';
import { TC, trainingErrorCopy } from './copy';
import {
  displayLoad, formatNumber, kgFromDisplay, keptCues, loadLabel, loadStep, nextSetNumber, orderedOccurrences, plannedSets, plural,
  repsRange, sessionTotals, setsOf, toServerError, type Remote,
} from './model';
import { MovementFigure } from './MovementFigure';
import { rowStatus, RowHighlight, SetLogRow, TargetTable, type TargetRow } from './parts';
import { RestBar } from './RestBar';
import type { RestTiming } from './source-rest';
import { ValueTile } from './ValueTile';
import { LEGACY_REST_SECONDS, useRestTimer } from './useRestTimer';
import type { SetBeat } from './useSetBeats';
import type { SetCommand, useWorkout } from './useWorkout';
import {
  chipLabelFor, chipStatesFor, DOCK_TILES_MAX_FONT_SCALE, DOCK_TILES_MIN_WINDOW_HEIGHT, otherMovementRemaining, prefillFor, queuedAddsFor,
  remainingInOccurrence, remainingPlannedSets, restStatusFor, type Draft, type RestOrigin,
} from './workoutView';

const workoutSurface = variantTheme?.native.workout;

type Workout = ReturnType<typeof useWorkout>;
type LoadUnit = Preferences['loadUnit'];
type Tile = 'reps' | 'load';

/** A second Confirm for the same movement inside this window is ignored (a forgiving touch window). */
const CONFIRM_GUARD_MS = 400;
/** The figure's demo ends once its bottom edge is this close to the top of the viewport. */
const FIGURE_SCROLL_SLACK = 24;
/** Scrolled further than this, a movement change is carried by the scroll back to the top, not by a heading entrance. */
const HEADING_SCROLL_SLACK = 24;
/** What Screen's own bottom pad already covers: one primary button inside the footer's padding. */
const footerReserve = L.button.minHeight + L.footer.paddingTop + L.footer.paddingBottom;

export function WorkoutScreen({ resources, appMode, workout, exercises, loadUnit, stats, onLeave, onOpenCues, presented, beat, restTiming, continuityId, onDockHeight, movement = null }: {
  resources: FormResources;
  appMode: AppMode;
  workout: Workout;
  exercises: Record<string, Exercise>;
  loadUnit: LoadUnit;
  stats: Stats | null;
  onLeave: () => void;
  onOpenCues: (exerciseId: string) => void;
  /** Workout shown, no shell route covering it and the app active. Gates haptics, announcements and the figure. */
  presented: boolean;
  /** The latest acknowledged-set beat from useSetBeats. */
  beat: SetBeat | null;
  restTiming?: RestTiming;
  /** Wraps the plan-name line in a continuity target (the Today card is the source). */
  continuityId?: string;
  /** Reports the height of the bottom dock (including its padding) so the shell can lift toasts above it. */
  onDockHeight?: (height: number) => void;
  /** Form Check seams; absent means no Check form entry is shown. */
  movement?: MovementPorts | null;
}) {
  const { session, commands, notice, complete } = workout;
  const advanced = appMode === 'advanced';
  const { fontScale } = useTextScale();
  const { height: windowHeight } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const tilesInDock = fontScale < DOCK_TILES_MAX_FONT_SCALE && windowHeight >= DOCK_TILES_MIN_WINDOW_HEIGHT;
  const occurrences = useMemo(() => orderedOccurrences(session), [session]);
  const [focusId, setFocusId] = useState<string>(() => firstOpen(session) ?? occurrences[0]?.id ?? '');
  const occurrence = occurrences.find((o) => o.id === focusId) ?? occurrences[0];
  const index = occurrence ? occurrences.indexOf(occurrence) : 0;
  const exercise = occurrence ? exercises[occurrence.exerciseId] : undefined;
  const exerciseName = exercise?.name ?? 'Movement';
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [editing, setEditing] = useState<PerformedSet | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [invalid, setInvalid] = useState<readonly Tile[]>([]);
  const [typing, setTyping] = useState<readonly Tile[]>([]);
  const [yieldSeq, setYieldSeq] = useState(0);
  const [offscreen, setOffscreen] = useState(false);
  const [dockHeight, setDockHeight] = useState(0);
  const [restOrigin, setRestOrigin] = useState<RestOrigin | null>(null);
  const cues = useCues(resources, occurrence?.exerciseId ?? null);
  const voidAvailable = typeof resources.voidSet === 'function';
  const formChecks = useSessionAssessments(movement?.assessments ?? null, movement ? session.id : null);
  const active = session.status === 'active';

  const restOverrides = useRef<Record<string, number>>({});
  const lastConfirm = useRef<{ at: number; occurrenceId: string } | null>(null);
  const navigated = useRef(false);
  /** How the last movement change arrived: the heading rises in place, or the scroll to the top carries it. */
  const arrival = useRef<'rise' | 'scroll'>('rise');
  const scrollY = useRef(0);
  const figureBottom = useRef(0);
  const offscreenRef = useRef(false);
  const titleRef = useRef<View>(null);
  const seenFocus = useRef(occurrence?.id);
  const dockReport = useRef(onDockHeight);
  dockReport.current = onDockHeight;

  const rest = useRestTimer({
    enabled: active && complete?.state.status !== 'pending' && complete?.state.status !== 'unknown',
    restFor: (id) => restOverrides.current[id] ?? LEGACY_REST_SECONDS,
    timing: restTiming,
  });

  // A movement change moves VoiceOver focus to the new exercise title (never on the first render).
  const occurrenceId = occurrence?.id;
  useEffect(() => {
    if (seenFocus.current === occurrenceId) return;
    seenFocus.current = occurrenceId;
    const handle = findNodeHandle(titleRef.current);
    if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
  }, [occurrenceId]);

  const onDockLayout = useCallback((event: LayoutChangeEvent) => {
    // The footer wrapper adds its own top and bottom padding around the dock; toasts must clear all of it.
    const total = Math.round(event.nativeEvent.layout.height) + L.footer.paddingTop + L.footer.paddingBottom;
    setDockHeight(total);
    dockReport.current?.(total);
  }, []);
  // Scroll is sampled into refs; only crossing the figure's edge is a state change (and a render).
  const syncOffscreen = useCallback(() => {
    const next = figureBottom.current > 0 && scrollY.current > figureBottom.current - FIGURE_SCROLL_SLACK;
    if (next === offscreenRef.current) return;
    offscreenRef.current = next;
    setOffscreen(next);
  }, []);
  const onScroll = useCallback((offsetY: number) => {
    scrollY.current = offsetY;
    syncOffscreen();
  }, [syncOffscreen]);
  const onHeaderLayout = useCallback((event: LayoutChangeEvent) => {
    // The figure is the last block of the header, so the header's bottom edge is the figure's (content coordinates).
    figureBottom.current = event.nativeEvent.layout.y + event.nativeEvent.layout.height;
    syncOffscreen();
  }, [syncOffscreen]);
  const hasDock = active && !!occurrence;
  useEffect(() => {
    if (hasDock) return;
    setDockHeight(0);
    dockReport.current?.(0);
  }, [hasDock]);
  // The shell lifts toasts above the dock: when this screen goes away the lift goes with it.
  useEffect(() => () => { dockReport.current?.(0); }, []);

  if (!occurrence) {
    return (
      <Screen testID="screen-workout" nav={<Nav back="Workout" onBack={onLeave} />}>
        <Section><Notice kind="info" text="This workout has no movements." /></Section>
      </Screen>
    );
  }

  const performed = setsOf(session, occurrence.id);
  const confirmed = performed.filter((s) => s.status === 'confirmed');
  const lastConfirmedSet = confirmed.at(-1);
  const queuedAdds = commands.filter((c) => c.payload.kind === 'add' && c.payload.set.occurrenceId === occurrence.id);
  const target = occurrence.target;
  const doneCount = confirmed.length;
  const reachedTarget = doneCount >= target.setTarget;
  const current: Draft = drafts[occurrence.id] ?? prefillFor(session, occurrence, commands);
  const next = occurrences[index + 1];
  const patchDraft = (patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [occurrence.id]: { ...(d[occurrence.id] ?? current), ...patch } }));

  const commandFor = (setId: string) => commands.find((c) => c.payload.kind !== 'add' && c.payload.setId === setId) ?? null;
  const unknownNotice = notice?.kind === 'warning' ? notice : null;

  const logSet = () => {
    const now = Date.now();
    const last = lastConfirm.current;
    if (last && last.occurrenceId === occurrence.id && now - last.at < CONFIRM_GUARD_MS) return;
    lastConfirm.current = { at: now, occurrenceId: occurrence.id };
    Keyboard.dismiss();
    const queued = commands.flatMap((c) => (c.payload.kind === 'add' ? [c.payload.set] : []));
    const setNumber = nextSetNumber(session, occurrence.id, queued);
    // This tap completes the plan when it uses the last unlogged planned set and no other movement has any left.
    const completesPlan = remainingPlannedSets(session, commands) === 1 && !otherMovementRemaining(session, commands, occurrence.id);
    workout.logSet({
      occurrenceId: occurrence.id, setNumber, reps: current.reps, weightKg: current.weightKg, status: 'confirmed',
    });
    setDrafts((d) => omit(d, occurrence.id));
    setYieldSeq((n) => n + 1); // the figure yields to the lifter
    if (completesPlan) { rest.skip(); setRestOrigin(null); }
    else if (rest.start(occurrence.id)) setRestOrigin({ occurrenceId: occurrence.id, setNumber });
  };
  const focus = (id: string) => {
    navigated.current = true;
    arrival.current = scrollY.current > HEADING_SCROLL_SLACK ? 'scroll' : 'rise';
    Keyboard.dismiss();
    setFocusId(id);
    setListOpen(false);
  };

  const primary = (() => {
    if (!active) return null;
    if (reachedTarget && next) return { label: `Next: ${exercises[next.exerciseId]?.name ?? 'Movement'}`, onPress: () => focus(next.id), confirms: false };
    if (reachedTarget) return { label: 'Finish workout', onPress: () => setFinishOpen(true), confirms: false };
    return { label: TC.confirm, onPress: logSet, confirms: true };
  })();
  const entryBlocked = invalid.length > 0;

  const setValidity = (tile: Tile, valid: boolean) => setInvalid((list) => (valid ? list.filter((x) => x !== tile) : list.includes(tile) ? list : [...list, tile]));
  const setTypingTile = (tile: Tile, on: boolean) => setTyping((list) => (on ? (list.includes(tile) ? list : [...list, tile]) : list.filter((x) => x !== tile)));

  const best = advanced ? stats?.byExercise.find((b) => b.exerciseId === occurrence.exerciseId) : undefined;
  const totals = sessionTotals(session);
  const required = exercise?.requiredConstraints ?? [];
  const cueTexts = cues.status === 'ready' ? keptCues(cues.value) : [];

  const tiles = (full: boolean) => (
    <>
      <ValueTile kind="reps" label="Reps" value={current.reps} unit={loadUnit} testID="a-workout-reps" full={full} disabled={!active} resetKey={occurrence.id}
        onChange={(reps) => patchDraft({ reps })} onValidityChange={(ok) => setValidity('reps', ok)} onEditingChange={(on) => setTypingTile('reps', on)} />
      <ValueTile kind="load" label={`Weight, ${loadUnit}`} value={current.weightKg} unit={loadUnit} testID="a-workout-weight" full={full} disabled={!active} resetKey={occurrence.id}
        onChange={(weightKg) => patchDraft({ weightKg })} onValidityChange={(ok) => setValidity('load', ok)} onEditingChange={(on) => setTypingTile('load', on)} />
    </>
  );

  // The set that was just acknowledged on this movement: chip check, row wash and (first set) the figure reaction.
  const beatHere = beat && beat.occurrenceId === occurrence.id ? beat : null;
  const drawSet = beatHere ? confirmed.findIndex((x) => x.id === beatHere.setId) + 1 || null : null;
  const popSet = beatHere?.kind === 'first' ? drawSet : null;

  const loggedRows = [
    ...performed.map((set) => {
      const command = commandFor(set.id);
      return (
        <RowHighlight key={set.id} seq={beatHere && beatHere.setId === set.id ? beatHere.seq : null}>
          <SetLogRow n={set.setNumber} reps={set.reps} weightKg={set.weightKg} unit={loadUnit}
            testID={`a-setlog-${set.setNumber}`}
            status={rowStatus(set, command?.state ?? null, command?.payload.kind === 'void')}
            onPress={active && set.status !== 'voided' && !command ? () => setEditing(set) : undefined}
            onRetry={command ? () => workout.retryCommand(command.key) : undefined}
            onConfirm={active && set.status === 'draft' && !command
              ? () => workout.editSet(set, { reps: set.reps, weightKg: set.weightKg, status: 'confirmed' }) : undefined} />
        </RowHighlight>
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
  const queuedSets = queuedAddsFor(commands, occurrence.id);
  const nextN = nextSetNumber(session, occurrence.id, queuedAdds.flatMap((c) => (c.payload.kind === 'add' ? [c.payload.set] : [])));
  if (active && !reachedTarget) tableRows.push({ n: nextN, set: null, status: 'saved', current: true });

  const requiredBlock = required.length ? (
    <View style={s.cues} testID="a-workout-required">
      {required.map((c) => (
        <View key={c.id} style={s.locked}>
          <Icon name="lock" size={L.icon.notice} color={t.color.ink} />
          <Txt role="body" style={s.flex}>{c.text}</Txt>
        </View>
      ))}
    </View>
  ) : null;

  const onAdjust = (delta: -15 | 15) => {
    const before = rest.status;
    const id = rest.occurrenceId;
    // An adjustment is remembered for this movement for the rest of the mounted session.
    if (rest.adjust(delta) && (before === 'running' || before === 'paused') && id) {
      const snapshot = rest.store.snapshot();
      if (snapshot) restOverrides.current[id] = snapshot.durationSeconds;
    }
  };
  const readyLabel = remainingInOccurrence(session, occurrence, commands) > 0 ? TC.restReady(nextN)
    : next ? TC.restReadyNext(exercises[next.exerciseId]?.name ?? 'Movement') : TC.restReadyFinish;
  const restBar = rest.status ? (
    <RestBar store={rest.store} epoch={rest.epoch} announceKey={rest.runId}
      saveState={restStatusFor(restOrigin, session, commands)} originSetNumber={restOrigin?.setNumber ?? null}
      readyLabel={readyLabel} compact={typing.length > 0} presented={presented}
      onPause={() => { rest.pause(); }} onResume={() => { rest.resume(); }} onAdjust={onAdjust}
      onSkip={() => { rest.skip(); setRestOrigin(null); }} />
  ) : null;

  const dock = hasDock && primary ? (
    <View testID="a-workout-dock" onLayout={onDockLayout} style={s.dock}>
      <View style={s.hairline} />
      {restBar}
      {tilesInDock ? <View style={s.tiles}>{tiles(false)}</View> : null}
      <PrimaryAction label={primary.label} captureId="a-workout-primary" onPress={primary.onPress}
        disabled={primary.confirms && entryBlocked}
        accessibilityLabel={primary.confirms && entryBlocked ? `${primary.label}. ${TC.entryFixFirst}` : undefined} />
      {reachedTarget ? <PlainAction label="Log another set" captureId="a-log-another" chevron={null} placement="centered"
        disabled={entryBlocked} onPress={logSet} /> : null}
    </View>
  ) : null;

  const planNameLine = <Txt role="bodyStrong" style={workoutSurface ? s.stageInk : undefined}>{session.planSnapshot.name}</Txt>;

  return (
    <>
      {workoutSurface && presented && Platform.OS !== 'web' ? <StatusBar barStyle="light-content" /> : null}
      <Screen testID="screen-workout" topInsetColor={workoutSurface?.topBar} footer={dock} footerInset="none" onScroll={onScroll} scrollToTopKey={occurrence.id}
        nav={(
          <Nav back="Workout" onBack={onLeave} trailing={active
            ? <PlainAction label="Finish" captureId="a-workout-finish" chevron={null} placement="trailing" onPress={() => setFinishOpen(true)} />
            : undefined} />
        )}>
        <View testID="a-workout-stage" onLayout={onHeaderLayout} style={workoutSurface ? s.stage : undefined}>
          {workoutSurface ? <SurfaceWash radial={workoutSurface.dapple} /> : null}
          <Gutter>
            {continuityId ? <ContinuityTarget id={continuityId}>{planNameLine}</ContinuityTarget> : planNameLine}
            {/* Only the heading is keyed to the movement; it rises unless the scroll to the top already carries it. */}
            <Entrance key={occurrence.id} from="up" play={navigated.current && arrival.current === 'rise'} testID="a-workout-heading">
              <Txt role="meta" tone="secondary" style={workoutSurface ? s.stageSecondary : undefined}>{`Movement ${index + 1} of ${occurrences.length}`}</Txt>
              <View ref={titleRef} accessible accessibilityRole="header" accessibilityLabel={exerciseName} style={s.title}>
                <Txt role="exerciseTitle" style={workoutSurface ? s.stageInk : undefined}>{exerciseName}</Txt>
              </View>
            </Entrance>
            <View style={s.figure}>
              <MovementFigure exerciseId={occurrence.exerciseId} exerciseName={exerciseName}
                size={advanced || !tilesInDock ? 120 : 200}
                presented={presented && !listOpen && !finishOpen && !editing}
                offscreen={offscreen} arrivalKey={occurrence.id} yieldSeq={yieldSeq}
                reactionSeq={beatHere?.kind === 'first' ? beatHere.seq : null} />
            </View>
          </Gutter>
        </View>
        <Section tight>
          {requiredBlock}
          {!advanced && cueTexts[0] ? <Txt role="body" testID="a-workout-cue">{cueTexts[0]}</Txt> : null}
          <Txt role="bodyStrong" testID="a-workout-target">
            {`${plural(target.setTarget, 'set', 'sets')} · ${repsRange(target.repMin, target.repMax)} · ${loadLabel(target.targetKg, loadUnit)}`}
          </Txt>
          {advanced && best && best.maxWeightKg > 0 ? (
            <Txt role="meta" tone="secondary">{`Best confirmed: ${loadLabel(best.maxWeightKg, loadUnit)}`}</Txt>
          ) : null}
          {advanced
            ? <TargetTable target={target} rows={tableRows} unit={loadUnit}
              highlight={beatHere ? { n: beatHere.setNumber, seq: beatHere.seq } : null}
              onPress={active ? (row) => row.set && !commandFor(row.set.id) && setEditing(row.set) : undefined}
              onRetry={(row) => {
                const c = row.set ? commandFor(row.set.id) : queuedAdds.find((q) => q.payload.kind === 'add' && q.payload.set.setNumber === row.n);
                if (c) workout.retryCommand(c.key);
              }} />
            : <SetChips label={chipLabelFor(doneCount, queuedSets.length, target.setTarget)} chips={chipStatesFor(session, occurrence, commands)}
              drawSet={drawSet} popSet={popSet} reduceMotion={reduceMotion} register={false} />}
        </Section>
        {active && !tilesInDock ? <Section tight><View style={s.tilesStack}>{tiles(true)}</View></Section> : null}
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
            <PlainAction label={TC.checkSaved} chevron={null} onPress={() => void workout.reconcile()} />
          </Section>
        ) : null}
        {advanced ? (
          <Section tight>
            {cueTexts.length ? (
              <View style={s.cues}>
                <Txt role="bodyStrong">Cues</Txt>
                {cueTexts.map((text, i) => <Txt key={text} role="body">{`${i + 1}. ${text}`}</Txt>)}
              </View>
            ) : null}
            <PlainAction label="Cue settings" captureId="a-cue-settings" onPress={() => { setYieldSeq((n) => n + 1); onOpenCues(occurrence.exerciseId); }} />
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
                workoutSessionId: session.id, exerciseOccurrenceId: occurrence.id, setId: lastConfirmedSet?.id, setRevision: lastConfirmedSet?.revision }} />
          </Section>
        ) : null}
        <Section tight>
          <Txt role="meta" tone="secondary">{TC.confirmedOnly}</Txt>
          <PlainAction label={`See all ${occurrences.length} movements`} captureId="a-all-movements" onPress={() => setListOpen(true)} />
        </Section>
        {workout.refresh.error ? (
          <Section tight>
            <Notice kind="error" text={trainingErrorCopy(workout.refresh.error, false)} action={{ label: TC.tryAgain, onPress: () => void workout.reconcile() }} />
          </Section>
        ) : null}
        {/* The footer is absolutely positioned over the page and Screen already reserves room for one button: add the rest. */}
        {dockHeight > footerReserve ? <View style={{ height: dockHeight - footerReserve }} /> : null}
      </Screen>

      <Sheet visible={listOpen} title={`${occurrences.length} movements`} onClose={() => setListOpen(false)}>
        {occurrences.map((o) => {
          const done = setsOf(session, o.id).filter((x) => x.status === 'confirmed').length;
          return (
            <PlainAction key={o.id} label={`${exercises[o.exerciseId]?.name ?? 'Movement'} · ${done} of ${o.target.setTarget}`}
              tone={o.id === occurrence.id ? 'ink' : 'action'} onPress={() => focus(o.id)} />
          );
        })}
      </Sheet>

      <EditSetSheet set={editing} unit={loadUnit} voidAvailable={voidAvailable && active} onClose={() => setEditing(null)}
        onSave={(set, changes) => { workout.editSet(set, changes); setEditing(null); }}
        onRemove={(set) => { workout.voidSet(set); setEditing(null); }} />

      <FinishSheet visible={finishOpen} session={session} commands={commands} complete={complete}
        onClose={() => { setFinishOpen(false); workout.resetFinish(); }}
        onContinue={() => {
          setFinishOpen(false);
          workout.resetFinish();
          const open = firstOpen(session);
          if (open) focus(open);
        }}
        onCheck={() => void workout.reconcile()}
        onFinish={() => { rest.skip(); setRestOrigin(null); void workout.finish(); }} />
    </>
  );
}

function omit<T>(record: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _removed, ...rest } = record;
  return rest;
}

function firstOpen(session: WorkoutSession): string | null {
  const open = orderedOccurrences(session).find((o) =>
    setsOf(session, o.id).filter((x) => x.status === 'confirmed').length < o.target.setTarget);
  return open?.id ?? null;
}

/** Cue preferences for the focused movement, fetched lazily. A failed load simply shows no personal cue. */
function useCues(resources: FormResources, exerciseId: string | null): Remote<CuePreferences> {
  const [byId, setById] = useState<Record<string, Remote<CuePreferences>>>({});
  useEffect(() => {
    if (!exerciseId || (byId[exerciseId] && byId[exerciseId].status !== 'loading')) return;
    let alive = true;
    setById((m) => ({ ...m, [exerciseId]: { status: 'loading' } }));
    resources.cues(exerciseId)
      .then((value) => { if (alive) setById((m) => ({ ...m, [exerciseId]: { status: 'ready', value, refreshing: false, refreshError: null } })); })
      .catch((error) => { if (alive) setById((m) => ({ ...m, [exerciseId]: { status: 'error', error: toServerError(error) } })); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseId, resources]);
  return exerciseId ? byId[exerciseId] ?? { status: 'loading' } : { status: 'loading' };
}

/* ---------------- edit-set sheet with Remove (active sessions only) ---------------- */

function EditSetSheet({ set, unit, voidAvailable, onClose, onSave, onRemove }: {
  set: PerformedSet | null; unit: LoadUnit; voidAvailable: boolean; onClose: () => void;
  onSave: (set: PerformedSet, changes: { reps: number; weightKg: number; status: 'draft' | 'confirmed' }) => void;
  onRemove: (set: PerformedSet) => void;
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
            <PrimaryAction label={TC.removePrimary} captureId="a-set-remove-confirm" onPress={() => { onRemove(set); close(); }} />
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
            onPress={() => { onSave(set, { reps: r, weightKg: w, status: 'confirmed' }); close(); }} />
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

function FinishSheet({ visible, session, commands, complete, onClose, onContinue, onCheck, onFinish }: {
  visible: boolean; session: WorkoutSession; commands: readonly SetCommand[];
  complete: Workout['complete']; onClose: () => void; onContinue: () => void; onCheck: () => void; onFinish: () => void;
}) {
  const done = session.sets.filter((x) => x.status === 'confirmed').length;
  const settling = commands.length > 0;
  const state = complete?.state;
  const body: ReactNode = (
    <>
      <Txt role="body">{TC.finishBody(done, plannedSets(session))}</Txt>
      {state?.status === 'pending' ? <Txt role="meta" tone="secondary" testID="a-finish-saving">{TC.finishing}</Txt> : null}
      {settling ? (
        <View style={s.row}><Spinner /><Txt role="meta" tone="secondary" style={s.flex}>Waiting for your sets to save first.</Txt></View>
      ) : null}
      {state?.status === 'unknown' ? <Notice kind="warning" text={TC.writeUnknown} announce /> : null}
      {state?.status === 'failed' || state?.status === 'conflict' ? <Notice kind="error" text={trainingErrorCopy(state.error, true)} announce /> : null}
    </>
  );
  return (
    <Sheet visible={visible} title={TC.finishTitle} onClose={onClose} testID="a-finish-sheet"
      actions={(
        <>
          <PrimaryAction label="Finish workout" captureId="a-finish-confirm" disabled={settling}
            loading={state?.status === 'pending'} onPress={onFinish} />
          {state?.status === 'unknown' ? <PlainAction label={TC.checkSaved} captureId="a-finish-check" chevron={null} placement="centered" onPress={onCheck} /> : null}
          <PlainAction label={TC.continueWorkout} captureId="a-finish-continue" chevron={null} placement="centered" onPress={onContinue} />
        </>
      )}>
      {body}
    </Sheet>
  );
}

const s = StyleSheet.create({
  stage: { backgroundColor: workoutSurface?.fill, paddingTop: t.space.s16, paddingBottom: t.space.s16 },
  stageInk: { color: workoutSurface?.ink },
  stageSecondary: { color: workoutSurface?.secondary },
  flex: { flex: 1, minWidth: 0 },
  title: { marginTop: t.space.s8 },
  figure: { marginTop: t.space.s12, alignItems: 'center' },
  cues: { gap: t.space.s8 },
  locked: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  dock: { gap: t.space.s12 },
  // Spans the full width above the dock: the footer wrapper pads the content by the gutter and its own top padding.
  hairline: { height: t.stroke.divider, marginHorizontal: -L.frame.gutter, marginTop: -L.footer.paddingTop, backgroundColor: t.color.line },
  tiles: { flexDirection: 'row', gap: L.field.pairGap },
  tilesStack: { gap: t.space.s12 },
});
