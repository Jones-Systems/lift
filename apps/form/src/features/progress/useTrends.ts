// Read-only loading for the Trends screen. Each section keeps its own state, so one failure never hides the others,
// and a failed refresh keeps the last loaded numbers. Nothing is requested until it is shown. What is shown is read again
// when the app returns to the front and when the local day or time zone changes. The figures belong together: when the
// phone moves to another period or zone, the server answers for another period, or its records changed between two pages,
// all of them are thrown away and read again. Nothing is repaired in part or relabelled.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { ExerciseSeries, MovementGroupWeek, StatsBucket, StatsRecords, StatsSeries } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { ready, refreshFailed, refreshing, toServerError, type Remote, type ServerError } from '../training/model';
import { bucketFor, civilToday, deviceZone, PERIODS, periodKey, periodStart, type TrendRange } from './model';

const LOADING = { status: 'loading' } as const;
const RECORD_PAGE = 10;
const LIFT_SESSIONS = 12;
const CLOCK_CHECK_MS = 60_000;
/** The server and the phone disagree about today, so its numbers cannot be called this week's. */
const OTHER_PERIOD = { status: 'error', error: { status: 422, code: 'other_period', message: '', effectUnknown: false } } as const;
type Update<T> = (change: (current: Remote<T>) => Remote<T>) => void;
export type Trends = ReturnType<typeof useTrends>;

