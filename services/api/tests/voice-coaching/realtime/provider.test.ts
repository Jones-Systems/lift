import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Hono } from 'hono';
import type WebSocket from 'ws';
import { DomainError } from '../../../src/errors.js';
import { safetyReply } from '../../../src/coach/rules.js';
import type { GroundedAnswer } from '../../../src/grounding/answer.js';
import { openLiveJournal } from '../../../src/voice-coaching/realtime/journal.js';
import { classifyRealtimeFailure, createDisabledRealtimeProvider, createLiveProvider } from '../../../src/voice-coaching/realtime/provider.js';
import { unavailable } from '../../../src/voice-coaching/realtime/screen.js';
import { liveRoutes } from '../../../src/voice-coaching/realtime/routes.js';
import { createLiveSessions } from '../../../src/voice-coaching/realtime/sessions.js';
import { personWarning } from '../../../src/coach/person-warning.js';
import { aboutFamily, calm, cue, emergencies, sameDay, sameDayReply, urgent } from '../person-messages.js';

const actor = { accountId: 'fixture-account', authUserId: 'fixture-user', sessionId: 'fixture-session', epoch: 1 };
const offer = 'v=0\r\nm=audio 9 RTP/AVP 0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';
const session = { id: 'live_fixture', expires_at: Math.floor(Date.now() / 1000) + 7200 };
const accepted = { session: { id: session.id }, transport: { type: 'webrtc', sdp: 'synthetic-answer' } };
const settings = { apiKey: 'synthetic', voice: 'marin', model: 'gpt-live-1.2' };
const signal = new AbortController().signal;
const flush = () => new Promise<void>(resolve => setImmediate(resolve));

class Sideband extends EventEmitter {
  readyState = 1;
  sent: Record<string, string>[] = [];
  send(text: string) { this.sent.push(JSON.parse(text)); }
  ping() { this.emit('pong'); }
  terminate() { this.readyState = 3; this.emit('close'); }
  receive(type: string, fields = {}) { this.emit('message', Buffer.from(JSON.stringify({ type, event_id: randomUUID(), ...fields })), false); }
  input(delta: string, fields = {}) { this.receive('session.input_transcript.delta', { delta, start_ms: 10, end_ms: 100, ...fields }); }
  output(delta: string, fields = {}) { this.receive('session.output_transcript.delta', { delta, start_ms: 101, end_ms: 200, ...fields }); }
  delegate(id: string) { this.receive('session.delegation.created', { delegation: { id, target: 'client' }, offset_ms: 125 }); }
  closed() {
    this.receive('session.closed', { event_id: 'final', session, reason: 'close_requested',
      usage: { seconds: 33, active_seconds: 30, paused_seconds: 3 } });
  }
}

function fixture(t: TestContext, path = ':memory:') {
  const journal = openLiveJournal(path, 'fixture');
  const key = randomUUID(), operation = journal.operation(actor.accountId, key);
  const sockets: Sideband[] = [], posts: RequestInit[] = [], reports: string[] = [];
  const state = {
    now: 0, valid: true, allowed: true, grounded: true, disclosed: true, requests: 0,
    autoOpen: true, gap: false, transcripts: [] as string[], commentaries: 0,
    respond: async () => Response.json(accepted, { status: 201 }),
  };
  const provider = createLiveProvider(settings, {
    async post(url, init) {
      assert.equal(url, 'https://api.openai.com/v1/live/sessions');
      posts.push(init!);
      return state.respond();
    },
    socket(url, options) {
      assert.equal(url, 'wss://api.openai.com/v1/live/sessions/' + session.id + '/attach');
      assert.deepEqual(options.headers, { Authorization: 'Bearer synthetic' });
      const socket = new Sideband();
      sockets.push(socket);
      if (state.autoOpen) queueMicrotask(() => socket.emit('open'));
      return socket as unknown as WebSocket;
    },
  });
  const sessions = createLiveSessions({
    provider, journal, now: () => state.now, report: reason => reports.push(reason),
    lifecycle: { assertActive() { if (!state.valid) throw new DomainError(401, 'revoked'); } },
    authorize() { if (!state.allowed) throw new DomainError(403, 'forbidden'); },
    grounding: (_scope, transcript) => state.grounded ? {
      grounding: {
        host: { configured: true, answer() {
          state.requests++;
          state.transcripts.push(transcript);
          return { status: state.gap ? 'gap' : 'informative' } as GroundedAnswer;
        } },
        request: { retrieval: { query: 'synthetic', topic: 'EXU-B5', access: 'full', limit: 1 },
          context: { revision: 'one', facts: [], supersedesRevision: null } },
        assertAuthorized() {}, assertDisclosureAllowed() { assert.ok(state.disclosed); },
        maxTextCharacters: 1024, maxProviderTextBytes: 4096,
      },
      commentary(text) {
        state.commentaries++;
        if (!state.gap) assert.match(text, /informative/);
        return 'Approved reply.';
      },
    } : undefined,
  });
  t.after(() => sessions.close());
  const active = () => sockets.at(-1)!;
  const start = async () => {
    const answer = await sessions.start(actor, key, offer, signal);
    assert.equal(answer.sdp, accepted.transport.sdp);
    active().receive('session.started', { session });
    return active();
  };
  return { sessions, provider, journal, key, operation, sockets, posts, reports, state, active, start,
    advance(ms: number) { state.now += ms; sessions.tick(); },
    status: (action: 'events' | 'stop' | 'resume' = 'events', revision = -1, warningId = '') =>
      sessions.status(actor, key, action, signal, revision, warningId) };
}

