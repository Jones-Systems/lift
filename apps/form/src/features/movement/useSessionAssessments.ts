// Saved Movement Assessments for one workout session, indexed by set and by movement so Workout and Session
// Detail can show a compact badge per set. A failed load shows a quiet notice and no badges; it never blocks logging.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AssessmentConflict, matchesAssessment, type MovementAssessmentList, type MovementAssessmentRecord, type MovementAssessmentStore } from '../../api/movementAssessments';
import { useAnnounce } from '../shared/announce';
import { MC } from './copy';

const noStore = () => () => {};
const empty = () => undefined;
export function useCheckIdentities(store: MovementAssessmentStore | null) {
  return useSyncExternalStore(store?.identities.subscribe ?? noStore, store?.identities.snapshot ?? empty);
}

export type SessionAssessments = {
  status: 'idle' | 'loading' | 'ready' | 'error' | 'conflict';
  items: readonly MovementAssessmentRecord[];
  /** Checks only a newer app can show. */
  newer: NonNullable<MovementAssessmentList['newer']>;
  /** Newest assessment for each set id. */
  bySet: ReadonlyMap<string, MovementAssessmentRecord>;
  /** Newest assessment for each exercise occurrence. */
  byOccurrence: ReadonlyMap<string, MovementAssessmentRecord>;
  reload(): void;
  added(record: MovementAssessmentRecord | null): void;
  removed(id: string): void;
};

const SESSION_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;

function newestBy(items: readonly MovementAssessmentRecord[], key: (r: MovementAssessmentRecord) => string | undefined) {
  const map = new Map<string, MovementAssessmentRecord>();
  for (const item of items) {
    const k = key(item);
    if (!k) continue;
    const prior = map.get(k);
    if (!prior || prior.createdAt < item.createdAt) map.set(k, item);
  }
  return map;
}

export function useSessionAssessments(store: MovementAssessmentStore | null, workoutSessionId: string | null): SessionAssessments {
  const [state, setState] = useState<Pick<SessionAssessments, 'status' | 'items' | 'newer'>>({ status: 'idle', items: [], newer: [] });
  const identities = useCheckIdentities(store);
  const version = useRef(0);
  const loading = useRef(false);
  // Said here, once: every movement of a finished workout shows the same notice.
  useAnnounce(state.status === 'error' ? MC.sessionAssessmentsFailed : null);
  const load = useCallback(() => {
    const v = ++version.current;
    loading.current = false;
    if (!store || !workoutSessionId || !SESSION_ID.test(workoutSessionId)) { setState({ status: 'idle', items: [], newer: [] }); return; }
    loading.current = true;
    setState(prev => ({ ...prev, status: 'loading' }));
    const settle = (next: (prev: typeof state) => typeof state) => {
      if (v !== version.current) return;
      loading.current = false;
      setState(next);
    };
    const before = store.identities.snapshot();
    store.listMovementAssessments({ workoutSessionId, limit: 200 }, 'afterMerge')
      .then(({ items, newer = [] }) => {
        if (v !== version.current) return;
        store.identities.accept(before, { items, newer });
        settle(() => ({ status: 'ready', items, newer }));
      }, error => {
        if (error instanceof AssessmentConflict) store.identities.quarantine(error.ids);
        settle(prev => ({ ...prev, status: error instanceof AssessmentConflict ? 'conflict' : 'error' }));
      });
  }, [store, workoutSessionId]);
  useEffect(() => { load(); return () => { version.current += 1; }; }, [load]);
  // A list already on its way may not know about a check just saved or deleted, so it is asked for again.
  const refresh = useCallback(() => { if (loading.current) load(); }, [load]);
  const added = useCallback((record: MovementAssessmentRecord | null) => {
    if (record && record.workoutSessionId !== workoutSessionId) return;
    if (!record || !store || !matchesAssessment(store.identities.snapshot(), record)) {
      setState(prev => ({ ...prev, status: 'conflict' }));
    } else {
      setState(prev => ({ ...prev, status: prev.status === 'idle' ? 'ready' : prev.status, items: [...prev.items.filter(i => i.id !== record.id), record] }));
    }
    refresh();
  }, [workoutSessionId, refresh, store]);
  const removed = useCallback((id: string) => {
    setState(prev => ({ ...prev, items: prev.items.filter(i => i.id !== id) }));
    refresh();
  }, [refresh]);
  return useMemo(() => {
    const items = state.items.filter(item => identities && matchesAssessment(identities, item));
    const newer = state.newer.filter(item => identities?.get(item.id)?.state === 'newer');
    return {
      status: items.length !== state.items.length || newer.length !== state.newer.length ? 'conflict' : state.status, items, newer,
      bySet: newestBy(items, r => r.setId), byOccurrence: newestBy(items, r => r.exerciseOccurrenceId),
      reload: load, added, removed,
    };
  }, [state, identities, load, added, removed]);
}
