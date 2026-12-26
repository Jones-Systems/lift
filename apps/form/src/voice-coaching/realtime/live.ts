import type { FormTransport } from '../../api/transport';
import type { MicOwner, TeardownReason, VoiceAccount } from '../contracts';
import { createRealtimeHostController } from './host-controller';
import { createRealtimeController, type RealtimeConnector } from './peer-slot';
import { openLivePeer, type LiveMedia } from './live-peer';

type Warning = { id: string; reply: string };
type Status = {
  state: 'live' | 'reconnecting' | 'ending' | 'closed';
  remainingMs: number;
  warningSeconds: 60 | 300 | null;
  warning: Warning | null;
  revision: number;
  inputThrough: number;
  outputThrough: number;
};
export type LiveState = Readonly<{
  phase: 'idle' | 'connecting' | 'live' | 'reconnecting' | 'safety' | 'ended';
  remainingMs: number;
  warningSeconds: Status['warningSeconds'];
  safetyReply: string | null;
  speech: 'idle' | 'speaking' | 'finished' | 'failed';
}>;

export type LiveConfiguration = Readonly<{
  now?: () => number;
  api: Pick<FormTransport, 'captureAuthContext' | 'subscribeAuthChanges' | 'exchangeLiveVoice'>;
  native: LiveMedia & MicOwner & {
    ready(): boolean;
    subscribe(listener: (reason: 'background' | 'interruption' | 'navigation') => void): { remove(): void };
    /** Separate from the peer and its audio lease. Teardown must never cancel a fixed warning. */
    speakSafety(text: string): Promise<void>;
  };
}>;

type Scope = { account: VoiceAccount; isCurrent(): boolean };
type SessionFactory = Parameters<typeof createRealtimeController>[0]['createSession'];
const valid = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
function status(raw: string): Status {
  const s = JSON.parse(raw);
  if (!['live', 'reconnecting', 'ending', 'closed'].includes(s.state) || !valid(s.remainingMs) || s.remainingMs > 3600000 ||
    ![60, 300, null].includes(s.warningSeconds) || !valid(s.revision) || !valid(s.inputThrough) || !valid(s.outputThrough) ||
    !(s.warning === null || (typeof s.warning?.id === 'string' && s.warning.id && typeof s.warning.reply === 'string' &&
      s.warning.reply.trim() && s.warning.reply.length <= 4096))) throw new Error('live_invalid_status');
  return s;
}

