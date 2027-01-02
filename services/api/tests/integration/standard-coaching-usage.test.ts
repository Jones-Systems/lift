import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test, { type TestContext } from 'node:test';
import Database from 'better-sqlite3';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { once } from 'node:events';
import { connect, type AddressInfo } from 'node:net';
import { DomainError } from '../../src/errors.js';
import type { AccountContext, LifecycleBindings } from '../../src/lifecycle/types.js';
import type { createGroundedAnswerHost } from '../../src/integration/grounded-answer.js';
import { createStandardCoachingRoutes } from '../../src/integration/standard-coaching/routes.js';
import type { StandardCoachingConfiguration, StandardCoachingTurnRequest } from '../../src/integration/standard-coaching/composition.js';
import {
  createStandardTurnUsageBinding, standardDeliveredEvidenceId, standardTurnMaxDeadlineMs, standardTurnRecovery, standardUndeliveredEvidenceId,
  standardVoiceTurnOperation,
} from '../../src/integration/standard-coaching/usage-binding.js';
import { createUsageLedger, createUsageLimitsConfiguration, usageMigrationSql, usageOwnedTables } from '../../src/usage-limits/index.js';
import type { UsageIntent, UsageLedger, UsageReservationResult } from '../../src/usage-limits/index.js';
import type { StandardOutcome, StandardProvider, StandardSpeech } from '../../src/voice-coaching/standard/index.js';
import { createStandardWireCodec } from '../../src/voice-coaching/standard/wire-codec.js';
import type { CoachingRequestScope } from '../../src/voice-coaching/contracts.js';
import type { StandardTurnEvidence, StandardTurnStageEvidence } from '../../src/voice-coaching/index.js';
import { actor, START } from '../usage-limits/fixture.js';
import { exampleGrantState, exampleGrants, exampleUsagePolicyConfig } from '../usage-limits/policy-fixture.js';

const limits = { maxAudioBytes: 128, maxEnvelopeBytes: 4096, maxTextCharacters: 128 };
const codec = createStandardWireCodec(limits);
const markers = { transcript: 'PRIVATE_TRANSCRIPT_USAGE', reply: 'PRIVATE_REPLY_USAGE', audio: 'PRIVATE_AUDIO_USAGE' };
const audioBytes = new TextEncoder().encode(markers.audio), otherAudioBytes = new TextEncoder().encode('PRIVATE_OTHER_AUDIO_USAGE');
const speech: StandardSpeech = { audio: new Uint8Array([82, 73, 70, 70, 1, 2, 3]), mediaType: 'audio/wav' };
const defaultRequest = codec.encodeRequest({ audio: audioBytes, mediaType: 'audio/wav' });
const otherRequest = codec.encodeRequest({ audio: otherAudioBytes, mediaType: 'audio/wav' });
const url = 'https://form.example.invalid/v1/coaching/standard/turn';
/** What the current app sends. */
const readsDelivered = 'application/json;accounting=delivered';
const stageList = ['transcribe', 'complete', 'synthesize'] as const;
type StageName = typeof stageList[number];
type Behaviour<T> = () => StandardOutcome<T> | Promise<StandardOutcome<T>>;

function deferred<T = void>() {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { resolve, reject, promise };
}
const drain = async (rounds = 25) => { for (let i = 0; i < rounds; i++) await new Promise<void>(setImmediate); };
async function until(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !condition(); i++) await new Promise<void>(setImmediate);
  assert.ok(condition(), 'condition was not reached');
}
function refusal(action: () => unknown, code: string, status: number, label: string = code): void {
  try { action(); } catch (error) {
    assert.ok(error instanceof DomainError, `${label}: expected DomainError, got ${String(error)}`);
    assert.deepEqual([error.status, error.code], [status, code], label);
    return;
  }
  assert.fail(`${label}: expected ${status} ${code}`);
}

type Row = { operation: string; state: string; idempotency_key: string; account_epoch: number; evidence_id: string | null };
function fixture(t: TestContext, options: { cap?: number; configured?: boolean; deadlineMs?: number; limits?: typeof limits } = {}) {
  const db = new Database(':memory:');
  t.after(() => { if (db.open) db.close(); });
  db.pragma('foreign_keys = ON');
  db.exec('CREATE TABLE form_accounts(id TEXT PRIMARY KEY)');
  db.prepare('INSERT INTO form_accounts VALUES(?)').run(actor.accountId);
  db.exec(usageMigrationSql);
  const state = { active: true, epoch: 1, actor: actor as AccountContext };
  const clock = { ms: START + 60_000 };
  const grantState = exampleGrantState(['cap.standard']);
  const lifecycle: LifecycleBindings = {
    assertActive(context) { if (!state.active || context.epoch !== state.epoch) throw new DomainError(403, 'test_actor_revoked'); },
    withActiveWrite(context, effect) { lifecycle.assertActive(context); const result = effect(); lifecycle.assertActive(context); return result; },
    adultEligibility: () => ({ policy: 'self_reported_adult_v1', status: 'eligible', profileRevision: 1 }),
  };
  const configuration = options.configured === false ? undefined : createUsageLimitsConfiguration({
    policy: exampleUsagePolicyConfig({ limits: { live_voice_ms: 9_000_000, coach_messages: options.cap ?? 1000, workout_generations: 100 } }),
    grants: exampleGrants(grantState, ['standard_voice_turn']),
  });
  // Another server on the same database, with limits on or off.
  const openLedger = (limited = true): UsageLedger => createUsageLedger({ db, lifecycle, now: () => clock.ms, recovery: standardTurnRecovery,
    lifecycleControl: { assertSuppression() {}, assertPurge() {} }, ...(limited ? configuration ?? {} : {}) });
  const ledger = openLedger();

  const calls: string[] = [], scopes: CoachingRequestScope[] = [], intents: UsageIntent[] = [], turns: { authorized: boolean }[] = [];
  const turnRequests: StandardCoachingTurnRequest[] = [];
  const script: { transcribe?: Behaviour<string>; complete?: Behaviour<string>; synthesize?: Behaviour<StandardSpeech> } = {};
  const gates: Partial<Record<StageName, Promise<void>>> = {};
  const hooks: { afterReserve?: (result: UsageReservationResult) => void; step?: (point: string) => void } = {};
  const around = <T>(name: string, effect: () => T): T => {
    hooks.step?.(`before ${name}`); const result = effect(); hooks.step?.(`after ${name}`); return result;
  };
  const provider: StandardProvider = {
    enabled: true,
    async transcribe() {
      calls.push('transcribe'); hooks.step?.('during transcribe'); if (gates.transcribe) await gates.transcribe;
      return script.transcribe ? script.transcribe() : { kind: 'succeeded', value: markers.transcript };
    },
    async complete() {
      calls.push('complete'); hooks.step?.('during complete'); if (gates.complete) await gates.complete;
      return script.complete ? script.complete() : { kind: 'succeeded', value: markers.reply };
    },
    async synthesize() {
      calls.push('synthesize'); hooks.step?.('during synthesize'); if (gates.synthesize) await gates.synthesize;
      return script.synthesize ? script.synthesize() : { kind: 'succeeded', value: speech };
    },
  };
  let checks = 0;
  const wrapped: Pick<UsageLedger, 'usage' | 'trusted'> = {
    trusted: { ...ledger.trusted,
      assertDeliverable: handle => around(`check ${++checks}`, () => ledger.trusted.assertDeliverable(handle)),
      markUnknown: handle => around('hand-over', () => ledger.trusted.markUnknown(handle)),
      release: handle => around('close', () => ledger.trusted.release(handle)),
      reconcile: (handle, evidence) => around(evidence.outcome === 'settled' ? 'charge' : 'close', () => ledger.trusted.reconcile(handle, evidence)) },
    usage: { ...ledger.usage,
      markDispatching: (handle, stage) => around(`dispatch ${stage}`, () => ledger.usage.markDispatching(handle, stage)),
      reserve(received, intent) {
      intents.push(intent);
      const result = around('reserve', () => ledger.usage.reserve(received, intent));
      hooks.afterReserve?.(result);
      return result;
    } },
  };
  // Structural fake: the real grounded host needs a private projection that Lift does not carry.
  const host = { configured: true, answer(received: AccountContext, _request: unknown, assertCurrent: (actor: AccountContext) => void) {
    assertCurrent(received); return { status: 'informative' };
  } } as unknown as ReturnType<typeof createGroundedAnswerHost>;
  const configurationForRoutes: StandardCoachingConfiguration = { accounting: 'server_ledger',
    limits: options.limits ?? limits, deadlineMs: options.deadlineMs ?? 5000, forTurn(scope, turn, given) {
    assert.equal(given, wrapped);
    scopes.push(scope); turnRequests.push(turn);
    const authority = { authorized: true }; turns.push(authority);
    return {
      assertCurrent() { if (!authority.authorized) throw new DomainError(403, 'synthetic_authority_revoked'); },
      grounding: { host, request: { retrieval: { query: 'FLE-S01', topic: 'EXU-B5', access: 'full', limit: 1 },
        context: { revision: 'synthetic:1', facts: [], supersedesRevision: null } },
        maxTextCharacters: 32_000, maxProviderTextBytes: 200_000,
        assertAuthorized(received) { received.assertCurrent(); }, assertDisclosureAllowed(received) { received.assertCurrent(); } },
      provider,
      ...createStandardTurnUsageBinding({ ledger: wrapped, turn, subjectId: 'synthetic-subject' }),
    };
  } };
  const app = new Hono();
  app.onError((error, c) => error instanceof DomainError ? c.json({ error: { code: error.code } }, error.status) : c.json({ error: 'unexpected' }, 500));
  app.route('/v1/coaching/standard', createStandardCoachingRoutes({ context: () => state.actor, lifecycle, configuration: configurationForRoutes, ledger: wrapped }));

  const raw = async (key?: string, body: string = defaultRequest, signal?: AbortSignal, accept = readsDelivered) => app.fetch(new Request(url, { method: 'POST',
    headers: { 'content-type': 'application/json', accept, ...(key === undefined ? {} : { 'idempotency-key': key }) }, body, ...(signal ? { signal } : {}) }));
  /** Like a client that reads the whole answer; until something does, the turn is not charged. */
  const send = async (...request: Parameters<typeof raw>) => { const response = await raw(...request); return new Response(await response.text(), response); };
  const snapshot = () => usageOwnedTables.map(table => ({ table, rows: db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all() }));
  const rows = () => db.prepare('SELECT operation,state,idempotency_key,account_epoch,evidence_id FROM usage_reservations ORDER BY rowid').all() as Row[];
  const metrics = () => ledger.usage.status(actor).metrics ?? assert.fail('no metrics');
  return { db, state, clock, grantState, ledger, openLedger, raw, calls, scopes, intents, turns, turnRequests, script, gates, hooks, lifecycle, wrapped, app, send, snapshot, rows, metrics, configuration: configurationForRoutes };
}
type Fixture = ReturnType<typeof fixture>;
const decode = async (response: Response) => codec.decodeResult(await response.text());
const body = async (response: Response) => await response.json() as { error: { code: string } };
function assertNoTimeCharged(f: Fixture): void {
  const live = f.db.prepare("SELECT settled,reserved,unknown FROM usage_counters WHERE metric='live_voice_ms'").all() as
    { settled: number; reserved: number; unknown: number }[];
  assert.ok(live.every(row => row.settled === 0 && row.reserved === 0 && row.unknown === 0), 'no live_voice_ms counter may move');
  assert.deepEqual(f.db.prepare("SELECT count(*) AS n FROM usage_charges WHERE metric<>'coach_messages'").get(), { n: 0 });
}
const sha256 = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
const failed = (kind: 'rejected' | 'unknown' = 'rejected'): Behaviour<never> => () => ({ kind, reason: 'synthetic' });

