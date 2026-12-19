// Gallery page for the workout delight (web: ?gallery=1&page=workout-delight). Synthetic fixtures only: the real
// WorkoutScreen, RestBar and FinishRecap render against a local fixture workout whose "server" acknowledges a
// Confirm after a short delay (so the chip check, row wash, haptic beat and rest timer play exactly as in the app).
// The page mounts the motion and illustration providers locally; product screens never do (FOUNDATION).
//
// The text size, motion and device are the shared preview controls (`gallery/GalleryPreview`): the fixture renders
// inside a stand-in iPhone 17 or 17 Pro Max column at Standard, AX2 or Large text, and each choice is also a web URL
// parameter. Text size and motion change live; the Reduce Motion override remounts the fixture so its timers restart.
//
// FPL-11 adds two states: "Kept entry" (a typed entry that is not a valid number stays on its tile with the error ring,
// the message and a reset chip, and Confirm stays blocked until it is fixed or reset) and "Next movement" (one squat
// set is left; once it is confirmed the primary action moves on, and the movement change is one motion: the heading
// rises and the figure replays its demo). "Rest done" shows the ring closing with a check.
//
// What this does not prove: haptics (web is a no-op), VoiceOver, spring feel and frame time, native Dynamic Type.
// The workout dock reads the browser window's height, not the device column's. The device pass owns those.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { AppMode, Exercise, PerformedSet, Stats, WorkoutSession } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import {
  PreviewChips, PreviewCommonChips, PreviewPage, previewReduceMotion, usePreviewParams,
  type PreviewDevice, type PreviewMotion, type PreviewText,
} from '../../gallery/GalleryPreview';
import { FoundationProvider } from '../shared/foundation';
import { L, t } from '../shared/tokens';
import { PlainAction, PrimaryAction, Txt } from '../shared/ui';
import { TC } from './copy';
import { FinishRecap } from './FinishRecap';
import type { ServerError } from './model';
import { RestBar } from './RestBar';
import { LEGACY_REST_SECONDS, useRestTimer } from './useRestTimer';
import { useSetBeats, type SetBeat } from './useSetBeats';
import type { CompleteCommand, SetCommand, useWorkout } from './useWorkout';
import { ValueTile } from './ValueTile';
import { WorkoutScreen } from './WorkoutScreen';

type Workout = ReturnType<typeof useWorkout>;

const STATES = [
  { id: 'fresh', label: 'Fresh' },
  { id: 'pending', label: 'Saving' },
  { id: 'first-ack', label: 'First set saved' },
  { id: 'resting', label: 'Resting' },
  { id: 'rest-paused', label: 'Rest paused' },
  { id: 'rest-done', label: 'Rest done' },
  { id: 'unknown', label: 'Unknown result' },
  { id: 'typed-error', label: 'Typed error' },
  { id: 'held-entry', label: 'Kept entry' },
  { id: 'next-movement', label: 'Next movement' },
  { id: 'uncovered-movement', label: 'No demo' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'large-text', label: 'Large text' },
  { id: 'finish-pending', label: 'Finish saving' },
  { id: 'recap-basic', label: 'Recap' },
  { id: 'recap-advanced', label: 'Recap (Advanced)' },
  { id: 'recap-empty', label: 'Recap (no sets)' },
] as const;
type StateId = (typeof STATES)[number]['id'];

const NOTES: Partial<Record<StateId, string>> = {
  'first-ack': 'Plays Confirm for you once: the chip draws a check, the row washes, the figure celebrates and a rest starts.',
  'typed-error': 'Tap a value, then type 999 (or clear it) to see the range error and the disabled Confirm. Tap away: 999 stays on the tile.',
  'held-entry': 'The lifter typed 500 reps and tapped away. The entry stays, Confirm waits, and the chip resets it to 10.',
  'next-movement': 'Confirm the last squat set, then tap “Next: Romanian deadlift”. The heading rises and the figure demos once. Scroll down first: the scroll carries it instead.',
  'rest-done': 'The ring closes with a check and one kick. On a device: one light haptic, only while the workout is on screen.',
  'large-text': 'Choose AX2 or Large under Text size: the value tiles then move into the page and the figure shrinks.',
  'finish-pending': 'Tap Finish to see the saving state of the Finish sheet.',
  unknown: 'The save result is unknown. Nothing is marked saved until the server says so.',
};

/* ---------------- fixtures ---------------- */

