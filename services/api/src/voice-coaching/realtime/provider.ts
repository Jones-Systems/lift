import WebSocket from 'ws';
import { z } from 'zod';
import type { AudioFrame } from './screen.js';
import type { CoachingRequestScope, ProviderOutcome } from '../contracts.js';

export type RealtimeFailureEvidence =
  | Readonly<{ dispatch: 'not_sent' }>
  | Readonly<{ dispatch: 'may_have_been_sent'; rejection: 'documented_no_effect' | 'unproved' }>;

// Status codes, local deadlines and aborted fetches alone cannot prove no effect.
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
  lost(): void;
  event(event: LiveEvent): void;
  audio(frame: AudioFrame): void;
  inputActivity(): void;
};
const reflected = z.object({ delta: z.base64().min(4).max(256_000), start_ms: count, end_ms: count })
  .refine(f => f.end_ms > f.start_ms && Buffer.byteLength(f.delta, 'base64') === 48 * (f.end_ms - f.start_ms));
const events = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['session.started', 'session.updated']), session: snapshot }),
  z.object({ type: z.literal('session.closed'), session: snapshot, usage, reason: id }),
  z.object({ type: z.literal('session.usage.updated'), usage }),
  z.object({ type: z.literal('session.delegation.created'), delegation: z.object({ id, target: z.literal('client') }), offset_ms: count }),
  z.object({ type: z.enum(['session.input_transcript.delta', 'session.output_transcript.delta']), ...fragment.shape }),
]);
export type LiveEvent = z.infer<typeof events> & { event_id: string };
export interface LiveControl {
  answer(delegationId: string, content: string): void;
  closeSession(): void;
  disconnect(): void;
}

export interface RealtimeProvider {
  readonly capability: { available: boolean; provider: 'openai-live'; reason?: string };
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
      scope.assertCurrent();
      try {
        const response = await network.post(sessions, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000),
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            session: {
              model, audio: { output: { voice } }, store: false, safety_identifier: safetyId,
              delegation: { type: 'client' }, wake_policy: { type: 'speech' }, idle_timeout_s: 30,
              instructions: 'Delegate every question to the server. Speak only its exact commentary. Never improvise advice or change a plan.',
              client: { data_channel: { allowed_client_events: [],
                allowed_server_events: ['session.started', 'session.closed', 'error'].map(type => ({ type })) } },
            },
            transport: { type: 'webrtc', sdp: offer },
          }),
        });
        // Preserve a usable ID even if the HTTP status or the rest of the reply is bad.
        const body: unknown = await response.json();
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
      const lost = () => {
        if (done) return;
        disconnect();
        listener.lost();
      };
      const heartbeat = setInterval(() => {
        if (socket.readyState !== WebSocket.OPEN) return;
        if (!alive) return lost();
        alive = false;
        try { socket.ping(); } catch { lost(); }
      }, 2000);
      socket.on('pong', () => { alive = true; });
      socket.on('error', lost).on('close', lost);
      socket.on('open', () => { if (!done) listener.ready(); });
      socket.on('message', (data, binary) => {
        if (done) return;
        try {
          if (binary) throw new Error('binary');
          const raw = JSON.parse(data.toString());
          // Audio reflection has no event ID. Input is never retained. Output goes through the playback gate.
          if (raw.type === 'session.input_audio.append') {
            // Conservative loss detector, not speech recognition. Loud background noise can also trip it.
            const pcm = Buffer.from(z.base64().max(256_000).parse(raw.audio), 'base64');
            if (!pcm.length || pcm.length % 2) throw new Error('invalid_audio');
            for (let i = 0; i < pcm.length; i += 2) {
              if (Math.abs(pcm.readInt16LE(i)) > 1000) { listener.inputActivity(); break; }
            }
            return;
          }
          if (raw.type === 'session.output_audio.delta') return listener.audio(reflected.parse(raw));
          if (['info', 'session.paused', 'session.resumed', 'session.commentary.appended'].includes(raw.type)) return;
          const event = events.parse(raw);
          if ('session' in event && event.session.id !== providerId) throw new Error('wrong_session');
          if ('delta' in event) fragment.parse(event);
          listener.event({ ...event, event_id: id.parse(raw.event_id) });
        } catch { lost(); }
      });
      function send(command: object) {
        if (done || socket.readyState !== WebSocket.OPEN) throw new Error('live_disconnected');
        socket.send(JSON.stringify(command), error => { if (error) lost(); });
      }
      return {
        disconnect,
        closeSession: () => send({ type: 'session.close' }),
        answer: (delegation_id, content) => send({ type: 'session.commentary.append', delegation_id, content }),
      };
    },
  };
}
