import { randomUUID } from 'node:crypto';
import { DomainError } from '../../errors.js';
import type { AccountContext, LifecycleBindings } from '../../lifecycle/types.js';
import type { ProviderOutcome } from '../contracts.js';
import { CoachingSessionController } from '../session-controller.js';
import type { LiveJournal } from './journal.js';
import type { LiveControl, LiveEvent, RealtimeProvider } from './provider.js';
import { lookup, LiveScreen, type LiveGrounding } from './screen.js';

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
  presence?: number;
  seen: Set<string>;
  ending: boolean;
  confirmed: boolean;
  nextCheck: number;
  attempts: number;
  seconds: number;
  lastContact: number;
  reconnect?: { until: number; barrier: string };
  revision: number;
  generation: number;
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
    operation, expires: now() + hour,
    screen: new LiveScreen(), seen: new Set(), ending: false, confirmed: false,
    lastContact: now(), revision: 0, generation: 0, nextCheck: 0, attempts: 0, seconds: 0, started: false,
  });
  function current(call: Call) {
    if (call.ending || !call.owner) return false;
    try {
      call.owner.scope.assertCurrent();
      bindings.authorize(call.owner.scope.actor);
      if (!draining && now() < Math.min(call.expires, call.presence ?? Infinity, call.reconnect?.until ?? Infinity)) return true;
    } catch { /* Revocation, deletion and unavailable authorization all end the call. */ }
    end(call);
    return false;
  }

  function changed(call: Call) {
    call.revision++;
    call.wake?.();
  }

  function lost(call: Call, recoverable = false) {
    call.control?.disconnect();
    delete call.control;
    // Keep a margin for transport latency. A correlated command acknowledgement follows the replay.
    const until = call.lastContact + 2500;
    if (recoverable && call.started && !call.reconnect && now() < until && current(call)) {
      call.reconnect = { until, barrier: randomUUID() };
      changed(call);
      attach(call);
      return;
    }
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
    changed(call);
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
      changed(call);
      return;
    }
    if (call.seen.size > 50_000) return end(call);
    call.seen.add(event.event_id);
    if (event.type === 'session.input_transcript.delta' || event.type === 'session.output_transcript.delta') {
      // Late fragments during close still matter. An hour ending cannot revoke a safety reply.
      if (!call.owner) return;
      const input = event.type === 'session.input_transcript.delta';
      if (input) call.generation++;
      if (call.screen.append(input ? 'input' : 'output', event.delta, event.start_ms, event.end_ms, event.event_id)) {
        changed(call);
        if (current(call) && !call.reconnect) call.control!.instruct(randomUUID(),
          'Stop speaking. The app is giving a fixed safety warning. Do not repeat it or advise through symptoms. Wait for another question.');
      }
      return;
    }
    if (!current(call)) return;
    switch (event.type) {
      case 'session.instructions.appended':
        if (call.reconnect && event.client_event_id === call.reconnect.barrier) {
          delete call.reconnect;
          call.lastContact = now();
          changed(call);
        }
        break;
      case 'session.updated':
      case 'session.started':
        call.started ||= event.type === 'session.started';
        call.expires = Math.min(call.expires, now() + event.session.expires_at * 1000 - Date.now());
        if (current(call)) scheduleEnd(call);
        break;
      case 'session.usage.updated':
        call.seconds = event.usage.seconds;
        break;
      case 'session.delegation.created': {
        const { screen, owner, generation } = call;
        if (!owner || screen.warning) return;
        void lookup(owner.scope, screen.input, bindings.grounding).then(content => {
          if (!current(call) || screen.warning || call.reconnect || generation !== call.generation) return;
          screen.finishInput();
          call.control!.answer(event.delegation.id, content);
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
          if (call.ending) { closeRemote(call); return; }
          if (!current(call)) return;
          if (call.reconnect) {
            try { call.control!.instruct(call.reconnect.barrier, 'Wait for the caller before continuing. Keep all coaching and safety rules.'); }
            catch { lost(call); }
          } else {
            call.lastContact = now();
            call.attached?.(true);
          }
        },
        lost: recoverable => lost(call, recoverable),
        heartbeat() { if (!call.reconnect) call.lastContact = now(); },
        event: event => observe(call, event),
      });
    } catch { lost(call); }
  }
  // A restart has no continuous transcript or proven last contact. Recovery is always close-only.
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
    let result: ProviderOutcome<string> | undefined;
    try {
      result = await provider.createCall(owner.scope, { safetyId, offer }, id => {
        call.providerId = id;
        journal.remember(operation, id);
      });
      if (result.kind !== 'succeeded' || !call.providerId || !current(call)) throw new Error('live_creation_failed');
      const ready = new Promise<boolean>(resolve => { call.attached = resolve; });
      attach(call);
      if (!await ready || !current(call)) throw new Error('live_attach_failed');
      // The phone cannot renew presence until it receives the negotiated answer.
      call.presence = now() + lease;
      return { sdp: result.value, remainingMs: Math.floor(call.expires - now()) };
    } catch {
      end(call);
      if (calls.has(operation) && call.providerId && !call.control && !call.attempts && !call.confirmed) attach(call);
      if (!call.providerId && (result?.kind === 'rejected' || result?.kind === 'not_dispatched')) {
        try {
          journal.refuse(operation);
          call.confirmed = true;
        } catch { report('live_journal_failed'); }
        if (call.confirmed) throw new DomainError(503, 'live_start_refused', 'The call did not start. Try again.');
      } else if (!call.providerId) report('live_create_unknown');
      throw new DomainError(503, 'live_start_unconfirmed');
    } finally {
      delete call.attached;
      signal.removeEventListener('abort', cancel);
    }
  }

  async function status(actor: AccountContext, key: string, action: 'events' | 'stop' | 'resume', signal: AbortSignal, revision = -1, warningId = '') {
    lifecycle.assertActive(actor);
    const operation = journal.operation(actor.accountId, key);
    const call = calls.get(operation), original = call?.owner?.scope.actor;
    if (!call || !original || original.sessionId !== actor.sessionId || original.authUserId !== actor.authUserId ||
      original.epoch !== actor.epoch || original.accountId !== actor.accountId) throw new DomainError(404, 'live_unavailable');
    if (action === 'stop') end(call);
    const listening = current(call);
    if (listening) {
      if (call.presence !== undefined) call.presence = now() + lease;
      if (action === 'resume' && !call.reconnect && call.screen.resume(warningId)) changed(call);
    }
    // Media ends immediately. The independent stop request can still collect a final
    // warning when the data channel or hour clock beats the last sideband fragment.
    const awaitingFinalWarning = () => action === 'stop' && call.providerId && !call.confirmed && !call.screen.hasEmergency;
    if (awaitingFinalWarning() || (listening && action === 'events' && revision === call.revision)) {
      if (call.wake) throw new DomainError(409, 'live_poll_pending');
      await new Promise<void>(resolve => {
        const wake = () => {
          clearTimeout(timeout);
          delete call.wake;
          signal.removeEventListener('abort', wake);
          resolve();
        };
        const timeout = setTimeout(wake, action === 'stop' ? 2000 : 1000);
        call.wake = () => { if (!awaitingFinalWarning()) wake(); };
        signal.addEventListener('abort', wake, { once: true });
        if (signal.aborted) wake();
      });
    }
    signal.throwIfAborted();
    lifecycle.assertActive(actor);
    const active = current(call);
    const remainingMs = active ? Math.max(0, Math.floor(call.expires - now())) : 0;
    return {
      state: call.confirmed ? 'closed' : !active ? 'ending' : call.reconnect ? 'reconnecting' : 'live',
      remainingMs, billableSeconds: call.seconds,
      warningSeconds: active && remainingMs <= 300_000 ? (remainingMs <= 60_000 ? 60 : 300) : null,
      warning: call.screen.warning, revision: call.revision,
      inputThrough: call.screen.inputThrough, outputThrough: call.screen.outputThrough,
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
