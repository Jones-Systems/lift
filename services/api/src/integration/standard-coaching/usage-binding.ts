import { DomainError } from '../../errors.js';
import { canonical, hash } from '../../storage.js';
import type { UsageLedger, UsageRecovery } from '../../usage-limits/types.js';
import { standardTurnStages } from '../../voice-coaching/turn-controller.js';
import type { StandardTurnEvidence, StandardTurnResolution } from '../../voice-coaching/turn-controller.js';
import type { StandardCoachingTurnBindings, StandardCoachingTurnRequest } from './composition.js';

/**
 * Binds one Standard coaching turn to the real usage ledger as a single `coach_messages` unit.
 *
 * A turn is charged once its written reply has been handed over, with or without speech. A turn that delivers no reply,
 * because it failed, was cancelled or was interrupted, costs the person nothing.
 * This module never emits a `live_voice_ms` charge, so Standard can never be charged time. It chooses no policy, grant
 * or limit; the ledger's configured policy decides admission.
 */
export const standardVoiceTurnOperation = 'standard_voice_turn';
export const standardUndeliveredEvidenceId = 'standard-turn-undelivered-v1';
export const standardDeliveredEvidenceId = 'standard-turn-delivered-v1';
/** No turn may run longer than this, so a reservation older than it belongs to no running turn, on any server. */
export const standardTurnMaxDeadlineMs = 5 * 60_000;
export const standardTurnRecovery: UsageRecovery = Object.freeze({ [standardVoiceTurnOperation]: Object.freeze({
  abandonedAfterMs: standardTurnMaxDeadlineMs, evidenceId: standardUndeliveredEvidenceId }) });

const identifierPattern = /^[A-Za-z0-9_.:/@+-]{1,160}$/;
const digestPattern = /^[a-f0-9]{64}$/;
const intentHashFor = (subjectId: string, requestSha256: string) =>
  hash(canonical({ v: 1, operation: standardVoiceTurnOperation, subjectId, requestSha256 }));

/** Whether a turn is counted by this ledger, as one message, under the key and request it arrived with. */
export function usesServerLedger(bindings: Pick<StandardCoachingTurnBindings, 'usage' | 'trusted' | 'policy'>,
  ledger: Pick<UsageLedger, 'usage' | 'trusted'>, turn: StandardCoachingTurnRequest): boolean {
  const { usage, trusted, policy } = bindings;
  if (usage !== ledger.usage || trusted !== ledger.trusted || !policy?.delivery) return false;
  const { operation, idempotencyKey, intentHash, subjectId, charges } = policy.intent;
  return operation === standardVoiceTurnOperation && idempotencyKey === turn.idempotencyKey
    && intentHash === intentHashFor(subjectId, turn.requestSha256)
    && charges.length === 1 && charges[0]!.metric === 'coach_messages' && charges[0]!.amount === 1;
}

export function createStandardTurnUsageBinding(options: Readonly<{
  ledger: Pick<UsageLedger, 'usage' | 'trusted'>;
  turn: StandardCoachingTurnRequest;
  subjectId: string;
}>): Pick<StandardCoachingTurnBindings, 'usage' | 'trusted' | 'policy'> {
  const { ledger, turn, subjectId } = options;
  // Composition faults are server errors and take precedence over the client's missing header.
  if (!ledger?.usage || !ledger.trusted || typeof subjectId !== 'string' || !identifierPattern.test(subjectId)
    || typeof turn?.requestSha256 !== 'string' || !digestPattern.test(turn.requestSha256))
    throw new DomainError(503, 'standard_coaching_usage_binding_invalid');
  const idempotencyKey = turn.idempotencyKey;
  if (idempotencyKey === undefined) throw new DomainError(400, 'idempotency_key_required');
  const { requestSha256 } = turn;
  return {
    usage: ledger.usage,
    trusted: ledger.trusted,
    policy: {
      intent: {
        operation: standardVoiceTurnOperation, idempotencyKey,
        intentHash: intentHashFor(subjectId, requestSha256),
        subjectId, charges: [{ metric: 'coach_messages', amount: 1 }], dispatchStages: [...standardTurnStages],
      },
      delivery: { deliveredEvidenceId: standardDeliveredEvidenceId, undeliveredEvidenceId: standardUndeliveredEvidenceId },
      // Reached only when a written reply can be returned: the controller closes every other turn as undelivered.
      resolve(evidence: StandardTurnEvidence): StandardTurnResolution {
        return evidence.stages.some(stage => stage.stage === 'complete' && stage.outcome === 'succeeded')
          ? { kind: 'settle', settlement: { charges: [{ metric: 'coach_messages', amount: 1 }] } }
          : { kind: 'not_consumed', evidenceId: standardUndeliveredEvidenceId };
      },
    },
  };
}
