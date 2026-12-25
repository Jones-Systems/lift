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
import { t } from '../shared/tokens';
import { Gutter, Notice, PlainAction, PrimaryAction, Sheet, Txt } from '../shared/ui';
import { TC, trainingErrorCopy } from './copy';
import { setsAndChanges, useAskingAgain } from './leaving';
import { loadLabel, orderedOccurrences, plural, sessionDate, type CommandState, type SetChanges } from './model';
import { holdsForOthers, pendingSetStore, type PendingEntry, type PendingSetStore } from './pendingSets';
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
type Owned<S, R> = Shared & { initial: S; resources: R; pending: PendingSetStore };
const isSource = (session: StoredWorkoutSession): session is SourceWorkoutSession => 'schema' in session.planSnapshot;

export function KeptSets({ sessions, openIds, onFound, unread, onRefresh, closed, accountId, resources, source, ...shared }: Props) {
  const [found, setFound] = useState<readonly { session: StoredWorkoutSession; pending: PendingSetStore }[]>([]);
  const looked = useRef(new Set<string>()), alive = useRef(true), searched = useRef(false);
  const [older, setOlder] = useState<readonly StoredWorkoutSession[]>([]);
  const { height } = useWindowDimensions();
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const open = openIds.join();
  const [holds, setHolds] = useState(false);
  useEffect(() => {
    if (!unread) { setHolds(false); return; }
    holdsForOthers({ baseURL: resources.api.baseURL, accountId }, [...sessions.map(({ id }) => id), ...openIds])
      .then((any) => { if (alive.current) setHolds(any); }, () => {});
  }, [unread, sessions, open, accountId, resources]);
  useAskingAgain(onRefresh, holds ? 'unread' : null);
  // The workout can be further back than what is loaded. Older pages are read once, and only while something here belongs to none of the others.
  useEffect(() => {
    if (searched.current || !source || !sessions.length) return;
    searched.current = true;
    const all = new Map(sessions.map((session) => [session.id, session])), { baseURL } = resources.api;
    const more = () => holdsForOthers({ baseURL, accountId }, [...all.keys(), ...openIds]);
    void (async () => {
      for (let before: string | null | undefined; before !== null && await more() && alive.current && shared.isCurrent();) {
        const page = await source.history(before);
        for (const session of page.items) all.set(session.id, session);
        before = page.nextBefore;
      }
      if (alive.current) setOlder([...all.values()]);
    })().catch(() => { searched.current = false; }); // the next refresh asks again
  }, [sessions, open, source, accountId, resources]);
  useEffect(() => {
    for (const session of [...sessions, ...older]) {
      // A workout is looked at again once it is finished: by then its own queue has let go of it.
      const { id, status } = session, look = `${status}:${id}`;
      if (openIds.includes(id) || looked.current.has(look)) continue;
      looked.current.add(look);
      const pending = pendingSetStore({ baseURL: resources.api.baseURL, accountId, sessionId: id });
      pending.load().then(({ entries, finish, unreadable }) => {
        if (!alive.current || !(entries.length || finish || unreadable.length)) return;
        if (status === 'completed') setFound((all) => [...all, { session, pending }]); else onFound(session);
      }, () => { looked.current.delete(look); }); // the phone could not read it, so the next refresh asks again
    }
  }, [sessions, older, open, accountId, resources]);
  if (!found.length && !((closed || holds) && shared.visible)) return null;
  // The notices share the screen with the page and the tabs. Large text or several workouts scroll here instead of pushing those away.
  return <ScrollView style={[s.area, { maxHeight: height / 3 }]} alwaysBounceVertical={false}>
    {closed && shared.visible ? <Gutter style={s.notice}><Notice kind="info" text={closed} announce /></Gutter> : null}
    {holds && shared.visible ? <Gutter style={s.notice}><Notice kind="info" text={TC.keptUnread} announce action={{ label: TC.tryAgain, onPress: onRefresh }} /></Gutter> : null}
    {found.map(({ session, pending }) => {
    if (isSource(session)) return source ? <KeptFromSource key={session.id} initial={session} pending={pending} resources={source} {...shared} /> : null;
    return <KeptFromLegacy key={session.id} initial={session as WorkoutSession} pending={pending} resources={resources} {...shared} />;
  })}
  </ScrollView>;
}
const done = () => {};
function KeptFromLegacy({ initial, resources, pending, ...shared }: Owned<WorkoutSession, FormResources>) {
  return <Kept {...shared} workout={useWorkout({ initial, resources, pending, isCurrent: shared.isCurrent, onUnauthenticated: shared.onUnauthenticated, onChanged: shared.onChanged, onCompleted: done })} />;
}
function KeptFromSource({ initial, resources, pending, ...shared }: Owned<SourceWorkoutSession, SourceTrainingResources>) {
  return <Kept {...shared} workout={useSourceWorkout({ initial, resources, pending, isCurrent: shared.isCurrent, onUnauthenticated: shared.onUnauthenticated,
    onChanged: shared.onChanged, onCompleted: done })} />;
}

