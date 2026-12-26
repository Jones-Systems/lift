import WebSocket from 'ws';
import { z } from 'zod';
import type { CoachingRequestScope, ProviderOutcome } from '../contracts.js';

export type RealtimeFailureEvidence =
  | Readonly<{ dispatch: 'not_sent' }>
  | Readonly<{ dispatch: 'may_have_been_sent'; rejection: 'documented_no_effect' | 'unproved' }>;

// The documented API errors that refuse a request: bad input, bad key, no permission, no such model, rate or spend limit.
// https://developers.openai.com/api/docs/guides/error-codes
// 409 and 422 have no documented meaning for creation, so they stay unproved.
const refusals = new Set([400, 401, 403, 404, 429]);
const namesSession = /"(?:session|session_id|id)"\s*:/;

// Local deadlines, dropped connections and aborted fetches cannot prove no effect.
export function classifyRealtimeFailure(evidence: RealtimeFailureEvidence): ProviderOutcome<never> {
  if (evidence.dispatch === 'not_sent') return { kind: 'not_dispatched', reason: 'not_sent' };
  if (evidence.rejection === 'documented_no_effect') return { kind: 'rejected', reason: 'provider_rejected' };
  return { kind: 'unknown', reason: 'provider_effect_unconfirmed' };
}

const sessions = 'https://api.openai.com/v1/live/sessions';
const id = z.string().min(1).max(256);
const count = z.int().nonnegative();
const usage = z.object({ seconds: count, active_seconds: count.optional(), paused_seconds: count.optional() });
const snapshot = z.object({ id, expires_at: count.positive() });
const fragment = z.object({ delta: z.string().max(8192), start_ms: count, end_ms: count })
  .refine(value => value.end_ms >= value.start_ms);
export type LiveUsage = z.infer<typeof usage>;

export type LiveListener = {
  ready(): void;
  lost(recoverable: boolean): void;
  event(event: LiveEvent): void;
  heartbeat(): void;
};
const events = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['session.started', 'session.updated']), session: snapshot }),
  z.object({ type: z.literal('session.instructions.appended'), client_event_id: id.optional() }),
  z.object({ type: z.literal('session.closed'), session: snapshot, usage, reason: id }),
  z.object({ type: z.literal('session.usage.updated'), usage }),
  z.object({ type: z.literal('session.delegation.created'), delegation: z.object({ id, target: z.literal('client') }), offset_ms: count }),
  z.object({ type: z.enum(['session.input_transcript.delta', 'session.output_transcript.delta']), ...fragment.shape }),
]);
export type LiveEvent = z.infer<typeof events> & { event_id: string };
export interface LiveControl {
  answer(delegationId: string, content: string): void;
  instruct(eventId: string, content: string): void;
  closeSession(): void;
  disconnect(): void;
}

export interface RealtimeProvider {
  readonly capability: { available: boolean; provider: 'openai-live'; reason?: string };
  /** Once dispatch is possible, report uncertain effects as an unknown outcome. Only pre-dispatch failures may throw. */
  createCall(scope: CoachingRequestScope, input: { safetyId: string; offer: string },
    remember: (providerId: string) => void): Promise<ProviderOutcome<string>>;
  attach(providerId: string, listener: LiveListener): LiveControl;
}

export function createDisabledRealtimeProvider(reason = 'transport_policy_pending'): RealtimeProvider {
  return {
    capability: { available: false, provider: 'openai-live', reason },
    async createCall(scope) {
      scope.assertCurrent();
      return { kind: 'not_dispatched', reason };
    },
    attach() { throw new Error('live_disabled'); },
  };
}

export type LiveSettings = Readonly<{ apiKey: string; model: string; voice: string }>;
export type LiveNetwork = {
  post: typeof fetch;
  socket(url: string, options: WebSocket.ClientOptions): WebSocket;
};

