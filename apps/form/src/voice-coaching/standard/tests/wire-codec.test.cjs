const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '../../..');
function loader() {
  const cache = new Map();
  function load(name) {
    let file = path.resolve(root, name);
    if (!fs.existsSync(file)) file += '.ts';
    else if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.ts');
    assert.ok(file.startsWith(root + path.sep));
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} }; cache.set(file, module);
    const code = transpileCached(ts, file, fs.readFileSync(file, 'utf8'), {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    });
    new Function('require', 'module', 'exports', code)(name => {
      assert.ok(name.startsWith('.'), `Unexpected runtime dependency: ${name}`);
      return load(path.relative(root, path.resolve(path.dirname(file), name)));
    }, module, module.exports);
    return module.exports;
  }
  return load;
}
const load = loader();
const { createStandardWireCodec, StandardWireError } = load('voice-coaching/standard/wire-codec.ts');
const { createStandardWireTurn, standardTurnIdempotencyKey } = load('voice-coaching/standard/wire-turn.ts');
const { standardWireUsageReasons, standardWireUsageOutcome } = load('voice-coaching/standard/wire-usage.ts');
const { createStandardVoiceConsumer } = load('voice-coaching/standard/controller.ts');
const { VoiceSessionController, ExclusiveMicOwner } = load('voice-coaching/session-controller.ts');
const limits = { maxAudioBytes: 128, maxEnvelopeBytes: 2048, maxTextCharacters: 64 };
const codec = createStandardWireCodec(limits);
const bytes = new Uint8Array([0, 1, 2, 253, 254, 255]);
const request = '{"version":1,"kind":"request","audio":{"mediaType":"audio/wav","base64":"AAEC/f7/"}}';
const api = name => import(pathToFileURL(path.resolve(__dirname, '../../../../../../services/api/dist/src/voice-coaching', name)).href);
const apiSrc = name => import(pathToFileURL(path.resolve(__dirname, '../../../../../../services/api/dist/src', name)).href);
function deferred() { let resolve; const promise = new Promise(done => { resolve = done; }); return { resolve, promise }; }
const rejects = call => assert.throws(call, error => error instanceof StandardWireError && error.tag === 'standard_wire_error');

 test('app and API independently decode known vectors and each other across every union and optional review', async () => {
  const server = (await api('standard/wire-codec.js')).createStandardWireCodec(limits);
  for (const receiver of [codec, server]) assert.deepEqual(receiver.decodeRequest(request).audio, bytes);
  const backing = new Uint8Array([91, ...bytes, 92]);
  for (const sender of [codec, server]) {
    assert.equal(sender.encodeRequest({ audio: backing.subarray(1, 7), mediaType: 'audio/wav' }), request);
    for (const kind of ['succeeded', 'not_dispatched', 'rejected', 'unknown']) {
      for (const accounting of ['not_reserved', 'replay', 'released', 'settled', 'not_consumed', 'unknown', 'unresolved', 'delivered']) {
        for (const review of [undefined, { transcript: '' }, { transcript: 'É🧘\u0000漢', reply: '' }, { transcript: '\udfff', reply: '"\\\n' }]) {
          const outcome = kind === 'succeeded' ? { kind, value: { mediaType: 'audio/wav', audio: bytes } } : { kind, reason: '' };
          const result = { outcome, accounting, ...(review === undefined ? {} : { review }) };
          const vector = JSON.stringify({ version: 1, kind: 'result', outcome: kind === 'succeeded'
            ? { kind, value: { mediaType: 'audio/wav', base64: 'AAEC/f7/' } } : outcome,
          accounting, ...(review === undefined ? {} : { review }) });
          assert.equal(sender.encodeResult(result), vector);
          for (const receiver of [codec, server]) assert.deepEqual(receiver.decodeResult(vector), result);
        }
      }
    }
  }
});

