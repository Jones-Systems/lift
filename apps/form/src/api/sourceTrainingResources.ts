import { replyFields, replyItems } from './replyFields';
import { ApiError } from './transport';
import { decodeSourcePerformance, decodePlan, decodeWorkoutSession, decodePerformedSet, decodeSetReceipt, decodeHistory, decodeStats, readPlan, readWorkoutSession } from './trainingCodec';
import type { SetCreateOptions, SourcePerformance, SourceSetCreate, SourceSetPatch, SourcePerformedSet, StoredPlan, StoredWorkoutSession } from './domain';

type WithoutExpectedRevision<T> = T extends unknown ? Omit<T, 'expectedRevision'> : never;
export type SourceSetDraft = WithoutExpectedRevision<SourceSetCreate>;
export type SourceSetChanges = WithoutExpectedRevision<SourceSetPatch>;
type SessionIdentity = Pick<StoredWorkoutSession, 'id' | 'revision'>;
type GuardedRequest = (path: string, method?: string, body?: unknown, key?: string) => Promise<unknown>;
const badInput = (): never => { throw new ApiError(422, 'invalid_source_training_command', 'Check the original training command.'); };
const badReceipt = (): never => { throw new ApiError(502, 'training_response_invalid', 'The training result could not be verified. Keep the original command before retrying.', true); };

/** Read data properties only: caller accessors must not run while capturing a retry intent. */
function record(value: unknown, keys?: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return badInput();
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return badInput();
  const descriptors = Object.getOwnPropertyDescriptors(value), result: Record<string, unknown> = Object.create(null);
  if (Reflect.ownKeys(descriptors).some(key => typeof key !== 'string')) return badInput();
  for (const [key, descriptor] of Object.entries(descriptors)) {
    if (!Object.hasOwn(descriptor, 'value') || !descriptor.enumerable) return badInput();
    result[key] = descriptor.value;
  }
  if (keys && (Object.keys(result).length !== keys.length || keys.some(key => !Object.hasOwn(result, key)))) return badInput();
  return result;
}
function id(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(value)) return badInput();
  return value;
}
function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) return badInput();
  return value;
}
function identity(value: SessionIdentity): SessionIdentity {
  const row = record(value);
  return Object.freeze({ id: id(row.id), revision: integer(row.revision) });
}
function changes(value: unknown): SourceSetChanges {
  const row = record(value, ['schema', 'status', 'performance']);
  if (!['form.source-performed-set/v1', 'form.source-performed-set/v2'].includes(row.schema as string)
      || (row.status !== 'draft' && row.status !== 'confirmed')) return badInput();
  const p = record(row.performance);
  const version = row.schema === 'form.source-performed-set/v1' ? 'form.source-performance/v1' : 'form.source-performance/v2';
  if (p.schema !== version) return badInput();
  // Canonicalize omission before detaching/freezing the intent and before the request fingerprint is formed.
  if (version === 'form.source-performance/v2' && !Object.hasOwn(p, 'load')) p.load = { state: 'unknown', confirmed: true };
  let performance: SourcePerformance;
  try { performance = decodeSourcePerformance(p); } catch { return badInput(); }
  if (row.status === 'confirmed' && performance.kind === 'repetitions' && performance.reps === 0) return badInput();
  return performance.schema === 'form.source-performance/v1'
    ? Object.freeze({ schema: 'form.source-performed-set/v1', status: row.status, performance })
    : Object.freeze({ schema: 'form.source-performed-set/v2', status: row.status, performance });
}
export function captureSourceSetDraft(value: SourceSetDraft): SourceSetDraft {
  const row = record(value, ['schema', 'status', 'performance', 'occurrenceId', 'setNumber']);
  return Object.freeze({ ...changes({ schema: row.schema, status: row.status, performance: row.performance }),
    occurrenceId: id(row.occurrenceId), setNumber: integer(row.setNumber, 1, 100) });
}
export const captureSourceSetChanges = (value: SourceSetChanges): SourceSetChanges => changes(value);
function setOptions(value?: SetCreateOptions) {
  if (value === undefined) return {};
  const row = record(value);
  if (row.version !== 2 || ('allowCompleted' in row && row.allowCompleted !== true)
    || Object.keys(row).some(key => !['version', 'performedAt', 'clientNow', 'allowCompleted'].includes(key))) return badInput();
  if (row.allowCompleted && !('performedAt' in row) && !('clientNow' in row)) return row;
  for (const time of [row.performedAt, row.clientNow]) {
    if (typeof time !== 'string' || !Number.isFinite(Date.parse(time))) return badInput();
  }
  return row;
}
function sourceSet(value: unknown, input = false): SourcePerformedSet {
  let set: ReturnType<typeof decodePerformedSet>;
  try { set = decodePerformedSet(value, input ? 'history' : undefined); }
  catch (error) { if (input) return badInput(); throw error; }
  if (!('schema' in set)) return input ? badInput() : badReceipt();
  return set;
}
function samePerformance(a: SourcePerformance, b: SourcePerformance): boolean {
  return a.schema === b.schema && a.kind === b.kind && JSON.stringify(a.load) === JSON.stringify(b.load)
    && (a.kind === 'controlled-practice' || (b.kind === 'repetitions' && a.reps === b.reps));
}
function key(value: string): string {
  if (typeof value !== 'string' || !value.length) return badInput();
  return value;
}

