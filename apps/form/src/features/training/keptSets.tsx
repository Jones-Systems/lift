// What a finished workout did not take. Its queue left that on this phone; here it stays in sight, also after a restart,
// until the person decides. The server takes no new set for a finished workout, so a set can only be kept or removed.
// It does take a change to a set it has, made on exactly the version the person saw.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { commandKey } from '../../api/client';
import type { Exercise, SavedSet, StoredWorkoutSession, WorkoutSession } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { SourceTrainingResources } from '../../api/sourceTrainingResources';
import { t } from '../shared/tokens';
import { Gutter, Notice, PlainAction, PrimaryAction, Sheet, Txt } from '../shared/ui';
import { TC, trainingErrorCopy } from './copy';
import { loadLabel, orderedOccurrences, plural, sessionDate, type SetChanges, type SetDraft } from './model';
import { pendingSetStore } from './pendingSets';
import { isApplied, NOT_STORED, savedSet, serverError, type StoredSetCommand, type WorkoutNotice } from './useWorkout';

type Port = {
  workout(id: string): Promise<StoredWorkoutSession>;
  editSet(sessionId: string, current: SavedSet, changes: SetChanges, key: string): Promise<unknown>;
  voidSet(sessionId: string, current: SavedSet, key: string): Promise<unknown>;
};
const CHANGED = new Set(['stale_revision', 'set_voided']);

/**
 * What the workout does not show, one entry for each set. A change carries every value, so of several to one set only the
 * last counts, or else the removal. It was made on top of the first one's version; the server refuses it on any other.
 */
function unsaved(session: StoredWorkoutSession, commands: readonly StoredSetCommand[]): StoredSetCommand[] {
  return commands.flatMap((command) => {
    const p = command.payload;
    if (p.kind === 'add') return [command];
    const same = commands.filter(({ payload: q }) => q.kind !== 'add' && q.setId === p.setId);
    return command === (same.find((c) => c.payload.kind === 'void') ?? same.at(-1)) ? [{ ...command, sentSet: same[0]!.sentSet }] : [];
  }).filter((command) => !isApplied(session, command)
    && !(command.payload.kind === 'void' && savedSet<SavedSet>(session, command.payload)?.status === 'voided'));
}