test('app rejects malformed, noncanonical, authority-bearing, oversize and unsupported data', () => {
  for (const value of ['', 'A', 'AA', 'AA===', 'A===', 'AB==', 'AAB=', 'AA=A', 'AA-_', 'AA==\n']) {
    rejects(() => codec.decodeRequest(request.replace('AAEC/f7/', value)));
  }
  for (const wire of ['{', 'null', request.replace('"version":1', '"version":2'), request.replace('audio/wav', 'audio/mp3'),
    request.replace('"version":1', '"actor":{},"version":1'), request.replace('"base64"', '"preparation":{},"base64"')]) {
    rejects(() => codec.decodeRequest(wire));
  }
  const result = { outcome: { kind: 'unknown', reason: '\u0000é🧘' }, accounting: 'unknown' };
  const wire = codec.encodeResult(result), size = Buffer.byteLength(wire);
  const exact = createStandardWireCodec({ ...limits, maxEnvelopeBytes: size });
  assert.equal(exact.encodeResult(result), wire); assert.deepEqual(exact.decodeResult(wire), result);
  const small = createStandardWireCodec({ ...limits, maxEnvelopeBytes: size - 1 });
  rejects(() => small.encodeResult(result)); rejects(() => small.decodeResult(wire));
  rejects(() => createStandardWireCodec({ ...limits, maxAudioBytes: 5 }).decodeRequest(request));
  rejects(() => codec.encodeResult({ ...result, actor: {} }));
  rejects(() => codec.encodeResult({ ...result, review: { transcript: '', reply: undefined } }));
  rejects(() => codec.encodeResult({ ...result, review: { transcript: '', metadata: {} } }));
  rejects(() => codec.encodeResult({ ...result, review: { transcript: 'a'.repeat(65) } }));
  rejects(() => codec.encodeResult({ ...result, outcome: { kind: 'unknown', reason: '', value: {} } }));
});

function turnInput(audioBlob = new Blob([bytes], { type: 'audio/wav' })) {
  const abort = new AbortController(), account = { accountId: 'a', authSessionId: 's', accountEpoch: 1 };
  let current = true;
  return { abort, stale() { current = false; }, input: { scope: { account, isCurrent: () => current },
    fence: { ...account, generation: 1 }, sessionId: 'turn-1', audioBlob, signal: abort.signal,
    assertCurrent() { assert.equal(current, true); } } };
}

test('client bounds Blob before reading and checks cancellation/currentness around both awaits', async () => {
  let reads = 0, exchanges = 0;
  class ObservedBlob extends Blob { async arrayBuffer() { reads++; return super.arrayBuffer(); } }
  const turn = createStandardWireTurn({ limits: { ...limits, maxAudioBytes: 5 }, exchange: async () => { exchanges++; return ''; } });
  await assert.rejects(turn.run(turnInput(new ObservedBlob([bytes], { type: 'audio/wav' })).input), StandardWireError);
  assert.equal(reads, 0); assert.equal(exchanges, 0);
  for (const invalidation of ['abort', 'stale']) {
    const pending = deferred(), entered = deferred();
    class DeferredBlob extends Blob { arrayBuffer() { entered.resolve(); return pending.promise; } }
    const f = turnInput(new DeferredBlob([bytes], { type: 'audio/wav' }));
    const port = createStandardWireTurn({ limits, exchange: async () => { exchanges++; return ''; } });
    const running = port.run(f.input); await entered.promise;
    invalidation === 'abort' ? f.abort.abort() : f.stale();
    pending.resolve(bytes.buffer); await assert.rejects(running); assert.equal(exchanges, 0);
  }
  for (const invalidation of ['abort', 'stale']) {
    const pending = deferred(), entered = deferred(), f = turnInput();
    const port = createStandardWireTurn({ limits, exchange: async (wire, signal) => {
      assert.equal(wire, request); assert.equal(signal, f.abort.signal); entered.resolve(); return pending.promise;
    } });
    const running = port.run(f.input); await entered.promise;
    invalidation === 'abort' ? f.abort.abort() : f.stale();
    pending.resolve(codec.encodeResult({ outcome: { kind: 'unknown', reason: '' }, accounting: 'unknown' }));
    await assert.rejects(running);
  }
});

