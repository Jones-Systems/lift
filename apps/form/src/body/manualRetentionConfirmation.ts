import { replyFields } from '../api/replyFields';
import type { CommandIntent } from '../integration/commandCustody';
import { captureManualRetentionCapability, captureManualRetentionCommandResult, captureManualRetentionCurrentResult,
  captureManualRetentionGrantPayload, captureManualRetentionRevokePayload, isManualRetentionDecisionId,
  type ManualRetentionCapability, type ManualRetentionCommandResult, type ManualRetentionCurrentResult } from './manualRetentionContract';

function data(value: unknown, keys: readonly string[]): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return null;
  const own = Reflect.ownKeys(value);
  if (own.length !== keys.length) return null;
  const copy: Record<string, unknown> = Object.create(null);
  for (const key of own) {
    if (typeof key !== 'string' || !keys.includes(key)) return null;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor?.enumerable || !('value' in descriptor)) return null;
    copy[key] = descriptor.value;
  }
  return copy;
}

// A newer server may add a field around a decision, never inside one. The statement, the decision and its receipt are
// read exactly as the contract has them, so this app can't show a choice whose terms it doesn't fully know.
const capability = ['schema', 'protocol', 'status', 'statement', 'grant', 'revoke', 'current'];
const commandResult = ['schema', 'receipt', 'current'];
export const readManualRetentionCapability = (value: unknown): ManualRetentionCapability | null =>
  captureManualRetentionCapability(replyFields(value, capability, { others: commandResult }));
export function readManualRetentionCurrent(value: unknown, decisionId: string): ManualRetentionCurrentResult | null {
  const result = captureManualRetentionCurrentResult(replyFields(value, ['schema', 'current'],
    { others: [...capability, ...commandResult], asked: { decisionId } }));
  return result?.current && result.current.decisionId !== decisionId ? null : result;
}

// A historical grant receipt confirms its command, including a now-revoked decision; it grants no local permission.
export function readManualRetentionReply(intent: CommandIntent, response: unknown): ManualRetentionCommandResult | null {
  try {
    const input = data(intent, ['operation', 'command']);
    if (!input) return null;
    const grant = input.operation === 'grant_manual_retention';
    if (!grant && input.operation !== 'revoke_manual_retention') return null;
    const command = data(input.command, grant ? ['key', 'payload'] : ['key', 'decisionId', 'payload']);
    if (!command || typeof command.key !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(command.key)) return null;
    const payload = grant ? captureManualRetentionGrantPayload(command.payload) : captureManualRetentionRevokePayload(command.payload);
    if (!payload) return null;
    const decisionId = grant ? (payload as { decisionId: string }).decisionId : command.decisionId;
    if (!isManualRetentionDecisionId(decisionId)) return null;
    const result = captureManualRetentionCommandResult(replyFields(response, commandResult,
      { others: capability, asked: { decisionId, key: command.key, idempotencyKey: command.key } }));
    return result?.receipt.operation === (grant ? 'grant' : 'revoke') && result.receipt.decisionId === decisionId ? result : null;
  } catch { return null; }
}

export const validateManualRetentionCommandConfirmation = (intent: CommandIntent, response: unknown): boolean =>
  readManualRetentionReply(intent, response) !== null;