export function KeptSets({ sessions, openId, visible, accountId, resources, getSource, exercises, loadUnit, isCurrent, onUnauthenticated, onChanged }: {
  /** Every workout loaded so far. One can be here twice, as it was at different times. */
  sessions: readonly StoredWorkoutSession[];
  /** The workout whose own queue still looks after its sets. */
  openId: string | null;
  visible: boolean; accountId: string;
  resources: FormResources; getSource: () => Promise<SourceTrainingResources | null>;
  exercises: Record<string, Exercise>; loadUnit: 'kg' | 'lb';
  isCurrent: () => boolean; onUnauthenticated: () => void;
  /** The workout as it is now. */
  onChanged: (session: StoredWorkoutSession) => void;
}) {
  const [kept, setKept] = useState<Record<string, StoredSetCommand[]>>({});
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<{ id: string; command: StoredSetCommand } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<WorkoutNotice>(null);
  /** The newest version of each workout, and the workouts this phone keeps nothing for. */
  const newest = useRef(new Map<string, StoredWorkoutSession>()), empty = useRef(new Set<string>());
  const see = (session: StoredWorkoutSession) => {
    if ((newest.current.get(session.id)?.revision ?? 0) < session.revision) newest.current.set(session.id, session);
  };
  const show = (id: string, commands: StoredSetCommand[]) => {
    if (!isCurrent()) return;
    if (!commands.length) empty.current.add(id);
    setKept(({ [id]: _, ...rest }) => (commands.length ? { ...rest, [id]: commands } : rest));
  };

  const turn = useRef(Promise.resolve());
  /** One at a time, each from what the device holds by then. */
  const inTurn = (id: string, job: (store: ReturnType<typeof pendingSetStore>, found: StoredSetCommand[]) => Promise<void>) => {
    turn.current = turn.current.then(async () => {
      if (!isCurrent()) return;
      const store = pendingSetStore({ baseURL: resources.api.baseURL, accountId, sessionId: id });
      await job(store, await store.load());
    });
    const done = turn.current;
    turn.current = done.catch(() => {});
    return done;
  };

  useEffect(() => {
    sessions.forEach(see);
    for (const { id, status } of newest.current.values()) {
      if (status !== 'completed' || id === openId || empty.current.has(id)) continue;
      inTurn(id, async (store, found) => {
        const commands = unsaved(newest.current.get(id)!, found);
        show(id, commands);
        // What the workout shows by now is settled for good, whatever becomes of that set later.
        if (commands.length !== found.length) await store.save(commands);
      }).catch(() => {}); // looked at again with the next refresh
    }
  }, [sessions, openId]);

  const act = async (id: string, job: Parameters<typeof inTurn>[1]) => {
    setBusy(true); setNotice(null);
    await inTurn(id, job).catch(() => { if (isCurrent()) setNotice({ kind: 'error', text: NOT_STORED }); });
    if (isCurrent()) setBusy(false);
  };
  /** The device lets go of it first. If it cannot, the entry stays. */
  const leaveOut = (id: string, key: string) => act(id, async (store, found) => {
    const left = unsaved(newest.current.get(id)!, found).filter((c) => c.key !== key);
    await store.save(left);
    show(id, left);
  });
  /** Repeats the same key and version. If the set has changed since, it is shown as it is now before the person tries again. */
  const retry = (id: string, key: string) => act(id, async (store, found) => {
    const session = newest.current.get(id)!, list = unsaved(session, found), command = list.find((c) => c.key === key), p = command?.payload;
    if (!command || !p || p.kind === 'add') { show(id, list); return; }
    const base = command.sentSet;
    let saved = false, fresh: StoredWorkoutSession;
    try {
      const port = ('schema' in session.planSnapshot ? await getSource() : resources) as unknown as Port | null;
      if (!port || !isCurrent()) return;
      saved = !!base && await (p.kind === 'edit' ? port.editSet(id, base, p.changes, key) : port.voidSet(id, base, key)).then(() => true, (error) => {
        const e = serverError(error);
        if (e.effectUnknown || !CHANGED.has(e.code)) throw error;
        return false;
      });
      if (saved) {
        const left = list.filter((c) => c !== command);
        show(id, left);
        await store.save(left).catch(() => {}); // if it stays, this key can only bring the same answer
      }
      fresh = await port.workout(id);
    } catch (error) {
      if (!isCurrent()) return;
      const e = serverError(error), n = savedSet<SavedSet>(session, p)?.setNumber ?? 0;
      if (e.status === 401) onUnauthenticated();
      setNotice(e.effectUnknown ? { kind: 'warning', text: p.kind === 'void' ? TC.removeUnknown(n) : TC.setUnknown(n) } : { kind: 'error', text: trainingErrorCopy(e, true) });
      return;
    }
    if (!isCurrent()) return;
    const now = savedSet<SavedSet>(fresh, p), next = unsaved(fresh, list).flatMap((c) => (c.key !== key ? [c]
      : saved ? [] : [{ ...c, key: commandKey(), sentRevision: null, sentSet: now, wasUnknown: false }]));
    await store.save(next);
    see(fresh); show(id, next); onChanged(fresh);
    if (!saved && next.length === list.length) setNotice({ kind: 'info', text: now?.status === 'voided'
      ? trainingErrorCopy({ status: 409, code: 'set_voided', message: '', effectUnknown: false }, true) : TC.removeConflict });
  });

  const workouts = Object.entries(kept).map(([id, commands]) => ({ session: newest.current.get(id)!, commands }));
  const count = workouts.reduce((n, w) => n + w.commands.length, 0);
  useEffect(() => { if (!count) { setOpen(false); setRemoving(null); setNotice(null); } }, [count]);
  if (!visible || !count) return null;

  const numberOf = (session: StoredWorkoutSession, { payload: p }: StoredSetCommand) => (p.kind === 'add' ? p.set.setNumber : savedSet<SavedSet>(session, p)?.setNumber ?? 0);
  const values = (set: SavedSet | SetDraft | SetChanges | null): string | null => (!set || 'schema' in set ? null
    : set.status === 'voided' ? TC.removed : `${plural(set.reps, 'rep', 'reps')} · ${loadLabel(set.weightKg, loadUnit)}`);
  const from = workouts.length === 1 ? workouts[0]!.session.planSnapshot.name : plural(workouts.length, 'workout', 'workouts');
  const close = () => { setOpen(false); setRemoving(null); setNotice(null); };
  const isAdd = removing?.command.payload.kind === 'add', n = removing ? numberOf(newest.current.get(removing.id)!, removing.command) : 0;
  return (
    <Gutter style={s.notice}>
      <Notice kind="info" text={`Not saved, but kept on this phone: ${plural(count, 'set', 'sets')} from ${from}.`} announce />
      <PlainAction label="Check what saved" captureId="a-kept-open" chevron={null} onPress={() => setOpen(true)} />
      <Sheet visible={open} title={removing ? `Set ${n}` : 'Not saved'} onClose={close} testID="a-kept-sheet"
        actions={removing ? (
          <>
            <PrimaryAction label={isAdd ? TC.removePrimary : 'Leave change out'} captureId="a-kept-remove-confirm"
              onPress={() => { setRemoving(null); void leaveOut(removing.id, removing.command.key); }} />
            <PlainAction label={isAdd ? TC.removeCancel : 'Keep change'} chevron={null} placement="centered" onPress={() => setRemoving(null)} />
          </>
        ) : undefined}>
        {removing ? <Txt role="body">{isAdd ? TC.removeConfirm(n) : `Leave out your change to set ${n}? You can’t undo this.`}</Txt> : (
          <>
            {notice ? <Notice kind={notice.kind} text={notice.text} announce /> : null}
            {workouts.map(({ session, commands }) => (
              <View key={session.id} style={s.list}>
                <Txt role="bodyStrong">{`${session.planSnapshot.name} · ${sessionDate(session.startedAt)}`}</Txt>
                {commands.some((c) => c.payload.kind === 'add')
                  ? <Txt role="meta" tone="secondary">This workout is already finished, so new sets can’t be added to it.</Txt> : null}
                {commands.map((command) => {
                  const p = command.payload, saved = savedSet<SavedSet>(session, p), at = p.kind === 'add' ? p.set.occurrenceId : saved?.occurrenceId;
                  const occurrences = orderedOccurrences(session as WorkoutSession), index = occurrences.findIndex((o) => o.id === at);
                  const yours = p.kind === 'add' ? values(p.set) : p.kind === 'edit' ? values(p.changes) : TC.removed;
                  return (
                    <View key={command.key} testID={`a-kept-${command.key}`}>
                      <Txt role="body">{`${exercises[occurrences[index]?.exerciseId ?? '']?.name ?? `Movement ${index + 1}`}, set ${numberOf(session, command)}`}</Txt>
                      {yours ? <Txt role="meta" tone="secondary">{`Yours: ${yours}`}</Txt> : null}
                      {values(saved) ? <Txt role="meta" tone="secondary">{`${TC.saved}: ${values(saved)}`}</Txt> : null}
                      {p.kind !== 'add' && saved?.status !== 'voided'
                        ? <PlainAction label={TC.tryAgain} chevron={null} disabled={busy} onPress={() => void retry(session.id, command.key)} /> : null}
                      <PlainAction label={p.kind === 'add' ? TC.removePrimary : 'Leave change out'} chevron={null} tone="ink" disabled={busy}
                        onPress={() => { setNotice(null); setRemoving({ id: session.id, command }); }} />
                    </View>
                  );
                })}
              </View>
            ))}
          </>
        )}
      </Sheet>
    </Gutter>
  );
}

const s = StyleSheet.create({ notice: { paddingVertical: t.space.s12 }, list: { gap: t.space.s12 } });