function wave() {
  return Uint8Array.from(Buffer.from('524946462600000057415645666d74201000000001000100803e0000007d00000200100064617461020000000000', 'hex'));
}
async function composition({ unknown = false, delayed = false, malformed = false, reserve, retry, lose, ids, fake, limited = false } = {}) {
  const { createStandardTurnController, standardTurnStages } = await api('turn-controller.js');
  const { createStandardWireHandler } = await api('standard/wire-turn.js');
  const events = [], states = [], exchanges = [], entered = deferred(), pending = deferred();
  const account = { accountId: 'original', authSessionId: 'auth', accountEpoch: 1 };
  const actor = { accountId: 'original', authUserId: 'user', sessionId: 'auth', epoch: 1 };
  const handle = { reservationId: 'reservation', actor, operation: 'standard', intentHash: 'hash', subjectId: 'subject' };
  const snapshot = {};
  const controller = createStandardTurnController({
    provider: { enabled: true,
      async transcribe(scope, input) { events.push('transcribe'); assert.deepEqual(scope.actor, actor);
        assert.deepEqual(new Uint8Array(await input.audio.arrayBuffer()), wave()); return { kind: 'succeeded', value: 'É🧘 synthetic' }; },
      async complete() { events.push('complete'); return { kind: 'succeeded', value: 'synthetic reply' }; },
      async synthesize() { events.push('synthesize'); return { kind: 'succeeded', value: { audio: wave(), mediaType: 'audio/wav' } }; },
    },
    usage: { reserve() {
      events.push('reserve');
      return reserve ? reserve(handle, snapshot) : { kind: 'new', handle, state: 'reserved', snapshot };
    },
      markDispatching(value, stage) { assert.equal(value, handle); events.push(stage + ':permit'); return { reservationId: handle.reservationId, stage, dispatchedAtMs: 1 }; },
      status() { assert.fail('unused'); } },
    trusted: { settle() { events.push('settle'); return snapshot; }, markUnknown() { events.push('unknown'); return snapshot; },
      release() { assert.fail('must not release dispatched liability'); }, reconcile(_handle, { outcome }) { assert.ok(limited); assert.equal(outcome, 'settled'); events.push('settle'); return snapshot; },
      assertDeliverable() { assert.ok(limited); } },
    policy: { intent: { operation: 'standard', idempotencyKey: 'turn', intentHash: 'hash', subjectId: 'subject',
      charges: [{ metric: 'coach_messages', amount: 1 }], dispatchStages: [...standardTurnStages] },
    ...(limited ? { delivery: { deliveredEvidenceId: 'delivered', undeliveredEvidenceId: 'undelivered' } } : {}),
    resolve: () => unknown ? { kind: 'unknown' } : { kind: 'settle', settlement: { charges: [{ metric: 'coach_messages', amount: 1 }] } } },
    prepareCompletion: async (_scope, input) => ({ text: input.transcript }),
  });
  const handler = createStandardWireHandler({ limits, controller: { async run(...input) {
    const { delivery, ...result } = await controller.run(...input);
    delivery?.delivered(); return result;
  } } });
  const mic = new ExclusiveMicOwner({ async acquire({ fence }) { return { fence,
    stopCapture() {}, stopPlayback() {}, async deactivateAudio() {}, async release() {} }; } });
  const shared = new VoiceSessionController(mic, () => {});
  const scope = { account, isCurrent: () => true };
  const consumer = createStandardVoiceConsumer({ scope, newSessionId: ids ? ids() : () => 'turn', onManual() {},
    host: { async startStandard(_scope, _id, signal) {
      const fence = await shared.start({ mode: 'standard', account, signal,
        transport: { abortPending() {}, closeTransport() {}, async requestServerStop() {} } });
      return { fence, assertCurrent() { shared.assertCurrent(fence); }, async startCapture() {},
        async finishCapture() { return new Blob([wave()], { type: 'audio/wav' }); },
        async play(blob) { events.push('play'); assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), wave()); },
        async stop(reason) { return shared.stop(reason).local; } };
    } },
    turn: fake ? { async run() { return fake; } } : createStandardWireTurn({ limits, ...(retry ? { retryUnknownResult: retry } : {}), exchange: async (wire, signal, turn) => {
      events.push('exchange'); exchanges.push({ wire, key: turn.idempotencyKey, attempt: turn.attempt });
      const loss = lose ? lose(turn.attempt) : undefined;
      if (loss === 'before') throw new Error('response lost');
      const result = await handler.run({ actor, signal, assertCurrent() { signal.throwIfAborted(); } }, wire);
      if (loss === 'after') throw new Error('response lost');
      entered.resolve();
      if (delayed) await pending.promise;
      return malformed ? '{' : result;
    } }),
  });
  consumer.subscribe(state => states.push(state));
  return { consumer, shared, scope, events, states, exchanges, entered, pending };
}