const AT = '2026-11-02T09:00:00.000Z';
const exercise = (id: string, name: string): Exercise => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] });
const EXERCISES: Record<string, Exercise> = {
  'goblet-squat': exercise('goblet-squat', 'Goblet squat'),
  'romanian-deadlift': exercise('romanian-deadlift', 'Romanian deadlift'),
  'cable-fly': exercise('cable-fly', 'Cable fly'),
};
const item = (id: string, exerciseId: string, setTarget: number, repMin: number, repMax: number, targetKg: number) => (
  { id, exerciseId, setTarget, repMin, repMax, targetKg }
);
const ITEMS = [item('i1', 'goblet-squat', 3, 8, 12, 24), item('i2', 'romanian-deadlift', 3, 8, 10, 40), item('i3', 'cable-fly', 2, 12, 15, 15)];
const performed = (occurrenceId: string, setNumber: number, reps: number, weightKg: number, status: PerformedSet['status'] = 'confirmed'): PerformedSet => ({
  id: `${occurrenceId}-s${setNumber}`, occurrenceId, setNumber, reps, weightKg, status, createdAt: AT, updatedAt: AT, revision: 1,
});
function sessionOf(opts: { items?: typeof ITEMS; sets?: PerformedSet[]; completed?: boolean }): WorkoutSession {
  const items = opts.items ?? ITEMS;
  return {
    id: 'gallery-session', planId: 'gallery-plan', planRevision: 1, status: opts.completed ? 'completed' : 'active', revision: 1,
    planSnapshot: { name: 'Lower body A', minutes: 40, items },
    occurrences: items.map((it, position) => ({ id: `o${position + 1}`, itemId: it.id, exerciseId: it.exerciseId, position, target: it })),
    sets: opts.sets ?? [], startedAt: AT, completedAt: opts.completed ? '2026-11-02T09:38:00.000Z' : null,
  };
}
const SQUAT_ONE = [performed('o1', 1, 10, 24)];
const SQUAT_ALL = [performed('o1', 1, 10, 24), performed('o1', 2, 10, 24), performed('o1', 3, 8, 24)];
const EVERYTHING = [
  ...SQUAT_ALL,
  performed('o2', 1, 8, 40), performed('o2', 2, 8, 42.5), performed('o2', 3, 8, 42.5),
  performed('o3', 1, 12, 15), performed('o3', 2, 12, 15),
];
const UNKNOWN_ERROR: ServerError = { status: 0, code: 'network_unavailable', message: 'The connection dropped.', effectUnknown: true };
const STATS: Stats = {
  confirmedSets: 42, repetitions: 410, volumeKg: 9800, completedSessions: 6, includesActiveConfirmedSets: false,
  units: { load: 'kg', volume: 'kg-repetitions' },
  byExercise: [{ exerciseId: 'goblet-squat', confirmedSets: 12, repetitions: 110, volumeKg: 2640, maxWeightKg: 28 }],
};
const RESOURCES = {
  cues: async (exerciseId: string) => ({
    revision: 1, exerciseId, kept: [], rejected: [], order: [], replacementRequested: [],
    requiredConstraints: [], availableCues: [],
  }),
} as unknown as FormResources;

/** A fixture "server": Confirm queues the set, and a moment later it is acknowledged and becomes a confirmed set. */
function useFixtureWorkout(initial: WorkoutSession, opts: { stuck?: boolean; unknown?: boolean; completing?: boolean; presented: boolean }) {
  const beats = useSetBeats({ initial, presented: opts.presented });
  const [session, setSession] = useState(initial);
  const [commands, setCommands] = useState<SetCommand[]>(() => {
    if (!opts.stuck && !opts.unknown) return [];
    const draft = { occurrenceId: 'o1', setNumber: 1, reps: 10, weightKg: 24, status: 'confirmed' as const };
    return [{
      key: 'fixture-stuck', payload: { kind: 'add', set: draft }, sentRevision: 1, sentSet: null, wasUnknown: !!opts.unknown,
      state: opts.unknown ? { status: 'unknown', error: UNKNOWN_ERROR } : { status: 'pending' },
    }];
  });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const logSet: Workout['logSet'] = useCallback((draft) => {
    const key = `fixture-${draft.occurrenceId}-${draft.setNumber}`;
    setCommands((list) => [...list, { key, payload: { kind: 'add', set: draft }, sentRevision: 1, sentSet: null, wasUnknown: false, state: { status: 'pending' } }]);
    timers.current.push(setTimeout(() => {
      const set = performed(draft.occurrenceId, draft.setNumber, draft.reps, draft.weightKg);
      setSession((s) => ({ ...s, sets: [...s.sets, set], revision: s.revision + 1 }));
      setCommands((list) => list.filter((c) => c.key !== key));
      beats.onAcknowledged({ kind: 'add', set, before: null, via: 'response' });
    }, 900));
  }, [beats]);

  const complete: CompleteCommand | null = opts.completing ? { key: 'fixture-complete', payload: { expectedRevision: 1 }, state: { status: 'pending' } } : null;
  const noop = useCallback(() => undefined, []);
  const workout = useMemo<Workout>(() => ({
    session, commands, complete,
    notice: opts.unknown ? { kind: 'warning', text: TC.setUnknown(1), retryKey: 'fixture-stuck' } : null,
    refresh: { state: 'idle', error: null },
    logSet, editSet: noop, voidSet: noop, retryCommand: noop, reconcile: async () => undefined, finish: async () => undefined,
    resetFinish: noop, dismissNotice: noop,
  } as unknown as Workout), [session, commands, complete, logSet, noop, opts.unknown]);
  return { workout, beat: beats.beat };
}

