// Active-session state and the per-session queue of what the server still has to be told (settings-training v2
// contracts.md#training, DESIGN #remove-set). Each rule below removes a way to lose, double or wrongly change a set.
//
// - One key for each set, for life. The server gives a key's receipt before it checks anything else and refuses the key
//   with other contents, so a set is saved once, whatever number, form or server version a retry uses. That includes a
//   request that arrives late. The server picks the number; until then the phone shows the one it will most likely get.
// - Stored first, then sent, one at a time. A new set can wait in memory when storage fails. The person is told
//   to keep the app open, and no request leaves until the phone has stored that it may be sent.
// - No answer settles nothing: the same request goes again until the server answers it. A read can show that a new set was
//   saved, by its ID. Equal values never do.
// - A change belongs to the exact version the person saw. If the set has changed since, they see what is saved now and are
//   asked again. One change to a set at a time, so nothing ever depends on an answer that is still missing.
// - A stored entry is sent only if it is complete and fits the workout. Otherwise it is set aside and mentioned.
// - Sessions are merged set by set (`mergeSession`), so a late read cannot take anything back.
// - A finished workout takes a new set only after the person chooses it. Until the server has answered, neither Add nor
//   Discard is offered, because the request may still arrive.
// - What the server refuses stays too, with its key and the reason, also after a restart. It is not sent again by itself and holds
//   up nothing, until the person asks again or discards it (`keptSets.tsx`).
// - Only a new set the phone could not store and that cannot arrive can be left behind (`leaving.tsx`). When the phone
//   still holds a replayable request for a refused set, Back waits for the refusal to be stored.
import { useEffect, useReducer, useRef } from 'react';
import { ApiError, commandKey } from '../../api/client';
import type { PerformedSet, WorkoutSession, SavedSet, SetCreateOptions, SourcePerformedSet, SourceWorkoutSession, StoredWorkoutSession } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { SourceTrainingResources } from '../../api/sourceTrainingResources';
import {
  commandStateFrom, toServerError, freezeSetDraft, freezeSetChanges, freezeSavedSet, hasUnresolvedSetTiming, markUnresolvedSetTiming,
  mergeSession, nextSetNumber, orderedOccurrences, readSetTiming,
  setValuesMatch, sourceExecution, type CommandState, type PendingCommand, type ServerError, type LegacySetChanges, type LegacySetDraft,
  type SetChanges, type SetDraft, type SourceSetChanges, type SourceSetDraft,
} from './model';
import { TC, trainingErrorCopy } from './copy';
import type { PendingEntry, PendingFinish, PendingRecord, PendingSetStore, Refusal } from './pendingSets';
import { createSourceRest, type RestTiming } from './source-rest';

type AddPayload<D> = { kind: 'add'; set: D };
type EditPayload<C> = { kind: 'edit'; setId: string; changes: C };
type VoidPayload = { kind: 'void'; setId: string };

/** An entry as the screen shows it. The number of a new set is the server's to give; this is the one it will most likely get. */
export type SetCommand<D extends SetDraft = LegacySetDraft, C extends SetChanges = LegacySetChanges> = PendingCommand<AddPayload<D> | EditPayload<C> | VoidPayload>;

export type WorkoutNotice = { kind: 'info' | 'warning' | 'error'; text: string; retryKey?: string } | null;

export type CompleteCommand = PendingCommand<{ expectedRevision: number }>;
/** Of the unstored sets, `asked` were sent without an answer. An unstored refusal can leave a replayable request on disk. */
export type LeaveHold = { why: 'unstored'; sets: number; asked: number } | { why: 'finish'; stored: boolean }
  | { why: 'storingRefusal' } | { why: 'refused'; sets: number; changes: number; finished: boolean };

const idle: CommandState = { status: 'idle' };
const LOST: ServerError = { status: 0, code: 'network_unavailable', message: '', effectUnknown: true };
/** A refusal of this attempt. Validation may run before the server looks up an earlier attempt. */
const isRejected = (e: ServerError) => [400, 404, 410, 413, 422].includes(e.status) && e.code !== 'request_failed';
const NOT_STORED = 'This phone couldn’t store that, so nothing changed.';
const KEEP_OPEN = 'This phone can’t store what isn’t saved yet. Keep the app open until it is.';
// This temporary refusal makes the store write v3, so older apps set the queue aside if removal is interrupted.
const LEAVE_PENDING: Refusal = { status: 409, code: 'leave_pending', message: 'This set wasn’t sent. Try again to save it or discard it.' };
export const UNREADABLE = 'This phone can’t read something it kept for this workout.';
const LOCKED = 'This phone can’t read what it kept for this workout yet. Try again before you change a set or finish.';
const NEEDS_A_REP = 'A confirmed set needs at least 1 rep.';
/** The server never takes this set. Queued offline, it would hold up every set logged after it. */
const confirmsNoReps = (set: SetDraft | SetChanges): boolean => set.status === 'confirmed'
  && ('schema' in set ? set.performance.kind === 'repetitions' && set.performance.reps === 0 : set.reps === 0);

type WorkoutOptions<S, R> = {
  resources: R; initial: S; onUnauthenticated: () => void;
  /** The workout as the rest of the app has read it since, when another phone may have changed or finished it. */
  known?: S;
  /** Confirmed completion of the original session only. `elsewhere`: this phone sent no finish that could have done it.
   *  `said`: what happened last, which nobody can read here any more once the workout closes. */
  onCompleted: (session: S, elsewhere: boolean, said: WorkoutNotice) => void;
  /** With the workout as it is known now, however the reads that follow turn out. */
  onChanged: (session: S) => void;
  /** Where this phone keeps what this workout still has to send; the first value is kept. Absent: memory only. */
  pending?: PendingSetStore | null;
  /** Whether the account is still signed in. Once it is not, nothing more is sent, and what is stored stays as it is. */
  isCurrent?: () => boolean;
  /** Whether the person is looking at this workout, so that what is said here is read. Absent: they are. */
  isWatched?: () => boolean;
};
type QueueSession<T extends SavedSet> = Omit<WorkoutSession, 'sets' | 'occurrences' | 'planSnapshot'> & {
  sets: T[]; occurrences: WorkoutSession['occurrences'] | SourceWorkoutSession['occurrences'];
  planSnapshot: WorkoutSession['planSnapshot'] | SourceWorkoutSession['planSnapshot'];
};
type WorkoutPort<S, T, D, C> = {
  workout(id: string): Promise<S>;
  addSet(session: S, set: D, key: string, next: boolean, options?: SetCreateOptions): Promise<{ set: T; sessionRevision: number }>;
  editSet(sessionId: string, current: T, changes: C, key: string): Promise<{ set: T; sessionRevision: number }>;
  voidSet(sessionId: string, current: T, key: string): Promise<{ set: T; sessionRevision: number }>;
  completeWorkout(session: S, key: string): Promise<S>;
};