test('real server controller and shared voice consumer compose through wire with settled-only playback', async () => {
  for (const unknown of [false, true]) {
    const f = await composition({ unknown });
    try {
      await f.consumer.start(); await f.consumer.finishAndSend();
      assert.equal(f.consumer.snapshot().phase, unknown ? 'unknown' : 'completed');
      assert.equal(f.consumer.snapshot().accounting, unknown ? 'unknown' : 'settled');
      assert.equal(f.events.filter(event => event === 'play').length, unknown ? 0 : 1);
      assert.equal(f.events.filter(event => event === 'exchange').length, 1);
      assert.deepEqual(f.consumer.review(), { transcript: 'É🧘 synthetic', reply: 'synthetic reply' });
      assert.equal(JSON.stringify(f.states).includes('synthetic'), false);
    } finally { await f.consumer.dispose(); }
  }
});

test('with limits on, the answer plays although its charge is not confirmed yet', async () => {
  const f = await composition({ limited: true });
  try {
    await f.consumer.start(); await f.consumer.finishAndSend();
    assert.equal(f.consumer.snapshot().phase, 'completed'); assert.equal(f.consumer.snapshot().accounting, 'delivered');
    assert.equal(f.events.filter(event => event === 'play').length, 1);
  } finally { await f.consumer.dispose(); }
});

test('real shared generation invalidation rejects delayed response with unchanged account scope', async () => {
  const f = await composition({ delayed: true });
  try {
    await f.consumer.start(); const running = f.consumer.finishAndSend(); await f.entered.promise;
    await f.shared.stop('background').local; assert.equal(f.scope.isCurrent(), true);
    f.pending.resolve(); await running;
    assert.equal(f.consumer.snapshot().phase, 'unknown'); assert.equal(f.consumer.snapshot().accounting, 'unknown');
    assert.equal(f.events.includes('play'), false); assert.equal(f.consumer.review(), null);
    assert.equal(f.states.some(state => state.accounting === 'settled'), false);
  } finally { f.pending.resolve(); await f.consumer.dispose(); }
});

function usageVectors() {
  const accountings = ['not_reserved', 'replay', 'released', 'settled', 'not_consumed', 'unknown', 'unresolved', 'delivered'];
  const vectors = [];
  for (const [reason, entry] of Object.entries(standardWireUsageReasons)) {
    vectors.push([{ outcome: { kind: 'not_dispatched', reason }, accounting: entry.accounting }, entry.outcome]);
    for (const accounting of accountings) {
      if (accounting !== entry.accounting) vectors.push([{ outcome: { kind: 'not_dispatched', reason }, accounting }, undefined]);
    }
    for (const kind of ['rejected', 'unknown']) vectors.push([{ outcome: { kind, reason }, accounting: entry.accounting }, undefined]);
  }
  vectors.push([{ outcome: { kind: 'succeeded', value: {} }, accounting: 'settled' }, undefined]);
  for (const reason of ['toString', '__proto__', '', 7, null, undefined]) {
    vectors.push([{ outcome: { kind: 'not_dispatched', reason }, accounting: 'not_reserved' }, undefined]);
  }
  return vectors;
}

test('app and API usage vocabularies are identical and classify every vector the same way', async () => {
  const server = await api('standard/wire-usage.js');
  assert.deepEqual(standardWireUsageReasons, server.standardWireUsageReasons);
  assert.equal(Object.isFrozen(standardWireUsageReasons), true);
  assert.deepEqual(Object.keys(standardWireUsageReasons).sort(), Object.keys(server.standardWireUsageReasons).sort());
  for (const [value, expected] of usageVectors()) {
    assert.equal(standardWireUsageOutcome(value), expected);
    assert.equal(server.standardWireUsageOutcome(value), expected);
  }
});