function WorkoutFixture({ state }: { state: StateId }) {
  const initial = useMemo(() => {
    switch (state) {
      case 'advanced': return sessionOf({ sets: SQUAT_ONE });
      case 'uncovered-movement': return sessionOf({ items: [ITEMS[2]] });
      case 'finish-pending': return sessionOf({ sets: EVERYTHING });
      case 'next-movement': return sessionOf({ sets: SQUAT_ALL.slice(0, 2) });
      default: return sessionOf({});
    }
  }, [state]);
  const { workout, beat } = useFixtureWorkout(initial, {
    stuck: state === 'pending', unknown: state === 'unknown', completing: state === 'finish-pending', presented: true,
  });
  const auto = useRef(false);
  useEffect(() => {
    if (state !== 'first-ack' || auto.current) return undefined;
    auto.current = true;
    const id = setTimeout(() => workout.logSet({ occurrenceId: 'o1', setNumber: 1, reps: 10, weightKg: 24, status: 'confirmed' }), 600);
    return () => clearTimeout(id);
  }, [state, workout]);
  const appMode: AppMode = state === 'advanced' ? 'advanced' : 'basic';
  return (
    <WorkoutScreen resources={RESOURCES} appMode={appMode} workout={workout} exercises={EXERCISES} loadUnit="kg"
      stats={appMode === 'advanced' ? STATS : null} onLeave={() => undefined} onOpenCues={() => undefined}
      presented beat={beat as SetBeat | null} />
  );
}

/** The rest bar on its own, in each state, driven by the real controller. */
function RestFixture({ state }: { state: 'resting' | 'rest-paused' | 'rest-done' }) {
  const rest = useRestTimer({ enabled: true, restFor: () => (state === 'rest-done' ? 2 : LEGACY_REST_SECONDS) });
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    rest.start('o1');
    if (state === 'rest-paused') rest.pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={s.restFrame} testID="workout-delight-rest">
      {rest.status ? (
        <RestBar store={rest.store} epoch={rest.epoch} announceKey={rest.runId} saveState="saved" originSetNumber={1}
          readyLabel={TC.restReady(2)} presented onPause={() => { rest.pause(); }} onResume={() => { rest.resume(); }}
          onAdjust={(delta) => { rest.adjust(delta); }} onSkip={() => { rest.skip(); }} />
      ) : (
        <Txt role="body" tone="secondary">Rest skipped. Choose the state again to restart it.</Txt>
      )}
    </View>
  );
}

/** The value tiles on their own, the reps tile holding a typed entry that is out of range. */
function HeldEntryFixture() {
  const [reps, setReps] = useState(10);
  const [kg, setKg] = useState(24);
  const [invalid, setInvalid] = useState<readonly string[]>([]);
  const validity = (tile: string) => (ok: boolean) => setInvalid((list) => (ok ? list.filter((x) => x !== tile) : list.includes(tile) ? list : [...list, tile]));
  const blocked = invalid.length > 0;
  return (
    <View style={s.tilesFrame} testID="workout-delight-tiles">
      <View style={s.tilesRow}>
        <ValueTile kind="reps" label="Reps" value={reps} unit="kg" testID="a-workout-reps" initialHeld="500"
          onChange={setReps} onValidityChange={validity('reps')} onEditingChange={() => undefined} />
        <ValueTile kind="load" label="Weight, kg" value={kg} unit="kg" testID="a-workout-weight"
          onChange={setKg} onValidityChange={validity('load')} onEditingChange={() => undefined} />
      </View>
      <PrimaryAction label={TC.confirm} captureId="workout-delight-tiles-confirm" disabled={blocked} onPress={() => undefined}
        accessibilityLabel={blocked ? `${TC.confirm}. ${TC.entryFixFirst}` : undefined} />
    </View>
  );
}

