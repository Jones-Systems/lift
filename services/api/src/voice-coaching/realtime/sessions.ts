import { DomainError } from '../../errors.js';
import type { AccountContext, LifecycleBindings } from '../../lifecycle/types.js';
import { CoachingSessionController } from '../session-controller.js';
import type { LiveJournal } from './journal.js';
import type { LiveControl, LiveEvent, RealtimeProvider } from './provider.js';
import { delegatedSpeech, LiveScreen, type LiveGrounding } from './screen.js';

const hour = 60 * 60 * 1000;
const lease = 10_000;
type Bindings = {
  journal: LiveJournal;
  provider: RealtimeProvider;
  lifecycle: Pick<LifecycleBindings, 'assertActive'>;
  authorize(actor: AccountContext): void;
  grounding: LiveGrounding;
  now?: () => number;
  report(reason: 'live_create_unknown' | 'live_close_unconfirmed' | 'live_journal_failed'): void;
};
type Call = {
  operation: string;
  owner?: CoachingSessionController;
  providerId?: string;
  screen: LiveScreen;
  control?: LiveControl;
  expires: number;
  presence: number;
  seen: Set<string>;
  ending: boolean;
  confirmed: boolean;
  nextCheck: number;
  attempts: number;
  seconds: number;
  inputDue?: number;
  deadline?: ReturnType<typeof setTimeout>;
  started: boolean;
  wake?: () => void;
  attached?: (ok: boolean) => void;
};

