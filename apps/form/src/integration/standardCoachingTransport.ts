import { ApiError, type FormTransport } from '../api/transport';
import { createStandardWireTurn } from '../voice-coaching/standard/wire-turn';
import type { StandardWireLimits } from '../voice-coaching/standard/wire-codec';
import type { StandardClientTurnPort, StandardClientTurnResult } from '../voice-coaching/standard/contracts';

export type StandardCoachingTransportConfiguration = Readonly<{
  limits: StandardWireLimits;
  deadlineMs: number;
  /** Off unless exactly `true`: one more attempt, with the same turn key and bytes, after a lost response. */
  retryUnknownResultOnce?: boolean;
}>;

/** True only when the server's effect on a delivered turn is unknown and the same key can safely be offered once more. */
export function standardResultUnknown(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.effectUnknown !== true || error.originalEffectUnknown === true) return false;
  if (error.code === 'transport_interrupted' || error.code === 'wire_result_unknown') return true;
  return error.code === 'wire_response_rejected' && error.status >= 500;
}

const USAGE_READ_MS = 5_000;
type LimitStatus = Pick<StandardClientTurnResult, 'usageResetsAtMs' | 'usageAvailableNow' | 'usageHeld'>;
/**
 * When a refused person can ask again, or nothing when the server cannot say in time. Never fails the turn.
 * The limit can reset between the refusal and this read, so what is left now is checked before the next reset.
 */
async function limitStatus(api: FormTransport, signal: AbortSignal): Promise<LimitStatus> {
  let finish = () => {};
  const stopped = new Promise<undefined>(resolve => { finish = () => resolve(undefined); });
  const timer = setTimeout(finish, USAGE_READ_MS);
  signal.addEventListener('abort', finish, { once: true });
  try {
    if (signal.aborted) return {};
    const status = await Promise.race([
      api.request<{ serverTimeMs?: unknown; period?: { endMs?: unknown } | null;
        metrics?: { coach_messages?: { limit?: unknown; settled?: unknown; remaining?: unknown } | null } | null }>('/v1/usage').catch(() => undefined), stopped]);
    const endMs = status?.period?.endMs, now = status?.serverTimeMs;
    const { limit, settled, remaining } = status?.metrics?.coach_messages ?? {};
    if (typeof remaining !== 'number') return {};
    if (remaining > 0) return { usageAvailableNow: true };
    // Without the full count, nobody can say that everything was used.
    if (typeof limit !== 'number' || typeof settled !== 'number') return {};
    // Nothing is left, but not everything was used: an unfinished question holds the rest and may give it back.
    if (settled < limit) return { usageHeld: true };
    return typeof endMs === 'number' && Number.isSafeInteger(endMs) && typeof now === 'number' && endMs > now
      ? { usageResetsAtMs: endMs } : {};
  } finally { clearTimeout(timer); signal.removeEventListener('abort', finish); }
}

/** Source composition only: configuration supplies bounds, never provider or native readiness. */
export function createStandardCoachingTransport(api: FormTransport,
  configuration?: StandardCoachingTransportConfiguration): StandardClientTurnPort | undefined {
  if (!configuration) return undefined;
  const limits = Object.freeze({ ...configuration.limits });
  const deadlineMs = configuration.deadlineMs;
  if (!Number.isSafeInteger(deadlineMs) || deadlineMs <= 0 || deadlineMs > 2_147_483_647)
    throw new Error('standard_transport_deadline_required');
  const retry = configuration.retryUnknownResultOnce;
  if (retry !== undefined && typeof retry !== 'boolean') throw new Error('standard_transport_retry_invalid');
  const exchange = api.exchangeStandardWire.bind(api);
  const wire = createStandardWireTurn({ limits,
    exchange: (request, signal, turn) => exchange(request, signal,
      { maxEnvelopeBytes: limits.maxEnvelopeBytes, deadlineMs }, { idempotencyKey: turn.idempotencyKey }),
    ...(retry === true ? { retryUnknownResult: standardResultUnknown } : {}) });
  return Object.freeze({
    async run(input: Parameters<StandardClientTurnPort['run']>[0]) {
      // Pin the transport identity for the whole run: a retry can never carry this turn's key into another account.
      const auth = api.captureAuthContext();
      const original = input.assertCurrent.bind(input);
      const assertCurrent = () => {
        original();
        if (!auth.isCurrent()) throw new Error('standard_wire_scope_stale');
      };
      const result = await wire.run({ ...input, assertCurrent });
      if (result.usage !== 'limit_reached') return result;
      const status = await limitStatus(api, input.signal);
      assertCurrent();
      return Object.freeze({ ...result, ...status });
    },
  });
}