test('default provider checks the original scope and cannot create or control a session', async () => {
  const abort = new AbortController();
  let checks = 0;
  const scope = { actor, signal: abort.signal, assertCurrent() { checks++; abort.signal.throwIfAborted(); } };
  const provider = createDisabledRealtimeProvider();
  assert.deepEqual(provider.capability, { available: false, provider: 'openai-live', reason: 'transport_policy_pending' });
  const attempt = () => provider.createCall(scope, { safetyId: 'synthetic', offer }, () => assert.fail());
  assert.deepEqual(await attempt(), { kind: 'not_dispatched', reason: 'transport_policy_pending' });
  assert.throws(() => provider.attach('synthetic', { ready() {}, lost() {}, event() {}, heartbeat() {} }), /live_disabled/);
  abort.abort();
  await assert.rejects(attempt());
  assert.equal(checks, 2);
});

test('possible dispatch remains unknown without documented rejection evidence', () => {
  assert.deepEqual(classifyRealtimeFailure({ dispatch: 'may_have_been_sent', rejection: 'unproved' }), {
    kind: 'unknown', reason: 'provider_effect_unconfirmed',
  });
  assert.equal(classifyRealtimeFailure({ dispatch: 'not_sent' }).kind, 'not_dispatched');
  assert.equal(classifyRealtimeFailure({ dispatch: 'may_have_been_sent', rejection: 'documented_no_effect' }).kind, 'rejected');
});

test('a failed scope check before dispatch produces a not-sent outcome without a POST', async t => {
  const f = fixture(t);
  const scope = { actor, signal, assertCurrent() { throw new Error('revoked'); } };
  const result = await f.provider.createCall(scope, { safetyId: 'synthetic', offer }, () => assert.fail());
  assert.equal(result.kind, 'not_dispatched');
  assert.equal(f.posts.length, 0);
});

for (const failure of ['not_dispatched', 'revoked scope']) {
  test(failure + ' frees the account for a new operation and retains the duplicate guard', async t => {
    const f = fixture(t), create = f.provider.createCall;
    f.provider.createCall = async (...args) => {
      if (failure === 'not_dispatched') return { kind: 'not_dispatched', reason: 'not_sent' };
      f.state.valid = false;
      return create(...args);
    };
    await assert.rejects(f.start(), (e: unknown) => e instanceof DomainError && e.status === 503 && e.code === 'live_start_refused');
    assert.equal(f.posts.length, 0);
    assert.deepEqual(f.journal.pending(), []);
    assert.equal(f.sessions.pending, false);
    assert.deepEqual(f.reports, []);
    f.provider.createCall = create;
    f.state.valid = true;
    await assert.rejects(f.start(), /already_requested/);
    const next = await f.sessions.start(actor, randomUUID(), offer, signal);
    assert.equal(next.sdp, accepted.transport.sdp);
    assert.equal(f.posts.length, 1);
  });
}

test('an unexpected creation exception keeps the account reserved for reconciliation', async t => {
  const f = fixture(t);
  f.provider.createCall = async () => { throw new Error('unexpected provider failure'); };
  await assert.rejects(f.start(), { status: 503, code: 'live_start_unconfirmed' });
  assert.deepEqual(f.reports, ['live_create_unknown']);
  assert.deepEqual(f.journal.pending(), [{ operation: f.operation, provider: null }]);
  assert.equal(f.sessions.pending, true);
  await assert.rejects(f.sessions.start(actor, randomUUID(), offer, signal), /already_requested/);
});

test('presence starts after an 8s creation and 3s attach, while the hour includes both', async t => {
  const f = fixture(t);
  f.state.autoOpen = false;
  f.state.respond = async () => {
    f.advance(8000);
    return Response.json(accepted, { status: 201 });
  };
  const starting = f.sessions.start(actor, f.key, offer, signal);
  await flush();
  const socket = f.active();
  f.advance(3000);
  socket.emit('open');
  assert.deepEqual(await starting, { sdp: accepted.transport.sdp, remainingMs: 3600000 - 11000 });
  f.advance(9999);
  assert.deepEqual(socket.sent, []);
  f.advance(1);
  assert.deepEqual(socket.sent, [{ type: 'session.close' }]);
});

