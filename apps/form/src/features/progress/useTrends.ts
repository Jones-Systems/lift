// Loads everything Trends shows as one answer, read by the server at one moment, so no two figures can disagree. A failed
// refresh keeps the last answer. It is read again whenever a screen that uses it opens, when the app returns to the front,
// and every minute while its date is not the phone's. An answer for another week, month or zone is never shown.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { ProgressFavorites, StatsBucket, Trends } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import { ready, refreshFailed, refreshing, toServerError, type Remote, type ServerError } from '../training/model';
import { bucketFor, civilToday, deviceZone, PERIODS, periodKey, type TrendRange } from './model';

const RECORD_PAGE = 10;
/** The most the server sends at once. */
export const MAX_RECORDS = 500;
const CLOCK_CHECK_MS = 60_000;
const failure = (code: string): ServerError => ({ status: 422, code, message: '', effectUnknown: false });
export type TrendsView = ReturnType<typeof useTrends>;

export function useTrends({ resources, shown, isCurrent, onUnauthenticated, zone = deviceZone, now = () => new Date() }: {
  resources: Pick<FormResources, 'trends'> & Partial<Pick<FormResources, 'saveFavorites'>>;
  /** The screen in front: Trends itself, another screen with this week's or the last weeks' totals, or neither. */
  shown: 'trends' | 'weeks' | 'months' | null;
  isCurrent: () => boolean; onUnauthenticated: () => void; zone?: () => string | null; now?: () => Date;
}) {
  const [range, selectRange] = useState<TrendRange>('week');
  const [exercise, selectLift] = useState<string | undefined>(undefined);
  const [records, setRecords] = useState(RECORD_PAGE);
  const [loaded, setLoaded] = useState<Remote<Trends>>({ status: 'loading' });
  const bucket: StatsBucket = shown === 'trends' ? bucketFor(range) : shown === 'months' ? 'month' : 'week';
  const version = useRef(0);
  const writing = useRef(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // A range read can have started before a successful save. Never regress the confirmed order.
  const latest = useRef<ProgressFavorites | undefined>(undefined);
  const port = useRef({ resources, isCurrent, onUnauthenticated, zone, now }); port.current = { resources, isCurrent, onUnauthenticated, zone, now };

  const load = useCallback(async () => {
    if (!port.current.isCurrent()) return;
    // An older answer never replaces a newer one, and nothing lands after the account changes.
    const mine = ++version.current, live = () => port.current.isCurrent() && version.current === mine;
    setLoaded(refreshing);
    const name = port.current.zone();
    if (!name) { setLoaded({ status: 'error', error: failure('invalid_zone') }); return; }
    try {
      const value = await port.current.resources.trends({ zone: name, bucket, count: PERIODS[bucket], records, exercise });
      if (!live()) return;
      if (value.favorites && (!latest.current || value.favorites.revision >= latest.current.revision)) latest.current = value.favorites;
      setLoaded(ready(value.favorites && latest.current ? { ...value, favorites: latest.current } : value));
    } catch (error) {
      if (!live()) return;
      const e = toServerError(error);
      if (e.status === 401) port.current.onUnauthenticated();
      setLoaded(current => refreshFailed(current, e));
    }
  }, [bucket, records, exercise]);
  const reload = useRef(load); reload.current = load;
  const refresh = useCallback(() => { void reload.current(); }, []);
  const refreshShown = useRef(() => {}); refreshShown.current = () => { if (shown) refresh(); };
  useEffect(() => { if (shown) void load(); }, [shown, load]);

  const phone = () => { const name = zone(); return name ? { zone: name, today: civilToday(name, now()) } : null; };
  const outdated = useRef((): boolean => false);
  outdated.current = () => { const here = phone(); return loaded.status === 'ready' && !!here && (here.zone !== loaded.value.zone || here.today !== loaded.value.today); };
  useEffect(() => {
    if (!shown) return;
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    const timer = setInterval(() => { if (outdated.current()) refresh(); }, CLOCK_CHECK_MS);
    return () => { listener.remove(); clearInterval(timer); };
  }, [shown, refresh]);

  let trends = loaded;
  if (loaded.status === 'ready') {
    const here = phone();
    // A new day in the same week and month changes no label, so those numbers stay while they are read again.
    if (!here || periodKey(here.zone, here.today) !== periodKey(loaded.value.zone, loaded.value.today))
      trends = loaded.refreshing ? { status: 'loading' } : { status: 'error', error: failure(here ? 'other_period' : 'invalid_zone') };
  }
  async function saveFavorites(order: string[]) {
    const before = trends.status === 'ready' && trends.value.favorites;
    const { resources, isCurrent, onUnauthenticated } = port.current;
    if (!before || before !== latest.current || writing.current || !isCurrent() || !resources.saveFavorites) return;
    writing.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await resources.saveFavorites(before.revision, order);
      if (!isCurrent() || latest.current.revision > saved.revision) return;
      latest.current = saved;
      setLoaded(state => state.status === 'ready' ? { ...state, value: { ...state.value, favorites: saved } } : state);
    } catch (error) {
      if (!isCurrent()) return;
      const e = toServerError(error);
      if (e.status === 401) { onUnauthenticated(); return; }
      setSaveError(e.status === 409 ? 'Your favorites changed on another device. Check the order before trying again.'
        : 'Couldn’t confirm the change. Check your saved favorites before trying again.');
      refresh();
    } finally {
      writing.current = false;
      if (isCurrent()) setSaving(false);
    }
  }
  return { trends, range, selectRange, exercise, selectLift, bucket, recordLimit: records, saving, saveError, saveFavorites,
    showMoreRecords: () => setRecords(count => Math.min(MAX_RECORDS, count + RECORD_PAGE)), refresh, refreshShown };
}