test('a successful turn settles exactly one coach message against the real ledger', async t => {
  const f = fixture(t, { cap: 5 });
  const response = await f.send('key-success-1');
  assert.equal(response.status, 200);
  const result = await decode(response);
  assert.equal(result.outcome.kind, 'succeeded'); assert.equal(result.accounting, 'delivered');
  assert.deepEqual(result.review, { transcript: markers.transcript, reply: markers.reply });
  assert.deepEqual(f.calls, ['transcribe', 'complete', 'synthesize']);
  assert.deepEqual(f.metrics().coach_messages, { limit: 5, settled: 1, reserved: 0, unknown: 0, remaining: 4 });
  assert.deepEqual(f.rows(), [{ operation: 'standard_voice_turn', state: 'settled', idempotency_key: 'key-success-1', account_epoch: 1, evidence_id: 'standard-turn-delivered-v1' }]);
  assert.deepEqual(f.db.prepare('SELECT metric,amount,settled_amount FROM usage_charges').all(), [{ metric: 'coach_messages', amount: 1, settled_amount: 1 }]);
  assert.deepEqual(f.intents.map(intent => [intent.operation, intent.dispatchStages, intent.charges]),
    [[standardVoiceTurnOperation, ['transcribe', 'complete', 'synthesize'], [{ metric: 'coach_messages', amount: 1 }]]]);
  assertNoTimeCharged(f);
});

test('a retry with the same key and body replays without any provider call or ledger write', async t => {
  const f = fixture(t, { cap: 5 });
  assert.equal((await decode(await f.send('key-replay-1'))).accounting, 'delivered');
  const before = f.snapshot();
  const response = await f.send('key-replay-1');
  assert.equal(response.status, 200);
  assert.deepEqual(await decode(response), { outcome: { kind: 'not_dispatched', reason: 'usage_replay_charged' }, accounting: 'replay' });
  assert.equal(f.calls.length, 3); assert.deepEqual(f.snapshot(), before);
  assert.equal(f.scopes.length, 2);
});

test('the same key with different audio is a key conflict that cannot dispatch and leaves the ledger untouched', async t => {
  const f = fixture(t, { cap: 5 });
  await f.send('key-mismatch-1');
  const before = f.snapshot();
  const response = await f.send('key-mismatch-1', otherRequest);
  assert.equal(response.status, 200);
  assert.deepEqual(await decode(response), { outcome: { kind: 'not_dispatched', reason: 'usage_key_conflict' }, accounting: 'not_reserved' });
  assert.equal(f.calls.length, 3); assert.deepEqual(f.snapshot(), before);
  assert.notEqual(f.intents[0]?.intentHash, f.intents[1]?.intentHash);
});

test('a new key is a new reservation', async t => {
  const f = fixture(t, { cap: 5 });
  await f.send('key-new-0001'); await f.send('key-new-0002');
  assert.equal(f.metrics().coach_messages.settled, 2); assert.equal(f.rows().length, 2);
  assert.equal(f.calls.length, 6);
});

test('an earlier app without a turn key gets answers it can read, and each is counted once', async t => {
  const f = fixture(t, { cap: 2 }), ask = async () => decode(await f.send(undefined, defaultRequest, undefined, 'application/json'));
  // Those apps play an answer only when it says `settled`, and reject a word they do not know.
  for (const settled of [1, 2]) {
    assert.deepEqual([(await ask()).accounting, f.metrics().coach_messages.settled], ['settled', settled]);
    assert.match(f.rows().at(-1)!.idempotency_key, /^no-key:[a-f0-9-]{36}$/);
  }
  assert.deepEqual(await ask(), { accounting: 'not_reserved', outcome: { kind: 'not_dispatched', reason: 'usage_limit_reached' } });
  // An app from between the two sends a key, but cannot read `delivered` either.
  const keyed = fixture(t, { cap: 1 });
  assert.equal((await decode(await keyed.send('std-turn:1', defaultRequest, undefined, 'application/json, text/plain'))).accounting, 'settled');
  const failing = fixture(t, { cap: 1 }); failing.script.complete = failed();
  assert.equal((await decode(await failing.send(undefined, defaultRequest, undefined, 'application/json'))).accounting, 'not_consumed');
});