export function createLiveProvider(settings: LiveSettings, network: LiveNetwork = {
  post: fetch, socket: (url, options) => new WebSocket(url, options),
}): RealtimeProvider {
  const { apiKey, model, voice } = settings;
  if (!apiKey || /\s/.test(apiKey) || !/^gpt-live-[\w.-]+$/.test(model) || !/^[\w-]+$/.test(voice))
    throw new Error('live_configuration_required');
  const headers = { Authorization: 'Bearer ' + apiKey };
  return {
    capability: { available: true, provider: 'openai-live' },
    async createCall(scope, { safetyId, offer }, remember) {
      try { scope.assertCurrent(); }
      catch { return classifyRealtimeFailure({ dispatch: 'not_sent' }); }
      try {
        const response = await network.post(sessions, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000),
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            session: {
              model, audio: { output: { voice } }, store: false, safety_identifier: safetyId,
              delegation: { type: 'client' }, wake_policy: { type: 'speech' }, idle_timeout_s: 30,
              instructions: 'Converse naturally as a workout coach. Before stating training facts, numbers, research or anything ' +
                'about the caller’s plan, always delegate to the backend. Use only its result and keep all qualifications. ' +
                'If unavailable say you cannot check right now. Never change a plan, diagnose or advise through symptoms.',
              client: { data_channel: { allowed_client_events: [],
                allowed_server_events: ['session.started', 'session.closed', 'session.input_transcript.delta', 'session.output_transcript.delta', 'error'].map(type => ({ type })) } },
            },
            transport: { type: 'webrtc', sdp: offer },
          }),
        });
        const text = await response.text();
        // Creation answers 201. A complete documented refusal that names no session cannot have started one.
        if (refusals.has(response.status) && !namesSession.test(text))
          return classifyRealtimeFailure({ dispatch: 'may_have_been_sent', rejection: 'documented_no_effect' });
        // Preserve a usable ID even if the HTTP status or the rest of the reply is bad.
        const body: unknown = JSON.parse(text);
        const { session } = z.object({ session: z.object({ id: id.regex(/^[a-zA-Z0-9_-]+$/) }) }).parse(body);
        remember(session.id);
        if (!response.ok) throw new Error('live_create_failed');
        const { transport } = z.object({ transport: z.object({ type: z.literal('webrtc'), sdp: z.string().min(1).max(65536) }) }).parse(body);
        return { kind: 'succeeded', value: transport.sdp };
      } catch {
        return classifyRealtimeFailure({ dispatch: 'may_have_been_sent', rejection: 'unproved' });
      }
    },
    attach(providerId, listener) {
      const socket = network.socket(sessions.replace('https:', 'wss:') + '/' + encodeURIComponent(providerId) + '/attach',
        { headers, handshakeTimeout: 5000, maxPayload: 1024 * 1024, perMessageDeflate: false });
      let done = false, alive = true;
      const disconnect = () => {
        if (done) return;
        done = true;
        clearInterval(heartbeat);
        socket.terminate();
      };
      const lost = (recoverable = true) => {
        if (done) return;
        disconnect();
        listener.lost(recoverable);
      };
      const heartbeat = setInterval(() => {
        if (socket.readyState !== WebSocket.OPEN) return;
        if (!alive) return lost();
        alive = false;
        try { socket.ping(); } catch { lost(); }
      }, 500);
      socket.on('pong', () => { alive = true; listener.heartbeat(); });
      socket.on('error', () => lost()).on('close', () => lost());
      socket.on('open', () => { if (!done) listener.ready(); });
      socket.on('message', (data, binary) => {
        if (done) return;
        try {
          if (binary) throw new Error('binary');
          const raw = JSON.parse(data.toString());
          // WebRTC carries all audio. Reflected PCM is never played, analyzed, forwarded or retained.
          if (raw.type === 'session.input_audio.append' || raw.type === 'session.output_audio.delta') return;
          if (['info', 'session.paused', 'session.resumed', 'session.commentary.appended'].includes(raw.type)) return;
          const event = events.parse(raw);
          if ('session' in event && event.session.id !== providerId) throw new Error('wrong_session');
          if ('delta' in event) fragment.parse(event);
          listener.event({ ...event, event_id: id.parse(raw.event_id) });
        } catch { lost(false); }
      });
      function send(command: object) {
        if (done || socket.readyState !== WebSocket.OPEN) throw new Error('live_disconnected');
        socket.send(JSON.stringify(command), error => { if (error) lost(); });
      }
      return {
        disconnect,
        instruct: (event_id, content) => send({ type: 'session.instructions.append', event_id, delegation_id: null, content }),
        closeSession: () => send({ type: 'session.close' }),
        answer: (delegation_id, content) => send({ type: 'session.commentary.append', delegation_id, content }),
      };
    },
  };
}