test('every session id a turn may have gets one key the server accepts', () => {
  assert.equal(standardTurnIdempotencyKey('turn'), 'std-turn:turn');
  const uuid = '01234567-89ab-4def-8123-456789abcdef';
  assert.match(standardTurnIdempotencyKey(uuid), /^[A-Za-z0-9_.:-]{8,128}$/);
  assert.equal(standardTurnIdempotencyKey('a'.repeat(112)).length, 121);
  const unsafe = ['a b', 'a/b', 'turn/42', 'turn/43', 'a'.repeat(113), 'a'.repeat(128), `${'a'.repeat(127)}b`, 'é', 'e\u0301', '\ud800', '\ud801'];
  const keys = unsafe.map(standardTurnIdempotencyKey);
  for (const key of keys) assert.match(key, /^std-turn-id:[a-f0-9]{32}$/);
  assert.equal(new Set(keys).size, unsafe.length); assert.deepEqual(unsafe.map(standardTurnIdempotencyKey), keys);
  const many = new Set(); for (let i = 0; i < 20_000; i++) many.add(standardTurnIdempotencyKey(`turn/${i}`));
  assert.equal(many.size, 20_000);
  for (const bad of ['', ' ', 'a'.repeat(129), undefined, null, 7]) {
    assert.throws(() => standardTurnIdempotencyKey(bad), { message: 'standard_wire_key_invalid' });
  }
});

test('real server refusals reach the consumer as typed usage outcomes with no dispatch, audio, review or private detail', async () => {
  const { DomainError } = await apiSrc('errors.js');
  const marker = 'PRIVATE-MARKER-9a2e';
  const rows = [
    [new DomainError(429, 'usage_limit_exceeded', `${marker} message`, { marker }), 'limit_reached', 'not_reserved'],
    [new DomainError(403, 'usage_capability_denied', marker, { marker }), 'not_entitled', 'not_reserved'],
    [new DomainError(503, 'usage_unconfigured', marker), 'unconfigured', 'not_reserved'],
    [new DomainError(503, 'usage_operation_unconfigured', marker), 'unconfigured', 'not_reserved'],
    [new DomainError(503, 'usage_rights_unconfigured', marker), 'unconfigured', 'not_reserved'],
    [new DomainError(503, 'usage_provider_unconfigured', marker), 'unconfigured', 'not_reserved'],
    [new DomainError(409, 'usage_idempotency_mismatch', marker), 'key_conflict', 'not_reserved'],
    [new DomainError(403, 'usage_actor_mismatch', marker), 'key_conflict', 'not_reserved'],
    [new Error(marker), 'unavailable', 'unresolved'],
  ];
  for (const [failure, usage, accounting] of rows) {
    const f = await composition({ limited: true, reserve() { throw failure; } });
    try {
      await f.consumer.start(); await f.consumer.finishAndSend();
      assert.deepEqual(f.consumer.snapshot(), { reviewAvailable: false, phase: 'failed', cleanup: 'released',
        failure: 'turn_not_dispatched', outcome: 'not_dispatched', accounting, usage }, failure.code ?? 'error');
      assert.deepEqual(f.events, ['exchange', 'reserve']);
      assert.equal(f.consumer.review(), null);
      assert.equal(JSON.stringify(f.states).includes(marker), false);
    } finally { await f.consumer.dispose(); }
  }
});

test('a duplicate delivery is reported as replayed with no audio or review', async () => {
  for (const [state, usage] of [['settled', 'replayed_charged'], ['released', 'replayed_not_charged'],
    ['reserved', 'replayed'], ['dispatching', 'replayed'], ['unknown', 'replayed']]) {
    const f = await composition({ limited: true, reserve: (handle, snapshot) => ({ kind: 'replay', handle, state, snapshot }) });
    try {
      await f.consumer.start(); await f.consumer.finishAndSend();
      assert.deepEqual(f.consumer.snapshot(), { reviewAvailable: false, phase: 'failed', cleanup: 'released',
        failure: 'turn_not_dispatched', outcome: 'not_dispatched', accounting: 'replay', usage });
      assert.equal(f.events.includes('play'), false); assert.equal(f.consumer.review(), null);
    } finally { await f.consumer.dispose(); }
  }
});

test('the consumer accepts a usage outcome only from a known name on a not-dispatched result', async () => {
  const refused = (outcome, usage) => ({ outcome, accounting: 'not_reserved', ...(usage === undefined ? {} : { usage }) });
  const rows = [
    [refused({ kind: 'not_dispatched', reason: 'x' }, 'limit_reached'), 'limit_reached'],
    [refused({ kind: 'not_dispatched', reason: 'x' }, 'invented'), undefined],
    [refused({ kind: 'not_dispatched', reason: 'x' }, 'toString'), undefined],
    [refused({ kind: 'not_dispatched', reason: 'x' }), undefined],
    [refused({ kind: 'rejected', reason: 'x' }, 'limit_reached'), undefined],
    [refused({ kind: 'unknown', reason: 'x' }, 'limit_reached'), undefined],
  ];
  for (const [result, expected] of rows) {
    const f = await composition({ fake: result });
    try {
      await f.consumer.start(); await f.consumer.finishAndSend();
      assert.equal(f.consumer.snapshot().usage, expected, JSON.stringify(result));
    } finally { await f.consumer.dispose(); }
  }
});