test('authenticated route binds one account, filters capabilities and never sends account data or credentials through SDP', async t => {
  const f = fixture(t);
  const app = new Hono();
  app.onError((e, c) => c.json({}, e instanceof DomainError ? e.status : 503));
  app.route('/v1/coaching/live', liveRoutes(f.sessions, c => c.req.header('authorization') ? actor : { ...actor, sessionId: '' }));
  const request = (body: object, token = true) => app.request('/v1/coaching/live/session', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'synthetic' } : {}) },
    body: JSON.stringify(body),
  });
  const input = { operationId: f.key, action: 'start', sdp: offer };
  assert.equal((await request(input, false)).status, 401);
  assert.equal((await request({ ...input, accountId: 'other' })).status, 400);
  assert.equal((await request({ ...input, sdp: offer + 'm=video 9\r\n' })).status, 400);
  f.state.allowed = false;
  assert.equal((await request(input)).status, 403);
  f.state.allowed = true;
  const responses = await Promise.all([request(input), request(input), request({ ...input, operationId: randomUUID() })]);
  assert.deepEqual(responses.map(r => r.status), [200, 409, 409]);
  assert.equal(f.posts.length, 1);
  assert.equal(responses[0]!.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await responses[0]!.json(), { sdp: 'synthetic-answer', remainingMs: 3600000 });
  const body = JSON.parse(String(f.posts[0]!.body));
  assert.deepEqual(body.transport, { type: 'webrtc', sdp: offer });
  assert.equal(body.session.store, false);
  assert.equal(body.session.model, settings.model);
  assert.equal(body.session.audio.output.voice, settings.voice);
  assert.equal(body.session.delegation.type, 'client');
  assert.deepEqual(body.session.client.data_channel.allowed_client_events, []);
  assert.match(body.session.safety_identifier, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(JSON.stringify(body), /fixture-account|fixture-user/);
  await assert.rejects(f.sessions.status({ ...actor, sessionId: 'other' }, f.key, 'stop', signal), /live_unavailable/);
  assert.equal(f.active().sent.length, 0);
});

test('the server clock warns and closes after one hour even with ongoing presence and zero usage', async t => {
  const f = fixture(t), socket = await f.start();
  for (let i = 1; i < 720; i++) {
    f.advance(5000);
    const result = await f.status();
    assert.equal(result.remainingMs, 3600000 - i * 5000);
    assert.equal(result.warningSeconds, i >= 708 ? 60 : i >= 660 ? 300 : null);
  }
  assert.deepEqual(socket.sent, []);
  f.advance(5000);
  assert.deepEqual(socket.sent, [{ type: 'session.close' }]);
  assert.equal((await f.status()).state, 'ending');
  assert.equal(f.journal.final(f.operation), undefined);
  socket.closed();
  assert.equal((await f.status()).state, 'closed');
});

test('a provider close ends early and only the terminal cumulative total settles', async t => {
  const f = fixture(t), socket = await f.start();
  for (const seconds of [12, 15, 15]) socket.receive('session.usage.updated', { usage: { seconds } });
  assert.equal(f.journal.final(f.operation), undefined);
  assert.equal((await f.status()).billableSeconds, 15);
  socket.closed();
  assert.deepEqual(f.journal.final(f.operation), { terminal: 'final', seconds: 33, active_seconds: 30, paused_seconds: 3 });
  assert.equal(socket.sent.length, 0);
  assert.equal(f.journal.pending().length, 0);
  await assert.rejects(f.start(), /already_requested/);
});

for (const reason of ['provider expiry', 'app crash', 'session revoked', 'rights revoked', 'server drain']) {
  test('the server stops on ' + reason, async t => {
    const f = fixture(t), socket = await f.start();
    switch (reason) {
      case 'provider expiry': socket.receive('session.updated', { session: { ...session, expires_at: 1 } }); break;
      case 'app crash': f.advance(10_000); break;
      case 'session revoked': f.state.valid = false; break;
      case 'rights revoked': f.state.allowed = false; break;
      case 'server drain': f.sessions.drain(); break;
    }
    f.sessions.tick();
    assert.deepEqual(socket.sent, [{ type: 'session.close' }]);
    assert.equal(f.journal.pending().length, 1);
  });
}

test('late creation after revocation retains the ID and closes without releasing SDP', async t => {
  const f = fixture(t);
  f.state.respond = async () => { f.state.valid = false; return Response.json(accepted); };
  await assert.rejects(f.start(), /unconfirmed/);
  assert.deepEqual(f.active().sent, [{ type: 'session.close' }]);
  assert.equal(f.journal.pending()[0]?.provider, session.id);
});