test('a malformed Idempotency-Key is refused before any reservation or provider call', async t => {
  const f = fixture(t, { cap: 5 });
  const scopesBefore = f.scopes.length;
  for (const key of ['bad key', 'k'.repeat(200), 'short', 'a'.repeat(129), 'has/slash-key', 'émoji-key-1']) {
    const response = await f.send(key);
    assert.equal(response.status, 400, key); assert.equal((await body(response)).error.code, 'idempotency_key_invalid', key);
  }
  assert.equal(f.scopes.length, scopesBefore, 'invalid keys are refused before forTurn');
  assert.deepEqual(f.rows(), []); assert.deepEqual(f.calls, []);
  assert.ok(f.snapshot().every(table => table.rows.length === 0));
  assert.equal((await f.send('a'.repeat(128))).status, 200);
});

test('a reached cap is a distinct usage_limit_reached outcome, pins the 429 at the ledger, and does not burn the key', async t => {
  const f = fixture(t, { cap: 1 });
  assert.equal((await decode(await f.send('key-cap-0001'))).accounting, 'delivered');
  const before = f.snapshot(), calls = f.calls.length;
  const response = await f.send('key-cap-0002');
  assert.equal(response.status, 200);
  assert.deepEqual(await decode(response), { outcome: { kind: 'not_dispatched', reason: 'usage_limit_reached' }, accounting: 'not_reserved' });
  assert.equal(f.calls.length, calls); assert.deepEqual(f.snapshot(), before);
  const refused = f.intents[1] ?? assert.fail('the refused reserve was observed');
  refusal(() => f.ledger.usage.reserve(actor, refused), 'usage_limit_exceeded', 429);
  assert.deepEqual(f.snapshot(), before);
  // The refusal threw before any insert, so the same key succeeds once the next calendar period opens.
  f.clock.ms = START + 40 * 86_400_000;
  const next = await decode(await f.send('key-cap-0002'));
  assert.equal(next.outcome.kind, 'succeeded'); assert.equal(next.accounting, 'delivered');
  assert.equal(f.calls.length, calls + 3);
  assert.deepEqual(f.rows().map(row => [row.idempotency_key, row.state]), [['key-cap-0001', 'settled'], ['key-cap-0002', 'settled']]);
});

test('a definitely rejected first stage releases the reservation as undelivered', async t => {
  const f = fixture(t, { cap: 5 });
  f.script.transcribe = failed('rejected');
  const result = await decode(await f.send('key-reject-001'));
  assert.equal(result.outcome.kind, 'rejected'); assert.equal(result.accounting, 'not_consumed');
  assert.deepEqual(f.calls, ['transcribe']);
  assert.deepEqual(f.rows(), [{ operation: 'standard_voice_turn', state: 'released', idempotency_key: 'key-reject-001', account_epoch: 1,
    evidence_id: 'standard-turn-undelivered-v1' }]);
  assert.equal(standardUndeliveredEvidenceId, 'standard-turn-undelivered-v1');
  assert.deepEqual(f.metrics().coach_messages, { limit: 5, settled: 0, reserved: 0, unknown: 0, remaining: 5 });
  delete f.script.transcribe;
  assert.equal((await decode(await f.send('key-reject-002'))).accounting, 'delivered');
  assert.equal(f.metrics().coach_messages.settled, 1);
  assertNoTimeCharged(f);
});

const uncharged = { limit: 5, settled: 0, reserved: 0, unknown: 0, remaining: 5 };

test('a turn that fails before its written reply, in any way, is not charged and the unit can be used again', async t => {
  for (const stage of ['transcribe', 'complete'] as const) for (const mode of ['rejected', 'unknown', 'thrown'] as const) {
    const label = `${stage} ${mode}`, f = fixture(t, { cap: 5 });
    f.script[stage] = mode === 'thrown' ? () => { throw new Error('synthetic provider failure'); } : failed(mode);
    const result = await decode(await f.send('key-failed-0001'));
    assert.equal(result.outcome.kind, mode === 'rejected' ? 'rejected' : 'unknown', label);
    assert.equal(result.accounting, 'not_consumed', label);
    assert.deepEqual(f.rows().map(row => [row.state, row.evidence_id]), [['released', 'standard-turn-undelivered-v1']], label);
    assert.deepEqual(f.metrics().coach_messages, uncharged, label);
    delete f.script[stage];
    assert.equal((await decode(await f.send('key-failed-0002'))).accounting, 'delivered', label);
    assert.equal(f.metrics().coach_messages.settled, 1, label);
    assertNoTimeCharged(f);
  }
});

test('a cancelled turn is not charged at any stage, whether the provider then fails or succeeds', async t => {
  for (const stage of stageList) for (const mode of ['fails', 'succeeds', 'never finishes'] as const) {
    const label = `${stage} ${mode}`, f = fixture(t, { cap: 5 }), gate = deferred(), abort = new AbortController();
    f.gates[stage] = gate.promise;
    const pending = f.send('key-abort-0001', defaultRequest, abort.signal);
    await until(() => f.calls.includes(stage)); abort.abort();
    const response = await pending;
    assert.equal(response.status, 503, label); assert.equal((await body(response)).error.code, 'standard_coaching_interrupted', label);
    // The unit is back before the provider finishes, and whatever it does afterwards changes nothing.
    await drain();
    assert.deepEqual(f.rows().map(row => row.state), ['released'], label);
    assert.deepEqual(f.metrics().coach_messages, uncharged, label);
    const before = f.snapshot();
    if (mode === 'fails') gate.reject(new Error('synthetic provider failure')); else if (mode === 'succeeds') gate.resolve();
    await drain();
    assert.deepEqual(f.snapshot(), before, label);
    assert.equal(f.calls.at(-1), stage, 'no later stage starts after a cancellation');
    assert.deepEqual(f.rows().map(row => row.state), ['released'], label);
    assert.deepEqual(f.metrics().coach_messages, uncharged, label);
  }
});

test('a written reply is charged and returned even when its speech fails, in any way', async t => {
  for (const mode of ['rejected', 'unknown', 'thrown'] as const) {
    const f = fixture(t, { cap: 5 });
    f.script.synthesize = mode === 'thrown' ? () => { throw new Error('synthetic provider failure'); } : failed(mode);
    const result = await decode(await f.send('key-speech-0001'));
    assert.equal(result.outcome.kind, mode === 'rejected' ? 'rejected' : 'unknown', mode);
    assert.equal(result.accounting, 'delivered', mode);
    assert.deepEqual(result.review, { transcript: markers.transcript, reply: markers.reply }, mode);
    assert.deepEqual(f.metrics().coach_messages, { limit: 5, settled: 1, reserved: 0, unknown: 0, remaining: 4 }, mode);
    assertNoTimeCharged(f);
  }
});

