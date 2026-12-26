import { throwIfAborted } from '../../api/abort';
import type { StandardClientTurnPort } from './contracts';
import { createStandardWireCodec, StandardWireError, type StandardWireLimits } from './wire-codec';
import { standardWireUsageOutcome } from './wire-usage';

/** Per-turn delivery context. The key is derived from the turn's session id, never stored, and identical on every attempt. */
export type StandardWireTurnContext = Readonly<{ idempotencyKey: string; attempt: 1 | 2 }>;
export type StandardWireExchange = (request: string, signal: AbortSignal, turn: StandardWireTurnContext) => Promise<string>;

// The server accepts 8-128 characters of this alphabet; the fixed prefix leaves 112 for the session id.
const sessionKeyPattern = /^[A-Za-z0-9_.:-]{1,112}$/;
/** 128 bits that differ for different ids (cyrb128). It names a turn and protects nothing. */
function digest(text: string): string {
  let a = 1779033703, b = 3144134277, c = 1013904242, d = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    a = b ^ Math.imul(a ^ unit, 597399067); b = c ^ Math.imul(b ^ unit, 2869860233);
    c = d ^ Math.imul(c ^ unit, 951274213); d = a ^ Math.imul(d ^ unit, 2716044179);
  }
  a = Math.imul(c ^ (a >>> 18), 597399067); b = Math.imul(d ^ (b >>> 22), 2869860233);
  c = Math.imul(a ^ (c >>> 17), 951274213); d = Math.imul(b ^ (d >>> 19), 2716044179);
  const all = a ^ b ^ c ^ d;
  return [all, b ^ all, c ^ all, d ^ all].map(part => (part >>> 0).toString(16).padStart(8, '0')).join('');
}
/**
 * One key per user turn: `std-turn:` plus that turn's session id. An id the server would not accept in a key, such as
 * `turn/42`, gets `std-turn-id:` plus its digest instead, so every id a turn may have still works.
 */
export function standardTurnIdempotencyKey(sessionId: string): string {
  if (typeof sessionId !== 'string' || !sessionId.trim() || sessionId.length > 128) throw new Error('standard_wire_key_invalid');
  return sessionKeyPattern.test(sessionId) ? `std-turn:${sessionId}` : `std-turn-id:${digest(sessionId)}`;
}

/**
 * The exchange owns transport/authentication; local lifecycle capabilities never become payload fields.
 * `retryUnknownResult` is absent by default (exactly one attempt). When supplied and it returns exactly `true` for the
 * first attempt's error, one more attempt carries the same key and the same encoded request.
 */
export function createStandardWireTurn(options: Readonly<{
  limits: StandardWireLimits;
  exchange: StandardWireExchange;
  retryUnknownResult?: (error: unknown) => boolean;
}>): StandardClientTurnPort {
  const codec = createStandardWireCodec(options.limits);
  const exchange = options.exchange;
  const retryUnknownResult = options.retryUnknownResult;
  return Object.freeze({
    async run(input: Parameters<StandardClientTurnPort['run']>[0]) {
      const { signal, sessionId, audioBlob } = input;
      const assertCurrent = input.assertCurrent.bind(input);
      const isCurrent = input.scope.isCurrent.bind(input.scope);
      const account = Object.freeze({ ...input.scope.account });
      const fence = Object.freeze({ ...input.fence });
      function current(): void {
        throwIfAborted(signal);
        assertCurrent();
        if (!isCurrent() || fence.accountId !== account.accountId || fence.authSessionId !== account.authSessionId
          || fence.accountEpoch !== account.accountEpoch || !Number.isSafeInteger(fence.generation) || fence.generation < 1
          || typeof sessionId !== 'string' || !sessionId.trim() || sessionId.length > 128) {
          throw new Error('standard_wire_scope_stale');
        }
        throwIfAborted(signal);
      }
      current();
      const idempotencyKey = standardTurnIdempotencyKey(sessionId);
      if (!(audioBlob instanceof Blob) || audioBlob.type !== 'audio/wav') throw new StandardWireError('media');
      if (!audioBlob.size || audioBlob.size > codec.limits.maxAudioBytes) throw new StandardWireError('size');
      const buffer = await audioBlob.arrayBuffer();
      current();
      const request = codec.encodeRequest({ audio: new Uint8Array(buffer), mediaType: 'audio/wav' });
      let response: string;
      for (let attempt: 1 | 2 = 1; ; attempt = 2) {
        current();
        try {
          response = await exchange(request, signal, Object.freeze({ idempotencyKey, attempt }));
          break;
        } catch (error) {
          if (attempt !== 1 || !retryUnknownResult || signal.aborted) throw error;
          let retry = false;
          try { retry = retryUnknownResult(error) === true; } catch { retry = false; }
          if (!retry) throw error;
        }
      }
      current();
      const result = codec.decodeResult(response);
      current();
      const usage = standardWireUsageOutcome(result);
      return usage ? Object.freeze({ ...result, usage }) : result;
    },
  });
}