type Item = { entry: PendingEntry; number: number; state: CommandState };
type KeptWorkout = {
  session: WorkoutSession | SourceWorkoutSession; entries: readonly Item[]; unreadable: number; said: WorkoutNotice;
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

function Kept({ workout, visible, exercises, loadUnit, onSession }: Shared & { workout: KeptWorkout }) {
  const { session, entries, unreadable, said } = workout, { name } = session.planSnapshot;
  const [open, setOpen] = useState(false);
  /** The key of what is about to be discarded; null for what cannot be read. */
  const [discarding, setDiscarding] = useState<string | null | undefined>(undefined);
  useEffect(() => { onSession(session); }, [session]);
  useWorkoutSpeech(session as WorkoutSession, [], exercises, undefined);
  // The question takes the place of the button that was pressed.
  useAnnounce(discarding === undefined ? null : TC.discardConfirm);
  if (!visible || (!entries.length && !unreadable && !said)) return null;

  const kept = entries.filter(({ state }) => state.status === 'conflict'), asked = entries.filter((item) => !kept.includes(item));
  const unknown = asked.some(({ state }) => state.status === 'unknown');
  const text = [said?.text, asked.length ? (unknown ? TC.notConfirmedYet : TC.checkingKept)(what(asked), name) : null, kept.length ? TC.kept(what(kept), name) : null];
  if (unreadable && !text.some(Boolean)) text.push(UNREADABLE);
  const occurrences = orderedOccurrences(session as WorkoutSession);
  const close = () => { setOpen(false); setDiscarding(undefined); workout.dismissNotice(); };
  const row = ({ entry, number, state }: Item) => {
    const at = occurrences.findIndex((o) => o.id === (entry.kind === 'add' ? entry.set.occurrenceId : entry.base.occurrenceId));
    const title = `${exercises[occurrences[at]?.exerciseId ?? '']?.name ?? `Movement ${at + 1}`}, ${entry.kind === 'add' ? '' : 'change to '}set ${number}`;
    const saved = entry.kind === 'add' ? null : session.sets.find(({ id }) => id === entry.base.id) ?? null, refused = state.status === 'conflict';
    const again = refused ? (saved && saved.status !== 'voided' ? () => void workout.redo(entry.key, saved) : null)
      : state.status === 'unknown' ? () => workout.retryCommand(entry.key) : null;
    const removal = entry.kind === 'void';
    const why = !refused ? (state.status === 'unknown' ? TC.unconfirmed : state.status === 'pending' ? (removal ? TC.removing : TC.saving) : removal ? TC.waitingToRemove : TC.waiting)
      : entry.kind === 'add' ? TC.keptSet : again ? TC.removeConflict : trainingErrorCopy({ status: 409, code: 'set_voided', message: '', effectUnknown: false }, true);
    return (
      <View key={entry.key}>
        <Txt role="bodyStrong">{title}</Txt>
        <Txt role="body">{`Yours: ${entry.kind === 'void' ? TC.removed : valuesOf(entry.kind === 'add' ? entry.set : entry.changes, loadUnit)}`}</Txt>
        {saved ? <Txt role="body">{`${TC.saved}: ${valuesOf(saved, loadUnit)}`}</Txt> : null}
        <Txt role="meta" tone="secondary">{why}</Txt>
        {again ? <PlainAction label={TC.tryAgain} accessibilityLabel={`${TC.tryAgain}, ${title}`} chevron={null} onPress={again} /> : null}
        {refused ? <PlainAction label={TC.discard} accessibilityLabel={`${TC.discard}, ${title}`} chevron={null} tone="ink" onPress={() => setDiscarding(entry.key)} /> : null}
      </View>
    );
  };
  return (
    <Gutter style={s.notice}>
      <Notice kind={unknown ? 'warning' : said?.kind ?? 'info'} text={text.filter(Boolean).join(' ')} announce={!open && (unknown || !asked.length)}
        action={{ label: 'Check what saved', captureId: 'a-kept-open', onPress: () => setOpen(true) }} />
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
