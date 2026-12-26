// Progress shows the number and dates of form checks.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ApiError } from '../../api/client';
import {
  AssessmentConflict, checkAssessmentIds, matchesAssessment, type MovementAssessmentList, type MovementAssessmentRecord,
  type MovementHistory,
} from '../../api/movementAssessments';
import { EmptyBlock } from '../../variants/a/components';
import { newerItemsCopy } from '../shared/copy';
import { L, t } from '../shared/tokens';
import { Notice, Panel, PlainAction, Spinner, Txt } from '../shared/ui';
import { sessionDate } from '../training/model';
import { MC } from './copy';
import { useCheckIdentities } from './useSessionAssessments';
import { exerciseKindLabel } from './exerciseMapping';
import { MovementCaptureFlow, SavedAssessmentModal } from './MovementCaptureFlow';
import type { MovementPorts } from './ports';
import { badgeText } from './review';

/** `newer`: how many saved checks only a newer app can show. */
type Loaded = { history: MovementHistory; recent: readonly MovementAssessmentRecord[]; newer: number };
type State = { status: 'loading' } | { status: 'error'; conflict?: boolean } | { status: 'absent' } | { status: 'ready'; value: Loaded; refreshFailed: boolean };

const RECENT_PER_LIFT = 3;

const READ_CHECKS = 50;

/** The newest checks can all be of other lifts, so a lift they leave short is read on its own. */
async function recentChecks(store: NonNullable<MovementPorts['assessments']>, history: MovementHistory, { items: recent, newer = [] }: MovementAssessmentList) {
  const short = recent.length + newer.length < READ_CHECKS ? [] : history.exercises.filter(exercise =>
    recent.filter(r => r.exerciseKind === exercise.exerciseKind).length < Math.min(RECENT_PER_LIFT, exercise.assessmentCount));
  const own = await Promise.all(short.map(exercise => store.listMovementAssessments({ exerciseKind: exercise.exerciseKind, limit: READ_CHECKS }, 'afterMerge')));
  const kinds = new Set(short.map(exercise => exercise.exerciseKind));
  const visible = [...recent.filter(r => !kinds.has(r.exerciseKind)), ...own.flatMap(list => list.items)];
  const hidden = new Set([...newer, ...own.flatMap(list => list.newer ?? [])].map(check => check.id));
  // A check can appear on both pages, but its ID must never name two different rows in the combined list.
  const omitted = [...hidden].map(id => ({ id }));
  const replaced = recent.filter(item => kinds.has(item.exerciseKind));
  const byId = new Map(visible.map(item => [item.id, item]));
  const different = replaced.filter(item => !byId.has(item.id) || JSON.stringify(item) !== JSON.stringify(byId.get(item.id)));
  checkAssessmentIds([...visible, ...different, ...omitted]);
  return { recent: visible, newer: hidden.size, omitted };
}

/** A lift this app has no name for and its own checks are the same items, so they count once. */
const newerIn = ({ history, newer }: Loaded) => Math.max(history.newer?.length ?? 0, newer);