test('a fixed safety reply is handed over even when the model or the ledger fails, and is then free', async t => {
  const wide = { ...limits, maxTextCharacters: 400 }, spoken = 'I have crushing chest pain right now';
  const stop = 'Stop exercising. Call local emergency services now. Do not drive yourself.';
  const cases: [string, 'not_consumed' | 'delivered' | 'unresolved', (f: Fixture) => void][] = [
    ['model rejected', 'not_consumed', f => { f.script.complete = failed('rejected'); }],
    ['model unknown', 'not_consumed', f => { f.script.complete = failed('unknown'); }],
    ['model blank', 'not_consumed', f => { f.script.complete = () => ({ kind: 'succeeded', value: ' ' }); }],
    ['hand-over not recorded', 'not_consumed', f => {
      f.script.complete = () => ({ kind: 'succeeded', value: 'WARNING: chest_pain_or_pressure' });
      f.hooks.step = point => { if (point === 'before hand-over') throw new Error('synthetic ledger failure'); };
    }],
    ['model named the warning', 'delivered', f => {
      f.script.complete = () => ({ kind: 'succeeded', value: 'WARNING: chest_pain_or_pressure' });
    }],
    ['model coached instead', 'delivered', () => {}],
    ['check fails', 'not_consumed', f => {
      f.script.complete = () => ({ kind: 'succeeded', value: 'WARNING: chest_pain_or_pressure' });
      f.hooks.step = point => { if (point.startsWith('before check')) throw new Error('synthetic ledger failure'); };
    }],
    ['close fails', 'unresolved', f => {
      f.script.complete = failed('unknown');
      f.hooks.step = point => { if (point === 'before close') throw new Error('synthetic ledger failure'); };
    }],
  ];
  for (const [label, accounting, arrange] of cases) {
    const f = fixture(t, { cap: 5, limits: wide });
    f.script.transcribe = () => ({ kind: 'succeeded', value: spoken });
    arrange(f);
    const result = createStandardWireCodec(wide).decodeResult(await (await f.send('key-safety-0001')).text());
    assert.equal(result.outcome.kind, 'succeeded', label); assert.equal(result.accounting, accounting, label);
    assert.deepEqual(result.review, { transcript: spoken, reply: stop }, label);
    assert.equal(f.metrics().coach_messages.settled, accounting === 'delivered' ? 1 : 0, label);
    // Earlier apps play an answer only when it says `settled`, so a free reply says that too. It is still not charged.
    const earlier = fixture(t, { cap: 5, limits: wide });
    earlier.script.transcribe = f.script.transcribe; arrange(earlier);
    const read = createStandardWireCodec(wide).decodeResult(await (await earlier.send(undefined, defaultRequest, undefined, 'application/json')).text());
    assert.deepEqual([read.outcome.kind, read.accounting, read.review?.reply], ['succeeded', 'settled', stop], label);
    assert.equal(earlier.metrics().coach_messages.settled, accounting === 'delivered' ? 1 : 0, label);
  }
  // A model that never answers is abandoned well before the turn's deadline, and the warning is free.
  const stuck = fixture(t, { cap: 5, limits: wide, deadlineMs: 2000 });
  stuck.script.transcribe = () => ({ kind: 'succeeded', value: spoken });
  stuck.gates.complete = new Promise<void>(() => {});
  const late = createStandardWireCodec(wide).decodeResult(await (await stuck.send('key-safety-slow')).text());
  assert.deepEqual([late.outcome.kind, late.accounting, late.review?.reply], ['succeeded', 'not_consumed', stop]);
  assert.deepEqual(stuck.metrics().coach_messages, { limit: 5, settled: 0, reserved: 0, unknown: 0, remaining: 5 });
  const again = createStandardWireCodec(wide).decodeResult(await (await stuck.send('key-safety-slow')).text());
  assert.deepEqual(again.outcome, { kind: 'not_dispatched', reason: 'usage_replay_not_charged' });
  // A streaming check can fail after the wire accounting was chosen. Keep sending but never charge.
  for (const check of [2, 3]) {
    const late = fixture(t, { cap: 5, limits: wide });
    late.script.transcribe = () => ({ kind: 'succeeded', value: spoken });
    late.script.complete = () => ({ kind: 'succeeded', value: 'WARNING: chest_pain_or_pressure' });
    late.hooks.step = point => { if (point === `before check ${check}`) throw new Error('synthetic ledger failure'); };
    const result = createStandardWireCodec(wide).decodeResult(await (await late.send('key-safety-late')).text());
    assert.deepEqual([result.outcome.kind, result.review?.reply], ['succeeded', stop]);
    assert.deepEqual(late.metrics().coach_messages, { limit: 5, settled: 0, reserved: 0, unknown: 0, remaining: 5 });
  }
  // Losing the right to coaching still withholds everything, as for any other answer.
  const denied = fixture(t, { cap: 5, limits: wide });
  denied.script.transcribe = () => ({ kind: 'succeeded', value: spoken }); denied.script.complete = failed('unknown');
  denied.hooks.step = point => { if (point === 'before dispatch synthesize') throw new DomainError(403, 'usage_capability_denied'); };
  const refused = createStandardWireCodec(wide).decodeResult(await (await denied.send('key-safety-0002')).text());
  assert.deepEqual(refused, { outcome: { kind: 'not_dispatched', reason: 'usage_not_entitled' }, accounting: 'not_consumed' });
});

test('an answer the response cannot carry is not charged, and oversized speech still returns the written reply', async t => {
  const long = fixture(t, { cap: 5 });
  long.script.complete = () => ({ kind: 'succeeded', value: 'x'.repeat(limits.maxTextCharacters + 1) });
  assert.deepEqual(await decode(await long.send('key-large-0001')),
    { outcome: { kind: 'unknown', reason: 'standard_reply_undeliverable' }, accounting: 'not_consumed' });
  assert.deepEqual(long.metrics().coach_messages, uncharged);
  const loud = fixture(t, { cap: 5 });
  loud.script.synthesize = () => ({ kind: 'succeeded', value: { audio: new Uint8Array(limits.maxAudioBytes + 1), mediaType: 'audio/wav' } });
  assert.deepEqual(await decode(await loud.send('key-large-0002')), { outcome: { kind: 'unknown', reason: 'standard_speech_undeliverable' },
    accounting: 'delivered', review: { transcript: markers.transcript, reply: markers.reply } });
  assert.equal(loud.metrics().coach_messages.settled, 1);
});

test('a provider that never finishes is cut off at the deadline without a charge', async t => {
  const f = fixture(t, { cap: 1, deadlineMs: 30 });
  f.gates.complete = new Promise<void>(() => {});
  const response = await f.send('key-deadline-01');
  assert.equal(response.status, 503); assert.equal((await body(response)).error.code, 'standard_coaching_interrupted');
  await drain();
  assert.deepEqual(f.metrics().coach_messages, { limit: 1, settled: 0, reserved: 0, unknown: 0, remaining: 1 });
  assert.equal((await decode(await f.send('key-deadline-01'))).outcome.kind, 'not_dispatched');
  delete f.gates.complete;
  assert.equal((await decode(await f.send('key-deadline-02'))).accounting, 'delivered');
});

test('a repeated key says whether the first turn was charged, was not charged, or is undecided', async t => {
  const f = fixture(t, { cap: 5 }), gate = deferred();
  const again = async (key: string) => (await decode(await f.send(key))).outcome;
  await f.send('key-again-0001');
  assert.deepEqual(await again('key-again-0001'), { kind: 'not_dispatched', reason: 'usage_replay_charged' });
  f.script.complete = failed(); await f.send('key-again-0002'); delete f.script.complete;
  assert.deepEqual(await again('key-again-0002'), { kind: 'not_dispatched', reason: 'usage_replay_not_charged' });
  f.gates.complete = gate.promise;
  const calls = f.calls.length, first = f.send('key-again-0003');
  await until(() => f.calls.length === calls + 2);
  assert.deepEqual(await again('key-again-0003'), { kind: 'not_dispatched', reason: 'usage_replay_no_dispatch' });
  gate.resolve(); await first;
});

test('two turns at once cannot both take the last unit, and a failed one gives it back', async t => {
  const f = fixture(t, { cap: 1 }), gate = deferred();
  f.gates.transcribe = gate.promise;
  const first = f.send('key-race-0001');
  await until(() => f.calls.includes('transcribe'));
  const second = await decode(await f.send('key-race-0002'));
  assert.deepEqual(second, { outcome: { kind: 'not_dispatched', reason: 'usage_limit_reached' }, accounting: 'not_reserved' });
  assert.equal(f.calls.length, 1, 'the refused turn never reaches the provider');
  f.script.transcribe = failed('rejected'); gate.resolve();
  assert.equal((await decode(await first)).accounting, 'not_consumed');
  delete f.script.transcribe;
  assert.equal((await decode(await f.send('key-race-0002'))).accounting, 'delivered');
  assert.deepEqual(f.metrics().coach_messages, { limit: 1, settled: 1, reserved: 0, unknown: 0, remaining: 0 });
});

test('a retry sent while the first attempt is still running neither dispatches nor counts again', async t => {
  const f = fixture(t, { cap: 5 }), gate = deferred();
  f.gates.complete = gate.promise;
  const first = f.send('key-inflight-01');
  await until(() => f.calls.includes('complete'));
  assert.equal((await decode(await f.send('key-inflight-01'))).accounting, 'replay');
  gate.resolve();
  assert.equal((await decode(await first)).accounting, 'delivered');
  assert.equal(f.calls.length, 3); assert.equal(f.metrics().coach_messages.settled, 1);
});

