// Active-session state and the per-session set command queue (settings-training v2 contracts.md#training, DESIGN #remove-set).
//
// - Set writes go one at a time. Each request carries the current session revision, and every response advances it.
// - Each command owns one key. After an unknown result the SAME key and the SAME body (including the expected revision
//   it was first sent with) are resent, or the session is reloaded to reconcile. Nothing is shown as saved until the
//   server says so; removal is never optimistic.
// - Completion excludes set writes until its result settles. An active readback alone cannot disprove an unknown
//   completion; a refused resend with a newer revision does.
// - Unsettled commands are stored before they are sent, so a reopened workout resends them with the same key and body.
// - The server looks for a key's receipt before anything else, and revisions only go up. So a 409 for a changed
//   revision, also on a resend, means that key applied nothing and, once the readback shows a newer revision, never will.
//   An add is then sent again under a new key (the server fingerprints key + body) with the same set number. A number
//   holds one set for good, so whatever became of earlier requests, the set cannot be counted twice.
// - A number that holds a different set is the person's decision: both stay visible, and nothing is chosen for them.
// - A finished workout takes no more sets. What was not saved stays on this device and is named in a notice.
import { useEffect, useReducer, useRef } from 'react';
import { ApiError, commandKey } from '../../api/client';
import type { PerformedSet, WorkoutSession, SavedSet, SourcePerformedSet, SourceWorkoutSession, StoredWorkoutSession } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { SourceTrainingResources } from '../../api/sourceTrainingResources';
import {
  commandStateFrom, toServerError, freezeSetDraft, freezeSetChanges, freezeSavedSet, setValuesMatch, sourceExecution,
  nextSetNumber, orderedOccurrences,
  type CommandState, type PendingCommand, type ServerError, type LegacySetChanges, type LegacySetDraft,
  type SetChanges, type SetDraft, type SourceSetChanges, type SourceSetDraft,
} from './model';
import { TC, trainingErrorCopy } from './copy';
import type { PendingSetStore } from './pendingSets';
import { createSourceRest, type RestTiming } from './source-rest';

type AddPayload<D> = { kind: 'add'; set: D };
type EditPayload<C> = { kind: 'edit'; setId: string; changes: C };
type VoidPayload = { kind: 'void'; setId: string };

export type SetCommand<T extends SavedSet = PerformedSet, D extends SetDraft = LegacySetDraft, C extends SetChanges = LegacySetChanges> = PendingCommand<AddPayload<D> | EditPayload<C> | VoidPayload> & {
  /** Original session revision and, for edit/void, the detached set used for the first request. */
  sentRevision: number | null;
  sentSet: T | null;
  /** True after any unknown result: a later 409 may then mean the earlier attempt applied. */
  wasUnknown: boolean;
  /** The server answered a resend with a lasting rejection. Still unresolved here, but storing it would block every later visit. */
  refused?: boolean;
};

/** What a restart needs to resend a command unchanged. */
export type StoredSetCommand<T extends SavedSet = SavedSet, D extends SetDraft = SetDraft, C extends SetChanges = SetChanges> =
  Omit<SetCommand<T, D, C>, 'state' | 'refused'>;

export type WorkoutNotice = { kind: 'info' | 'warning' | 'error'; text: string; retryKey?: string } | null;

export type CompleteCommand = PendingCommand<{ expectedRevision: number }>;

const idle: CommandState = { status: 'idle' };
/** Repeating the same request cannot change these answers, unlike a rate limit or an outage. */
const LASTING_REJECTIONS = new Set([400, 404, 409, 410, 413, 422]);
/** Something changed after the request was made. The server applied nothing under its key. */
const CHANGED = new Set(['session_completed', 'stale_revision', 'set_voided', 'set_number_exists']);
const NEEDS_A_REP = 'A confirmed set needs at least 1 rep.';
/** The server never takes this set. Queued offline, it would hold up every set logged after it. */
const confirmsNoReps = (set: SetDraft | SetChanges): boolean => set.status === 'confirmed'
  && ('schema' in set ? set.performance.kind === 'repetitions' && set.performance.reps === 0 : set.reps === 0);

/** The queue can report twice before the person can act. What was already said stays, unless it was a question about a retry. */
const withEarlier = (earlier: WorkoutNotice, next: NonNullable<WorkoutNotice>): WorkoutNotice => (
  !earlier || earlier.kind === 'warning' || earlier.text === next.text ? next : { ...next, text: `${earlier.text} ${next.text}` });

