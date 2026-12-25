import type { CommandIntent } from '../integration/commandCustody';
import { captureManualRetentionCapability, captureManualRetentionCommandResult, captureManualRetentionCurrentResult,
  captureManualRetentionGrantPayload, captureManualRetentionRevokePayload, isManualRetentionDecisionId } from './manualRetentionContract';

// The contract is the server's own file and takes exactly its fields. Replies are read here instead: fields added by a
// newer server are left out first, then the contract checks the rest.
type Shape = Readonly<{ [key: string]: Shape | null }>;
const statement: Shape = { id: null, version: null, sha256: null };
const current: Shape = { decisionId: null, state: null, revision: null, statement };
const receipt: Shape = { operation: null, decisionId: null, outcome: null, decisionRevision: null };
function known(value: unknown, shape: Shape): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const copy = Object.create(Object.getPrototypeOf(value));
  for (const [key, inner] of Object.entries(shape)) {
    const field = Object.getOwnPropertyDescriptor(value, key);
    if (field) Object.defineProperty(copy, key, inner && 'value' in field ? { ...field, value: known(field.value, inner) } : field);
  }
  return copy;
}
export const readManualRetentionCommandResult = (reply: unknown) =>
  captureManualRetentionCommandResult(known(reply, { schema: null, receipt, current }));
export const readManualRetentionCurrentResult = (reply: unknown) =>
  captureManualRetentionCurrentResult(known(reply, { schema: null, current }));
export const readManualRetentionCapability = (reply: unknown) =>
  captureManualRetentionCapability(known(reply, { schema: null, protocol: null, status: null, statement, grant: null, revoke: null, current: null }));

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

// A historical grant receipt confirms its command, including a now-revoked decision; it grants no local permission.
export function validateManualRetentionCommandConfirmation(intent: CommandIntent, response: unknown): boolean {
  try {
    const input = data(intent, ['operation', 'command']);
    if (!input) return false;
    const grant = input.operation === 'grant_manual_retention';
    if (!grant && input.operation !== 'revoke_manual_retention') return false;
    const command = data(input.command, grant ? ['key', 'payload'] : ['key', 'decisionId', 'payload']);
    if (!command || typeof command.key !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(command.key)) return false;
    const payload = grant ? captureManualRetentionGrantPayload(command.payload) : captureManualRetentionRevokePayload(command.payload);
    if (!payload) return false;
    const decisionId = grant ? (payload as { decisionId: string }).decisionId : command.decisionId;
    if (!isManualRetentionDecisionId(decisionId)) return false;
    const result = readManualRetentionCommandResult(response);
    return result !== null && result.receipt.operation === (grant ? 'grant' : 'revoke')
      && result.receipt.decisionId === decisionId;
  } catch { return false; }
}