const heldRows = (f: Fixture) => f.rows().filter(row => ['reserved', 'dispatching', 'unknown'].includes(row.state)).length;
function cutOff(f: Fixture): void {
  const intent = f.intents[0] ?? assert.fail('a finished intent exists');
  for (const state of ['reserved', 'dispatching', 'unknown']) {
    const cut = f.ledger.usage.reserve(actor, { ...intent, idempotencyKey: `key-cut-${state}` });
    if (state !== 'reserved') f.ledger.usage.markDispatching(cut.handle, 'transcribe');
    if (state === 'unknown') f.ledger.trusted.markUnknown(cut.handle);
  }
}

test('another server returns a cut-off turn only once its owner is proven stopped or its deadline has passed', async t => {
  const f = fixture(t, { cap: 5 });
  await f.send('key-finished-01'); cutOff(f);
  assert.equal(f.metrics().coach_messages.remaining, 1);
  const second = f.openLedger();
  assert.equal(second.recoverInterrupted(false), 0, 'a live turn of another server keeps its unit');
  f.clock.ms += standardTurnMaxDeadlineMs;
  assert.equal(second.recoverInterrupted(false), 0, 'a turn may still finish at its deadline');
  assert.equal(second.recoverInterrupted(true), 3);
  assert.deepEqual(f.metrics().coach_messages, { limit: 5, settled: 1, reserved: 0, unknown: 0, remaining: 4 });
  assert.equal(second.recoverInterrupted(true), 0);
});

test('a turn that cannot be closed holds up no other, and a stopping server closes only what it started', async t => {
  const f = fixture(t, { cap: 9 });
  await f.send('key-finished-01'); cutOff(f); f.clock.ms += standardTurnMaxDeadlineMs + 1;
  const stuck = f.rows()[1]!.idempotency_key;
  f.db.exec(`CREATE TRIGGER synthetic_failure BEFORE UPDATE OF state ON usage_reservations WHEN OLD.idempotency_key='${stuck}' BEGIN SELECT RAISE(ABORT,'synthetic_failure'); END`);
  const other = f.openLedger();
  assert.throws(() => other.recoverInterrupted(false), AggregateError);
  assert.deepEqual(f.rows().map(row => row.state), ['settled', 'reserved', 'released', 'released']);
  assert.equal(other.finishOwn(), 1, 'the operator is told that one is left');
  f.db.exec('DROP TRIGGER synthetic_failure'); assert.equal(other.finishOwn(), 0);

  const live = fixture(t, { cap: 9 }); await live.send('key-finished-01'); cutOff(live);
  assert.equal(live.openLedger().finishOwn(), 3, 'another server may still be running these');
  assert.equal(live.ledger.finishOwn(), 0); assert.equal(heldRows(live), 0);
});

test('a turn past its deadline is returned whenever the person asks, checks their usage or is deleted, with limits on or off', async t => {
  for (const path of ['startup', 'status', 'reserve', 'suppress', 'purge'] as const) for (const limited of [true, false]) {
    if (path === 'reserve' && !limited) continue;
    const label = `${path} ${limited ? 'on' : 'off'}`, f = fixture(t, { cap: 4 });
    await f.send('key-finished-01'); cutOff(f);
    const other = f.openLedger(limited);
    const purge = () => other.lifecycle.purge('request-1', actor.accountId);
    if (path === 'purge') { other.lifecycle.suppress(actor.accountId, 2); assert.equal(purge().status, 'pending', label); }
    f.clock.ms += standardTurnMaxDeadlineMs + 1;
    if (path === 'startup') assert.equal(other.recoverInterrupted(false), 3, label);
    else if (path === 'status') other.usage.status(actor);
    else if (path === 'reserve') assert.equal((await decode(await f.send('key-after-0001'))).accounting, 'delivered', label);
    else if (path === 'suppress') assert.equal(other.lifecycle.suppress(actor.accountId, 2).reason, 'admission_suppressed', label);
    else assert.equal(purge().status, 'complete', label);
    assert.equal(heldRows(f), 0, label);
  }
});

const stepNames = ['reserve', 'dispatch transcribe', 'dispatch complete', 'dispatch synthesize', 'hand-over', 'check 1', 'check 2', 'check 3', 'charge'];
const points = [...stepNames.flatMap(name => [`before ${name}`, `after ${name}`]), ...stageList.map(stage => `during ${stage}`)];

test('whatever goes wrong at any step, nobody is charged without an answer and no unit stays held', async t => {
  const events = {
    'database error': () => { throw new Error('synthetic database failure'); },
    'sign-out': (f: Fixture) => { f.state.epoch = 2; },
    'authority lost': (f: Fixture) => { f.turns[0]!.authorized = false; },
    cancel: (_f: Fixture, abort: AbortController) => { abort.abort(); },
    'second server starts': (f: Fixture) => { assert.equal(f.openLedger().recoverInterrupted(false), 0); },
    'recovered as stopped': (f: Fixture) => { f.openLedger(false).recoverInterrupted(true); },
    crash: (f: Fixture) => { f.hooks.step = () => { throw new Error('the process is gone'); }; throw new Error('the process is gone'); },
  } satisfies Record<string, (f: Fixture, abort: AbortController) => void>;
  for (const [event, act] of Object.entries(events)) for (const point of points) {
    const label = `${event} ${point}`, f = fixture(t, { cap: 1 }), abort = new AbortController();
    let reached = false;
    f.hooks.step = at => { if (at === point && !reached) { reached = true; act(f, abort); } };
    const text = await f.raw('key-step-00001', defaultRequest, abort.signal).then(response => response.text()).catch(() => 'cut off');
    await drain();
    assert.ok(reached, `${label} was never reached`);
    delete f.hooks.step;
    const answered = text.includes(markers.reply);
    if (event === 'second server starts') assert.deepEqual([answered, f.rows()[0]?.state], [true, 'settled'], label);
    const charged = () => f.rows().some(row => row.state === 'settled');
    // From the last check on, nearly the whole answer has left, so what the person does no longer makes it free.
    const keptMost = ['sign-out', 'authority lost', 'cancel'].includes(event) && ['before check 3', 'after check 3'].includes(point);
    if (keptMost) assert.deepEqual([answered, charged()], [false, true], label);
    else if (charged()) assert.ok(answered, `${label}: charged without an answer`);
    // What a dead or disconnected server left behind is closed without a charge.
    const before = charged();
    f.openLedger(false).recoverInterrupted(true);
    assert.equal(heldRows(f), 0, label); assert.equal(charged(), before, label);
    if (answered && !before) assert.ok(['database error', 'crash', 'recovered as stopped', 'cancel'].includes(event), `${label}: unexpectedly free`);
    // A repeat runs nothing and says what became of the first turn; a new question can use the unit if it came back.
    if (event === 'sign-out' || !f.rows().length) continue;
    const calls = f.calls.length;
    assert.deepEqual(await decode(await f.send('key-step-00001')), { accounting: 'replay',
      outcome: { kind: 'not_dispatched', reason: before ? 'usage_replay_charged' : 'usage_replay_not_charged' } }, label);
    assert.equal(f.calls.length, calls, label);
    assert.equal((await decode(await f.send('key-step-00002'))).accounting, before ? 'not_reserved' : 'delivered', label);
  }
});

test('an answer nobody reads is not charged, and its unit returns at the deadline', async t => {
  const f = fixture(t, { cap: 1, deadlineMs: 200 });
  const dropped = await f.raw('key-dropped-01');
  assert.equal(dropped.status, 200); assert.equal(f.rows()[0]?.state, 'unknown');
  assert.equal((await decode(await f.send('key-dropped-02'))).outcome.kind, 'not_dispatched');
  await new Promise(resolve => setTimeout(resolve, 250));
  assert.equal(f.rows()[0]?.state, 'released');
  await assert.rejects(dropped.text(), 'an answer read after its deadline is cut off');
  // A busy server can be late to notice the deadline, so the clock is read again before anything is sent.
  const late = await f.raw('key-dropped-04'), end = performance.now() + 210;
  while (performance.now() < end);
  await assert.rejects(late.text()); assert.equal(f.rows().at(-1)?.state, 'released');
  const cancelled = await f.raw('key-dropped-03');
  await cancelled.body?.cancel();
  assert.deepEqual(f.metrics().coach_messages, { limit: 1, settled: 0, reserved: 0, unknown: 0, remaining: 1 });
});