function RecapFixture({ state }: { state: 'recap-basic' | 'recap-advanced' | 'recap-empty' }) {
  const session = useMemo(() => sessionOf({ completed: true, sets: state === 'recap-empty' ? [] : EVERYTHING.slice(0, 7) }), [state]);
  return (
    <FinishRecap session={session} appMode={state === 'recap-advanced' ? 'advanced' : 'basic'} exercises={EXERCISES} loadUnit="kg"
      onViewWorkout={() => undefined} onThisWeek={() => undefined} onBack={() => undefined} />
  );
}

function Fixture({ state }: { state: StateId }) {
  if (state === 'resting' || state === 'rest-paused' || state === 'rest-done') return <RestFixture state={state} />;
  if (state === 'recap-basic' || state === 'recap-advanced' || state === 'recap-empty') return <RecapFixture state={state} />;
  if (state === 'held-entry') return <HeldEntryFixture />;
  return <WorkoutFixture state={state} />;
}

/* ---------------- the page's choices ---------------- */

type Params = { fixture: StateId; text: PreviewText; motion: PreviewMotion; device: PreviewDevice; chrome: '1' | '0' };
const DEFAULTS: Params = { fixture: 'fresh', text: 'standard', motion: 'system', device: '17', chrome: '1' };
const ALLOWED: { [K in keyof Params]: readonly string[] } = {
  fixture: STATES.map((choice) => choice.id),
  text: ['standard', 'ax2', 'large'],
  motion: ['system', 'reduced', 'full'],
  device: ['17', '17-pro-max'],
  chrome: ['1', '0'],
};

const STATE_OPTIONS = STATES.map((choice) => ({ value: choice.id, label: choice.label }));
const LIMITS_NOTE = 'This page doesn’t prove haptics, VoiceOver, spring feel, native Dynamic Type or the dock layout at the device’s height.';

export function WorkoutDelightGallery() {
  const [params, setParams] = usePreviewParams(DEFAULTS, ALLOWED);
  return (
    <FoundationProvider reduceMotion={previewReduceMotion(params.motion)}>
      <Page params={params} setParams={setParams} />
    </FoundationProvider>
  );
}

function Page({ params, setParams }: { params: Params; setParams: (patch: Partial<Params>) => void }) {
  /** Restart remounts the fixture, so a played one (First set saved, a rest) can run again. */
  const [run, setRun] = useState(0);
  const note = NOTES[params.fixture];
  const stateLabel = STATES.find((choice) => choice.id === params.fixture)?.label ?? params.fixture;
  return (
    <PreviewPage id="workout-delight" title="Workout delight" subtitle="Synthetic workout · nothing is saved or sent" params={params}
      action={<PlainAction label="Restart" captureId="workout-delight-gallery-restart" chevron={null} onPress={() => setRun((value) => value + 1)} />}
      captionLead={stateLabel} limits={LIMITS_NOTE}
      controls={(
        <>
          <PreviewChips label="State" value={params.fixture} options={STATE_OPTIONS} testIDPrefix="workout-delight-state"
            onChange={(fixture) => setParams({ fixture })} />
          {note ? <Txt role="meta" tone="secondary" testID="workout-delight-note">{note}</Txt> : null}
          <PreviewCommonChips params={params} onChange={setParams} testIDPrefix="workout-delight" />
        </>
      )}>
      <View style={s.stage} testID={`workout-delight-fixture-${params.fixture}`}>
        <Fixture key={`${params.fixture}:${params.motion}:${run}`} state={params.fixture} />
      </View>
    </PreviewPage>
  );
}

const s = StyleSheet.create({
  stage: { flex: 1 },
  restFrame: { padding: t.space.s24 },
  tilesFrame: { padding: t.space.s24, gap: t.space.s16 },
  tilesRow: { flexDirection: 'row', gap: L.field.pairGap },
});