type WorkoutOptions<S, R> = {
  resources: R; initial: S; onUnauthenticated: () => void;
  /** Confirmed completion of the original session only. */
  onCompleted: (session: S) => void;
  onChanged: () => void;
  /** Device copy of this account's unsettled commands for this workout; the first value is kept. Absent: memory only. */
  pending?: PendingSetStore | null;
};
type QueueSession<T extends SavedSet> = Omit<WorkoutSession, 'sets' | 'occurrences' | 'planSnapshot'> & {
  sets: T[]; occurrences: WorkoutSession['occurrences'] | SourceWorkoutSession['occurrences'];
  planSnapshot: WorkoutSession['planSnapshot'] | SourceWorkoutSession['planSnapshot'];
};
type WorkoutPort<S, T, D, C> = {
  workout(id: string): Promise<S>;
  addSet(session: S, set: D, key: string): Promise<{ set: T; sessionRevision: number }>;
  editSet(sessionId: string, current: T, changes: C, key: string): Promise<{ set: T; sessionRevision: number }>;
  voidSet(sessionId: string, current: T, key: string): Promise<{ set: T; sessionRevision: number }>;
  completeWorkout(session: S, key: string): Promise<S>;
};

export function useWorkout(options: WorkoutOptions<WorkoutSession, FormResources>) {
  return useWorkoutQueue<PerformedSet, WorkoutSession, LegacySetDraft, LegacySetChanges>(options, options.resources);
}

function requireSourceSession(value: StoredWorkoutSession, write = false): SourceWorkoutSession {
  if (!isSourceSession(value)) throw new ApiError(502, 'training_response_invalid', 'The source workout could not be verified.', write);
  return value;
}
function isSourceSession(value: StoredWorkoutSession): value is SourceWorkoutSession {
  return 'schema' in value.planSnapshot && value.planSnapshot.schema === 'form.source-prescription-plan/v1';
}

/** Same queue policy as legacy training; the additive facade is acquired from bound FormResources. */
export function useSourceWorkout(options: WorkoutOptions<SourceWorkoutSession, SourceTrainingResources> & {
  restTiming?: RestTiming; isCurrent?: () => boolean;
}) {
  const [, renderRest] = useReducer((n: number) => n + 1, 0);
  const rest = useRef<ReturnType<typeof createSourceRest> | null>(null);
  const owner = useRef({ resources: options.resources, sessionId: options.initial.id, expired: false });
  const alive = useRef(true);
  if (owner.current.resources !== options.resources || owner.current.sessionId !== options.initial.id) {
    owner.current.expired = true; rest.current?.dispose();
  }
  const latest = useRef(options); latest.current = options;
  const current = () => alive.current && !owner.current.expired && (latest.current.isCurrent?.() ?? true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; rest.current?.dispose(); }; }, []);
  const resources = options.resources;
  const port: WorkoutPort<SourceWorkoutSession, SourcePerformedSet, SourceSetDraft, SourceSetChanges> = {
    ...resources,
    workout: async id => requireSourceSession(await resources.workout(id)),
    completeWorkout: async (session, key) => requireSourceSession(await resources.completeWorkout(session, key), true),
  };
  const workout = useWorkoutQueue<SourcePerformedSet, SourceWorkoutSession, SourceSetDraft, SourceSetChanges>(
    { ...options, resources: port,
      onCompleted: session => { rest.current?.dispose(); if (current()) options.onCompleted(session); },
      onChanged: () => { if (current()) options.onChanged(); },
      onUnauthenticated: () => { if (current()) options.onUnauthenticated(); },
    }, resources);
  const latestWorkout = useRef(workout); latestWorkout.current = workout;
  const completionHold = useRef(false);
  completionHold.current = workout.complete?.state.status === 'pending' || workout.complete?.state.status === 'unknown';
  const canRest = () => current() && latestWorkout.current.session.status === 'active'
    && !completionHold.current;
  const timerCurrent = () => current() && latestWorkout.current.session.status === 'active';
  if (!rest.current) rest.current = createSourceRest(options.initial.occurrences, timerCurrent,
    () => { if (current()) renderRest(); }, options.restTiming);
  if (!timerCurrent()) rest.current.dispose();
  const timer = rest.current;
  return { ...workout, rest: timer.snapshot(), execution: sourceExecution(workout.session),
    logSet: (set: SourceSetDraft) => current() && workout.logSet(set),
    editSet: (set: SourcePerformedSet, changes: SourceSetChanges) => current() && workout.editSet(set, changes),
    voidSet: (set: SourcePerformedSet) => current() && workout.voidSet(set),
    retryCommand: (key: string) => { if (current()) workout.retryCommand(key); },
    reconcile: async () => { if (current()) await workout.reconcile(); },
    resetFinish: () => { if (current()) workout.resetFinish(); },
    dismissNotice: () => { if (current()) workout.dismissNotice(); },
    startRest: (occurrenceId: string) => canRest() ? timer.start(occurrenceId) : false,
    pauseRest: () => canRest() ? timer.pause() : false,
    resumeRest: () => canRest() ? timer.resume() : false,
    dismissRest: () => current() ? timer.dismiss() : false,
    finish: async () => { if (current()) { completionHold.current = true; timer.dismiss(); await workout.finish(); } },
  };
}