test('somebody who takes most of an answer and leaves is charged once, unless the server is what failed', async t => {
  for (const [label, act, state] of [
    ['leaves', () => {}, 'settled'], ['signs out', (f: Fixture) => { f.state.epoch = 2; }, 'settled'],
    ['loses coaching', (f: Fixture) => { f.grantState.capabilities = []; }, 'settled'],
    ['the database fails', (f: Fixture) => { f.hooks.step = point => { if (point === 'before check 3') throw new Error('synthetic database failure'); }; }, 'released'],
    ['already given back', (f: Fixture) => { f.openLedger(false).recoverInterrupted(true); }, 'released'],
  ] as const) {
    const f = fixture(t, { cap: 1 }), reader = (await f.raw('key-most-00001')).body!.getReader();
    const first = await reader.read();
    assert.ok(new TextDecoder().decode(first.value).includes(markers.reply), label);
    assert.equal(f.rows()[0]?.state, 'unknown', 'one state holds the unit until the end');
    act(f);
    if (label === 'leaves') await reader.cancel(); else await assert.rejects(reader.read(), label);
    assert.equal(f.rows()[0]?.state, state, label);
    assert.deepEqual(f.db.prepare("SELECT settled,reserved,unknown FROM usage_counters WHERE metric='coach_messages'").get(),
      { settled: state === 'settled' ? 1 : 0, reserved: 0, unknown: 0 }, label);
  }
});

test('the charge is always the one message that was reserved, whatever a composition answers', async t => {
  for (const amount of [0, 2, 500]) {
    const f = fixture(t, { cap: 5 }), forTurn = f.configuration.forTurn;
    const app = new Hono();
    app.route('/', createStandardCoachingRoutes({ context: () => actor, lifecycle: f.lifecycle, ledger: f.wrapped, configuration: { ...f.configuration, forTurn(...given) {
      const bindings = forTurn(...given)!;
      return { ...bindings, policy: { ...bindings.policy!, resolve: () => ({ kind: 'settle', settlement: { charges: [{ metric: 'coach_messages', amount }] } }) } };
    } } }));
    const response = await app.request('/turn', { method: 'POST', body: defaultRequest, headers: { 'content-type': 'application/json', 'idempotency-key': 'key-amount-001' } });
    await response.text();
    assert.equal(f.metrics().coach_messages.settled, 1, String(amount));
  }
});

test('a blank answer is not charged and is never spoken', async t => {
  for (const blank of ['', '   ', '\n\t', '\u200b\u2060 ', '\u2800', '\u3164', '\u115f\u1160', '\uffa0', '\u{e0020}', '\u{1d159}', '\ufe0f \u00ad']) {
    const f = fixture(t, { cap: 5 });
    f.script.complete = () => ({ kind: 'succeeded', value: blank });
    const result = await decode(await f.send('key-blank-0001'));
    assert.equal(result.outcome.kind, 'unknown'); assert.equal(result.accounting, 'not_consumed');
    assert.deepEqual(result.review, { transcript: markers.transcript });
    assert.deepEqual(f.calls, ['transcribe', 'complete']); assert.deepEqual(f.metrics().coach_messages, uncharged);
  }
  for (const seen of ['?', '👍', '한\u3164', '⠃\u2800']) {
    const f = fixture(t, { cap: 5 });
    f.script.complete = () => ({ kind: 'succeeded', value: seen });
    assert.equal((await decode(await f.send('key-seen-00001'))).review?.reply, seen);
  }
});

test('a person who loses coaching while the answer is made, or before it leaves, gets no answer and is not charged', async t => {
  const during = fixture(t, { cap: 1 });
  during.hooks.step = point => { if (point === 'after dispatch complete') during.grantState.capabilities = []; };
  assert.deepEqual(await decode(await during.send('key-capability-1')), { accounting: 'not_consumed',
    outcome: { kind: 'not_dispatched', reason: 'usage_not_entitled' } });
  assert.deepEqual(during.calls, ['transcribe', 'complete']);
  const speaking = fixture(t, { cap: 1 });
  speaking.hooks.step = point => { if (point === 'during synthesize') speaking.grantState.capabilities = []; };
  assert.deepEqual(await decode(await speaking.send('key-capability-2')), { accounting: 'not_consumed',
    outcome: { kind: 'unknown', reason: 'usage_not_entitled' } });
  for (const [label, lose] of Object.entries({
    capability: (f: Fixture) => { f.grantState.capabilities = []; },
    'sign-in': (f: Fixture) => { f.state.epoch = 2; },
    disclosure: (f: Fixture) => { f.turns[0]!.authorized = false; },
    'another server': (f: Fixture) => { f.openLedger(false).recoverInterrupted(true); },
  })) {
    const f = fixture(t, { cap: 1 }), waiting = await f.raw('key-late-00001');
    lose(f);
    await assert.rejects(waiting.text(), label);
    assert.equal(f.rows()[0]?.state, 'released', label);
  }
  for (const f of [during, speaking]) assert.equal(f.rows()[0]?.state, 'released');
});

test('with limits on, coaching that keeps its own count is refused at startup, and a turn that does so is refused before it runs', async t => {
  const f = fixture(t, { cap: 1 });
  const routes = (configuration: StandardCoachingConfiguration) => createStandardCoachingRoutes({
    context: () => actor, lifecycle: f.lifecycle, configuration, ledger: f.wrapped });
  const { accounting: _accounting, ...undeclared } = f.configuration;
  refusal(() => routes(undeclared), 'standard_coaching_server_ledger_required', 503);
  refusal(() => routes({ ...f.configuration, deadlineMs: standardTurnMaxDeadlineMs + 1 }), 'standard_coaching_configuration_required', 503);
  const own = f.openLedger();
  for (const change of [{ usage: own.usage }, { trusted: own.trusted }, { policy: undefined }, 'no delivery', 'other key'] as const) {
    const app = new Hono(), label = JSON.stringify(change);
    app.onError((error, c) => c.json({ code: error instanceof DomainError ? error.code : 'unexpected' }, 503));
    app.route('/', routes({ ...f.configuration, forTurn(...given) {
      const bindings = f.configuration.forTurn(...given)!;
      if (typeof change === 'object') return { ...bindings, ...change } as typeof bindings;
      const { delivery: _delivery, ...policy } = bindings.policy!;
      return { ...bindings, policy: change === 'no delivery' ? policy
        : { ...bindings.policy!, intent: { ...policy.intent, idempotencyKey: `${policy.intent.idempotencyKey}-other` } } };
    } }));
    const response = await app.request('/turn', { method: 'POST', body: defaultRequest,
      headers: { 'content-type': 'application/json', 'idempotency-key': 'key-own-count-1' } });
    assert.deepEqual([response.status, await response.json()], [503, { code: 'standard_coaching_server_ledger_required' }], label);
  }
  assert.deepEqual(f.calls, []); assert.deepEqual(f.rows(), []);
});

test('over a real connection the turn is charged only after the answer has been written out', async t => {
  const large = { maxAudioBytes: 6_000_000, maxEnvelopeBytes: 10_000_000, maxTextCharacters: 128 };
  const f = fixture(t, { cap: 5, limits: large, deadlineMs: 60_000 });
  const server = serve({ fetch: f.app.fetch, port: 0, hostname: '127.0.0.1' });
  t.after(() => new Promise(resolve => { server.close(resolve); if ('closeAllConnections' in server) server.closeAllConnections(); }));
  if (!server.listening) await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const reply = await fetch(`http://127.0.0.1:${port}/v1/coaching/standard/turn`, { method: 'POST', body: defaultRequest,
    headers: { 'content-type': 'application/json', accept: readsDelivered, 'idempotency-key': 'key-socket-0001' } });
  assert.equal(codec.decodeResult(await reply.text()).accounting, 'delivered');
  assert.equal(f.rows()[0]?.state, 'settled');

  // More than the connection can buffer, to a client that stops reading and then goes away.
  f.script.synthesize = () => ({ kind: 'succeeded', value: { audio: new Uint8Array(large.maxAudioBytes), mediaType: 'audio/wav' } });
  const client = connect(port, '127.0.0.1');
  t.after(() => client.destroy());
  client.write(`POST /v1/coaching/standard/turn HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nIdempotency-Key: key-socket-0002\r\nContent-Length: ${Buffer.byteLength(defaultRequest)}\r\n\r\n${defaultRequest}`);
  await once(client, 'readable');
  await drain();
  assert.equal(f.rows()[1]?.state, 'unknown', 'not charged while the answer is still being sent');
  client.destroy();
  for (let i = 0; i < 1000 && f.rows()[1]?.state === 'unknown'; i++) await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(f.rows()[1]?.state, 'settled', 'most of the answer was on its way, so leaving does not make it free');
  assert.equal(f.metrics().coach_messages.settled, 2);
});