export function useWorkout(options: WorkoutOptions<WorkoutSession, FormResources>) {
  return useWorkoutQueue<PerformedSet, WorkoutSession, LegacySetDraft, LegacySetChanges>(options, options.resources, async id => {
    const source = await options.resources.sourceTraining();
    const match = (await source.history()).items.find(item => item.id === id);
    return match && !isSourceSession(match) ? match : undefined;
  });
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
  restTiming?: RestTiming;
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
      onCompleted: (session, elsewhere, said) => { rest.current?.dispose(); if (current()) options.onCompleted(session, elsewhere, said); },
      onChanged: session => { if (current()) options.onChanged(session); },
      onUnauthenticated: () => { if (current()) options.onUnauthenticated(); },
    }, resources, async id => {
      const match = (await resources.history()).items.find(item => item.id === id);
      return match && isSourceSession(match) ? match : undefined;
    });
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
    addToWorkout: (key: string) => { if (current()) workout.addToWorkout(key); },
    discard: async (key: string | null) => { if (current()) await workout.discard(key); },
    redo: async (key: string, set: SourcePerformedSet) => { if (current()) await workout.redo(key, set); },
    reconcile: async () => { if (current()) await workout.reconcile(); },
    resetFinish: () => { if (current()) workout.resetFinish(); },
    dismissNotice: () => { if (current()) workout.dismissNotice(); },
    startRest: (occurrenceId: string) => canRest() ? timer.start(occurrenceId) : false,
    pauseRest: () => canRest() ? timer.pause() : false,
    resumeRest: () => canRest() ? timer.resume() : false,
    dismissRest: () => current() ? timer.dismiss() : false,
    finish: async () => { if (current()) { completionHold.current = true; timer.dismiss(); await workout.finish(); } },
    finishFromReturn: (revision: number) => {
      if (!current() || !workout.finishFromReturn(revision)) return false;
      completionHold.current = true; timer.dismiss(); return true;
    },
    askAgain: async () => { if (current()) await workout.askAgain(); },
    storeAgain: () => { if (current()) workout.storeAgain(); },
    leaveBehind: async () => current() && await workout.leaveBehind(),
    beginLeave: () => current() ? workout.beginLeave() : null,
    endLeave: () => { if (current()) workout.endLeave(); },
  };
}