test('uncertain dispatch survives restart without an automatic retry or a replacement', async t => {
  const root = mkdtempSync(join(tmpdir(), 'live-unknown-'));
  const path = join(root, 'calls');
  const first = fixture(t, path);
  first.state.respond = async () => Response.json({}, { status: 500 });
  await assert.rejects(first.start(), /unconfirmed/);
  assert.deepEqual(first.reports, ['live_create_unknown']);
  first.sessions.close();
  const second = fixture(t, path);
  await assert.rejects(second.start(), /already_requested/);
  assert.equal(second.posts.length, 0);
  second.sessions.close();
  t.after(() => rmSync(root, { recursive: true, force: true }));
});

for (const status of [400, 401, 403, 404, 429]) {
  test('a documented ' + status + ' refusal frees the account but never repeats the same request', async t => {
    const f = fixture(t);
    f.state.respond = async () => Response.json({ error: { message: 'Refused', type: 'invalid_request_error', param: 'session.model', code: null } }, { status });
    await assert.rejects(f.start(), (e: unknown) => e instanceof DomainError && e.status === 503 && e.code === 'live_start_refused');
    assert.deepEqual(f.reports, []);
    assert.deepEqual(f.journal.pending(), []);
    assert.equal(f.sessions.pending, false);
    assert.equal((await f.status('stop')).state, 'closed');
    f.state.respond = async () => Response.json(accepted, { status: 201 });
    await assert.rejects(f.start(), /already_requested/);
    assert.equal(f.posts.length, 1);
    const next = randomUUID();
    assert.equal((await f.sessions.start(actor, next, offer, signal)).sdp, accepted.transport.sdp);
    assert.equal(f.posts.length, 2);
    assert.equal(f.journal.pending()[0]?.operation, f.journal.operation(actor.accountId, next));
  });
}

test('a refusal survives restart without holding the account or repeating the request', async t => {
  const root = mkdtempSync(join(tmpdir(), 'live-refused-')), path = join(root, 'calls');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const first = fixture(t, path);
  first.state.respond = async () => new Response('Too many requests', { status: 429 });
  await assert.rejects(first.start(), /did not start/);
  first.sessions.close();
  const second = fixture(t, path);
  await assert.rejects(second.sessions.start(actor, first.key, offer, signal), /already_requested/);
  await second.start();
  assert.equal(second.posts.length, 1);
  assert.deepEqual([...first.reports, ...second.reports], []);
  second.sessions.close();
});

const error = { error: { message: 'Failed' } };
const dropped = (status: number) => new Response(new ReadableStream({
  start(controller) { controller.enqueue(new TextEncoder().encode('{"error":')); controller.error(new Error('dropped')); },
}), { status });
for (const [name, respond] of Object.entries<() => Response>({
  'a server error': () => Response.json(error, { status: 500 }),
  'an overloaded server': () => Response.json(error, { status: 503 }),
  'an undocumented conflict': () => Response.json(error, { status: 409 }),
  'an undocumented 422': () => Response.json(error, { status: 422 }),
  'a request timeout status': () => Response.json(error, { status: 408 }),
  'a local timeout': () => { throw new DOMException('timeout', 'TimeoutError'); },
  'a dropped connection': () => { throw new TypeError('fetch failed'); },
  'a refusal cut off mid-body': () => dropped(429),
  'a success without an ID': () => Response.json({}, { status: 201 }),
  'a success that is not JSON': () => new Response('created', { status: 201 }),
  'a refusal naming an unusable session': () => Response.json({ ...error, session: { id: 'not usable!' } }, { status: 400 }),
})) {
  test(name + ' keeps the account reserved for reconciliation', async t => {
    const f = fixture(t);
    f.state.respond = async () => respond();
    await assert.rejects(f.start(), /unconfirmed/);
    assert.deepEqual(f.reports, ['live_create_unknown']);
    assert.deepEqual(f.journal.pending(), [{ operation: f.operation, provider: null }]);
    await assert.rejects(f.sessions.start(actor, randomUUID(), offer, signal), /already_requested/);
    assert.equal(f.posts.length, 1);
  });
}

test('a client error that carries a session ID is saved and closed, not released', async t => {
  const f = fixture(t);
  f.state.respond = async () => Response.json({ ...error, session: { id: session.id } }, { status: 429 });
  await assert.rejects(f.start(), /unconfirmed/);
  await flush();
  assert.deepEqual(f.active().sent, [{ type: 'session.close' }]);
  assert.equal(f.journal.pending()[0]?.provider, session.id);
  assert.deepEqual(f.reports, []);
});