export function createLiveSessions(bindings: Bindings) {
  const { journal, provider, lifecycle, report } = bindings;
  const now = bindings.now ?? (() => performance.now());
  const calls = new Map<string, Call>();
  let draining = false;
  const make = (operation: string): Call => ({
    operation, expires: now() + hour, presence: now() + lease,
    screen: new LiveScreen(), seen: new Set(), ending: false, confirmed: false,
    nextCheck: 0, attempts: 0, seconds: 0, started: false,
  });
  function current(call: Call) {
    if (call.ending || !call.owner) return false;
    try {
      call.owner.scope.assertCurrent();
      bindings.authorize(call.owner.scope.actor);
      if (!draining && now() < Math.min(call.expires, call.presence, call.inputDue ?? Infinity) && !call.screen.stalled(now())) return true;
    } catch { /* Revocation, deletion and unavailable authorization all end the call. */ }
    end(call);
    return false;
  }

  function lost(call: Call) {
    call.control?.disconnect();
    delete call.control;
    end(call);
    if (!call.confirmed) {
      if (!call.attempts) report('live_close_unconfirmed');
      call.nextCheck = now() + Math.min(30_000, 500 * 2 ** Math.min(call.attempts++, 6));
    }
  }
  function closeRemote(call: Call) {
    call.nextCheck = now() + 5000;
    try { call.control!.closeSession(); }
    catch { lost(call); }
  }
  function end(call: Call) {
    if (call.ending) return;
    call.ending = true;
    clearTimeout(call.deadline);
    call.owner?.stop('live_ended');
    call.screen.interrupt();
    call.wake?.();
    call.attached?.(false);
    if (call.control && !call.confirmed) closeRemote(call);
    else call.nextCheck = now() + 60_000;
  }

  function scheduleEnd(call: Call) {
    clearTimeout(call.deadline);
    call.deadline = setTimeout(() => end(call), Math.max(0, Math.floor(call.expires - now())));
    call.deadline.unref?.();
  }

  function observe(call: Call, event: LiveEvent) {
    if (call.confirmed || call.seen.has(event.event_id)) return;
    if (event.type === 'session.closed') {
      // A timer, an acknowledgement or losing the socket can never settle usage.
      try { journal.finish(call.operation, event.event_id, event.usage); }
      catch { report('live_journal_failed'); end(call); return; }
      call.seconds = event.usage.seconds;
      call.confirmed = true;
      end(call);
      call.control?.disconnect();
      call.nextCheck = now() + 60_000;
      call.wake?.();
      return;
    }
    if (call.seen.size > 50_000) return end(call);
    call.seen.add(event.event_id);
    // Input in flight during the deadline/close handshake can still carry a warning.
    if (event.type === 'session.input_transcript.delta' && call.owner) {
      if (event.delta.trim()) delete call.inputDue;
      call.screen.inputDelta(event.delta);
      if (call.screen.safety) end(call);
      call.wake?.();
      return;
    }
    if (!current(call)) return;
    switch (event.type) {
      case 'session.updated':
      case 'session.started':
        call.started ||= event.type === 'session.started';
        call.expires = Math.min(call.expires, now() + event.session.expires_at * 1000 - Date.now());
        if (current(call)) scheduleEnd(call);
        break;
      case 'session.usage.updated':
        call.seconds = event.usage.seconds;
        break;
      case 'session.output_transcript.delta':
        call.screen.outputDelta(event, now());
        if (call.screen.safety) end(call);
        call.wake?.();
        break;
      case 'session.delegation.created': {
        const { screen, owner } = call;
        if (!screen.transcript || !owner) return end(call);
        screen.interrupt();
        const generation = screen.generation;
        void delegatedSpeech(owner.scope, screen.transcript, bindings.grounding).then(speech => {
          if (!current(call) || screen.generation !== generation) return;
          screen.authorize(speech);
          if (screen.safety) return end(call);
          call.control!.answer(event.delegation.id, speech);
        }).catch(() => end(call));
        break;
      }
    }
  }

  function attach(call: Call) {
    call.nextCheck = now() + 6000;
    try {
      call.control = provider.attach(call.providerId!, {
        ready() {
          if (!current(call)) closeRemote(call);
          else call.attached?.(true);
        },
        lost: () => lost(call),
        event: event => observe(call, event),
        inputActivity() {
          if (!call.ending) call.inputDue ??= now() + 5000;
        },
        audio(frame) {
          if (current(call)) {
            call.screen.audio(frame, now());
            if (call.screen.ready) call.wake?.();
          }
        },
      });
    } catch { lost(call); }
  }
  // Reattachment is cleanup only. Three seconds of replay cannot prove uninterrupted supervision.
  for (const { operation, provider: providerId } of journal.pending()) {
    if (!providerId) { report('live_create_unknown'); continue; }
    const call = make(operation);
    call.providerId = providerId;
    call.ending = true;
    calls.set(operation, call);
    attach(call);
  }
  function tick() {
    for (const call of calls.values()) {
      if (!call.ending) { current(call); continue; }
      if (now() < call.nextCheck) continue;
      if (call.confirmed || !call.providerId) calls.delete(call.operation);
      else if (call.control) lost(call);
      else attach(call);
    }
  }
  const timer = setInterval(tick, 250);
  timer.unref?.();

  async function start(actor: AccountContext, key: string, offer: string, signal: AbortSignal) {
    if (draining || !provider.capability.available) throw new DomainError(503, 'live_disabled');
    signal.throwIfAborted();
    const owner = new CoachingSessionController(actor, lifecycle, new AbortController().signal);
    bindings.authorize(owner.scope.actor);
    const operation = journal.operation(actor.accountId, key);
    const safetyId = journal.reserve(actor.accountId, operation);
    const call = make(operation);
    call.owner = owner;
    scheduleEnd(call);
    calls.set(operation, call);
    const cancel = () => end(call);
    signal.addEventListener('abort', cancel, { once: true });
    try {
      const result = await provider.createCall(owner.scope, { safetyId, offer }, id => {
        call.providerId = id;
        journal.remember(operation, id);
      });
      if (result.kind !== 'succeeded' || !call.providerId || !current(call)) throw new Error('live_creation_failed');
      const ready = new Promise<boolean>(resolve => { call.attached = resolve; });
      attach(call);
      if (!await ready || !current(call)) throw new Error('live_attach_failed');
      call.presence = now() + lease;
      return { sdp: result.value, remainingMs: Math.floor(call.expires - now()) };
    } catch {
      end(call);
      if (calls.has(operation) && call.providerId && !call.control && !call.attempts && !call.confirmed) attach(call);
      if (!call.providerId) report('live_create_unknown');
      throw new DomainError(503, 'live_start_unconfirmed');
    } finally {
      delete call.attached;
      signal.removeEventListener('abort', cancel);
    }
  }

  async function status(actor: AccountContext, key: string, action: 'events' | 'stop' | 'interrupt', signal: AbortSignal) {
    lifecycle.assertActive(actor);
    const operation = journal.operation(actor.accountId, key);
    const call = calls.get(operation), original = call?.owner?.scope.actor;
    if (!call || !original || original.sessionId !== actor.sessionId || original.authUserId !== actor.authUserId ||
      original.epoch !== actor.epoch || original.accountId !== actor.accountId) throw new DomainError(404, 'live_unavailable');
    if (action === 'stop') end(call);
    if (current(call)) {
      call.presence = now() + lease;
      if (action === 'interrupt') { call.screen.interrupt(); call.wake?.(); }
      if (action === 'events' && !call.screen.ready) {
        if (call.wake) throw new DomainError(409, 'live_poll_pending');
        await new Promise<void>(resolve => {
          const wake = () => {
            clearTimeout(timeout);
            delete call.wake;
            signal.removeEventListener('abort', wake);
            resolve();
          };
          const timeout = setTimeout(wake, 1000);
          call.wake = wake;
          signal.addEventListener('abort', wake, { once: true });
          if (signal.aborted) wake();
        });
      }
    }
    signal.throwIfAborted();
    lifecycle.assertActive(actor);
    const active = current(call);
    const remainingMs = active ? Math.max(0, Math.floor(call.expires - now())) : 0;
    return {
      state: call.confirmed ? 'closed' : active ? 'live' : 'ending',
      remainingMs, billableSeconds: call.seconds,
      warningSeconds: active && remainingMs <= 300_000 ? (remainingMs <= 60_000 ? 60 : 300) : null,
      safetyReply: call.screen.safety, generation: call.screen.generation,
      audio: active && call.started && action === 'events' ? call.screen.takeAudio() : [],
    };
  }
  return {
    start, status, tick,
    drain() { draining = true; for (const call of calls.values()) end(call); },
    get pending() { return [...calls.values()].some(call => !call.confirmed); },
    close() {
      this.drain();
      if (this.pending) report('live_close_unconfirmed');
      clearInterval(timer);
      for (const call of calls.values()) call.control?.disconnect();
      calls.clear();
      journal.close();
    },
  };
}
export type LiveSessions = ReturnType<typeof createLiveSessions>;
