import { DomainError } from '../../errors.js';
import { canonical, hash } from '../../storage.js';
import type { UsageLedger } from '../../usage-limits/types.js';
import { standardTurnStages } from '../../voice-coaching/turn-controller.js';
import type { StandardTurnEvidence, StandardTurnResolution } from '../../voice-coaching/turn-controller.js';
import type { StandardCoachingTurnBindings, StandardCoachingTurnRequest } from './composition.js';

/**
 * Binds one Standard coaching turn to the real usage ledger as a single `coach_messages` unit.
 *
 * A turn is charged when its written reply is returned, with or without speech. A turn that returns no reply, because it
 * failed, was cancelled or was interrupted, costs the person nothing.
 * This module never emits a `live_voice_ms` charge, so Standard can never be charged time. It chooses no policy, grant
 * or limit; the ledger's configured policy decides admission.
 */
export const standardVoiceTurnOperation = 'standard_voice_turn';
export const standardUndeliveredEvidenceId = 'standard-turn-undelivered-v1';

const identifierPattern = /^[A-Za-z0-9_.:/@+-]{1,160}$/;
const digestPattern = /^[a-f0-9]{64}$/;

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
        intentHash: hash(canonical({ v: 1, operation: standardVoiceTurnOperation, subjectId, requestSha256 })),
        subjectId, charges: [{ metric: 'coach_messages', amount: 1 }], dispatchStages: [...standardTurnStages],
      },
      undeliveredEvidenceId: standardUndeliveredEvidenceId,
      // Reached only when a written reply is returned: the controller closes every other turn as undelivered.
      resolve(evidence: StandardTurnEvidence): StandardTurnResolution {
        return evidence.stages.some(stage => stage.stage === 'complete' && stage.outcome === 'succeeded')
          ? { kind: 'settle', settlement: { charges: [{ metric: 'coach_messages', amount: 1 }] } }
          : { kind: 'not_consumed', evidenceId: standardUndeliveredEvidenceId };
      },
    },
  };
}