/** Only FormResources supplies this closure; it retains the original bound auth and session guards. */
export function createSourceTrainingResources(request: GuardedRequest, assertCurrent: (write: boolean) => void) {
  const send = async <T,>(path: string, method: string, body: unknown, commandKey: string, decode: (value: unknown) => T): Promise<T> => {
    assertCurrent(false);
    let value: unknown;
    try { value = await request(path, method, body, commandKey); }
    catch (error) { assertCurrent(true); throw error; }
    assertCurrent(true);
    let result: T;
    try { result = decode(value); }
    catch { return badReceipt(); } // The server may have saved it.
    assertCurrent(true);
    return result;
  };
  const read = async <T,>(path: string, decode: (value: unknown) => T): Promise<T> => {
    assertCurrent(false);
    const value = await request(path);
    assertCurrent(false);
    let result: T;
    try { result = decode(value); }
    catch { throw new ApiError(502, 'training_response_invalid', 'The training readback could not be verified.'); }
    assertCurrent(false);
    return result;
  };
  const started = (session: StoredWorkoutSession, plan: StoredPlan) => session.status !== 'active' || session.planId !== plan.id
    || session.planRevision !== plan.revision || JSON.stringify(session.planSnapshot) !== JSON.stringify(plan) ? badReceipt() : session;
  /** The request, and the plan its workout must hold: all of it, or only `itemIds` in that order. */
  const captureStart = (plan: StoredPlan, itemIds?: readonly string[]) => {
    let captured: StoredPlan;
    try { captured = decodePlan(plan); }
    catch { return badInput(); }
    if (captured.archived) return badInput();
    const body = { planId: captured.id, expectedPlanRevision: captured.revision };
    if (itemIds === undefined) return { body, expected: captured };
    if (!Array.isArray(itemIds) || 'schema' in captured) return badInput();
    const selected = Array.from(itemIds, id), items = selected.flatMap(itemId => captured.items.filter(item => item.id === itemId));
    if (!selected.length || new Set(selected).size !== selected.length || items.length !== selected.length) return badInput();
    return { body: { ...body, itemIds: selected }, expected: { ...captured, items } as StoredPlan };
  };
  /** Starts a workout even when another is in progress. */
  const startWorkout = async (plan: StoredPlan, commandKey: string, itemIds?: readonly string[]) => {
    const { body, expected } = captureStart(plan, itemIds);
    const session = started(await send('/v1/workout-sessions', 'POST', Object.freeze(body), key(commandKey), decodeWorkoutSession), expected);
    assertCurrent(true);
    return session;
  };
  return Object.freeze({
    startWorkout,
    /** Starts a workout only when none is in progress; otherwise the server answers with the one that is. */
    startIfNoneActive: async (plan: StoredPlan, commandKey: string, itemIds?: readonly string[]): Promise<{ started: boolean; session: StoredWorkoutSession }> => {
      const { body, expected } = captureStart(plan, itemIds);
      try {
        return await send('/v1/workout-sessions', 'POST', Object.freeze({ ...body, ifNoneActive: true }), key(commandKey), value => {
          const row = record(value, ['started', 'session']), session = decodeWorkoutSession(row.session);
          if (typeof row.started !== 'boolean' || session.status !== 'active') return badReceipt();
          return { started: row.started, session: row.started ? started(session, expected) : session };
        });
      } catch (error) {
        // A server without this rule refuses the field before it looks at the key, or already used the key without the field.
        if (error instanceof ApiError && (error.code === 'invalid_request' || error.code === 'idempotency_mismatch'))
          return { started: true, session: await startWorkout(plan, commandKey, itemIds) };
        throw error;
      }
    },
    /** The newest workout in progress, or null. Undefined means this server cannot say. */
    activeWorkout: async (): Promise<StoredWorkoutSession | null | undefined> => {
      try {
        return await read('/v1/workout-sessions/active?setTiming=1', value => {
          const row = replyFields(value, ['session']);
          if (!row) return badReceipt();
          if (row.session === null) return null;
          const result = readWorkoutSession(row.session, { timing: true });
          return result.status === 'active' ? result : badReceipt();
        });
      } catch (error) { if (error instanceof ApiError && error.status === 404) return undefined; throw error; }
    },
    /** Name the account to accept a page that names it too. `newer` holds the IDs of the plans in use that only a newer app can show. */
    plans: (accountId?: string) => read('/v1/plans', (value): { items: StoredPlan[]; newer?: string[] } => {
      const row = replyFields(value, ['items'], { asked: accountId === undefined ? {} : { accountId } });
      if (!row || !Array.isArray(row.items)) return badInput();
      const entries = Object.getOwnPropertyDescriptors(row.items);
      if (Reflect.ownKeys(entries).length !== row.items.length + 1) return badInput();
      const sent: unknown[] = [];
      for (let i = 0; i < row.items.length; i++) {
        const entry = entries[String(i)];
        if (!entry || !Object.hasOwn(entry, 'value') || !entry.enumerable) return badInput();
        sent.push(entry.value);
      }
      const { items, newer } = replyItems('plan', sent, item => readPlan(item, accountId), { asked: { accountId }, keep: ['archived'] });
      if (new Set([...items, ...newer].map(item => item.id)).size !== sent.length) return badInput();
      const inUse = newer.filter(plan => plan.archived !== true).map(plan => plan.id);
      return { items, ...(inUse.length ? { newer: inUse } : {}) };
    }),
    workout: (sessionId: string) => {
      const requested = id(sessionId);
      return read(`/v1/workout-sessions/${requested}?setTiming=1&duration=1`, value => {
        const result = readWorkoutSession(value, { timing: true, duration: true });
        if (result.id !== requested) return badReceipt();
        return result;
      });
    },
    /** With `next` the server numbers the set and the key is also its ID. An older server answers that with 422 and saves nothing. */
    addSet: async (session: SessionIdentity, draft: SourceSetDraft, commandKey: string, next = false, options?: SetCreateOptions) => {
      const owner = identity(session), captured = captureSourceSetDraft(draft), { setNumber, ...values } = captured;
      const body = Object.freeze(next ? { ...values, ...setOptions(options), next, id: id(commandKey) } : { ...captured, expectedRevision: owner.revision });
      const result = await send(`/v1/workout-sessions/${owner.id}/sets`, 'POST', body, key(commandKey), decodeSetReceipt);
      const set = sourceSet(result.set);
      if (set.occurrenceId !== captured.occurrenceId || set.revision !== 1
        || set.status !== captured.status || !samePerformance(set.performance, captured.performance)
        || (next ? set.id !== commandKey : set.setNumber !== setNumber || result.sessionRevision <= owner.revision)) return badReceipt();
      assertCurrent(true);
      return { set, sessionRevision: result.sessionRevision };
    },
    editSet: async (sessionId: string, current: SourcePerformedSet, patch: SourceSetChanges, commandKey: string) => {
      const owner = id(sessionId), before = sourceSet(current, true), captured = captureSourceSetChanges(patch);
      if (before.schema === 'form.source-performed-set/v2' && captured.schema !== before.schema) return badInput();
      const body = Object.freeze({ ...captured, expectedRevision: before.revision });
      const result = await send(`/v1/workout-sessions/${owner}/sets/${before.id}`, 'PATCH', body, key(commandKey), decodeSetReceipt);
      const set = sourceSet(result.set);
      if (set.id !== before.id || set.occurrenceId !== before.occurrenceId || set.setNumber !== before.setNumber
        || set.revision !== before.revision + 1 || set.status !== captured.status || !samePerformance(set.performance, captured.performance)) return badReceipt();
      assertCurrent(true);
      return { set, sessionRevision: result.sessionRevision };
    },
    voidSet: async (sessionId: string, current: SourcePerformedSet, commandKey: string) => {
      const owner = id(sessionId), before = sourceSet(current, true), body = Object.freeze({ expectedRevision: before.revision });
      const result = await send(`/v1/workout-sessions/${owner}/sets/${before.id}/void`, 'POST', body, key(commandKey), decodeSetReceipt);
      const set = sourceSet(result.set);
      if (set.id !== before.id || set.occurrenceId !== before.occurrenceId || set.setNumber !== before.setNumber
        || set.revision !== before.revision + 1 || set.status !== 'voided' || !samePerformance(set.performance, before.performance)) return badReceipt();
      assertCurrent(true);
      return { set, sessionRevision: result.sessionRevision };
    },
    completeWorkout: async (session: SessionIdentity, commandKey: string) => {
      const before = identity(session), body = Object.freeze({ expectedRevision: before.revision });
      const result = await send(`/v1/workout-sessions/${before.id}/complete`, 'POST', body, key(commandKey), decodeWorkoutSession);
      if (result.id !== before.id || result.status !== 'completed' || result.revision <= before.revision) return badReceipt();
      assertCurrent(true);
      return result;
    },
    history: (before?: string) => {
      if (before !== undefined && (typeof before !== 'string' || !/^[A-Za-z0-9_-]{1,512}$/.test(before))) return badInput();
      return read(`/v1/history?setTiming=1&duration=1${before === undefined ? '' : `&before=${encodeURIComponent(before)}`}`, value => decodeHistory(value, true));
    },
    stats: () => read('/v1/stats', decodeStats),
  });
}
export type SourceTrainingResources = ReturnType<typeof createSourceTrainingResources>;
