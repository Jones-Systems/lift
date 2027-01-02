// What this phone still has for workouts that are not open, found again after a restart. A workout in progress goes back to the
// training home, which keeps sending (`leaving.tsx`). What is left for finished ones, for example because another phone finished
// them first, stays in sight here. Each workout gets the queue it had while it was open (`useWorkout`), so the same rules hold:
// the server is asked again under the same keys, and only what it refused can be discarded or made again.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Exercise, SavedSet, SourceWorkoutSession, StoredWorkoutSession, WorkoutSession } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { SourceTrainingResources } from '../../api/sourceTrainingResources';
import { useAnnounce } from '../shared/announce';
import { Settled } from '../shared/Settled';
import { t } from '../shared/tokens';
import { Gutter, Notice, PlainAction, PrimaryAction, Sheet, Txt } from '../shared/ui';
import { TC, trainingErrorCopy } from './copy';
import { refusedLines, setsAndChanges, useAskingAgain } from './leaving';
import { loadLabel, orderedOccurrences, plural, sessionDate, type CommandState, type SetChanges } from './model';
import { forgetKept, holdsForOthers, keptForOthers, pendingSetStore, type PendingEntry, type PendingRecord } from './pendingSets';
import { UNREADABLE, useSourceWorkout, useWorkout, type WorkoutNotice } from './useWorkout';
import { useWorkoutSpeech } from './workoutSpeech';

type Shared = {
  visible: boolean; exercises: Record<string, Exercise>; loadUnit: 'kg' | 'lb';
  isCurrent: () => boolean; onUnauthenticated: () => void;
  /** Something was saved or removed. */
  onChanged: (session: StoredWorkoutSession | WorkoutSession) => void;
  /** The workout as far as this phone knows it. */
  onSession: (session: StoredWorkoutSession | WorkoutSession) => void;
};
type Props = Shared & {
  /** Every workout loaded so far. */
  sessions: readonly StoredWorkoutSession[];
  /** The first page of history has been read, even if it is empty. */
  listed?: boolean;
  /** The workouts that still look after their own sets, also once they are finished. */
  openIds: readonly string[];
  /** This phone keeps something for a workout in progress that is not open. */
  onFound: (session: StoredWorkoutSession) => void;
  /** The workouts could not be loaded, so nothing tells yet which one the phone keeps something for. */
  unread: boolean; onRefresh: () => void;
  /** What to say about a workout that another device finished while the person was on another page. */
  closed?: string | null;
  accountId: string; resources: FormResources; source: SourceTrainingResources | null;
};
type Owned<S, R> = Shared & { initial: S; resources: R; accountId: string; baseURL: string };
const isSource = (session: StoredWorkoutSession): session is SourceWorkoutSession => 'schema' in session.planSnapshot;

