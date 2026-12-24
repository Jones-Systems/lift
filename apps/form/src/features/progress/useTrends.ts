// Read-only loading for the Trends screen. Each section keeps its own state, so one failure never hides the others,
// and a failed refresh keeps the last loaded numbers. Nothing is requested until the screen is visible.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ExerciseSeries, MovementGroupWeek, StatsBucket, StatsRecords, StatsSeries } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { ready, refreshFailed, refreshing, toServerError, type Remote, type ServerError } from '../training/model';
import { bucketFor, deviceZone, PERIODS, type TrendRange } from './model';

const LOADING = { status: 'loading' } as const;
const RECORD_PAGE = 10;
const LIFT_SESSIONS = 12;
type Update<T> = (change: (current: Remote<T>) => Remote<T>) => void;
export type Trends = ReturnType<typeof useTrends>;

export function useTrends({ resources, visible, lifts, isCurrent, onUnauthenticated, zone = deviceZone }: {
  resources: Pick<FormResources, 'statsSeries' | 'statsRecords' | 'exerciseSeries' | 'movementGroupWeek'>;
  visible: boolean;
  /** Movements with a logged set, most sets first; empty skips the lift section. */
  lifts: readonly string[];
  isCurrent: () => boolean; onUnauthenticated: () => void; zone?: () => string | null;
}) {
  const [range, setRange] = useState<TrendRange>('week');
  const [series, setSeries] = useState<Record<StatsBucket, Remote<StatsSeries>>>({ week: LOADING, month: LOADING, year: LOADING });
  const [records, setRecords] = useState<Remote<StatsRecords>>(LOADING);
  const [more, setMore] = useState<{ state: 'idle' | 'loading'; error: ServerError | null }>({ state: 'idle', error: null });
  const [groups, setGroups] = useState<Remote<MovementGroupWeek>>(LOADING);
  const [chosen, setChosen] = useState<string | null>(null);
  const [lift, setLift] = useState<{ id: string | null; value: Remote<ExerciseSeries> }>({ id: null, value: LOADING });
  const versions = useRef<Record<string, number>>({});
  const port = useRef({ resources, isCurrent, onUnauthenticated, zone });
  port.current = { resources, isCurrent, onUnauthenticated, zone };
  const liftId = chosen !== null && lifts.includes(chosen) ? chosen : lifts[0] ?? null;
  const bucket = bucketFor(range);

  const load = useCallback(async <T,>(slot: string, update: Update<T>, read: (source: typeof resources, zone: string) => Promise<T>) => {
    if (!port.current.isCurrent()) return;
    const version = (versions.current[slot] ?? 0) + 1;
    versions.current[slot] = version;
    // An older answer never replaces a newer one, and nothing lands after the account changes.
    const live = () => port.current.isCurrent() && versions.current[slot] === version;
    update(refreshing);
    try {
      const name = port.current.zone();
      if (!name) { update(current => refreshFailed(current, { status: 422, code: 'invalid_zone', message: '', effectUnknown: false })); return; }
      const value = await read(port.current.resources, name);
      if (live()) update(() => ready(value));
    } catch (error) {
      if (!live()) return;
      const failure = toServerError(error);
      if (failure.status === 401) port.current.onUnauthenticated();
      update(current => refreshFailed(current, failure));
    }
  }, []);

  const loadSeries = useCallback((target: StatsBucket) => load<StatsSeries>(`series:${target}`,
    change => setSeries(all => ({ ...all, [target]: change(all[target]) })),
    (source, name) => source.statsSeries(target, name, PERIODS[target])), [load]);
  const loadRecords = useCallback(() => {
    setMore({ state: 'idle', error: null });
    return load<StatsRecords>('records', setRecords, (source, name) => source.statsRecords(name, undefined, RECORD_PAGE));
  }, [load]);
  const loadGroups = useCallback(() => load<MovementGroupWeek>('groups', setGroups, (source, name) => source.movementGroupWeek(name)), [load]);
  const loadLift = useCallback((id: string) => load<ExerciseSeries>('lift',
    change => setLift(current => ({ id, value: change(current.id === id ? current.value : LOADING) })),
    (source, name) => source.exerciseSeries(id, name, LIFT_SESSIONS)), [load]);

  const loadMoreRecords = async () => {
    if (!isCurrent() || records.status !== 'ready' || records.refreshing || records.value.nextBefore === null || more.state === 'loading') return;
    const before = records.value.nextBefore, version = versions.current.records;
    const live = () => port.current.isCurrent() && versions.current.records === version;
    setMore({ state: 'loading', error: null });
    try {
      const page = await resources.statsRecords(records.value.zone, before, RECORD_PAGE);
      if (!live()) return;
      setRecords(current => current.status === 'ready' && current.value.nextBefore === before
        ? ready({ ...page, items: [...current.value.items, ...page.items] }) : current);
      setMore({ state: 'idle', error: null });
    } catch (error) {
      if (!live()) return;
      const failure = toServerError(error);
      if (failure.status === 401) onUnauthenticated();
      // The set behind this cursor was edited or removed, so the list itself is out of date.
      if (failure.code === 'invalid_cursor') void loadRecords();
      else setMore({ state: 'idle', error: failure });
    }
  };

  // Opening the screen always rereads, so an edited or removed set never leaves an old total behind.
  useEffect(() => { if (visible) void loadSeries(bucket); }, [visible, bucket, loadSeries]);
  useEffect(() => { if (visible) { void loadRecords(); void loadGroups(); } }, [visible, loadRecords, loadGroups]);
  useEffect(() => { if (visible && liftId !== null) void loadLift(liftId); }, [visible, liftId, loadLift]);

  const refresh = useCallback(() => {
    void loadSeries(bucket); void loadRecords(); void loadGroups();
    if (liftId !== null) void loadLift(liftId);
  }, [bucket, liftId, loadSeries, loadRecords, loadGroups, loadLift]);

  return useMemo(() => ({
    range, selectRange: setRange, series: series[bucket], records, more, groups,
    liftId, selectLift: setChosen, lift: lift.id === liftId ? lift.value : LOADING as Remote<ExerciseSeries>,
    refresh, retryRecords: () => void loadRecords(), retryGroups: () => void loadGroups(),
    retryLift: () => { if (liftId !== null) void loadLift(liftId); }, loadMoreRecords: () => void loadMoreRecords(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [range, series, bucket, records, more, groups, liftId, lift, refresh]);
}
