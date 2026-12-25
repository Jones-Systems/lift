import { Hono, type Context, type Env } from 'hono';
import { DomainError } from '../../errors.js';
import type { AccountContext, LifecycleBindings } from '../../lifecycle/types.js';
import { createCoachingRequestScope } from '../../voice-coaching/request-scope.js';
import { StandardWireError } from '../../voice-coaching/standard/wire-codec.js';
import type { StandardTurnDelivery } from '../../voice-coaching/turn-controller.js';
import { createStandardCoachingComposition, type StandardCoachingAnswer, type StandardCoachingConfiguration,
  type StandardCoachingLedger } from './composition.js';

/**
 * Sends the answer in two pieces, then settles the turn. The connection asks for the next piece only after accepting the
 * one before, so the last piece, without which the answer cannot be read as JSON, leaves only after everything else has.
 * Both pieces are sent only while `assertCurrent` holds. If it fails, the turn is cancelled or its deadline passes, the
 * connection is cut first and the turn is given back after. `finished` runs once, at the end.
 */
function deliveredBody(body: string, delivery: StandardTurnDelivery, signal: AbortSignal, assertCurrent: () => void,
  finished: () => void): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(body), pieces = [bytes.subarray(0, -1), bytes.subarray(-1)];
  let open = true, interrupt = () => {};
  const close = (end: () => void, effect: () => void) => {
    if (!open) return;
    open = false; signal.removeEventListener('abort', interrupt);
    try { end(); } finally { effect(); finished(); }
  };
  return new ReadableStream<Uint8Array>({
    start(controller) {
      interrupt = () => close(() => controller.error(new Error('standard_coaching_interrupted')), () => delivery.abandoned());
      if (signal.aborted) interrupt(); else signal.addEventListener('abort', interrupt, { once: true });
    },
    pull(controller) {
      const piece = pieces.shift();
      if (!piece) { close(() => {}, () => delivery.delivered()); controller.close(); return; }
      try { assertCurrent(); delivery.assertCurrent(); } catch { interrupt(); return; }
      if (open) controller.enqueue(piece);
    },
    cancel() { close(() => {}, () => delivery.abandoned()); },
  }, { highWaterMark: 0 });
}

/** Unmounted source router. Mount under /v1/coaching/standard after independent authenticated account middleware. */
export function createStandardCoachingRoutes<E extends Env>(bindings: Readonly<{
  context(context: Context<E>): AccountContext;
  lifecycle: Pick<LifecycleBindings, 'assertActive'>;
  configuration?: StandardCoachingConfiguration;
  /** Present only when usage limits are on. */
  ledger?: StandardCoachingLedger;
}>): Hono<E> {
  const app = new Hono<E>();
  const composition = createStandardCoachingComposition(bindings.configuration, bindings.ledger);
  app.post('/turn', async c => {
    const actor = bindings.context(c);
    if (!actor || !actor.accountId || !actor.authUserId || !actor.sessionId || !Number.isSafeInteger(actor.epoch) || actor.epoch < 0)
      throw new DomainError(401, 'unauthenticated');
    bindings.lifecycle.assertActive(actor);
    if (!composition) throw new DomainError(503, 'standard_coaching_unavailable');
    if (c.req.header('content-type')?.split(';')[0]?.trim() !== 'application/json') throw new DomainError(415, 'json_required');
    const idempotencyKey = c.req.header('idempotency-key');
    if (bindings.ledger && idempotencyKey !== undefined && !/^[A-Za-z0-9_.:-]{8,128}$/.test(idempotencyKey)) throw new DomainError(400, 'idempotency_key_invalid');
    const abort = new AbortController(), originalSignal = c.req.raw.signal;
    const cancel = () => abort.abort();
    originalSignal.addEventListener('abort', cancel, { once: true });
    if (originalSignal.aborted) cancel();
    const timer = setTimeout(cancel, composition.deadlineMs), expiresAt = performance.now() + composition.deadlineMs;
    const finished = () => { clearTimeout(timer); originalSignal.removeEventListener('abort', cancel); };
    let handedOver = false, answer: Promise<StandardCoachingAnswer> | undefined;
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    const interrupted = new Promise<never>((_, reject) => {
      abort.signal.addEventListener('abort', () => {
        if (reader) void reader.cancel().catch(() => {});
        reject(new DomainError(503, 'standard_coaching_interrupted'));
      }, { once: true });
    });
    void interrupted.catch(() => {});
    try {
      const scope = createCoachingRequestScope(actor, bindings.lifecycle, abort.signal);
      const wait = async <T>(work: Promise<T>): Promise<T> => {
        scope.assertCurrent(); const value = await Promise.race([work, interrupted]); scope.assertCurrent(); return value;
      };
      reader = c.req.raw.body?.getReader();
      if (!reader) throw new DomainError(400, 'invalid_json');
      const chunks: Uint8Array[] = []; let length = 0;
      while (true) {
        const part = await wait(reader.read());
        if (part.done) break;
        length += part.value.byteLength;
        if (length > composition.limits.maxEnvelopeBytes) throw new DomainError(413, 'body_too_large');
        chunks.push(part.value);
      }
      scope.assertCurrent();
      const bytes = new Uint8Array(length); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      let request: string;
      try { request = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { throw new DomainError(400, 'invalid_json'); }
      answer = composition.run(scope, request, idempotencyKey === undefined ? undefined : { idempotencyKey });
      const { body, delivery } = await wait(answer);
      scope.assertCurrent();
      const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
      if (!delivery) return new Response(body, { status: 200, headers });
      // The timer can be late on a busy server, so the clock is read as well.
      const inTime = () => { if (performance.now() >= expiresAt) throw new DomainError(503, 'standard_coaching_interrupted'); };
      // The deadline and the client's cancellation keep applying until the answer is handed over. Chunked encoding stops
      // the HTTP adapter from reading the whole body, which would settle the turn, before it writes any of it.
      const response = new Response(deliveredBody(body, delivery, abort.signal, inTime, finished), { status: 200, headers: { ...headers, 'Transfer-Encoding': 'chunked' } });
      handedOver = true;
      return response;
    } catch (error) {
      // The answer may be ready although this request can no longer return it.
      void answer?.then(value => value.delivery?.abandoned(), () => {});
      if (abort.signal.aborted) throw new DomainError(503, 'standard_coaching_interrupted');
      if (error instanceof StandardWireError) throw new DomainError(error.code === 'size' ? 413 : 422, 'invalid_standard_wire');
      throw error;
    } finally {
      if (!handedOver) finished();
      if (reader) void reader.cancel().catch(() => {});
      else if (c.req.raw.body && !c.req.raw.body.locked) void c.req.raw.body.cancel().catch(() => {});
    }
  });
  return app;
}