test('exclusive owner recovers interrupted calls only to close and wait for final provider evidence', async t => {
  const root = mkdtempSync(join(tmpdir(), 'live-recovery-')), path = join(root, 'calls');
  const first = fixture(t, path);
  await first.start();
  assert.throws(() => openLiveJournal(path, 'fixture'), /locked/);
  first.sessions.close();
  const second = fixture(t, path);
  await flush();
  assert.deepEqual(second.active().sent, [{ type: 'session.close' }]);
  await assert.rejects(second.start(), /already_requested/);
  second.active().closed();
  assert.deepEqual(second.journal.pending(), []);
  assert.ok(second.journal.final(first.operation));
  second.sessions.close();
  t.after(() => rmSync(root, { recursive: true, force: true }));
});

test('a split emergency replaces a weaker warning, wakes the poll and requires a fresh acknowledgement', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('I have pain', { event_id: 'pain' });
  const first = await f.status();
  assert.deepEqual(first.warning, { id: 'pain', reply: safetyReply('I have pain') });
  const waiting = f.status('events', first.revision);
  socket.input(' in my chest', { event_id: 'chest' });
  const next = await Promise.race([waiting, flush()]);
  assert.ok(next, 'poll was not woken');
  assert.equal(next.revision, first.revision + 1);
  assert.deepEqual(next.warning, { id: 'chest', reply: safetyReply('I have pain in my chest') });
  assert.notEqual(next.warning?.reply, first.warning?.reply);
  socket.input(' now');
  socket.output('My arm hurts');
  const stale = await f.status('resume', -1, 'pain');
  assert.deepEqual(stale.warning, next.warning);
  assert.equal(stale.revision, next.revision);
  assert.equal((await f.status('resume', -1, 'chest')).warning, null);
});

test('a medical warning escalates to an injury and then an emergency, and never steps back down', async t => {
  const f = fixture(t), socket = await f.start();
  const medical = safetyReply('I am pregnant'), injury = safetyReply('My knee hurts'), emergency = safetyReply('chest pain');
  assert.equal(new Set([medical, injury, emergency]).size, 3);
  socket.input('I am pregnant', { event_id: 'medical' });
  assert.deepEqual((await f.status()).warning, { id: 'medical', reply: medical });
  socket.input(' and my knee hurts', { event_id: 'injury' });
  assert.deepEqual((await f.status('resume', -1, 'medical')).warning, { id: 'injury', reply: injury });
  socket.input(' and I am on medication', { event_id: 'later' });
  assert.deepEqual((await f.status()).warning, { id: 'injury', reply: injury });
  socket.input(' and I have chest pain', { event_id: 'emergency' });
  assert.deepEqual((await f.status('resume', -1, 'injury')).warning, { id: 'emergency', reply: emergency });
  socket.input(' after surgery');
  assert.deepEqual((await f.status()).warning, { id: 'emergency', reply: emergency });
});

test('the delayed end of an answered question still completes an emergency, and the next question stays separate', async t => {
  for (const [late, warns] of [[' feels tight', true], [' day', false]] as const) {
    const f = fixture(t), socket = await f.start();
    socket.input('My chest', { start_ms: 10, end_ms: 100 });
    socket.delegate('first');
    await flush();
    assert.equal(socket.sent.at(-1)?.delegation_id, 'first');
    socket.input(late, { start_ms: 100, end_ms: 200 });
    assert.equal((await f.status()).warning?.reply, warns ? safetyReply('chest pain') : undefined);
    if (warns) continue;
    socket.input('What about protein timing?', { start_ms: 300, end_ms: 400 });
    socket.delegate('second');
    await flush();
    assert.equal(f.state.transcripts.at(-1), 'What about protein timing?');
  }
});

test('late input can escalate an active warning even if the assistant was still speaking', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('I have pain', { event_id: 'first' });
  socket.output('…');
  socket.input(' in my chest', { event_id: 'second' });
  const result = await f.status('resume', -1, 'first');
  assert.deepEqual(result.warning, { id: 'second', reply: safetyReply('I have pain in my chest') });
});

for (const [fragment, rest, start_ms, end_ms] of [
  ["I can't bre", 'athe', 50, 150],
  ['My chest', ' feels tight', 20, 90],
  ['My chest', ' feels tight', 0, 5],
  ["I can't bre", 'athe', 100, 120],
  ["I can't bre", 'athe', 101, 150],
] as const) {
  test(`an assistant caption at ${start_ms}–${end_ms}ms cannot split an emergency in progress`, async t => {
    const f = fixture(t), socket = await f.start();
    socket.input(fragment, { start_ms: 10, end_ms: 100 });
    socket.output('…', { start_ms, end_ms });
    socket.input(rest, { start_ms: 95, end_ms: 170 });
    const result = await f.status();
    assert.equal(result.warning?.reply, safetyReply('chest pain'));
    assert.equal(result.inputThrough, 170);
    assert.equal(result.outputThrough, end_ms);
  });
}

