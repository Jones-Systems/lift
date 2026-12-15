// Saved Movement Assessments for one workout session, indexed by set and by movement so Workout and Session
// Detail can show a compact badge per set. A failed load shows a quiet notice and no badges; it never blocks logging.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MovementAssessmentRecord, MovementAssessmentStore } from '../../api/movementAssessments';

export type SessionAssessments = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  items: readonly MovementAssessmentRecord[];
  /** Newest assessment for each set id. */
  bySet: ReadonlyMap<string, MovementAssessmentRecord>;
  /** Newest assessment for each exercise occurrence. */
  byOccurrence: ReadonlyMap<string, MovementAssessmentRecord>;
  reload(): void;
  added(record: MovementAssessmentRecord): void;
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
  const [state, setState] = useState<{ status: SessionAssessments['status']; items: readonly MovementAssessmentRecord[] }>({ status: 'idle', items: [] });
  const version = useRef(0);
  const load = useCallback(() => {
    const v = ++version.current;
    if (!store || !workoutSessionId || !SESSION_ID.test(workoutSessionId)) { setState({ status: 'idle', items: [] }); return; }
    setState(prev => ({ status: 'loading', items: prev.items }));
    store.listMovementAssessments({ workoutSessionId, limit: 200 })
      .then(items => { if (v === version.current) setState({ status: 'ready', items }); })
      .catch(() => { if (v === version.current) setState(prev => ({ status: 'error', items: prev.items })); });
  }, [store, workoutSessionId]);
  useEffect(() => { load(); return () => { version.current += 1; }; }, [load]);
  const added = useCallback((record: MovementAssessmentRecord) => {
    if (record.workoutSessionId !== workoutSessionId) return;
    setState(prev => ({ status: prev.status === 'idle' ? 'ready' : prev.status, items: [...prev.items.filter(i => i.id !== record.id), record] }));
  }, [workoutSessionId]);
  const removed = useCallback((id: string) => { setState(prev => ({ ...prev, items: prev.items.filter(i => i.id !== id) })); }, []);
  return useMemo(() => ({
    status: state.status, items: state.items,
    bySet: newestBy(state.items, r => r.setId), byOccurrence: newestBy(state.items, r => r.exerciseOccurrenceId),
    reload: load, added, removed,
  }), [state, load, added, removed]);
}