export function createLiveHost(scope: Scope, config: LiveConfiguration, createSession: SessionFactory,
  observe: (state: LiveState) => void) {
  const { api, native } = config;
  const auth = api.captureAuthContext();
  const now = config.now ?? (() => performance.now());
  const current = () => {
    try { return auth.isCurrent() && scope.isCurrent(); } catch { return false; }
  };
  let state: LiveState = { phase: 'idle', remainingMs: 0, warningSeconds: null, safetyReply: null, speech: 'idle' };
  function publish(change: Partial<LiveState>) {
    state = Object.freeze({ ...state, ...change });
    try { observe(state); } catch { /* A rendering error must not prevent local silence or fixed speech. */ }
  }
  let resume = async () => false;
  let interrupt = () => {};
  let attemptNumber = 0;
  let awaitingStop = false;
  const host = createRealtimeHostController({
    account: scope.account, isCurrent: current,
    subscribeInvalidation(listener) {
      const audio = native.subscribe(listener);
      const account = api.subscribeAuthChanges(() => listener('account_changed'));
      return { remove() { account.remove(); audio.remove(); } };
    },
    async prepareNewAttempt({ intentKey: operationId }) {
      if (!native.ready() || awaitingStop || state.speech === 'speaking') return { kind: 'denied' };
      const number = ++attemptNumber;
      let peer: ReturnType<typeof openLivePeer> | undefined;
      let stopped = false, dispatched = false, started = false, terminal = false, waitForQuiet = false;
      let last: Status | undefined, spokenId: string | undefined;
      let speech = Promise.resolve();
      let monitor: ReturnType<typeof setInterval> | undefined;
      let opening: ReturnType<typeof setTimeout> | undefined;
      let finishStart = (_ok: boolean) => {};
      const ready = new Promise<boolean>(resolve => { finishStart = resolve; });
      const cancel = new AbortController();
      const exchange = (body: object, deadlineMs = 3000, signal = cancel.signal) => {
        if (!auth.isCurrent()) throw new Error('live_account_changed');
        return api.exchangeLiveVoice(JSON.stringify({ operationId, ...body }), signal, deadlineMs);
      };
      const cancelled = new Promise<never>((_, reject) => {
        cancel.signal.addEventListener('abort', () => reject(new Error('live_stopped')), { once: true });
      });
      void cancelled.catch(() => {});
      const stopLocal = () => {
        if (stopped) return;
        stopped = true;
        clearInterval(monitor);
        clearTimeout(opening);
        cancel.abort();
        finishStart(false);
        publish({ phase: 'ended', remainingMs: 0, warningSeconds: null });
        peer?.close();
      };
      const fail = () => {
        if (stopped) return;
        try { peer?.mute(true); } catch { /* Fall through to peer disposal even on a native failure. */ }
        host.stop('failed');
      };
      const speak = (warning: Warning) => {
        if (number !== attemptNumber || spokenId === warning.id || !current()) return;
        spokenId = warning.id;
        publish({ phase: stopped ? 'ended' : 'safety', safetyReply: warning.reply, speech: 'speaking' });
        // Native speech accepts one utterance at a time. Only the latest warning can unlock resume.
        const latest = () => number === attemptNumber && spokenId === warning.id;
        speech = speech.then(async () => {
          if (!latest()) return;
          try {
            if (!current()) throw new Error('live_stale');
            await native.speakSafety(warning.reply);
            if (latest()) publish({ speech: 'finished' });
          } catch {
            if (latest()) { publish({ speech: 'failed' }); fail(); }
          }
        });
      };
      const apply = (next: Status) => {
        if (stopped || !current()) return fail();
        if (last && next.revision < last.revision) return;
        if (last?.warning && !next.warning && state.speech !== 'finished') return fail();
        last = next;
        terminal = next.state === 'closed';
        const ending = terminal || next.state === 'ending' || next.remainingMs === 0;
        if (next.warning || next.state !== 'live' || ending) {
          waitForQuiet = true;
          try { peer?.mute(true); } finally { if (next.warning) speak(next.warning); }
        }
        if (ending) { host.stop('user_stop'); return; }
        if (started && !next.warning && next.state === 'live') {
          // Never reopen the audio gate in the middle of interrupted or unscreened speech.
          if (!waitForQuiet || !peer?.speaking()) {
            waitForQuiet = false;
            peer?.mute(false);
          }
          finishStart(true);
          clearTimeout(opening);
        }
        publish({
          remainingMs: next.remainingMs, warningSeconds: next.warningSeconds,
          phase: next.warning ? 'safety' : next.state === 'reconnecting' ? 'reconnecting' : started ? 'live' : 'connecting',
        });
      };
      const poll = async () => {
        while (!stopped) {
          const response = await exchange({ action: 'events', revision: last?.revision ?? -1 });
          if (!stopped) apply(status(response));
        }
      };
      const connector: RealtimeConnector = {
        async connect({ signal, isCurrent, fence }) {
          const check = () => {
            if (stopped || !isCurrent() || !current()) throw new Error('live_stale');
          };
          check();
          publish({ phase: 'connecting', safetyReply: null, speech: 'idle' });
          check();
          const lag = { input: { target: 0, since: 0 }, output: { target: 0, since: 0 } };
          let speechMs = 0, sampleAt = now();
          const local = peer = openLivePeer(native, fence, signal, (type, endMs) => {
            if (stopped) return;
            if (type === 'session.closed') { peer?.mute(true); host.stop('user_stop'); return; }
            if (type === 'session.started') {
              started = true;
              if (last) apply(last);
              return;
            }
            const input = type === 'session.input_transcript.delta';
            if (!input) speechMs = 0;
            const observed = input ? lag.input : lag.output;
            if (!observed.target && endMs > (input ? last?.inputThrough ?? 0 : last?.outputThrough ?? 0)) {
              observed.target = endMs;
              observed.since = now();
            }
          }, fail);
          opening = setTimeout(fail, 30_000);
          monitor = setInterval(() => {
            try {
              check();
              const measured = now();
              if (last && last.inputThrough >= lag.input.target) lag.input.target = 0;
              if (last && last.outputThrough >= lag.output.target) lag.output.target = 0;
              // An idle or noisy mic says nothing about transcript health. Count only model speech.
              if (started && last?.state === 'live' && !last.warning && native.remoteSpeaking(fence)) speechMs += measured - sampleAt;
              sampleAt = measured;
              if (speechMs >= 15_000 || Object.values(lag).some(x => x.target && measured - x.since >= 10_000)) fail();
            } catch { fail(); }
          }, 250);
          const offer = await Promise.race([local.offer(), cancelled]);
          check();
          dispatched = true;
          const answer = JSON.parse(await Promise.race([exchange({ action: 'start', sdp: offer }, 16_000), cancelled]));
          check();
          if (typeof answer.sdp !== 'string' || !answer.sdp.trim() || !valid(answer.remainingMs) ||
            !answer.remainingMs || answer.remainingMs > 3600000) throw new Error('live_invalid_answer');
          publish({ remainingMs: answer.remainingMs });
          check();
          await Promise.race([local.apply(answer.sdp), cancelled]);
          check();
          void poll().catch(fail);
          if (!await ready) throw new Error('live_stopped');
          check();
          return local;
        },
        abortPending: stopLocal,
        async requestServerStop() {
          if (terminal) return 'confirmed';
          if (!dispatched || !auth.isCurrent()) return 'unknown';
          // Local release is independent. Don't let a new attempt hide an in-flight final warning.
          awaitingStop = true;
          try {
            const result = status(await exchange({ action: 'stop' }, 3000, new AbortController().signal));
            if (result.warning) speak(result.warning);
            return result.state === 'closed' ? 'confirmed' : 'unknown';
          } finally { awaitingStop = false; }
        },
      };
      const attempt = createRealtimeController({ account: scope.account, availability: { available: true }, createSession, connector });
      resume = async () => {
        if (stopped || !current() || !last?.warning || last.state !== 'live' || state.speech !== 'finished') return false;
        try {
          const result = status(await exchange({ action: 'resume', warningId: last.warning.id }));
          apply(result);
          if (stopped || last.warning) return false;
          publish({ safetyReply: null, speech: 'idle' });
          return true;
        } catch { fail(); return false; }
      };
      interrupt = () => {
        if (stopped || state.phase !== 'live') return;
        waitForQuiet = true;
        void attempt.interrupt().then(result => {
          if (result.failures.length) fail();
        });
      };
      return { kind: 'new', operationId, attempt, async abandonUnstarted() {} };
    },
  });
  return {
    snapshot: () => state,
    start: (operationId: string, signal: AbortSignal) => host.startNewAttempt(operationId, signal),
    stop: (reason: TeardownReason = 'user_stop') => host.stop(reason),
    interrupt: () => interrupt(),
    resume: () => resume(),
    dispose: () => host.dispose(),
  };
}