test('the consumer keeps a reset time only for a reached limit', async () => {
  const result = (usage, usageResetsAtMs) => ({ outcome: { kind: 'not_dispatched', reason: 'x' }, accounting: 'not_reserved', usage, usageResetsAtMs });
  for (const [value, expected] of [[result('limit_reached', 5), 5], [result('limit_reached', 1.5), undefined], [result('limit_reached', '5'), undefined],
    [result('limit_reached', -1), undefined], [result('not_entitled', 5), undefined]]) {
    const f = await composition({ fake: value });
    try {
      await f.consumer.start(); await f.consumer.finishAndSend();
      assert.equal(f.consumer.snapshot().usageResetsAtMs, expected);
    } finally { await f.consumer.dispose(); }
  }
  for (const [usage, available, expected] of [['limit_reached', true, true], ['limit_reached', 'yes', undefined], ['not_entitled', true, undefined]]) {
    const f = await composition({ fake: { ...result(usage), usageAvailableNow: available } });
    try {
      await f.consumer.start(); await f.consumer.finishAndSend();
      assert.equal(f.consumer.snapshot().usageAvailableNow, expected);
    } finally { await f.consumer.dispose(); }
  }
});

test('every coaching request that did not play in full explains what happened and whether it counted', () => {
  const { standardCoachingNotice } = load('voice-coaching/standard/notice.ts');
  const failed = { phase: 'failed', cleanup: 'released', reviewAvailable: false, outcome: 'not_dispatched', accounting: 'not_reserved' };
  const limited = { ...failed, usage: 'limit_reached', usageResetsAtMs: Date.UTC(2026, 10, 1, 4) };
  assert.deepEqual(standardCoachingNotice(limited, 'America/New_York'), { title: 'You’ve reached your coaching limit',
    message: 'You can ask your coach again on November 1 at 12:00 AM. This request didn’t count. You can still log workouts.' });
  assert.match(standardCoachingNotice(limited, 'America/Los_Angeles').message, /on October 31 at 9:00.PM\./);
  // Without proof that everything was used, no limit or month is mentioned.
  assert.deepEqual(standardCoachingNotice({ ...failed, usage: 'limit_reached' }), { title: 'Your coach couldn’t take that question',
    message: 'This request didn’t count. Try again in a few minutes. You can still log workouts.' });
  assert.deepEqual(standardCoachingNotice({ ...failed, usage: 'limit_reached', usageAvailableNow: true }),
    { title: 'You can ask your coach again now', message: 'This request didn’t count. Ask your question again.' });
  const usages = Object.values(standardWireUsageReasons).map(entry => entry.outcome);
  for (const usage of usages) assert.ok(standardCoachingNotice({ ...failed, usage })?.message, usage);
  assert.equal(new Set(usages.map(usage => standardCoachingNotice({ ...failed, usage }).title)).size, usages.length);
  for (const accounting of ['released', 'not_consumed'])
    assert.match(standardCoachingNotice({ ...failed, outcome: 'rejected', accounting }).message, /didn’t count/);
  // Every message takes exactly one of three positions, and only a known charge or refund is stated as a fact.
  const position = snapshot => {
    const { message } = standardCoachingNotice({ cleanup: 'released', reviewAvailable: false, ...snapshot });
    const found = [[/not sure yet whether this request counted/, 'unsure'], [/This request didn’t count\./, 'free'], [/usually counts\./, 'unconfirmed'],
      [/This request counted\.|it counted once/, 'charged']].filter(([pattern]) => pattern.test(message)).map(([, name]) => name);
    assert.equal(found.length, 1, message); return found[0];
  };
  const sent = { phase: 'failed', outcome: 'unknown', failure: 'turn_unknown' };
  for (const [snapshot, expected] of [
    [{ ...sent, accounting: 'unknown' }, 'unsure'], [{ ...sent, accounting: 'unresolved' }, 'unsure'],
    [{ phase: 'unknown', outcome: 'succeeded', failure: 'accounting_unresolved', accounting: 'unresolved', reviewAvailable: true }, 'unsure'],
    [{ phase: 'idle', outcome: 'unknown', accounting: 'unknown' }, 'unsure'],
    [{ ...failed, usage: 'unavailable', accounting: 'unresolved' }, 'unsure'], [{ ...failed, usage: 'replayed', accounting: 'replay' }, 'unsure'],
    [{ ...failed, usage: 'replayed_charged', accounting: 'replay' }, 'charged'], [{ ...failed, usage: 'replayed_not_charged', accounting: 'replay' }, 'free'],
    [{ phase: 'failed', outcome: 'succeeded', failure: 'playback_failed', accounting: 'settled' }, 'charged'],
    [{ phase: 'failed', outcome: 'succeeded', failure: 'playback_failed', accounting: 'settled', reviewAvailable: true }, 'charged'],
    [{ phase: 'failed', outcome: 'rejected', failure: 'turn_rejected', accounting: 'settled', reviewAvailable: true }, 'charged'],
    [{ phase: 'cleanup_incomplete', outcome: 'succeeded', failure: 'cleanup_failed', accounting: 'settled' }, 'charged'],
    [{ phase: 'failed', outcome: 'succeeded', failure: 'playback_failed', accounting: 'delivered', reviewAvailable: true }, 'unconfirmed'],
    [{ phase: 'failed', outcome: 'rejected', failure: 'turn_rejected', accounting: 'delivered', reviewAvailable: true }, 'unconfirmed'],
    [{ phase: 'cleanup_incomplete', outcome: 'succeeded', failure: 'cleanup_failed', accounting: 'delivered' }, 'unconfirmed'],
    [{ phase: 'failed', outcome: 'succeeded', failure: 'playback_failed', accounting: 'not_consumed', reviewAvailable: true }, 'free'],
    [{ phase: 'failed', failure: 'capture_failed' }, 'free'], [{ phase: 'unavailable', failure: 'host_unavailable' }, 'free'],
  ]) assert.equal(position(snapshot), expected, JSON.stringify(snapshot));
  for (const quiet of [{ phase: 'idle' }, { phase: 'capturing' }, { phase: 'completed', outcome: 'succeeded', accounting: 'settled' }, { phase: 'completed', outcome: 'succeeded', accounting: 'delivered' },
    { phase: 'idle', outcome: 'succeeded', accounting: 'settled' }, { phase: 'idle', outcome: 'succeeded', accounting: 'not_consumed' }, { phase: 'failed', failure: 'session_changed' }])
    assert.equal(standardCoachingNotice({ cleanup: 'released', reviewAvailable: false, ...quiet }), null, JSON.stringify(quiet));
});