export function useTrends({ resources, visible, week = false, lifts, isCurrent, onUnauthenticated, zone = deviceZone, now = () => new Date() }: {
  resources: Pick<FormResources, 'statsSeries' | 'statsRecords' | 'exerciseSeries' | 'movementGroupWeek'>;
  visible: boolean;
  /** Another screen is showing this week's totals; they are the same answer, so the two cannot disagree. */
  week?: boolean;
  /** Movements with a logged set, most sets first; empty skips the lift section. */
  lifts: readonly string[];
  isCurrent: () => boolean; onUnauthenticated: () => void; zone?: () => string | null; now?: () => Date;
}) {
  const [range, setRange] = useState<TrendRange>('week');
  const [series, setSeries] = useState<Record<StatsBucket, Remote<StatsSeries>>>({ week: LOADING, month: LOADING, year: LOADING });
  const [records, setRecords] = useState<Remote<StatsRecords>>(LOADING);
  const [more, setMore] = useState<{ state: 'idle' | 'loading'; error: ServerError | null }>({ state: 'idle', error: null });
  const [groups, setGroups] = useState<Remote<MovementGroupWeek>>(LOADING);
  const [chosen, setChosen] = useState<string | null>(null);
  const [lift, setLift] = useState<{ id: string | null; value: Remote<ExerciseSeries> }>({ id: null, value: LOADING });
  const versions = useRef<Record<string, number>>({});
  const reread = useRef(() => {}), rereading = useRef(false), disagreed = useRef(false);
  const clock = useRef({ day: '', period: '' });
  const port = useRef({ resources, isCurrent, onUnauthenticated, zone, now });
  port.current = { resources, isCurrent, onUnauthenticated, zone, now };
  const liftId = chosen !== null && lifts.includes(chosen) ? chosen : lifts[0] ?? null;
  const bucket = bucketFor(range);

  const readClock = useCallback(() => {
    const name = port.current.zone(), today = name ? civilToday(name, port.current.now()) : '';
    return { name, today, day: `${name} ${today}`, period: name ? periodKey(name, today) : '' };
  }, []);
  /** Drops every figure, and every answer still on its way. */
  const discard = useCallback((state: typeof LOADING | typeof OTHER_PERIOD) => {
    for (const slot of Object.keys(versions.current)) versions.current[slot]!++;
    setSeries({ week: state, month: state, year: state }); setRecords(state); setGroups(state);
    setLift(current => ({ id: current.id, value: state })); setMore({ state: 'idle', error: null });
  }, []);
  /** Drops everything and reads what is shown again, once; requests made in the meantime are left to that read. */
  const startOver = useCallback(() => {
    discard(LOADING); rereading.current = true;
    void Promise.resolve().then(() => { rereading.current = false; reread.current(); });
  }, [discard]);
  /** Names the zone for a request, first starting over when the period or zone is no longer the one the figures are for. */
  const syncClock = useCallback(() => {
    const { name, day, period } = readClock();
    if (clock.current.period && clock.current.period !== period) startOver();
    clock.current = { day, period };
    return name;
  }, [readClock, startOver]);

  const load = useCallback(async <T,>(slot: string, update: Update<T>, read: (source: typeof resources, zone: string) => Promise<T>,
    isCurrentPeriod: (value: T, today: string) => boolean = () => true) => {
    if (!port.current.isCurrent()) return;
    const name = syncClock();
    if (rereading.current) return;
    const version = (versions.current[slot] ?? 0) + 1;
    versions.current[slot] = version;
    // An older answer never replaces a newer one, and nothing lands after the account changes.
    const live = () => port.current.isCurrent() && versions.current[slot] === version;
    update(refreshing);
    try {
      if (!name) { update(current => refreshFailed(current, { status: 422, code: 'invalid_zone', message: '', effectUnknown: false })); return; }
      const value = await read(port.current.resources, name);
      if (!live()) return;
      // Asked again within a minute, and whenever the screen opens or the person retries.
      if (!isCurrentPeriod(value, readClock().today)) { disagreed.current = true; discard(OTHER_PERIOD); return; }
      update(() => ready(value));
    } catch (error) {
      if (!live()) return;
      const failure = toServerError(error);
      if (failure.status === 401) port.current.onUnauthenticated();
      update(current => refreshFailed(current, failure));
    }
  }, [syncClock, readClock, discard]);

  const loadSeries = useCallback((target: StatsBucket) => load<StatsSeries>(`series:${target}`,
    change => setSeries(all => ({ ...all, [target]: change(all[target]) })),
    (source, name) => source.statsSeries(target, name, PERIODS[target]),
    (value, today) => value.items.at(-1)?.start === periodStart(target, today)), [load]);
  const loadRecords = useCallback(() => {
    setMore({ state: 'idle', error: null });
    return load<StatsRecords>('records', setRecords, (source, name) => source.statsRecords(name, undefined, RECORD_PAGE));
  }, [load]);
  const loadGroups = useCallback(() => load<MovementGroupWeek>('groups', setGroups, (source, name) => source.movementGroupWeek(name),
    (value, today) => value.week === periodStart('week', today)), [load]);
  const loadLift = useCallback((id: string) => load<ExerciseSeries>('lift',
    change => setLift(current => ({ id, value: change(current.id === id ? current.value : LOADING) })),
    (source, name) => source.exerciseSeries(id, name, LIFT_SESSIONS)), [load]);

  const loadMoreRecords = async () => {
    if (!isCurrent() || records.status !== 'ready' || records.refreshing || records.value.nextBefore === null || more.state === 'loading') return;
    const before = records.value.nextBefore, version = versions.current.records;
    const live = () => port.current.isCurrent() && versions.current.records === version;
    setMore({ state: 'loading', error: null });
    try {
      const { zone: name, version: shown, items } = records.value;
      // The set behind the cursor may itself be gone.
      const added = await resources.statsRecords(name, before, RECORD_PAGE).catch(error => {
        if (toServerError(error).code === 'invalid_cursor') return null;
        throw error;
      });
      if (!live()) return;
      // A set was added, edited or removed since, and every other figure here may count it.
      if (added?.version !== shown) { startOver(); return; }
      setRecords(ready({ ...added, items: [...items, ...added.items] })); setMore({ state: 'idle', error: null });
    } catch (error) {
      if (!live()) return;
      const failure = toServerError(error);
      if (failure.status === 401) onUnauthenticated();
      setMore({ state: 'idle', error: failure });
    }
  };

  // Opening the screen always rereads, so an edited or removed set never leaves an old total behind.
  useEffect(() => { if (visible) void loadSeries(bucket); }, [visible, bucket, loadSeries]);
  useEffect(() => { if (week) void loadSeries('week'); }, [week, loadSeries]);
  useEffect(() => { if (visible) { void loadRecords(); void loadGroups(); } }, [visible, loadRecords, loadGroups]);
  useEffect(() => { if (visible && liftId !== null) void loadLift(liftId); }, [visible, liftId, loadLift]);

  const refresh = useCallback(() => {
    void loadSeries(bucket); void loadRecords(); void loadGroups();
    if (liftId !== null) void loadLift(liftId);
  }, [bucket, liftId, loadSeries, loadRecords, loadGroups, loadLift]);

  /** Reads again whatever is on screen; a hidden section is read when it opens. */
  reread.current = () => { disagreed.current = false; if (visible) refresh(); else if (week) void loadSeries('week'); };
  const refreshShown = useCallback(() => reread.current(), []);
  const watching = visible || week;
  useEffect(() => {
    if (!watching) return;
    const listener = AppState.addEventListener('change', state => { if (state === 'active') reread.current(); });
    const timer = setInterval(() => { if (disagreed.current || readClock().day !== clock.current.day) reread.current(); }, CLOCK_CHECK_MS);
    return () => { listener.remove(); clearInterval(timer); };
  }, [watching, readClock]);

  return useMemo(() => ({
    range, selectRange: setRange, series: series[bucket], week: series.week, records, more, groups,
    liftId, selectLift: setChosen, lift: lift.id === liftId ? lift.value : LOADING as Remote<ExerciseSeries>,
    refresh, refreshShown, retrySeries: () => void loadSeries(bucket), retryRecords: () => void loadRecords(), retryGroups: () => void loadGroups(),
    retryLift: () => { if (liftId !== null) void loadLift(liftId); }, loadMoreRecords: () => void loadMoreRecords(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [range, series, bucket, records, more, groups, liftId, lift, refresh]);
}