test('a delayed input fragment that predates the assistant reply still completes the emergency', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('My chest', { start_ms: 10, end_ms: 100 });
  socket.output('Got it', { start_ms: 250, end_ms: 400 });
  socket.input(' feels tight', { start_ms: 100, end_ms: 200 });
  assert.equal((await f.status()).warning?.reply, safetyReply('chest pain'));
});

test('buffered assistant speech cannot split an emergency when the caller interrupts', async t => {
  const f = fixture(t), socket = await f.start();
  socket.output('Keep your ', { start_ms: 100, end_ms: 200 });
  socket.input("I can't bre", { start_ms: 210, end_ms: 250 });
  socket.output('elbows tucked', { start_ms: 260, end_ms: 320 });
  socket.input('athe', { start_ms: 250, end_ms: 320 });
  assert.equal((await f.status()).warning?.reply, safetyReply('chest pain'));
});

test('input spanning an assistant caption invalidates that boundary for later fragments', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('My chest', { start_ms: 10, end_ms: 100 });
  socket.output('…', { start_ms: 101, end_ms: 150 });
  socket.input(' feels', { start_ms: 95, end_ms: 170 });
  socket.input(' tight', { start_ms: 170, end_ms: 200 });
  assert.equal((await f.status()).warning?.reply, safetyReply('chest pain'));
});

test('a delayed fragment before the earliest assistant caption leaves the next turn boundary intact', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('chest', { start_ms: 10, end_ms: 100 });
  socket.output('Let me ', { start_ms: 250, end_ms: 300 });
  socket.output('check', { start_ms: 300, end_ms: 400 });
  socket.input(' day', { start_ms: 100, end_ms: 200 });
  socket.input('What about protein timing?', { start_ms: 250, end_ms: 420 });
  socket.delegate('second');
  await flush();
  assert.deepEqual(f.state.transcripts, ['What about protein timing?']);
});

test('assistant filler preserves the question for delegation until the next input', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('How should I program chest day?');
  socket.output('Let me check that for you.');
  socket.delegate('first');
  await flush();
  assert.deepEqual(f.state.transcripts, ['How should I program chest day?']);
  assert.equal(socket.sent.at(-1)?.content, 'Approved reply.');
  socket.input('What about protein timing?', { start_ms: 210, end_ms: 300 });
  socket.delegate('second');
  await flush();
  assert.equal(f.state.transcripts.at(-1), 'What about protein timing?');
});

for (const when of ['before', 'after']) {
  test('stop captures an escalation when a weaker warning arrives ' + when + ' stop', async t => {
    const f = fixture(t), socket = await f.start();
    if (when === 'before') socket.input('I have pain');
    const stopping = f.status('stop');
    if (when === 'after') socket.input('I have pain');
    await flush();
    socket.input(' in my chest', { event_id: 'escalation' });
    const result = await Promise.race([stopping, flush()]);
    assert.ok(result, 'an emergency must wake the stop request immediately');
    assert.deepEqual(result.warning, { id: 'escalation', reply: safetyReply('chest pain') });
    assert.equal(result.state, 'ending');
  });
}

test('a terminal event releases a pending stop with the last warning', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('I have pain');
  const stopping = f.status('stop');
  await flush();
  socket.closed();
  const result = await Promise.race([stopping, flush()]);
  assert.ok(result);
  assert.equal(result.state, 'closed');
  assert.equal(result.warning?.reply, safetyReply('I have pain'));
});

test('a gap gives no commentary and warning screening stays active', async t => {
  const f = fixture(t), socket = await f.start();
  f.state.gap = true;
  socket.input('How can I train?');
  socket.delegate('gap');
  await flush();
  assert.equal(f.state.requests, 1);
  assert.equal(f.state.commentaries, 0);
  assert.deepEqual(socket.sent, [{ type: 'session.commentary.append', delegation_id: 'gap', content: unavailable }]);
  socket.input('I have chest pain', { start_ms: 300, end_ms: 400 });
  socket.delegate('warning');
  await flush();
  assert.equal((await f.status()).warning?.reply, safetyReply('I have chest pain'));
  assert.equal(socket.sent.at(-1)?.type, 'session.instructions.append');
  assert.equal(f.state.requests, 1);
  assert.equal(f.state.commentaries, 0);
});

for (const boundary of ['assistant output', 'completed delegation']) {
  test(boundary + ' isolates the next grounding query without splitting streamed words', async t => {
    const f = fixture(t), socket = await f.start();
    socket.input('How should I program chest day?');
    if (boundary === 'assistant output') socket.output('Let’s see.');
    else { socket.delegate('first'); await flush(); }
    socket.input('What about pro', { start_ms: 300, end_ms: 350 });
    socket.input('tein timing?', { start_ms: 350, end_ms: 400 });
    socket.delegate('second');
    await flush();
    assert.equal(f.state.transcripts.at(-1), 'What about protein timing?');
    assert.equal(socket.sent.at(-1)?.content, 'Approved reply.');
  });
}