test('a later turn does not inherit the usage outcome of an earlier one', async () => {
  let reserves = 0;
  const f = await composition({ ids: () => { let n = 0; return () => `turn-${++n}`; },
    reserve: (handle, snapshot) => {
      if (++reserves === 1) throw new Error('first reservation fails');
      return { kind: 'new', handle, state: 'reserved', snapshot };
    } });
  try {
    await f.consumer.start(); await f.consumer.finishAndSend();
    assert.equal(f.consumer.snapshot().usage, 'unavailable');
    await f.consumer.stop('user_stop'); await f.consumer.start();
    assert.equal(Object.hasOwn(f.consumer.snapshot(), 'usage'), false);
    await f.consumer.finishAndSend();
    assert.equal(f.consumer.snapshot().accounting, 'settled'); assert.equal(Object.hasOwn(f.consumer.snapshot(), 'usage'), false);
  } finally { await f.consumer.dispose(); }
});

test('one same-key retry after a lost response is a ledger replay: one charge, identical bytes, no audio', async () => {
  let reserves = 0;
  const f = await composition({ limited: true, retry: () => true, lose: attempt => attempt === 1 ? 'after' : undefined,
    reserve: (handle, snapshot) => ++reserves === 1
      ? { kind: 'new', handle, state: 'reserved', snapshot } : { kind: 'replay', handle, state: 'settled', snapshot } });
  try {
    await f.consumer.start(); await f.consumer.finishAndSend();
    assert.equal(f.exchanges.length, 2);
    assert.equal(f.exchanges[0].wire, f.exchanges[1].wire);
    assert.equal(f.exchanges[0].key, 'std-turn:turn'); assert.equal(f.exchanges[1].key, 'std-turn:turn');
    assert.deepEqual(f.exchanges.map(entry => entry.attempt), [1, 2]);
    assert.deepEqual(f.events.filter(event => ['transcribe', 'complete', 'synthesize', 'settle'].includes(event)),
      ['transcribe', 'complete', 'synthesize', 'settle']);
    const snapshot = f.consumer.snapshot();
    assert.equal(snapshot.accounting, 'replay'); assert.equal(snapshot.usage, 'replayed_charged');
    assert.equal(f.events.includes('play'), false); assert.equal(f.consumer.review(), null);
  } finally { await f.consumer.dispose(); }
});