export function KeptSets({ sessions, listed = false, openIds, onFound, unread, onRefresh, closed, accountId, resources, source, ...shared }: Props) {
  const [found, setFound] = useState<readonly StoredWorkoutSession[]>([]);
  const looked = useRef(new Set<string>()), alive = useRef(true), searched = useRef(false);
  /** Kept for workouts the account does not have any more, because another device discarded them. */
  const [orphans, setOrphans] = useState<readonly Orphan[]>([]);
  const [older, setOlder] = useState<readonly StoredWorkoutSession[]>([]);
  const { height } = useWindowDimensions();
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const open = openIds.join();
  const [holds, setHolds] = useState(false);
  // Before a queue is mounted it has no retry timer of its own. Keep the warning until every failed read recovers.
  const failures = useRef(new Set<string>());
  const [unavailable, setUnavailable] = useState(false), [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt(n => n + 1);
  const recordRead = (key: string, result: 'failed' | 'ready') => {
    if (!alive.current || !shared.isCurrent()) return;
    if (result === 'failed') failures.current.add(key);
    else if (!failures.current.delete(key)) return;
    setUnavailable(failures.current.size > 0);
  };
  useAskingAgain(retry, unavailable ? 'discovery' : null, shared.isCurrent, false);
  useEffect(() => {
    if (!unread) { setHolds(false); recordRead('index', 'ready'); return; }
    let current = true;
    holdsForOthers({ baseURL: resources.api.baseURL, accountId }, [...sessions.map(({ id }) => id), ...openIds])
      .then(any => { if (current && shared.isCurrent()) { setHolds(any); recordRead('index', 'ready'); } },
        () => { if (current) recordRead('index', 'failed'); });
    return () => { current = false; };
  }, [unread, sessions, open, accountId, resources, attempt]);
  useAskingAgain(onRefresh, holds ? 'unread' : null, shared.isCurrent);
  // The workout can be further back than what is loaded. Older pages are read once, and only while something here belongs to none of the others.
  useEffect(() => {
    if (searched.current || !source || !(sessions.length || listed)) return;
    searched.current = true;
    const all = new Map(sessions.map((session) => [session.id, session])), { baseURL } = resources.api;
    const more = () => holdsForOthers({ baseURL, accountId }, [...all.keys(), ...openIds]);
    void (async () => {
      for (let before: string | null | undefined; before !== null && await more() && alive.current && shared.isCurrent();) {
        const page = await source.history(before);
        for (const session of page.items) all.set(session.id, session);
        before = page.nextBefore;
      }
      if (!alive.current || !shared.isCurrent()) return;
      setOlder([...all.values()]);
      // Every page is read by now, so what is left belongs to no workout. One started meanwhile has its own queue.
      const left = await keptForOthers({ baseURL, accountId }, [...all.keys(), ...latest.current.known.keys(), ...latest.current.openIds]);
      if (!alive.current || !shared.isCurrent()) return;
      setOrphans(left.filter(({ record }) => record.entries.length || record.unreadable.length));
      recordRead('history', 'ready');
    // An account without workouts most likely has nothing here, so it gets no warning. The next change or retry looks again.
    })().catch(() => { searched.current = false; if (sessions.length) recordRead('history', 'failed'); });
  }, [sessions, listed, open, source, accountId, resources, attempt]);
  // A workout can be known in two versions. Once one of them is finished, it is.
  const known = new Map<string, StoredWorkoutSession>();
  for (const session of [...sessions, ...older]) if (!known.has(session.id) || (session.status === 'completed' && known.get(session.id)!.status !== 'completed')) known.set(session.id, session);
  const latest = useRef({ known, openIds, onFound }); latest.current = { known, openIds, onFound };
  useEffect(() => {
    for (const { id, status } of known.values()) {
      const look = `${status}:${id}`, key = `workout:${id}`;
      // Its own queue looks after it, and once that lets go, it is looked at again.
      if (openIds.includes(id)) {
        looked.current.delete(`active:${id}`); looked.current.delete(`completed:${id}`); recordRead(key, 'ready'); continue;
      }
      if (looked.current.has(look)) continue;
      looked.current.add(look);
      pendingSetStore({ baseURL: resources.api.baseURL, accountId, sessionId: id }).load().then(({ entries, finish, unreadable }) => {
        // This can come back late. One workout has one queue, so who has it, and whether it is finished, is asked now.
        const { known: all, openIds: owned, onFound: hold } = latest.current, session = all.get(id);
        if (!alive.current || !shared.isCurrent() || owned.includes(id) || !session) return;
        recordRead(key, 'ready');
        if (!(entries.length || finish || unreadable.length)) return;
        if (session.status === 'completed') setFound((list) => (list.some((x) => x.id === id) ? list : [...list, session])); else hold(session);
      }, () => {
        looked.current.delete(look);
        if (!latest.current.openIds.includes(id) && latest.current.known.get(id)?.status === status) recordRead(key, 'failed');
      });
    }
  }, [sessions, older, open, accountId, resources, attempt]);
  const forget = async (item: string) => {
    await forgetKept({ baseURL: resources.api.baseURL, accountId }, item);
    if (alive.current) setOrphans(all => all.filter(orphan => orphan.item !== item));
  };
  if (!found.length && !((closed || orphans.length || holds || unavailable) && shared.visible)) return null;
  // The notices share the screen with the page and the tabs. Large text or several workouts scroll here instead of pushing those away.
  return <ScrollView style={[s.area, { maxHeight: height / 3 }]} alwaysBounceVertical={false}>
    {closed && shared.visible ? <Gutter style={s.notice}><Notice kind="info" text={closed} announce /></Gutter> : null}
    {unavailable && shared.visible ? <Gutter style={s.notice}><Notice kind="warning" text="This phone can’t read what it kept for your workouts yet. Form will try again."
      announce action={{ label: TC.tryAgain, onPress: retry }} /></Gutter> : null}
    {holds && shared.visible ? <Gutter style={s.notice}><Notice kind="info" text={TC.keptUnread} announce action={{ label: TC.tryAgain, onPress: onRefresh }} /></Gutter> : null}
    {shared.visible ? orphans.map(orphan => <OrphanedSets key={orphan.item} orphan={orphan} loadUnit={shared.loadUnit} onDiscard={() => forget(orphan.item)} />) : null}
    {found.filter(({ id }) => !openIds.includes(id)).map((session) => {
    const owned = { ...shared, accountId, baseURL: resources.api.baseURL };
    if (isSource(session)) return source ? <KeptFromSource key={session.id} initial={session} resources={source} {...owned} /> : null;
    return <KeptFromLegacy key={session.id} initial={session as WorkoutSession} resources={resources} {...owned} />;
  })}
  </ScrollView>;
}
type Orphan = { item: string; record: PendingRecord };
/** The workout itself is gone, so nothing can say its name or send these. The person reads what they entered and decides. */
function OrphanedSets({ orphan: { record }, loadUnit, onDiscard }: { orphan: Orphan; loadUnit: 'kg' | 'lb'; onDiscard: () => Promise<void> }) {
  const [asking, setAsking] = useState(false), [failed, setFailed] = useState(false);
  const sets = record.entries.map(entry => (entry.kind === 'void' ? TC.removed : valuesOf(entry.kind === 'add' ? entry.set : entry.changes, loadUnit)));
  return (
    <Gutter style={s.notice}>
      <Notice kind="info" text={TC.discardedKept(sets.join('; ') || UNREADABLE)} announce
        action={{ label: TC.discard, captureId: 'a-orphan-open', onPress: () => { setFailed(false); setAsking(true); } }} />
      <Sheet visible={asking} title="Not saved" onClose={() => setAsking(false)} testID="a-orphan-sheet"
        actions={(
          <>
            <PrimaryAction label={TC.discard} captureId="a-orphan-discard" onPress={() => { onDiscard().catch(() => setFailed(true)); }} />
            <PlainAction label={TC.discardCancel} chevron={null} placement="centered" onPress={() => setAsking(false)} />
          </>
        )}>
        <Txt role="body">{TC.discardConfirm}</Txt>
        {failed ? <Notice kind="error" text="This phone couldn’t remove that. Try again." announce /> : null}
      </Sheet>
    </Gutter>
  );
}
const done = () => {}, unwatched = () => false;
/** Each queue starts from what the phone holds now. */
const useStore = (baseURL: string, accountId: string, sessionId: string) => useState(() => pendingSetStore({ baseURL, accountId, sessionId }))[0];
function KeptFromLegacy({ initial, resources, accountId, baseURL, ...shared }: Owned<WorkoutSession, FormResources>) {
  const pending = useStore(baseURL, accountId, initial.id);
  return <Kept {...shared} workout={useWorkout({ initial, resources, pending, isCurrent: shared.isCurrent, isWatched: unwatched, onUnauthenticated: shared.onUnauthenticated, onChanged: shared.onChanged, onCompleted: done })} />;
}
function KeptFromSource({ initial, resources, accountId, baseURL, ...shared }: Owned<SourceWorkoutSession, SourceTrainingResources>) {
  const pending = useStore(baseURL, accountId, initial.id);
  return <Kept {...shared} workout={useSourceWorkout({ initial, resources, pending, isCurrent: shared.isCurrent, isWatched: unwatched, onUnauthenticated: shared.onUnauthenticated,
    onChanged: shared.onChanged, onCompleted: done })} />;
}

type Item = { entry: PendingEntry; number: number; state: CommandState; stored: boolean };
type KeptWorkout = {
  session: WorkoutSession | SourceWorkoutSession; entries: readonly Item[]; unreadable: number; said: WorkoutNotice;
  kept: 'loading' | 'ready' | 'failed'; caution: string | null; unfinished(): boolean; askAgain(): Promise<void>;
  retryCommand(key: string): void; discard(key: string | null): Promise<void>; redo(key: string, set: SavedSet): Promise<void>; dismissNotice(): void;
};
const what = (items: readonly Item[]) => {
  const sets = items.filter(({ entry }) => entry.kind === 'add').length;
  return setsAndChanges(sets, items.length - sets);
};
const BASIS = { total: '', perImplement: ' each weight', perSide: ' each side', assistance: ' assistance' };
function valuesOf(set: Extract<PendingEntry, { kind: 'add' }>['set'] | SetChanges | SavedSet, unit: 'kg' | 'lb'): string {
  if (set.status === 'voided') return TC.removed;
  if (!('schema' in set)) return `${plural(set.reps, 'rep', 'reps')} · ${loadLabel(set.weightKg, unit)}`;
  const { performance } = set, { load } = performance;
  return [performance.kind === 'repetitions' ? plural(performance.reps, 'rep', 'reps') : 'Practice',
    'state' in load && load.state === 'knownValue' ? `${load.value} ${load.unit}${BASIS[load.basis]}` : null].filter(Boolean).join(' · ');
}

function Kept({ workout, onSession, ...shared }: Shared & { workout: KeptWorkout }) {
  const { session } = workout;
  useEffect(() => { onSession(session); }, [session]);
  // Restoration already starts the first request. Keep one backoff across pending, unknown and cleanup.
  useAskingAgain(workout.askAgain, workout.unfinished() ? 'finished' : null, shared.isCurrent, false);
  useWorkoutSpeech(session as WorkoutSession, [], shared.exercises, undefined);
  if (workout.kept === 'failed' && shared.visible) return (
    <Gutter style={s.notice}>
      <Notice kind="warning" text={`This phone can’t read what it kept for ${session.planSnapshot.name} yet. Form will try again.`}
        announce action={{ label: TC.tryAgain, onPress: workout.askAgain }} />
    </Gutter>
  );
  return <Review workout={workout} {...shared} />;
}
/** On the page of a workout in progress: what the server refused, or what the phone cannot read, until the person decides. The page itself says the rest. */
export function RefusedSets({ workout, ...shared }: Pick<Shared, 'visible' | 'exercises' | 'loadUnit'> & { workout: KeptWorkout }) {
  const entries = workout.entries.filter(({ state }) => state.status === 'conflict'), { height } = useWindowDimensions();
  return entries.length || workout.unreadable ? <ScrollView style={[s.area, { maxHeight: height / 3 }]} alwaysBounceVertical={false}>
    <Review workout={{ ...workout, entries }} onPage {...shared} /></ScrollView> : null;
}

function Review({ workout, visible, exercises, loadUnit, onPage = false }: Pick<Shared, 'visible' | 'exercises' | 'loadUnit'> & { workout: KeptWorkout; onPage?: boolean }) {
  const { session, entries, unreadable, said } = workout, { name } = session.planSnapshot;
  const [open, setOpen] = useState(false);
  /** The key of what is about to be discarded; null for what cannot be read. */
  const [discarding, setDiscarding] = useState<string | null | undefined>(undefined);
  // The question takes the place of the button that was pressed.
  useAnnounce(discarding === undefined ? null : TC.discardConfirm);
  if (!visible || (!entries.length && !unreadable && !said)) return null;

  const kept = entries.filter(({ state }) => state.status === 'conflict'), asked = entries.filter((item) => !kept.includes(item));
  const unknown = asked.some(({ state }) => state.status === 'unknown');
  const text = [onPage ? null : said?.text, asked.length ? (unknown ? TC.notConfirmedYet : TC.checkingKept)(what(asked), name) : null, ...refusedLines(kept, name)];
  if (!onPage && workout.caution) text.push(workout.caution);
  if (unreadable && !text.some(Boolean)) text.push(UNREADABLE);
  const occurrences = orderedOccurrences(session as WorkoutSession);
  const close = () => { setOpen(false); setDiscarding(undefined); workout.dismissNotice(); };
  // A retry can shrink a row before removing it. Protect the actions that move under the same finger in either case.
  const layout = entries.map(({ entry, state }) => `${entry.key}:${state.status}`).join();
  const row = ({ entry, number, state }: Item) => {
    const at = occurrences.findIndex((o) => o.id === (entry.kind === 'add' ? entry.set.occurrenceId : entry.base.occurrenceId));
    const removal = entry.kind === 'void', retry = removal ? 'Retry removal' : TC.tryAgain;
    const title = `${exercises[occurrences[at]?.exerciseId ?? '']?.name ?? `Movement ${at + 1}`}, ${removal ? 'removal of ' : entry.kind === 'edit' ? 'change to ' : ''}set ${number}`;
    const saved = entry.kind === 'add' ? null : session.sets.find(({ id }) => id === entry.base.id) ?? null, refused = state.status === 'conflict' ? state.error : null;
    const again = refused ? (saved && saved.status !== 'voided' ? () => void workout.redo(entry.key, saved)
      : entry.kind === 'add' && session.status === 'active' && refused.code !== 'workout_discarded' ? () => workout.retryCommand(entry.key) : null)
      : state.status === 'unknown' ? () => workout.retryCommand(entry.key) : null;
    const why = !refused ? (state.status === 'unknown' ? TC.unconfirmed : state.status === 'pending' ? (removal ? TC.removing : TC.saving) : removal ? TC.waitingToRemove : TC.waiting)
      : entry.kind === 'add' && session.status === 'completed' ? TC.keptSet
        : entry.kind === 'add' || !['stale_revision', 'set_voided', 'session_completed'].includes(refused.code) ? trainingErrorCopy(refused, true)
          : again ? TC.removeConflict : trainingErrorCopy({ status: 409, code: 'set_voided', message: '', effectUnknown: false }, true);
    return (
      <Settled key={entry.key} page={layout}>
        <Txt role="bodyStrong">{title}</Txt>
        <Txt role="body">{`Yours: ${entry.kind === 'void' ? TC.removed : valuesOf(entry.kind === 'add' ? entry.set : entry.changes, loadUnit)}`}</Txt>
        {saved ? <Txt role="body">{`${TC.saved}: ${valuesOf(saved, loadUnit)}`}</Txt> : null}
        <Txt role="meta" tone="secondary">{why}</Txt>
        {again ? <PlainAction label={retry} accessibilityLabel={`${retry}, ${title}`} chevron={null} onPress={again} /> : null}
        {refused ? <PlainAction label={TC.discard} accessibilityLabel={`${TC.discard}, ${title}`} chevron={null} tone="ink" onPress={() => setDiscarding(entry.key)} /> : null}
      </Settled>
    );
  };
  return (
    <Gutter style={s.notice}>
      <Notice kind={unknown ? 'warning' : (!onPage && said?.kind) || 'info'} text={text.filter(Boolean).join(' ')} announce={!open && (unknown || !asked.length)}
        action={{ label: TC.checkSaved, captureId: 'a-kept-open', onPress: () => setOpen(true) }} />
      <Sheet visible={open} title={discarding === undefined ? name : 'Not saved'} onClose={close} testID="a-kept-sheet"
        actions={discarding === undefined ? undefined : (
          <>
            <PrimaryAction label={TC.discard} captureId="a-kept-discard" onPress={() => { setDiscarding(undefined); void workout.discard(discarding); }} />
            <PlainAction label={TC.discardCancel} chevron={null} placement="centered" onPress={() => setDiscarding(undefined)} />
          </>
        )}>
        {discarding !== undefined ? <Txt role="body">{TC.discardConfirm}</Txt> : (
          <>
            <Txt role="meta" tone="secondary">{sessionDate(session.startedAt)}</Txt>
            {said && said.text !== UNREADABLE ? <Notice kind={said.kind} text={said.text} captureId="a-kept-said" announce /> : null}
            {entries.map(row)}
            {unreadable ? (
              <View>
                <Txt role="body">{UNREADABLE}</Txt>
                <PlainAction label={TC.discard} chevron={null} tone="ink" onPress={() => setDiscarding(null)} />
              </View>
            ) : null}
          </>
        )}
      </Sheet>
    </Gutter>
  );
}

const s = StyleSheet.create({ area: { flexGrow: 0 }, notice: { paddingVertical: t.space.s12 } });