function useWorkoutQueue<T extends SavedSet, S extends QueueSession<T>, D extends SetDraft, C extends SetChanges>(
  { resources, initial, onUnauthenticated, onCompleted, onChanged, pending }: WorkoutOptions<S, WorkoutPort<S, T, D, C>>,
  resourceOwner: object,
) {
  const [, render] = useReducer((n: number) => n + 1, 0);
  // Latest callbacks; queued work started in an earlier render must report through the current ones.
  const cb = useRef({ onUnauthenticated, onCompleted, onChanged });
  cb.current = { onUnauthenticated, onCompleted, onChanged };
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const owner = useRef({ resources: resourceOwner, sessionId: initial.id, expired: false });
  if (owner.current.resources !== resourceOwner || owner.current.sessionId !== initial.id) owner.current.expired = true;
  const isCurrent = () => alive.current && !owner.current.expired;
  const session = useRef(initial);
  const commands = useRef<SetCommand<T, D, C>[]>([]);
  const complete = useRef<CompleteCommand | null>(null);
  const notice = useRef<WorkoutNotice>(null);
  const reloading = useRef<{ state: 'idle' | 'refreshing'; error: ServerError | null }>({ state: 'idle', error: null });
  const flight = useRef(false);
  const completionFlight = useRef(false);
  const store = useRef(pending ?? null);
  const restoring = useRef(!!store.current);

  const canWriteSets = () => isCurrent() && session.current.status === 'active' && !restoring.current && !completionFlight.current
    && complete.current?.state.status !== 'pending' && complete.current?.state.status !== 'unknown';

  const commit = () => { if (isCurrent()) render(); };
  const setSession = (next: S) => { session.current = next; commit(); };
  const setNotice = (next: WorkoutNotice) => { notice.current = next; commit(); };
  const report = (next: NonNullable<WorkoutNotice>) => setNotice(withEarlier(notice.current, next));
  /** A failed device write leaves the queue working from memory, as it does without a store. */
  const persist = async () => {
    await store.current?.save(commands.current.filter((c) => !c.refused).map((c) => {
      const p = c.payload;
      return {
        key: c.key, payload: p, sentRevision: c.sentRevision,
        // An unsent change keeps the set it was made against: another device's change still conflicts after a restart.
        sentSet: c.sentSet ?? (p.kind === 'add' ? null : session.current.sets.find((s) => s.id === p.setId) ?? null),
        // A request that was under way when the app closed has an unknown result.
        wasUnknown: c.wasUnknown || (c.state.status === 'pending' && c.sentRevision !== null),
      };
    })).catch(() => undefined);
  };
  const setCommands = (next: SetCommand<T, D, C>[]) => { commands.current = next; void persist(); commit(); };
  const update = (key: string, patch: Partial<SetCommand<T, D, C>>) =>
    setCommands(commands.current.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  /** Removes a command. The next change to the same set was made on top of it, so that one now replaces `result`. */
  const drop = (key: string, result: T | null = null) => {
    const left = commands.current.filter((c) => c.key !== key);
    const next = result && left.find((c) => c.payload.kind !== 'add' && c.payload.setId === result.id);
    setCommands(left.map((c) => (c === next ? { ...c, sentSet: freezeSavedSet(result as T) } : c)));
  };

  /** "movement 1, set 2", in the order the workout lists its movements. */
  const place = (set: { occurrenceId: string; setNumber: number }) =>
    `movement ${orderedOccurrences(session.current as WorkoutSession).findIndex((o) => o.id === set.occurrenceId) + 1}, set ${set.setNumber}`;
  const nextNumber = (occurrenceId: string) => nextSetNumber(session.current as WorkoutSession, occurrenceId,
    commands.current.flatMap((c) => (c.payload.kind === 'add' ? [c.payload.set] : [])));
  const savedSet = (from: S, p: SetCommand<T, D, C>['payload']): T | null => from.sets.find((s) => (p.kind === 'add'
    ? s.occurrenceId === p.set.occurrenceId && s.setNumber === p.set.setNumber : s.id === p.setId)) ?? null;

  const unknownNotice = (command: SetCommand<T, D, C>): NonNullable<WorkoutNotice> => {
    const p = command.payload, n = p.kind === 'add' ? p.set.setNumber : savedSet(session.current, p)?.setNumber ?? 0;
    return { kind: 'warning', text: p.kind === 'void' ? TC.removeUnknown(n) : TC.setUnknown(n), retryKey: command.key };
  };
  /** The set to decide on: its number holds a different one. An unconfirmed set goes first, unless the person asked for this one. */
  const clash = () => {
    const held = commands.current.filter((c) => c.state.status === 'conflict');
    return held.find((c) => c.key === notice.current?.retryKey) ?? (notice.current?.kind === 'warning' ? null : held[0] ?? null);
  };
  const clashNotice = (command: SetCommand<T, D, C>): NonNullable<WorkoutNotice> => {
    const set = (command.payload as AddPayload<D>).set, at = place(set);
    return { kind: 'warning', retryKey: command.key, text: `${at[0].toUpperCase()}${at.slice(1)} was logged differently on another device. `
      + `Yours isn’t saved. Try again to add it as set ${nextNumber(set.occurrenceId)}, or check what saved to leave yours out.` };
  };
  /** Back to whatever still needs an answer. */
  const showOpen = () => {
    const open = commands.current.find((c) => c.state.status === 'unknown');
    setNotice(open ? unknownNotice(open) : null);
  };

  const applySet = (set: T, sessionRevision: number) => {
    const current = session.current;
    const exists = current.sets.some((s) => s.id === set.id);
    setSession({
      ...current,
      revision: Math.max(current.revision, sessionRevision),
      // A replayed receipt can be older than the session already read; that session's version of the set stands.
      sets: !exists ? [...current.sets, set] : sessionRevision <= current.revision ? current.sets
        : current.sets.map((s) => (s.id === set.id ? set : s)),
    });
    cb.current.onChanged();
  };

  /** GET the session. Returns null (and records the error) when it cannot be read. */
  const reload = async (): Promise<S | null> => {
    const requestedId = session.current.id;
    reloading.current = { state: 'refreshing', error: null }; commit();
    try {
      const fresh = await resources.workout(requestedId);
      if (!isCurrent()) return null;
      if (fresh.id !== requestedId) throw new Error('The workout readback does not match the requested session.');
      reloading.current = { state: 'idle', error: null };
      const wasCompleted = session.current.status === 'completed';
      if (fresh.status === 'completed') {
        complete.current = null;
        setCommands(commands.current.filter((c) => !appliedIn(fresh, c)).map((c) => ({ ...c, refused: false })));
      }
      // A set saved while this read was under way is newer than what it read.
      const latest = fresh.status === 'active' && fresh.revision < session.current.revision ? session.current : fresh;
      setSession(latest);
      if (fresh.status === 'completed' && !wasCompleted) {
        const unsaved = commands.current.flatMap(({ payload: p }) => {
          const set = p.kind === 'add' ? p.set : savedSet(fresh, p);
          return set ? [`${p.kind === 'add' ? '' : 'the change to '}${place(set)}`] : [];
        });
        if (!unsaved.length) cb.current.onCompleted(fresh);
        else { // Completing closes this screen, and the notice with it. The person leaves when they have read it.
          report({ kind: 'info', text: `This workout is already finished. Not saved, but kept on this phone: ${unsaved.join('; ')}.` });
          cb.current.onChanged();
        }
      }
      return latest;
    } catch (error) {
      if (!isCurrent()) return null;
      const e = toServerError(error);
      if (e.status === 401) cb.current.onUnauthenticated();
      reloading.current = { state: 'idle', error: e }; commit();
      return null;
    }
  };

  /** Was this command's effect already applied on the server, judging by a freshly read session? */
  const appliedIn = (fresh: S, command: SetCommand<T, D, C>): boolean | null => {
    if (fresh.id !== owner.current.sessionId) return null;
    const p = command.payload;
    if (p.kind === 'add') {
      const found = savedSet(fresh, p);
      if (!found) return false;
      return setValuesMatch(found, p.set) && Number.isSafeInteger(found.revision) && found.revision >= 1
        && (command.sentRevision === null || fresh.revision > command.sentRevision);
    }
    const found = savedSet(fresh, p);
    if (!found) return null;
    if (command.sentSet && (found.occurrenceId !== command.sentSet.occurrenceId || found.setNumber !== command.sentSet.setNumber)) return false;
    if (p.kind === 'void') return found.status === 'voided' && !!command.sentSet
      && found.revision > command.sentSet.revision
      && setValuesMatch({ ...found, status: command.sentSet.status }, command.sentSet);
    return setValuesMatch(found, p.changes)
      && (!command.sentSet || found.revision > command.sentSet.revision);
  };

  const send = async (command: SetCommand<T, D, C>) => {
    const current = session.current;
    const p = command.payload;
    update(command.key, { state: { status: 'pending' } });
    try {
      if (p.kind === 'add') {
        const revision = command.sentRevision ?? current.revision;
        update(command.key, { sentRevision: revision });
        if (store.current) { await persist(); if (!isCurrent()) return; }
        const result = await resources.addSet({ ...current, revision }, p.set, command.key);
        if (!isCurrent()) return;
        drop(command.key);
        applySet(result.set, result.sessionRevision);
      } else {
        const base = command.sentSet ?? current.sets.find((s) => s.id === p.setId) ?? null;
        if (!base) { drop(command.key); setNotice({ kind: 'info', text: TC.removeConflict }); return; }
        const captured = freezeSavedSet(base);
        const revision = command.sentRevision ?? current.revision;
        update(command.key, { sentSet: captured, sentRevision: revision });
        if (store.current) { await persist(); if (!isCurrent()) return; }
        const result = p.kind === 'edit'
          ? await resources.editSet(current.id, captured, p.changes, command.key)
          : await resources.voidSet(current.id, captured, command.key);
        if (!isCurrent()) return;
        if ('schema' in captured && result.sessionRevision <= revision) throw new ApiError(502,
          'training_response_invalid', 'The source set revision could not be verified.', true);
        drop(command.key, result.set);
        applySet(result.set, result.sessionRevision);
      }
    } catch (error) {
      if (!isCurrent()) return;
      await settleError(commands.current.find(item => item.key === command.key) ?? command, toServerError(error));
    }
  };

  const settleError = async (command: SetCommand<T, D, C>, error: ServerError) => {
    const p = command.payload;
    // The sign-in ended, not the command: the device copy stays for this account's next visit.
    if (error.status === 401 || error.code === 'session_changed') store.current = null;
    if (error.status === 401) { drop(command.key); cb.current.onUnauthenticated(); return; }
    const changed = !error.effectUnknown && CHANGED.has(error.code);
    if (changed) {
      const fresh = await reload();
      if (!isCurrent() || fresh?.status === 'completed') return;
      const held = fresh && savedSet(fresh, p);
      if (fresh && command.wasUnknown && appliedIn(fresh, command)) {
        drop(command.key, p.kind === 'add' ? null : held); cb.current.onChanged(); return;
      }
      if (p.kind === 'add' && fresh) {
        if (held && setValuesMatch(held, p.set)) {
          drop(command.key); cb.current.onChanged(); report({ kind: 'info', text: TC.setExists }); return;
        }
        if (held || fresh.revision > (command.sentRevision ?? 0)) {
          setCommands(commands.current.map((c) => (c.key === command.key ? { ...c, key: commandKey(),
            state: held ? { status: 'conflict', error } : idle, sentRevision: null, sentSet: null, wasUnknown: false, refused: false } : c)));
          if (held) cb.current.onChanged();
          return;
        }
      }
      // Removed is final. Any other change needs exactly the revision it was made against.
      const passed = held && (held.status === 'voided' || (command.sentSet && held.revision > command.sentSet.revision));
      if (p.kind !== 'add' && (!command.wasUnknown || passed)) {
        // Later changes to this set were made on top of this one, not of the newer version.
        setCommands(commands.current.filter((c) => c.payload.kind === 'add' || c.payload.setId !== p.setId));
        report({ kind: 'info', text: error.code === 'stale_revision' ? TC.removeConflict : trainingErrorCopy(error, true) });
        return;
      }
    }
    if (changed || error.effectUnknown || command.wasUnknown) {
      // Without that readback, or after any other rejection of a resend, the first request is still open. So is the queue behind it.
      const open = { ...command, state: { status: 'unknown' as const, error: { ...error, effectUnknown: true } },
        wasUnknown: command.wasUnknown || error.effectUnknown, refused: !changed && !error.effectUnknown && LASTING_REJECTIONS.has(error.status) };
      update(command.key, open);
      report(unknownNotice(open));
      return;
    }
    drop(command.key, command.sentSet);
    report({ kind: 'error', text: trainingErrorCopy(error, true) });
  };

  /**
   * Sends the head of the queue while it is queued; an unresolved head blocks later commands. A set waiting for the
   * person's decision is not sent and blocks nothing: every other command has its own set.
   */
  const pump = async (): Promise<void> => {
    if (flight.current || !canWriteSets()) return;
    const head = commands.current.find((c) => c.state.status !== 'conflict');
    if (!head || head.state.status !== 'idle') return;
    flight.current = true;
    try { await send(head); } finally { flight.current = false; }
    void pump();
  };

  /** False when the queue cannot take the command; the caller then keeps what was entered. */
  const enqueue = (payload: SetCommand<T, D, C>['payload'], seen: T | null = null): boolean => {
    if (!canWriteSets()) return false;
    if ((payload.kind === 'add' && confirmsNoReps(payload.set)) || (payload.kind === 'edit' && confirmsNoReps(payload.changes))) {
      setNotice({ kind: 'error', text: NEEDS_A_REP });
      return false;
    }
    // A change belongs to the set the person saw, so another device's change made while it waits still conflicts.
    // Behind an earlier change to the same set it belongs to that change's result, which is not known yet.
    const follows = commands.current.some((c) => c.payload.kind !== 'add' && c.payload.setId === seen?.id);
    setCommands([...commands.current, { key: commandKey(), payload: Object.freeze(payload), state: idle, sentRevision: null,
      sentSet: seen && !follows ? freezeSavedSet(seen) : null, wasUnknown: false }]);
    setNotice(null);
    void pump();
    return true;
  };

  const logSet = (set: D) => enqueue({ kind: 'add', set: freezeSetDraft(set) });
  const editSet = (set: T, changes: C) => enqueue({ kind: 'edit', setId: set.id, changes: freezeSetChanges(changes) }, set);
  const voidSet = (set: T) => enqueue({ kind: 'void', setId: set.id }, set);

  /** Same key and same body for an unknown result; a set whose number is taken becomes a new command under the next one. */
  const retryCommand = (key: string) => {
    if (!canWriteSets()) return;
    const command = commands.current.find((c) => c.key === key);
    if (!command) return;
    if (command.state.status === 'conflict') {
      const p = command.payload;
      // The row's own Try again can come before its notice was read: that tap explains, the next one adds the set.
      if (p.kind !== 'add' || clash()?.key !== key) { setNotice(clashNotice(command)); return; }
      const added = { ...command, key: commandKey(), state: idle,
        payload: Object.freeze({ kind: 'add' as const, set: freezeSetDraft({ ...p.set, setNumber: nextNumber(p.set.occurrenceId) }) }) };
      setCommands([...commands.current.filter((c) => c !== command), added]);
      showOpen();
    } else {
      setNotice(null);
      if (command.state.status === 'unknown') update(key, { state: idle });
    }
    void pump();
  };

  /** Unknown commands that a fresh read shows as applied are settled. */
  const dropApplied = (fresh: S) => {
    for (const { key } of commands.current) {
      const command = commands.current.find((c) => c.key === key);
      if (command && (command.wasUnknown || command.state.status === 'unknown') && appliedIn(fresh, command)) {
        drop(key, command.payload.kind === 'add' ? null : savedSet(fresh, command.payload));
      }
    }
  };

  /**
   * Reload and clear unknown commands whose effect is now visible. Under the notice of a set whose number is taken this
   * is the choice to leave that set out, but not while the screen also offers it as a retry of a failed refresh.
   */
  const reconcile = async () => {
    if (!isCurrent() || restoring.current || flight.current || completionFlight.current || reloading.current.state === 'refreshing') return;
    const leftOut = reloading.current.error ? null : clash();
    const fresh = await reload();
    if (!fresh || fresh.status === 'completed') return;
    if (leftOut) drop(leftOut.key);
    dropApplied(fresh);
    if (leftOut || !commands.current.some((c) => c.state.status === 'unknown')) showOpen();
    cb.current.onChanged();
    void pump();
  };

  /* ---------------- finish ---------------- */

  const finish = async () => {
    if (!isCurrent() || session.current.status !== 'active' || completionFlight.current || flight.current
      || reloading.current.state === 'refreshing') return;
    if (restoring.current || commands.current.length) return; // sets must settle first; the sheet explains this
    const current = session.current;
    const command = complete.current?.state.status === 'unknown' ? complete.current
      : { key: commandKey(), payload: { expectedRevision: current.revision }, state: idle };
    completionFlight.current = true;
    complete.current = { ...command, state: { status: 'pending' } }; commit();
    try {
      const done = await resources.completeWorkout({ ...current, revision: command.payload.expectedRevision }, command.key);
      if (!isCurrent()) return;
      complete.current = null;
      setSession(done);
      cb.current.onChanged();
      cb.current.onCompleted(done);
    } catch (error) {
      if (!isCurrent()) return;
      const e = toServerError(error);
      if (e.status === 401) { complete.current = null; cb.current.onUnauthenticated(); return; }
      if (e.effectUnknown) { complete.current = { ...command, state: { status: 'unknown', error: e } }; commit(); return; }
      if (e.code === 'session_completed' || e.code === 'stale_revision') {
        const fresh = await reload();
        if (!isCurrent() || fresh?.status === 'completed') return;
        if (command.state.status === 'unknown' && e.code === 'stale_revision' && fresh && fresh.revision > command.payload.expectedRevision) {
          // Finishing needs exactly the revision it was sent with. That one has passed, so no earlier request can finish it either.
          complete.current = { ...command, state: commandStateFrom(e) };
          setNotice({ kind: 'info', text: trainingErrorCopy(e, true) });
          return;
        }
      }
      if (command.state.status === 'unknown' || e.code === 'session_completed') {
        // A later rejection cannot settle an earlier unknown effect without a completed readback.
        complete.current = { ...command, state: { status: 'unknown', error: { ...e, effectUnknown: true } } };
        commit(); return;
      }
      complete.current = { ...command, state: commandStateFrom(e) };
      commit();
    } finally {
      completionFlight.current = false;
    }
  };

  /** Clears a terminal finish error so the next confirm builds a fresh command from the current revision. */
  const resetFinish = () => {
    if (complete.current && complete.current.state.status !== 'unknown' && complete.current.state.status !== 'pending') {
      complete.current = null; commit();
    }
  };

  /* ---------------- reopen ---------------- */

  /** Commands left by an earlier visit go first, with their original keys and bodies. */
  useEffect(() => {
    if (!store.current) return;
    void (store.current.load() as Promise<StoredSetCommand<T, D, C>[]>).then((saved) => {
      if (!isCurrent() || !restoring.current || !saved.length) return;
      // The session was just read, so a command it already shows as applied is settled, exactly as in `reconcile`.
      commands.current = saved.map((c) => ({ ...c, state: idle }));
      dropApplied(session.current);
      commit();
    }, () => { store.current = null; }) // unreadable now, so it is not overwritten either
      .then(() => { restoring.current = false; commit(); void pump(); });
  }, []);

  const undecided = clash();
  return {
    session: session.current,
    // On a finished workout they are only kept, and must not hold the person on the screen.
    commands: session.current.status === 'completed' ? [] : commands.current,
    complete: complete.current,
    notice: undecided ? withEarlier(notice.current, clashNotice(undecided)) : notice.current,
    refresh: reloading.current,
    logSet, editSet, voidSet, retryCommand, reconcile, finish, resetFinish,
    dismissNotice: () => setNotice(null),
  };
}