function useWorkoutQueue<T extends SavedSet, S extends QueueSession<T>, D extends SetDraft, C extends SetChanges>(
  { resources, initial, known, onUnauthenticated, onCompleted, onChanged, pending, isCurrent: signedIn, isWatched }: WorkoutOptions<S, WorkoutPort<S, T, D, C>>,
  resourceOwner: object,
  historySession: (id: string) => Promise<S | undefined>,
) {
  const [, render] = useReducer((n: number) => n + 1, 0);
  // Latest callbacks; queued work started in an earlier render must report through the current ones.
  const cb = useRef({ onUnauthenticated, onCompleted, onChanged, signedIn, isWatched });
  cb.current = { onUnauthenticated, onCompleted, onChanged, signedIn, isWatched };
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const owner = useRef({ resources: resourceOwner, sessionId: initial.id, expired: false });
  if (owner.current.resources !== resourceOwner || owner.current.sessionId !== initial.id) owner.current.expired = true;
  const isCurrent = () => alive.current && !owner.current.expired && (cb.current.signedIn?.() ?? true);
  type Entry = PendingEntry<T, D, C>;
  const session = useRef(initial);
  const journal = useRef<PendingRecord<Entry>>({ entries: [], finish: null, unreadable: [] });
  /** How each entry stands: idle, pending, unknown (no answer yet), or conflict (refused for good, and kept). */
  const states = useRef(new Map<string, CommandState>());
  /** An earlier attempt may still arrive. A read that doesn't show it yet cannot rule that out. */
  const unanswered = useRef(new Set<string>());
  const complete = useRef<CompleteCommand | null>(null);
  /** What happened last, and the one on the screen: a tap clears what the person could read, nothing newer. */
  const message = useRef<WorkoutNotice>(null), drawn = useRef<WorkoutNotice>(null);
  const reading = useRef<{ state: 'idle' | 'refreshing'; error: ServerError | null }>({ state: 'idle', error: null });
  const reads = useRef(0), checking = useRef(false), working = useRef(false), ended = useRef(initial.status === 'completed');
  /** A receipt can prove a higher revision before we have read the whole workout at that revision. */
  const receiptRevision = useRef(initial.revision);
  /** A finish from this phone was on its way when the workout turned out to be finished. */
  const finishedHere = useRef(false);
  /** Older servers accept the original next-set request, or only numbered sets. Every form uses the same key. */
  const older = useRef<'next' | 'numbered' | null>(null);
  const store = useRef(pending ?? null);
  const loaded = useRef<'loading' | 'ready' | 'failed'>(store.current ? 'loading' : 'ready');
  const loading = useRef(false);
  /** Keep the entire last successful snapshot: the same entry can be stored with or without a refusal. */
  const device = useRef<PendingRecord<Entry>>(journal.current);
  const writing = useRef<Promise<void> | null>(null), full = useRef(false);
  const leaveSelection = useRef<readonly Entry[]>([]);

  const commit = () => { if (isCurrent()) render(); };
  const watched = () => cb.current.isWatched?.() ?? true;
  const seen = () => { if (message.current === drawn.current) message.current = null; };
  const say = (next: WorkoutNotice) => { message.current = next; commit(); };
  const stateOf = (entry: Entry) => states.current.get(entry.key) ?? idle;
  const mark = (entry: Entry, state: CommandState) => { states.current.set(entry.key, state); commit(); };
  const isRefused = (entry: Entry) => stateOf(entry).status === 'conflict';
  const entryOf = (key: string) => journal.current.entries.find((e) => e.key === key);
  const has = (entry: Entry) => journal.current.entries.includes(entry);
  const setOf = (id: string) => session.current.sets.find((s) => s.id === id);
  const numbered = (entry: Extract<Entry, { kind: 'add' }>, setNumber: number) => ({ ...entry.set, setNumber } as unknown as D);
  const nextNumber = (occurrenceId: string) => nextSetNumber(session.current as unknown as WorkoutSession, occurrenceId, []);
  const numberOf = (entry: Entry): number => entry.kind !== 'add' ? entry.base.setNumber : nextNumber(entry.set.occurrenceId)
    + journal.current.entries.filter((e) => e.kind === 'add' && e.set.occurrenceId === entry.set.occurrenceId
      && (session.current.status === 'completed' || isRefused(e) === isRefused(entry))).indexOf(entry); // a refused set takes no number from the next
  const movementOf = (entry: Entry): number => orderedOccurrences(session.current as unknown as WorkoutSession)
    .findIndex((o) => o.id === (entry.kind === 'add' ? entry.set.occurrenceId : entry.base.occurrenceId)) + 1;
  /** What a message calls the set: its number and, if there are several movements, which of them. */
  const nameOf = (entry: Entry): [number, number?] => (session.current.occurrences.length > 1 ? [numberOf(entry), movementOf(entry)] : [numberOf(entry)]);
  const finishing = () => complete.current?.state.status === 'pending' || complete.current?.state.status === 'unknown';

  /* ---------------- the device copy ---------------- */

  // Presence is enough for rollback, but a request without its refusal would be sent again on restart.
  const onDevice = (entry: Entry) => device.current.entries.some(e => e.key === entry.key);
  const reviewReason = (entry: Entry): Refusal | undefined => {
    const state = stateOf(entry);
    if (state.status !== 'conflict') return leaveSelection.current.includes(entry) ? LEAVE_PENDING : undefined;
    const { status, code, message } = state.error;
    return { status, code, message: message.slice(0, 200) };
  };
  const isStored = (item: Entry | PendingFinish) => {
    if (!store.current) return true;
    if (!('kind' in item)) return device.current.finish === item;
    if (!onDevice(item)) return false;
    const expected = reviewReason(item), saved = device.current.refused?.[item.key];
    return expected ? saved?.status === expected.status && saved.code === expected.code && saved.message === expected.message : !saved;
  };
  const storingRefusal = (entry: Entry) => isRefused(entry) && onDevice(entry) && !isStored(entry);
  // A failed dispatch marker write can leave a safe, unsent copy. Only the exact, released entry may go out.
  const storedExactly = (entry: Entry) => !store.current || (device.current.entries.includes(entry) && !device.current.refused?.[entry.key]);
  /** Every change is written at once, in order. What the last write could not store is taken back, except new sets. */
  const change = (next: Partial<PendingRecord<Entry>>) => {
    const record = journal.current = { ...journal.current, ...next };
    commit();
    if (!store.current) return;
    if (loaded.current !== 'ready') { full.current = true; return; }
    const refused: Record<string, Refusal> = {};
    for (const entry of record.entries) {
      const reason = reviewReason(entry);
      if (reason) refused[entry.key] = reason;
    }
    const snapshot = { ...record, refused };
    const done: Promise<void> = store.current.save(snapshot as unknown as PendingRecord).then(() => {
      device.current = snapshot;
      if (writing.current === done) full.current = false;
    }, () => {
      if (writing.current !== done) return;
      full.current = true;
      const { entries, finish } = journal.current, kept = entries.filter((e) => e.kind === 'add' || onDevice(e));
      const unfinished = finish && !isStored(finish);
      if (kept.length === entries.length && !unfinished) return;
      journal.current = { ...journal.current, entries: kept, finish: unfinished ? null : finish };
      if (unfinished) complete.current = null;
      message.current = { kind: 'error', text: NOT_STORED };
    }).then(() => {
      if (writing.current === done) writing.current = null;
      commit();
    });
    writing.current = done;
  };
  /** Waits for the last write, including one that starts meanwhile. */
  const written = async () => { while (writing.current) await writing.current; };
  const storagePending = () => !!writing.current || full.current;
  const retryStorage = () => {
    if (!isCurrent() || !full.current || writing.current || loaded.current !== 'ready') return;
    if (leaveSelection.current.length && !journal.current.entries.some(storingRefusal)) return;
    change({});
    void work();
  };
  const settle = (...done: Entry[]) => {
    if (done.some(has)) change({ entries: journal.current.entries.filter((e) => !done.includes(e)) });
  };

  /* ---------------- what the server says ---------------- */

  // Older servers validate before looking for a receipt. Never downgrade an explicit addition.
  const tryOlder = (entry: Entry, error: ServerError) => {
    if (entry.kind !== 'add' || entry.allowCompleted || error.code !== 'invalid_request' || older.current === 'numbered') return false;
    older.current = !older.current && entry.performedAt ? 'next' : 'numbered';
    mark(entry, idle);
    return true;
  };
  const absorb = (fresh: S) => {
    session.current = mergeSession(session.current, fresh);
    if (session.current.status === 'completed') { finishedHere.current ||= finishing(); complete.current = null; if (journal.current.finish) change({ finish: null }); }
    settle(...journal.current.entries.filter((e) => e.kind === 'add' && setOf(e.key))); // saved: the key is also the set's ID
    // Only automatic additions are ruled out by completion. A format error still needs the older receipt check.
    if (session.current.status === 'completed') for (const entry of journal.current.entries) {
      if (entry.kind !== 'add' || entry.allowCompleted || isRefused(entry)) continue;
      const state = stateOf(entry);
      if (state.status === 'unknown' && state.error.status === 422) {
        if (!tryOlder(entry, state.error)) keepRefused(entry, state.error);
      } else if (entry.dispatched === false && !isStored(entry)) {
        keepRefused(entry, { status: 409, code: 'session_completed', message: '', effectUnknown: false });
      }
    }
    commit();
  };
  /** Closes a finished workout once nothing is left to say about it, which the phone knows after reading what it kept. */
  const conclude = () => {
    if (!isCurrent() || ended.current || loaded.current === 'loading' || session.current.status !== 'completed') return;
    // What was refused before the person finished here does not keep the page open: it is stored, and `KeptSets` shows it.
    const settled = (e: Entry) => { const state = stateOf(e); return state.status === 'conflict' && state.error.code !== 'session_completed' && isStored(e); };
    if (!journal.current.entries.every((e) => finishedHere.current && settled(e))) return;
    ended.current = true;
    cb.current.onCompleted(session.current, !finishedHere.current, message.current);
  };
  /** GET the session. Returns null (and records the error) when it cannot be read. */
  const reload = async (forVisit?: () => boolean): Promise<S | null> => {
    const { sessionId } = owner.current, read = ++reads.current;
    reading.current = { state: 'refreshing', error: null }; commit();
    let fresh: S | null = null, error: ServerError | null = null;
    try {
      fresh = await resources.workout(sessionId);
      if (fresh.id !== sessionId) { fresh = null; throw new Error('The workout readback does not match the requested session.'); }
    } catch (reason) { error = toServerError(reason); }
    if (!isCurrent()) return null;
    const latest = read === reads.current;
    const requiredRevision = Math.max(session.current.revision, receiptRevision.current);
    const stale = fresh && (!Number.isSafeInteger(fresh.revision) || fresh.revision < requiredRevision);
    if (forVisit && (!latest || !forVisit() || stale)) {
      if (latest) reading.current = { state: 'idle', error: null };
      commit(); return null;
    }
    if (latest) reading.current = { state: 'idle', error };
    if (error?.status === 401) cb.current.onUnauthenticated();
    if (!fresh) { commit(); return null; }
    absorb(readSetTiming(fresh, 'workout'));
    return session.current;
  };

  /* ---------------- sending ---------------- */

  const unknown = (entry: Entry, error: ServerError) => {
    unanswered.current.add(entry.key);
    mark(entry, { status: 'unknown', error: { ...error, effectUnknown: true } });
  };
  const unreadableNotice = (): WorkoutNotice =>
    ({ kind: 'info', text: session.current.status === 'active' ? `${UNREADABLE} Check your sets before you finish.` : UNREADABLE });
  /** Never sent again, but kept as it is and mentioned. */
  const setAside = (entry: Entry) => {
    change({ entries: journal.current.entries.filter((e) => e !== entry), unreadable: [...journal.current.unreadable, entry] });
    say(unreadableNotice());
  };
  /** The server does not take it. It stays as it is until the person decides, and the others go on without it. */
  const keepRefused = (entry: Entry, error: ServerError) => {
    unanswered.current.delete(entry.key);
    mark(entry, { status: 'conflict', error: { ...error, effectUnknown: false } });
    change({});
  };
  /** The workout has that set, and at the version the person saw it is exactly what they saw. */
  const fits = ({ base }: Exclude<Entry, { kind: 'add' }>) => {
    const now = setOf(base.id);
    return !!now && now.occurrenceId === base.occurrenceId && now.setNumber === base.setNumber
      && (now.revision > base.revision || (now.revision === base.revision && setValuesMatch(now, base)));
  };

  const addSet = async (current: S, entry: Extract<Entry, { kind: 'add' }>, setNumber: number) => {
    const { performedAt, allowCompleted } = entry;
    const options: SetCreateOptions | undefined = performedAt && (!older.current || allowCompleted)
      ? { version: 2, performedAt, clientNow: new Date().toISOString(), ...(allowCompleted ? { allowCompleted } : {}) }
      : allowCompleted ? { version: 2, allowCompleted } : undefined;
    const result = await resources.addSet(current, numbered(entry, setNumber), entry.key, allowCompleted || older.current !== 'numbered', options);
    if (options?.performedAt) markUnresolvedSetTiming(result.set);
    return result;
  };
  const send = async (entry: Entry) => {
    const { current } = session;
    mark(entry, { status: 'pending' });
    if (entry.kind !== 'add' && !fits(entry)) {
      const fresh = await reload();
      if (!isCurrent()) return;
      if (!fresh) { unknown(entry, reading.current.error ?? LOST); return; }
      if (!fits(entry)) { setAside(entry); return; }
    }
    const setNumber = entry.kind === 'add' ? Math.min(100, nextNumber(entry.set.occurrenceId)) : entry.base.setNumber;
    try {
      const result = entry.kind === 'add' ? await addSet(current, entry, setNumber)
        : entry.kind === 'edit' ? await resources.editSet(current.id, entry.base, entry.changes, entry.key)
          : await resources.voidSet(current.id, entry.base, entry.key);
      if (!isCurrent()) return;
      settle(entry);
      // The answer is about one set. If the workout moved further than that, something else changed too: until it is read,
      // the phone keeps the revision it has seen in full, so the server refuses a finish for a workout nobody saw.
      const { revision } = session.current, more = result.sessionRevision > revision + 1;
      receiptRevision.current = Math.max(receiptRevision.current, result.sessionRevision);
      const changed = { ...session.current, revision: more ? revision : result.sessionRevision, sets: [result.set] };
      delete changed.durationMinutes; // A set receipt has no duration for the new set list.
      absorb(changed);
      if (more) void reload().then(conclude);
      cb.current.onChanged(session.current);
    } catch (reason) {
      if (isCurrent() && has(entry)) await answered(entry, toServerError(reason), { setNumber, revision: current.revision });
    }
  };

  /** The answer was not a receipt. Whatever does not prove that nothing was saved leaves the entry unanswered. */
  const answered = async (entry: Entry, error: ServerError, sent: { setNumber: number; revision: number }) => {
    const { code } = error;
    if (error.status === 401) cb.current.onUnauthenticated();
    if (error.effectUnknown || error.status === 401) { unknown(entry, error); return; }
    if (tryOlder(entry, error)) return;
    if (entry.kind === 'add' && !entry.allowCompleted && error.status === 422 && session.current.status === 'completed') {
      // absorb has already settled every addition present in the completed workout.
      keepRefused(entry, error); return;
    }
    const full100 = code === 'set_limit_reached' || (code === 'set_number_exists' && sent.setNumber === 100);
    if (full100 || isRejected(error)) {
      // A full movement cannot accept a late set (removed sets retain their number). Otherwise a rejection only answers this retry.
      if (!full100 && unanswered.current.has(entry.key)) { unknown(entry, error); return; }
      older.current = null; // all forms were refused, so that says nothing about the server
      const reason = full100 ? { ...error, code: 'set_limit_reached' } : error;
      keepRefused(entry, reason);
      say({ kind: 'error', text: trainingErrorCopy(reason, true) });
      return;
    }
    if (error.status !== 409) { unknown(entry, error); return; }
    // A set of another kind of workout: no retry can save it.
    if (code === 'set_format_mismatch' || code === 'set_performance_kind_mismatch') { setAside(entry); return; }

    // The rest is about the workout as it is now.
    const fresh = await reload();
    if (!isCurrent()) return;
    if (!has(entry)) { cb.current.onChanged(session.current); return; } // the read showed the set
    if (!fresh) { unknown(entry, error); return; }
    if (code === 'session_completed' && fresh.status === 'completed') { keepRefused(entry, error); return; }
    if (entry.kind === 'add') {
      if (code === 'idempotency_mismatch') { settle(entry); cb.current.onChanged(session.current); return; } // an earlier form of it was saved
      // Only the numbered form is refused for these. It goes again as soon as the workout shows why.
      const moved = fresh.revision > sent.revision || nextNumber(entry.set.occurrenceId) !== sent.setNumber;
      if ((code === 'stale_revision' || code === 'set_number_exists') && moved) { mark(entry, idle); return; }
    } else if (code === 'stale_revision' || code === 'set_voided') {
      const now = setOf(entry.base.id);
      if (now && now.revision > entry.base.revision) {
        if (now.status === 'voided' && entry.kind === 'void') { settle(entry); cb.current.onChanged(session.current); return; }
        // A finished workout has nowhere to make the change again, and out of sight nobody reads why it was not made. So it is kept.
        if (fresh.status === 'completed' || !watched()) { keepRefused(entry, error); return; }
        settle(entry);
        // Several can be refused at once, so this one is said beside what the person has not reacted to yet.
        const text = (now.status === 'voided' ? TC.setRemoved : TC.setChanged)(...nameOf(entry)), { current } = message;
        say(current ? { ...current, text: `${current.text} ${text}` } : { kind: 'info', text });
        cb.current.onChanged(session.current);
        return;
      }
    }
    unknown(entry, error);
  };

  /** Sends what waits, in order. An entry without an answer holds up those behind it. */
  const work = async (): Promise<void> => {
    if (working.current) return;
    working.current = true;
    const next = () => (isCurrent() && loaded.current === 'ready' && !leaveSelection.current.length && !finishing()
      ? journal.current.entries.find((e) => !isRefused(e)) : undefined);
    for (let entry = next(); entry && stateOf(entry).status === 'idle'; entry = next()) {
      if (!storedExactly(entry)) {
        await written();
        if (next() !== entry) continue; // taken back, or no longer first
        if (!storedExactly(entry)) break; // storage recovery resumes the queue
      }
      if (store.current && entry.dispatched === false) {
        // Write ahead of the first request. A restart in the gap must assume the request could have arrived.
        const dispatched = Object.freeze({ ...entry, dispatched: true });
        change({ entries: journal.current.entries.map(e => e === entry ? dispatched : e) });
        continue;
      }
      await send(entry);
    }
    working.current = false;
    conclude();
  };

  /* ---------------- what the person does ---------------- */

  const canWrite = () => isCurrent() && session.current.status === 'active' && loaded.current !== 'loading' && !finishing();
  const enqueue = (entry: Entry): boolean => {
    seen();
    change({ entries: [...journal.current.entries, Object.freeze({ ...entry, dispatched: false })] });
    void work();
    return true;
  };
  const refuse = (text: string) => { say({ kind: 'error', text }); return false; };

  /** These return false when the queue cannot take the command; the caller then keeps what was entered. */
  const logSet = (draft: D): boolean => {
    const { setNumber: _, ...set } = freezeSetDraft(draft);
    if (!canWrite()) return false;
    void restore();
    if (confirmsNoReps(draft)) return refuse(NEEDS_A_REP);
    if (nextNumber(set.occurrenceId) + journal.current.entries.filter((e) => e.kind === 'add' && e.set.occurrenceId === set.occurrenceId && !isRefused(e)).length > 100) return refuse(TC.setLimit);
    return enqueue({ key: commandKey(), kind: 'add', performedAt: new Date().toISOString(), set: Object.freeze(set) } as unknown as Entry);
  };
  /** What the phone holds may already change this set or finish the workout, so it must be read first. */
  const canChange = (set: T): boolean => {
    if (!canWrite()) return false;
    if (loaded.current === 'failed') { void restore(); return false; }
    return set.status !== 'voided' && !journal.current.entries.some((e) => e.kind !== 'add' && e.base.id === set.id && !isRefused(e));
  };
  const editSet = (set: T, changes: C): boolean => {
    if (!canChange(set)) return false;
    if (confirmsNoReps(changes)) return refuse(NEEDS_A_REP);
    return enqueue({ key: commandKey(), kind: 'edit', base: freezeSavedSet(set), changes: freezeSetChanges(changes) });
  };
  const voidSet = (set: T): boolean => canChange(set) && enqueue({ key: commandKey(), kind: 'void', base: freezeSavedSet(set) });

  /** A refused set keeps its key. Until the phone has forgotten the refusal, a restart would still offer Discard. */
  const retry = async (key: string, addToCompleted: boolean) => {
    if (!isCurrent()) return;
    void restore();
    if (key === 'stored') { retryStorage(); return; }
    const entry = entryOf(key);
    if (!entry) return;
    const state = stateOf(entry);
    if (state.status !== 'unknown' && state.status !== 'conflict') return;
    if (addToCompleted && (entry.kind !== 'add' || session.current.status !== 'completed' ||
      state.status !== 'conflict' || state.error.code !== 'session_completed' || setOf(key))) return;
    seen();
    if (state.status === 'conflict') {
      // A retry is a new turn in line. It must not jump ahead of a later request still awaiting an answer.
      const retry = Object.freeze({ ...entry, dispatched: false, ...(addToCompleted ? { allowCompleted: true as const } : {}) });
      mark(entry, { status: 'pending' });
      change({ entries: [...journal.current.entries.filter(e => e !== entry), retry] });
      if (store.current) await written();
      if (!isCurrent() || !has(retry)) return;
      if (!storedExactly(retry)) {
        mark(entry, state);
        say({ kind: 'error', text: NOT_STORED });
        void work();
        return;
      }
    }
    mark(entry, idle);
    void work();
  };
  const retryCommand = (key: string) => retry(key, false);
  const addToWorkout = (key: string) => retry(key, true);

  /** The phone could not store that, so it still has the earlier record. */
  const takeBack = (earlier: Partial<PendingRecord<Entry>>) => {
    journal.current = { ...journal.current, ...earlier };
    say({ kind: 'error', text: NOT_STORED });
  };
  /** Puts others in the place of a kept entry, or none. */
  const replace = async (entry: Entry | undefined, next: Entry[]) => {
    if (!isCurrent() || !entry || stateOf(entry).status !== 'conflict') return;
    message.current = null;
    change({ entries: [...journal.current.entries.filter(e => e !== entry), ...next] });
    await written();
    if (!isCurrent()) return;
    // Several decisions can overlap. A later failure cannot undo a removal already confirmed by the phone.
    if (full.current && onDevice(entry)) takeBack({ entries: [...journal.current.entries, entry] });
    void work();
  };
  /** Forgets this phone's copy of what the server refused, or, without a key, of what cannot be read. */
  const discard = async (key: string | null) => {
    if (key !== null) { await replace(entryOf(key), []); return; }
    const { unreadable } = journal.current;
    message.current = null;
    change({ unreadable: [] }); await written();
    if (isCurrent() && full.current && device.current.unreadable.length) takeBack({ unreadable });
  };
  /** Makes a kept change again, on the version of the set that the person now saw. */
  const redo = async (key: string, set: T) => {
    const entry = entryOf(key);
    if (!entry || entry.kind === 'add' || entry.base.id !== set.id || set.status === 'voided') return;
    await replace(entry, [Object.freeze({ ...entry, key: commandKey(), base: freezeSavedSet(set), dispatched: false })]);
  };

  /** Reads the workout and asks again about every set without an answer. Returns whether the workout could be read. */
  const recheck = async (tapped: boolean): Promise<boolean> => {
    if (!isCurrent() || checking.current || loaded.current === 'loading' || complete.current?.state.status === 'pending') return false;
    checking.current = true; if (tapped) seen();
    const [fresh] = await Promise.all([reload(), restore()]);
    checking.current = false;
    if (!fresh || !isCurrent()) return false;
    for (const entry of journal.current.entries) {
      const state = stateOf(entry);
      if (state.status !== 'unknown') continue;
      // Keep looking for the original by ID. A closed workout can also rule out a late addition.
      if (tapped || !isRejected(state.error) || (entry.kind === 'add' && fresh.status === 'completed')) mark(entry, idle);
    }
    cb.current.onChanged(session.current);
    void work();
    return true;
  };
  const reconcile = async () => { await recheck(true); };
  /** The same by itself while the person is on another page, also about a finish. They have not read what was said, so that stays. */
  const askAgain = async () => {
    if (!isCurrent()) return;
    if (loaded.current !== 'ready') { await restore(); return; }
    const unanswered = () => complete.current?.state.status === 'unknown';
    retryStorage(); // there may be room by now, whatever the connection is like
    if (!unanswered() && !onlyInMemory() && !journal.current.entries.some((e) => stateOf(e).status === 'unknown')) return;
    if (await recheck(false) && unanswered()) await finish(false);
  };

  /* ---------------- finish ---------------- */

  const finish = async (tapped = true) => {
    const asked = complete.current?.state.status === 'unknown';
    if (!isCurrent() || session.current.status !== 'active' || loaded.current === 'loading' || complete.current?.state.status === 'pending') return;
    if (loaded.current === 'failed') { void restore(); return; }
    if (!asked && !journal.current.entries.every(isRefused)) return; // sets must settle first; the sheet explains this
    const command: PendingFinish = (asked && journal.current.finish) || { key: commandKey(), expectedRevision: session.current.revision };
    const { key, expectedRevision } = command, payload = { expectedRevision };
    if (tapped) seen();
    complete.current = { key, payload, state: { status: 'pending' } };
    change({ finish: command });
    if (!isStored(command)) { await written(); if (!isCurrent() || !isStored(command)) return; }
    try {
      const done = await resources.completeWorkout({ ...session.current, revision: expectedRevision }, key);
      if (!isCurrent()) return;
      absorb(done);
      cb.current.onChanged(session.current);
    } catch (error) {
      if (!isCurrent()) return;
      const e = toServerError(error), changed = e.code === 'session_completed' || e.code === 'stale_revision';
      if (e.status === 401) cb.current.onUnauthenticated();
      const fresh = changed ? await reload() : null;
      if (!isCurrent()) return;
      if (session.current.status === 'active') {
        // Revisions only go up, so a finish made for an earlier one can never arrive any more.
        const dead = e.code === 'stale_revision' && !!fresh && fresh.revision > expectedRevision;
        if (e.effectUnknown || e.status === 401 || (!dead && (asked || e.code === 'session_completed'))) {
          complete.current = { key, payload, state: { status: 'unknown', error: { ...e, effectUnknown: true } } };
        } else {
          // "We’ve loaded the latest" is only true if it was read.
          const unread = changed && !fresh ? { ...(reading.current.error ?? LOST), effectUnknown: false } : null;
          complete.current = { key, payload, state: commandStateFrom(unread ?? e) };
          if (asked) message.current = { kind: 'info', text: trainingErrorCopy(e, true) };
          change({ finish: null });
        }
        commit();
      }
    }
    void work();
  };

  /** Clears a terminal finish error so the next confirm builds a fresh command from the current revision. */
  const resetFinish = () => {
    if (complete.current && !finishing()) { complete.current = null; commit(); }
  };

  /* ---------------- leaving ---------------- */

  /** Sent, and not known to be refused: it may be saved already, whatever this phone does now. */
  const mayHaveArrived = (entry: Entry) => stateOf(entry).status === 'pending' || (stateOf(entry).status !== 'conflict' && unanswered.current.has(entry.key));
  const holds = (): LeaveHold | null => {
    const { entries } = journal.current, unstored = entries.filter((e) => !isStored(e)), refused = entries.filter(isRefused), { finish } = journal.current;
    if (unstored.some(storingRefusal)) return { why: 'storingRefusal' };
    if (unstored.length) return { why: 'unstored', sets: unstored.length, asked: unstored.filter(mayHaveArrived).length };
    if (finishing()) return { why: 'finish', stored: !!finish && isStored(finish) };
    const sets = refused.filter((e) => e.kind === 'add').length;
    return refused.length ? { why: 'refused', sets, changes: refused.length - sets, finished: session.current.status === 'completed' } : null;
  };
  /** Anything this queue still has to send, to store, to remove from the phone, or to read from it first. */
  const unfinished = () => loaded.current !== 'ready' || storagePending() || finishing() || journal.current.entries.some((e) => !isRefused(e) || !isStored(e));
  const returnReady = () => !unfinished() && !journal.current.unreadable.length && !leaveSelection.current.length
    && !complete.current;
  const checkReturn = async (sameVisit: () => boolean): Promise<number | null> => {
    const stillChecking = () => sameVisit() && watched() && session.current.status === 'active' && returnReady();
    if (!isCurrent() || !stillChecking()) return null;
    let fresh = await reload(stillChecking);
    if (!fresh || !isCurrent() || !sameVisit() || !watched()) return null;
    // Only an ambiguous active read needs the first opted-in history page.
    // A later visit or a newer read supersedes this check even if history succeeds.
    if (fresh.status === 'active' && hasUnresolvedSetTiming(fresh) && stillChecking()) {
      const read = reads.current;
      let timed: S | undefined;
      try { timed = await historySession(fresh.id); }
      catch (error) {
        if (isCurrent() && toServerError(error).status === 401) cb.current.onUnauthenticated();
      }
      if (!isCurrent() || read !== reads.current || !stillChecking()) return null;
      if (!timed || timed.revision < Math.max(session.current.revision, receiptRevision.current)) {
        cb.current.onChanged(session.current);
        return null;
      }
      absorb(readSetTiming(timed, 'history'));
      fresh = session.current;
    }
    cb.current.onChanged(fresh);
    void work(); // Another phone may have finished. Close through the normal queue path.
    return fresh.status === 'active' && !hasUnresolvedSetTiming(fresh) ? fresh.revision : null;
  };
  const canFinishFromReturn = (revision: number) => isCurrent() && watched() && session.current.status === 'active'
    && session.current.revision === revision && revision >= receiptRevision.current && returnReady()
    && reading.current.state === 'idle' && !hasUnresolvedSetTiming(session.current);
  const finishFromReturn = (revision: number) => {
    if (!canFinishFromReturn(revision)) return false;
    void finish();
    return true;
  };
  /** Whether this queue has to stay: nobody else shows what an open workout still has here, or what only the app holds. */
  const needed = () => unfinished() || (session.current.status === 'active' && journal.current.entries.length + journal.current.unreadable.length > 0);
  /** Freeze the choice the sheet offers before a retry can store these sets. No dispatch until the decision is final. */
  const beginLeave = () => {
    const hold = holds();
    if (hold?.why === 'unstored') leaveSelection.current = journal.current.entries.filter(e => !isStored(e) && !mayHaveArrived(e));
    return hold;
  };
  const endLeave = () => {
    if (!leaveSelection.current.length) return;
    // Staying or accepting a successful retry releases the provisional hold. A failed release still blocks dispatch.
    const release = leaveSelection.current.some(e => has(e) && !isRefused(e) && (writing.current || onDevice(e)));
    leaveSelection.current = [];
    if (release) change({});
    void work();
  };
  const storeAgain = () => {
    if (!isCurrent() || writing.current) return;
    if (loaded.current === 'failed') void restore(); else change({});
  };
  /** A racing retry can have saved the selected entries. Leave only when the last durable snapshot excludes them. */
  const leaveBehind = async () => {
    if (!isCurrent()) return false;
    await written();
    if (!isCurrent()) return false;
    const drop = leaveSelection.current.filter(has);
    if (drop.length) {
      change({ entries: journal.current.entries.filter(e => !drop.includes(e)) });
      await written();
      if (!isCurrent()) return false;
      const retained = drop.filter(onDevice);
      if (retained.length) {
        journal.current = { ...journal.current, entries: [...journal.current.entries, ...retained] };
        commit();
        return false;
      }
    }
    return true;
  };

  /* ---------------- reopen ---------------- */

  /** Entries left by an earlier visit go first, with their original keys. A finish without an answer is asked about. */
  const restore = async () => {
    if (loaded.current === 'ready' || loading.current) return;
    loading.current = true;
    const found = await store.current!.load().catch(() => null) as PendingRecord<Entry> | null;
    loading.current = false;
    if (!isCurrent()) return;
    loaded.current = found ? 'ready' : 'failed';
    if (found) {
      const { entries, finish: sent, unreadable } = found, logged = journal.current.entries;
      device.current = found;
      journal.current = { entries: [...entries, ...logged], finish: sent, unreadable };
      if (sent) complete.current = { key: sent.key, payload: { expectedRevision: sent.expectedRevision },
        state: { status: 'unknown', error: LOST } };
      for (const [key, reason] of Object.entries(found.refused ?? {})) states.current.set(key, { status: 'conflict', error: { ...reason, effectUnknown: false } });
      // Older apps could send the next request before removing a saved or refused predecessor from disk.
      // Even a fresh receipt for that predecessor leaves every unmarked successor possibly in flight.
      // We store dispatched: false at enqueue and durably write true before the first send. Only false proves unsent.
      for (const entry of entries) if (!isRefused(entry) && entry.dispatched !== false) unanswered.current.add(entry.key);
      if (unreadable.length) message.current = unreadableNotice();
      full.current = false;
      if (logged.length) change({});
      absorb(session.current);
    }
    commit();
    void work();
  };
  useEffect(() => { void restore(); }, []);
  useEffect(() => { if (known && isCurrent()) { absorb(known); void work(); } }, [known]);

  /* ---------------- what the screen shows ---------------- */

  /** The phone failed to store something that the server may still take, so closing the app would lose it. */
  const onlyInMemory = () => full.current && journal.current.entries.some((e) => !isRefused(e) && !isStored(e));
  const dispatchBlocked = full.current && journal.current.entries.some(e => !isRefused(e) && !storedExactly(e));
  const refusalBlocked = full.current && journal.current.entries.some(storingRefusal);
  const storageWarning = refusalBlocked ? TC.storeRefusal : onlyInMemory() ? KEEP_OPEN : dispatchBlocked ? 'This phone can’t store the next request yet. Form will try again.' : null;
  /** Worked out from the queue as it is, so it cannot claim anything else. */
  const notice = (): WorkoutNotice => {
    const { entries } = journal.current, open = entries.find((e) => stateOf(e).status === 'unknown');
    const kept = session.current.status === 'completed' ? entries.filter(isRefused) : []; // while it is open, `RefusedSets` says so
    const text = [message.current?.text, loaded.current === 'failed' ? LOCKED : null];
    if (open) text.push((open.kind === 'void' ? TC.removeUnknown : TC.setUnknown)(...nameOf(open)));
    if (storageWarning) text.push(storageWarning);
    const lost = kept.filter((e) => !isStored(e));
    if (kept.length) {
      const names = (list: readonly Entry[]) => list.map((e) => `${e.kind === 'add' ? '' : 'the change to '}movement ${movementOf(e)}, set ${numberOf(e)}`).join('; ');
      text.push('This workout is already finished.');
      if (kept.length > lost.length) text.push(`Not saved, but kept on this phone: ${names(kept.filter((e) => !lost.includes(e)))}.`);
      if (lost.length) text.push(`Not saved, and this phone couldn’t store: ${names(lost)}.`);
    }
    const all = text.filter(Boolean).join(' ');
    if (!all) return null;
    const retryKey = refusalBlocked ? 'stored' : open?.key ?? (lost.length || loaded.current === 'failed' || dispatchBlocked ? 'stored' : undefined);
    return { kind: open || refusalBlocked || (onlyInMemory() && !message.current) ? 'warning' : message.current?.kind ?? 'info', text: all, ...(retryKey ? { retryKey } : {}) };
  };
  const open = journal.current.entries.filter((e) => stateOf(e).status !== 'conflict');
  /** The first in line is being saved, even while the phone still stores it. The others wait, which is `idle`. */
  const standing = (entry: Entry): CommandState => (entry === open[0] && stateOf(entry).status === 'idle' && !dispatchBlocked ? { status: 'pending' } : stateOf(entry));
  const show = (entry: Entry): SetCommand<D, C> => ({ key: entry.key, state: standing(entry),
    payload: Object.freeze(entry.kind === 'add' ? { kind: entry.kind, set: Object.freeze(numbered(entry, numberOf(entry))) }
      : entry.kind === 'edit' ? { kind: entry.kind, setId: entry.base.id, changes: entry.changes } : { kind: entry.kind, setId: entry.base.id }) });

  /** A finished workout with changes left, none of them on its way: whether this phone has stored them all. */
  const left = ended.current || session.current.status !== 'completed' || !journal.current.entries.length || (open[0] && stateOf(open[0]).status !== 'unknown') ? null
    : !journal.current.entries.every(isStored) ? 'memory' as const : storagePending() ? null : 'stored' as const;

  drawn.current = message.current;
  return {
    session: session.current,
    /** Everything the server may still take. */
    commands: open.map(show),
    /** All of it, with what the server refused: that is in the state `conflict`. `stored`: this phone holds it, not only the app. */
    entries: journal.current.entries.map((entry) => ({ entry, number: numberOf(entry), state: standing(entry), stored: isStored(entry) })),
    unreadable: journal.current.unreadable.length,
    /** Only what happened last. `notice` also covers what is still open. */
    said: message.current,
    complete: complete.current,
    left, elsewhere: session.current.status === 'completed' && !finishedHere.current,
    notice: notice(),
    refresh: reading.current,
    logSet, editSet, voidSet, retryCommand, addToWorkout, discard, redo, reconcile, finish: () => finish(), resetFinish,
    finishFromReturn, returnReady, checkReturn, canFinishFromReturn,
    dismissNotice: () => say(null),
    /** What this phone kept for the workout: read, being read, or not readable yet. */
    kept: loaded.current, storing: !!writing.current,
    /** What the other pages have to add while the workout is not on the screen. */
    caution: [loaded.current === 'failed' ? LOCKED : null, storageWarning].filter(Boolean).join(' ') || null,
    /** What is asked before the person leaves. Read it after `written`, when the phone has stored what it can. */
    holds, written, storagePending, retryStorage, unfinished, needed, askAgain, beginLeave, storeAgain, leaveBehind, endLeave,
  };
}