test('a retry whose first request never arrived runs the turn once and plays it', async () => {
  const f = await composition({ retry: () => true, lose: attempt => attempt === 1 ? 'before' : undefined });
  try {
    await f.consumer.start(); await f.consumer.finishAndSend();
    assert.equal(f.exchanges.length, 2); assert.equal(f.exchanges[0].key, f.exchanges[1].key);
    assert.equal(f.consumer.snapshot().phase, 'completed'); assert.equal(f.consumer.snapshot().accounting, 'settled');
    assert.equal(f.events.filter(event => event === 'reserve').length, 1);
    assert.equal(f.events.filter(event => event === 'settle').length, 1);
    assert.equal(f.events.filter(event => event === 'play').length, 1);
  } finally { await f.consumer.dispose(); }
});

test('retry is off by default and never follows a false or throwing predicate, abort, stale scope or a second loss', async () => {
  async function run({ predicate, before } = {}) {
    const f = turnInput(), seen = [];
    const port = createStandardWireTurn({ limits, ...(predicate ? { retryUnknownResult: predicate } : {}),
      exchange: async (wire, _signal, turn) => {
        seen.push({ wire, key: turn.idempotencyKey, attempt: turn.attempt });
        if (turn.attempt === 1 && before) before(f);
        throw new Error('lost');
      } });
    await assert.rejects(port.run(f.input));
    return seen;
  }
  assert.equal((await run()).length, 1);
  assert.equal((await run({ predicate: () => false })).length, 1);
  assert.equal((await run({ predicate: () => 'true' })).length, 1);
  assert.equal((await run({ predicate: () => { throw new Error('predicate failure'); } })).length, 1);
  assert.equal((await run({ predicate: () => true, before: f => f.abort.abort() })).length, 1);
  assert.deepEqual((await run({ predicate: () => true, before: f => f.stale() })).map(entry => entry.attempt), [1]);
  const twice = await run({ predicate: () => true });
  assert.deepEqual(twice.map(entry => entry.attempt), [1, 2]);
  assert.equal(twice[0].wire, twice[1].wire); assert.equal(twice[0].key, twice[1].key);
});

test('two consecutive turns on one consumer use different keys', async () => {
  const f = await composition({ ids: () => { let n = 0; return () => `turn-${++n}`; } });
  try {
    await f.consumer.start(); await f.consumer.finishAndSend(); await f.consumer.stop('user_stop');
    await f.consumer.start(); await f.consumer.finishAndSend();
    assert.deepEqual(f.exchanges.map(entry => entry.key), ['std-turn:turn-1', 'std-turn:turn-2']);
  } finally { await f.consumer.dispose(); }
});

test('cancelled and malformed post-dispatch responses never retry, release liability, expose review or play', async () => {
  for (const cancel of [false, true]) {
    const f = await composition({ delayed: cancel, malformed: !cancel });
    try {
      await f.consumer.start(); const running = f.consumer.finishAndSend(); await f.entered.promise;
      if (cancel) { await f.consumer.stop('user_stop'); f.pending.resolve(); }
      await running;
      assert.equal(f.consumer.snapshot().accounting, 'unknown'); assert.equal(f.events.includes('play'), false);
      assert.equal(f.events.filter(event => event === 'exchange').length, 1);
      assert.equal(f.consumer.review(), null);
    } finally { f.pending.resolve(); await f.consumer.dispose(); }
  }
});