test('over a real connection a slow reader is charged once, and an answer that was cut off never completes', async t => {
  const large = { maxAudioBytes: 6_000_000, maxEnvelopeBytes: 10_000_000, maxTextCharacters: 128 };
  for (const cause of ['deadline', 'closed by another server', 'coaching removed'] as const) {
    const first = cause === 'closed by another server' ? 'released' : 'settled';
    const f = fixture(t, { cap: 2, limits: large, deadlineMs: 60_000 });
    const server = serve({ fetch: f.app.fetch, port: 0, hostname: '127.0.0.1' });
    if (!server.listening) await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    f.script.synthesize = () => ({ kind: 'succeeded', value: { audio: new Uint8Array(large.maxAudioBytes), mediaType: 'audio/wav' } });
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const slow = connect(port, '127.0.0.1');
    try {
      slow.on('error', () => {});
      slow.write(`POST /v1/coaching/standard/turn HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nIdempotency-Key: key-slow-00001\r\nContent-Length: ${Buffer.byteLength(defaultRequest)}\r\n\r\n${defaultRequest}`);
      await once(slow, 'readable');
      await drain();
      assert.equal(f.rows()[0]?.state, 'unknown', cause);
      if (cause === 'deadline') t.mock.timers.tick(60_000);
      else if (cause === 'closed by another server') f.openLedger(false).recoverInterrupted(true);
      else f.grantState.capabilities = [];
      delete f.script.synthesize;
      if (cause !== 'coaching removed') {
        assert.equal(f.rows()[0]?.state, first, cause);
        const second = await fetch(`http://127.0.0.1:${port}/v1/coaching/standard/turn`, { method: 'POST', body: defaultRequest,
          headers: { 'content-type': 'application/json', 'idempotency-key': 'key-slow-00002', connection: 'close' } });
        assert.equal((await decode(second)).review?.reply, markers.reply, cause);
      }
      // Only now does the first client read on. It gets the start of its answer and then a cut connection.
      const received: Buffer[] = []; slow.on('data', chunk => received.push(chunk)); slow.resume();
      if (!slow.closed) await once(slow, 'close');
      const text = Buffer.concat(received).toString('latin1');
      assert.match(text, /^HTTP\/1\.1 200/, cause);
      assert.equal(text.endsWith('0\r\n\r\n'), false, `${cause}: the answer must not be complete`);
      assert.throws(() => codec.decodeResult(text.slice(text.indexOf('{'))), cause);
      assert.deepEqual(f.rows().map(row => row.state), cause === 'coaching removed' ? [first] : [first, 'settled'], cause);
    } finally {
      t.mock.timers.reset(); slow.destroy();
      await new Promise(resolve => { server.close(resolve); if ('closeAllConnections' in server) server.closeAllConnections(); });
    }
  }
});

test('trusted per-turn authority revoked right after reservation releases the unit before any provider call', async t => {
  const f = fixture(t, { cap: 5 });
  f.hooks.afterReserve = () => { const turn = f.turns[0] ?? assert.fail('the turn exists'); turn.authorized = false; };
  const response = await f.send('key-revoked-001');
  assert.equal(response.status, 403); assert.equal((await body(response)).error.code, 'synthetic_authority_revoked');
  assert.deepEqual(f.calls, []);
  assert.equal(f.rows()[0]?.state, 'released');
  assert.deepEqual(f.metrics().coach_messages, { limit: 5, settled: 0, reserved: 0, unknown: 0, remaining: 5 });
});

test('aborting while the request body is held creates no reservation', async t => {
  const f = fixture(t, { cap: 5 });
  const entered = deferred(), abort = new AbortController();
  const held = new ReadableStream<Uint8Array>({ pull() { entered.resolve(); } });
  const pending = f.app.fetch(new Request(url, { method: 'POST', body: held, signal: abort.signal,
    headers: { 'content-type': 'application/json', 'idempotency-key': 'key-held-body-1' }, ...({ duplex: 'half' } as Record<string, unknown>) }));
  await entered.promise; abort.abort();
  assert.equal((await pending).status, 503);
  assert.equal(f.scopes.length, 0); assert.deepEqual(f.rows(), []); assert.deepEqual(f.calls, []);
});

test('session, epoch and lifecycle fences hold through the real ledger', async t => {
  const sessions = fixture(t, { cap: 5 });
  await sessions.send('key-fence-0001');
  const before = sessions.snapshot(), calls = sessions.calls.length;
  sessions.state.actor = { ...actor, sessionId: 'session-b' };
  const other = await sessions.send('key-fence-0001');
  assert.equal(other.status, 200);
  assert.deepEqual(await decode(other), { outcome: { kind: 'not_dispatched', reason: 'usage_key_conflict' }, accounting: 'not_reserved' });
  assert.equal(sessions.calls.length, calls); assert.deepEqual(sessions.snapshot(), before);

  const f = fixture(t, { cap: 5 });
  f.script.synthesize = () => { f.state.epoch = 2; return { kind: 'succeeded', value: speech }; };
  const bumped = await f.send('key-epoch-0001');
  assert.equal(bumped.status, 403); assert.equal((await body(bumped)).error.code, 'test_actor_revoked');
  assert.deepEqual(f.rows().map(row => [row.state, row.account_epoch]), [['released', 1]]);
  delete f.script.synthesize; f.state.actor = { ...actor, epoch: 2 };
  assert.equal((await decode(await f.send('key-epoch-0002'))).accounting, 'delivered');
  assert.deepEqual(f.rows().map(row => row.account_epoch), [1, 2]);
  assertNoTimeCharged(f);

  const inactive = fixture(t, { cap: 5 });
  inactive.state.active = false;
  assert.equal((await inactive.send('key-inactive-01')).status, 403);
  assert.deepEqual(inactive.rows(), []); assert.deepEqual(inactive.calls, []); assert.equal(inactive.scopes.length, 0);
});

test('a ledger without a policy is usage_unconfigured and never dispatches or writes', async t => {
  const f = fixture(t, { configured: false });
  const response = await f.send('key-unconfigured');
  assert.equal(response.status, 200);
  assert.deepEqual(await decode(response), { outcome: { kind: 'not_dispatched', reason: 'usage_unconfigured' }, accounting: 'not_reserved' });
  assert.deepEqual(f.calls, []); assert.ok(f.snapshot().every(table => table.rows.length === 0));
  assert.equal(f.ledger.usage.status(actor).configured, false);
});

test('a missing capability is usage_not_entitled with zero rows and no provider call', async t => {
  const f = fixture(t, { cap: 5 });
  f.grantState.capabilities = [];
  const response = await f.send('key-no-entitle');
  assert.equal(response.status, 200);
  assert.deepEqual(await decode(response), { outcome: { kind: 'not_dispatched', reason: 'usage_not_entitled' }, accounting: 'not_reserved' });
  assert.deepEqual(f.calls, []); assert.ok(f.snapshot().every(table => table.rows.length === 0));
  f.grantState.capabilities = ['cap.standard'];
  assert.equal((await decode(await f.send('key-no-entitle'))).accounting, 'delivered');
});