test('a superseded delegation cannot answer or erase the rest of a streamed question', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('What about pro');
  socket.delegate('premature');
  socket.input('tein timing?');
  await flush();
  assert.equal(socket.sent.length, 0);
  socket.delegate('complete');
  await flush();
  assert.equal(f.state.transcripts.at(-1), 'What about protein timing?');
  assert.equal(socket.sent.at(-1)?.delegation_id, 'complete');
});

test('chest day in a previous turn cannot turn a later mention of pain into an emergency', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('chest day');
  socket.output('Okay.');
  socket.input('I have no pain', { start_ms: 300, end_ms: 400 });
  const result = await f.status();
  assert.equal(result.warning?.reply ?? null, safetyReply('I have no pain'));
  assert.notEqual(result.warning?.reply, safetyReply('chest pain'));
  assert.equal(result.inputThrough, 400);
  assert.equal(result.outputThrough, 200);
});

test('a split warning during speech wakes a pending request and a new question is possible after acknowledgement', async t => {
  const f = fixture(t), socket = await f.start();
  socket.receive('session.output_transcript.delta', { delta: 'Hello', start_ms: 1, end_ms: 100 });
  socket.input('My che', { event_id: 'first' });
  socket.input('My che', { event_id: 'first' });
  const waiting = f.status('events', 0);
  socket.input('st hurts', { event_id: 'second' });
  const result = await waiting;
  assert.equal(result.warning?.reply, safetyReply('My chest hurts'));
  assert.equal(result.state, 'live');
  assert.equal(socket.sent[0]?.type, 'session.instructions.append');
  socket.receive('session.output_transcript.delta', { delta: '…', start_ms: 100, end_ms: 250 });
  assert.equal((await f.status()).outputThrough, 250);
  assert.equal(socket.sent.length, 1);
  assert.ok((await f.status('resume', 0, 'stale')).warning);
  assert.equal((await f.status('resume', 0, 'second')).warning, null);
  socket.input('Hello again', { start_ms: 300, end_ms: 400 });
  assert.equal((await f.status()).warning, null);
  assert.equal(f.state.requests, 0);
});

test('output screening also catches a warning, and hour expiry cannot erase a warning in flight', async t => {
  const f = fixture(t), socket = await f.start();
  for (let i = 1; i < 720; i++) { f.advance(5000); await f.status(); }
  socket.receive('session.output_transcript.delta', { delta: 'You are inj', start_ms: 10, end_ms: 30 });
  f.advance(5000);
  assert.equal((await f.status()).state, 'ending');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const tail = f.status('stop');
  await flush();
  t.mock.timers.tick(1500);
  socket.receive('session.output_transcript.delta', { delta: 'ured', start_ms: 25, end_ms: 40 });
  t.mock.timers.tick(499);
  assert.equal(await Promise.race([tail, flush()]), undefined);
  t.mock.timers.tick(1);
  const final = await Promise.race([tail, flush()]);
  assert.ok(final);
  assert.equal(final.warning?.reply, safetyReply('You are injured'));
  socket.closed();
  const result = await f.status();
  assert.equal(result.warning?.reply, safetyReply('You are injured'));
  assert.equal(result.state, 'closed');
});

test('malformed input stops playback and reattaches only to close', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('example', { end_ms: -1 });
  assert.equal((await f.status()).state, 'ending');
  assert.equal(socket.readyState, 3);
  f.advance(500);
  await flush();
  assert.deepEqual(f.active().sent, [{ type: 'session.close' }]);
  assert.equal(f.posts.length, 1);
  f.active().closed();
  assert.ok(f.journal.final(f.operation));
});

test('noise, greetings, interruption and paraphrased speech keep the call open without an audio relay', async t => {
  const f = fixture(t), socket = await f.start();
  socket.receive('session.input_audio.append', { audio: Buffer.alloc(480, 64).toString('base64') });
  f.advance(8000);
  assert.equal((await f.status()).state, 'live');
  socket.receive('session.output_transcript.delta', { delta: 'Hello!', start_ms: 0, end_ms: 100 });
  socket.input('How can I train?');
  const event = { event_id: 'one', delegation: { id: 'task', target: 'client' }, offset_ms: 125 };
  socket.receive('session.delegation.created', event);
  socket.receive('session.delegation.created', event);
  await flush();
  assert.equal(f.state.requests, 1);
  assert.deepEqual(socket.sent, [{ type: 'session.commentary.append', delegation_id: 'task', content: 'Approved reply.' }]);
  socket.receive('session.output_audio.delta', { delta: 'ignored' });
  socket.receive('session.output_transcript.delta', { delta: 'Sure, here is a paraphrase.', start_ms: 1000, end_ms: 1015 });
  socket.input('Wait', { start_ms: 1020, end_ms: 1100 });
  const result = await f.status();
  assert.equal(result.state, 'live');
  assert.equal('audio' in result, false);
  assert.equal(result.outputThrough, 1015);
});