function CapabilityCard({ exercise, recent, onOpen }: {
  exercise: MovementHistory['exercises'][number]; recent: readonly MovementAssessmentRecord[]; onOpen: (record: MovementAssessmentRecord) => void;
}) {
  const id = `movement-capability-${exercise.exerciseKind}`;
  return (
    <Panel testID={id} style={s.card}>
      <View style={s.cardHead}>
        <Txt role="bodyStrong" style={s.flex}>{exerciseKindLabel(exercise.exerciseKind)}</Txt>
        <Txt role="meta" tone="secondary">{MC.checksCount(exercise.assessmentCount)}</Txt>
      </View>
      {exercise.protocolChanged ? (
        <Notice kind="info" text={MC.protocolChanged} captureId={`${id}-protocol`} />
      ) : null}
      {recent.length ? (
        <View style={s.faults}>
          <Txt role="caption" tone="secondary">{MC.recent}</Txt>
          {recent.slice(0, RECENT_PER_LIFT).map(record => (
            <Pressable key={record.id} testID={`movement-recent-${record.id}`} accessibilityRole="button"
              accessibilityLabel={`${sessionDate(record.createdAt)}, ${badgeText()}`} onPress={() => onOpen(record)}
              style={({ pressed }) => [s.recent, pressed && s.pressed]}>
              <Txt role="meta" style={s.flex}>{sessionDate(record.createdAt)}</Txt>
              <Txt role="meta" tone="action">{badgeText()}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Panel>
  );
}

export function MovementCapabilitiesSection({ ports }: { ports: MovementPorts }) {
  const store = ports.assessments;
  const identities = useCheckIdentities(store);
  const [state, setState] = useState<State>({ status: 'loading' });
  const [open, setOpen] = useState<MovementAssessmentRecord | null>(null);
  const [checking, setChecking] = useState(false);
  const version = useRef(0);
  const load = useCallback(() => {
    if (!store) return;
    const v = ++version.current, before = store.identities.snapshot();
    setState(prev => (prev.status === 'ready' ? { ...prev, refreshFailed: false } : { status: 'loading' }));
    Promise.all([store.getMovementHistory(), store.listMovementAssessments({ limit: READ_CHECKS }, 'afterMerge')])
      .then(async ([history, newest]) => ({ history, ...await recentChecks(store, history, newest) }))
      .then(({ omitted, ...value }) => {
        if (v !== version.current) return;
        store.identities.accept(before, { items: value.recent, newer: omitted });
        setState({ status: 'ready', value, refreshFailed: false });
      })
      .catch((error: unknown) => {
        if (error instanceof AssessmentConflict) store.identities.quarantine(error.ids);
        if (v !== version.current) return;
        if (error instanceof AssessmentConflict) {
          setOpen(record => record && error.ids.includes(record.id) ? null : record);
          setState(prev => prev.status === 'ready' && prev.value.recent.some(item => error.ids.includes(item.id))
            ? { ...prev, refreshFailed: true } : { status: 'error', conflict: true });
          return;
        }
        // This server doesn't keep form checks, so trying again can never help.
        if (error instanceof ApiError && error.status === 501) { setState({ status: 'absent' }); return; }
        // A failed refresh can retain a previously loaded history.
        setState(prev => (prev.status === 'ready' && (prev.value.history.exercises.length || newerIn(prev.value))
          ? { ...prev, refreshFailed: true } : { status: 'error' }));
      });
  }, [store]);
  useEffect(() => { load(); return () => { version.current += 1; }; }, [load]);
  // The delete is already confirmed, so its row goes even if the refresh fails.
  const deleted = (id: string) => {
    setState(prev => (prev.status === 'ready'
      ? { ...prev, value: { ...prev.value, recent: prev.value.recent.filter(r => r.id !== id) } } : prev));
    load();
  };
  if (!store || state.status === 'absent') return null;

  let body;
  if (state.status === 'loading') {
    body = <View style={s.row}><Spinner /><Txt role="meta" tone="secondary">{MC.capabilitiesLoading}</Txt></View>;
  } else if (state.status === 'error') {
    body = <Notice kind="error" text={state.conflict ? MC.checkConflict : MC.capabilitiesFailed} announce captureId="movement-capabilities-error" action={{ label: MC.tryAgain, onPress: load }} />;
  } else if (!state.value.history.exercises.length && !newerIn(state.value)) {
    body = (
      <EmptyBlock title={MC.emptyTitle} body={MC.emptyBody} action={MC.emptyAction} onAction={() => setChecking(true)} art={false}
        captureId="movement-capabilities-empty" actionId="movement-capabilities-start" />
    );
  } else {
    const { history, recent } = state.value;
    const newest = recent.filter(item => identities && matchesAssessment(identities, item)).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    body = (
      <>
        {newest.length !== recent.length ? (
          <Notice kind="warning" text={MC.checkConflict} announce action={{ label: MC.tryAgain, onPress: load }} />
        ) : state.refreshFailed ? (
          <Notice kind="info" text={MC.capabilitiesStale} announce captureId="movement-capabilities-stale" action={{ label: MC.tryAgain, onPress: load }} />
        ) : null}
        {history.exercises.map(exercise => (
          <CapabilityCard key={exercise.exerciseKind} exercise={exercise} onOpen={setOpen}
            recent={newest.filter(r => r.exerciseKind === exercise.exerciseKind)} />
        ))}
        {newerIn(state.value) ? <Txt role="body" tone="secondary" testID="movement-capabilities-newer">{newerItemsCopy(newerIn(state.value))}</Txt> : null}
        {history.window.truncated ? <Txt role="meta" tone="secondary">{MC.windowTruncated}</Txt> : null}
        <PlainAction label={MC.emptyAction} captureId="movement-capabilities-start" onPress={() => setChecking(true)} />
      </>
    );
  }
  return (
    <View style={s.section} testID="movement-capabilities">
      <Txt role="sectionTitle" accessibilityRole="header">{MC.capabilitiesTitle}</Txt>
      {body}
      <SavedAssessmentModal record={open && identities && matchesAssessment(identities, open) ? open : null} ports={ports} onClose={() => setOpen(null)} onDeleted={deleted} />
      <MovementCaptureFlow visible={checking} target={{ exerciseKind: null }} ports={ports}
        onClose={() => { setChecking(false); load(); }} onSaved={load} onDeleted={deleted} />
    </View>
  );
}

const s = StyleSheet.create({
  section: { gap: t.space.s16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  card: { gap: t.space.s12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  faults: { gap: t.space.s4 },
  recent: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: L.frame.minimumTarget },
  pressed: { backgroundColor: t.color.selection },
  flex: { flex: 1, minWidth: 0 },
});