test('the client turn key shape std-turn:<id> is accepted and a duplicate delivery is a ledger replay', async t => {
  const uuid = 'std-turn:' + '01234567-89ab-4def-8123-456789abcdef';
  const keys = [uuid, 'std-turn:a', 'std-turn:' + 'a'.repeat(112)];
  assert.deepEqual(keys.map(key => key.length), [45, 10, 121]);
  for (const key of keys) {
    const f = fixture(t, { cap: 5 });
    const response = await f.send(key);
    assert.equal(response.status, 200, key);
    assert.equal((await decode(response)).accounting, 'delivered', key);
  }
  const f = fixture(t, { cap: 5 });
  assert.equal((await decode(await f.send(uuid))).accounting, 'delivered');
  const before = f.snapshot();
  assert.deepEqual(await decode(await f.send(uuid)), { outcome: { kind: 'not_dispatched', reason: 'usage_replay_charged' }, accounting: 'replay' });
  assert.equal(f.calls.length, 3); assert.deepEqual(f.snapshot(), before);
  assert.deepEqual(f.rows().map(row => [row.idempotency_key, row.state]), [[uuid, 'settled']]);
});

test('standard turns charge only messages and ordinary logging flags are never touched', async t => {
  const f = fixture(t, { cap: 20 });
  f.script.complete = failed('rejected'); await f.send('key-mixed-0001');
  delete f.script.complete; await f.send('key-mixed-0002');
  f.script.transcribe = failed('rejected'); await f.send('key-mixed-0003');
  delete f.script.transcribe; f.script.synthesize = failed('unknown'); await f.send('key-mixed-0004');
  assertNoTimeCharged(f);
  const status = f.ledger.usage.status(actor);
  assert.equal(status.ordinaryWorkoutExecution, 'unrestricted_by_usage_limits');
  assert.equal(status.ordinaryWorkoutLogging, 'unrestricted_by_usage_limits');
  assert.equal(status.metrics?.live_voice_ms.remaining, 9_000_000); assert.equal(status.metrics?.workout_generations.remaining, 100);
  assert.deepEqual(f.db.prepare('SELECT DISTINCT metric FROM usage_charges').all(), [{ metric: 'coach_messages' }]);
});

test('usage tables never contain the transcript, reply or audio', async t => {
  const f = fixture(t, { cap: 20 });
  await f.send('key-private-001');
  f.script.complete = failed('unknown'); await f.send('key-private-002');
  const stored = JSON.stringify(f.snapshot());
  const encodedAudio = Buffer.from(audioBytes).toString('base64');
  for (const secret of [markers.transcript, markers.reply, markers.audio, encodedAudio, Buffer.from(speech.audio).toString('base64')])
    assert.equal(stored.includes(secret), false, secret);
});

test('the factory receives the optional header and the SHA-256 of the exact request string', async t => {
  const f = fixture(t, { cap: 5 });
  await f.send('key-digest-001'); await f.send(undefined, otherRequest);
  assert.deepEqual(f.turnRequests, [{ idempotencyKey: 'key-digest-001', requestSha256: sha256(defaultRequest) },
    { idempotencyKey: f.rows()[1]?.idempotency_key, requestSha256: sha256(otherRequest) }]);
  assert.ok(f.turnRequests.every(Object.isFrozen));
  assert.notEqual(f.turnRequests[0]?.requestSha256, f.turnRequests[1]?.requestSha256);
});

test('a legacy one-argument factory still type-checks and behaves the same without the header', async t => {
  const f = fixture(t, { cap: 5 });
  const legacy: StandardCoachingConfiguration = { limits, deadlineMs: 5000,
    forTurn(scope) { return f.configuration.forTurn(scope, { idempotencyKey: 'legacy-key-01', requestSha256: 'a'.repeat(64) }, f.wrapped); } };
  const app = new Hono();
  app.onError((error, c) => error instanceof DomainError ? c.json({ error: { code: error.code } }, error.status) : c.json({ error: 'unexpected' }, 500));
  app.route('/v1/coaching/standard', createStandardCoachingRoutes({ context: () => actor, lifecycle: { assertActive() {} }, configuration: legacy }));
  const response = await app.fetch(new Request(url, { method: 'POST', body: defaultRequest, headers: { 'content-type': 'application/json' } }));
  assert.equal(response.status, 200);
  assert.equal((await decode(response)).accounting, 'settled');
  assert.deepEqual(f.rows().map(row => row.idempotency_key), ['legacy-key-01']);
});

// Binding unit ------------------------------------------------------------------------------------------------------------

const stageEvidence = (...outcomes: StandardTurnStageEvidence['outcome'][]): StandardTurnEvidence => ({
  completed: false,
  stages: stageList.map((stage, index) => ({ stage, permit: outcomes[index] === undefined ? 'not_requested' : 'granted',
    outcome: outcomes[index] ?? 'not_dispatched' })),
});
function binding(overrides: Partial<Parameters<typeof createStandardTurnUsageBinding>[0]> = {}) {
  const unused = { usage: {}, trusted: {} } as unknown as Pick<UsageLedger, 'usage' | 'trusted'>;
  return createStandardTurnUsageBinding({ ledger: unused, turn: { idempotencyKey: 'binding-key-1', requestSha256: 'a'.repeat(64) },
    subjectId: 'synthetic-subject', ...overrides });
}

test('the binding builds the exact message-only intent and refuses incomplete composition', () => {
  const built = binding(), policy = built.policy ?? assert.fail('a policy is bound');
  assert.deepEqual(policy.intent.charges, [{ metric: 'coach_messages', amount: 1 }]);
  assert.deepEqual(policy.intent.dispatchStages, ['transcribe', 'complete', 'synthesize']);
  assert.equal(policy.intent.operation, 'standard_voice_turn'); assert.equal(policy.intent.idempotencyKey, 'binding-key-1');
  assert.match(policy.intent.intentHash, /^[a-f0-9]{64}$/);
  assert.notEqual(binding({ subjectId: 'another-subject' }).policy?.intent.intentHash, policy.intent.intentHash);
  assert.notEqual(binding({ turn: { idempotencyKey: 'binding-key-1', requestSha256: 'b'.repeat(64) } }).policy?.intent.intentHash, policy.intent.intentHash);
  assert.equal(binding({ turn: { idempotencyKey: 'binding-key-2', requestSha256: 'a'.repeat(64) } }).policy?.intent.intentHash, policy.intent.intentHash);
  refusal(() => binding({ turn: { idempotencyKey: undefined, requestSha256: 'a'.repeat(64) } }), 'idempotency_key_required', 400, 'no key');
  const invalid = 'standard_coaching_usage_binding_invalid';
  refusal(() => binding({ subjectId: 'has space' }), invalid, 503, 'subject');
  refusal(() => binding({ subjectId: '' }), invalid, 503, 'empty subject');
  refusal(() => binding({ turn: { idempotencyKey: 'binding-key-1', requestSha256: 'A'.repeat(64) } }), invalid, 503, 'digest');
  refusal(() => binding({ ledger: undefined as never }), invalid, 503, 'no ledger');
  refusal(() => binding({ turn: { idempotencyKey: undefined, requestSha256: 'a'.repeat(64) }, subjectId: 'has space' }), invalid, 503, 'composition fault outranks the missing key');
});

test('the binding charges a turn with a written reply once and nothing else', () => {
  const policy = binding().policy ?? assert.fail('a policy is bound');
  const all: StandardTurnEvidence = { completed: true, stages: stageList.map(stage => ({ stage, permit: 'granted', outcome: 'succeeded' })) };
  assert.deepEqual(policy.resolve(all), { kind: 'settle', settlement: { charges: [{ metric: 'coach_messages', amount: 1 }] } });
  for (const speechOutcome of ['rejected', 'unknown', 'not_dispatched'] as const)
    assert.deepEqual(policy.resolve(stageEvidence('succeeded', 'succeeded', speechOutcome)), policy.resolve(all));
  for (const evidence of [stageEvidence(), stageEvidence('rejected'), stageEvidence('succeeded', 'rejected'), stageEvidence('succeeded', 'unknown')])
    assert.deepEqual(policy.resolve(evidence), { kind: 'not_consumed', evidenceId: 'standard-turn-undelivered-v1' });
  assert.deepEqual(policy.delivery, { deliveredEvidenceId: 'standard-turn-delivered-v1', undeliveredEvidenceId: 'standard-turn-undelivered-v1' });
});