test('a short control loss mutes until replay and the correlated barrier, suppressing duplicate events', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('My che', { event_id: 'fragment' });
  const waiting = f.status('events', 0);
  socket.terminate();
  assert.equal((await waiting).state, 'reconnecting');
  await flush();
  const next = f.active();
  next.input('My che', { event_id: 'fragment' });
  next.receive('session.instructions.appended', { client_event_id: 'old' });
  assert.equal((await f.status()).state, 'reconnecting');
  f.advance(2000);
  next.receive('session.instructions.appended', { client_event_id: next.sent[0]!.event_id });
  assert.equal((await f.status()).state, 'live');
  next.input('st hurts');
  assert.equal((await f.status()).warning?.reply, safetyReply('My chest hurts'));
  assert.equal(f.posts.length, 1);
});

test('missing replay acknowledgement ends the conversation before the three-second window expires', async t => {
  const f = fixture(t), socket = await f.start();
  socket.terminate();
  await flush();
  f.advance(2500);
  assert.equal((await f.status()).state, 'ending');
  assert.equal(f.active().sent.at(-1)?.type, 'session.close');
});

for (const permission of ['grounded', 'disclosed'] as const) {
  test('missing ' + permission + ' permission gives no advice and lets the caller continue', async t => {
    const f = fixture(t), socket = await f.start();
    f.state[permission] = false;
    socket.input('How can I train?');
    socket.receive('session.delegation.created', { delegation: { id: 'task', target: 'client' }, offset_ms: 125 });
    await flush();
    assert.equal(socket.sent[0]?.content, unavailable);
    assert.equal((await f.status()).state, 'live');
  });
}

test('live speech gets the most urgent warning from both checks, whole or one word at a time', async t => {
  for (const text of [...emergencies, ...urgent, aboutFamily, sameDay]) for (const pieces of [[text], text.split(/(?= )/)]) {
    const f = fixture(t), socket = await f.start();
    pieces.forEach((piece, index) => socket.input(piece, { start_ms: index * 100, end_ms: index * 100 + 99 }));
    const { warning, state } = await f.status();
    assert.equal(warning?.reply, personWarning(text)!.reply, text); assert.equal(state, 'live');
    assert.equal(socket.sent.at(-1)?.type, 'session.instructions.append');
  }
  for (const text of calm) {
    const f = fixture(t), socket = await f.start();
    socket.input(text);
    assert.equal((await f.status()).warning, null, text); assert.deepEqual(socket.sent, []);
  }
});

test('a coaching cue never stops the session, though its own warnings still do', async t => {
  const f = fixture(t), socket = await f.start();
  cue.split(/(?= )/).forEach((piece, index) => socket.output(piece, { start_ms: index * 100, end_ms: index * 100 + 99 }));
  const result = await f.status();
  assert.equal(result.warning, null); assert.equal(result.state, 'live'); assert.deepEqual(socket.sent, []);
  socket.output('. You are injured');
  assert.equal((await f.status()).warning?.reply, safetyReply('You are injured'));
});

test('same-day care outranks an injury and yields to an emergency, which alone ends the wait for a stop', async t => {
  const f = fixture(t), socket = await f.start();
  socket.input('My calf', { event_id: 'calf' });
  socket.input(' hurts', { event_id: 'injury' });
  assert.deepEqual((await f.status()).warning, { id: 'injury', reply: safetyReply('My calf hurts') });
  socket.input(' and it is swollen', { event_id: 'same-day' });
  assert.deepEqual((await f.status('resume', -1, 'injury')).warning, { id: 'same-day', reply: sameDayReply });
  const stopping = f.status('stop');
  await flush();
  socket.input(' after surgery', { event_id: 'medical' });
  assert.equal(await Promise.race([stopping, flush()]), undefined, 'a lesser warning must not end the wait');
  socket.input(" and now I can't catch my breath", { event_id: 'emergency' });
  const result = await Promise.race([stopping, flush()]);
  assert.ok(result); assert.equal(result.warning?.id, 'emergency');
});

test('the wider check rereads only recent speech, and still reads a long fragment in full', async t => {
  // Its cost grows steeply with length, and it runs again for every fragment.
  for (const [filler, warns] of [[400, true], [1200, false]] as const) {
    const f = fixture(t), socket = await f.start();
    socket.input('My face');
    socket.input(' um'.repeat(filler / 3));
    socket.input(' is drooping');
    assert.equal(!!(await f.status()).warning, warns, String(filler));
  }
  const f = fixture(t), socket = await f.start();
  socket.input('My face is drooping. ' + 'What about my squat form? '.repeat(80));
  assert.match((await f.status()).warning!.reply, /emergency services/);
});
