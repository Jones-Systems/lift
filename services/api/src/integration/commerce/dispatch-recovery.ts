import { DomainError } from '../../errors.js';
import type { AccountContext } from '../../lifecycle/types.js';
import { hash, type Sqlite } from '../../storage.js';
import type { AppleAttemptResult, parseAttempt } from './attempts.js';

type Attempt = ReturnType<typeof parseAttempt>;
const prepared = 'apple.checkout.device.v1';
const recovered = 'apple.checkout.device-recovery.v1';
const deviceKey = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function conflict(): never {
  throw new DomainError(409, 'apple_attempt_conflict');
}

// Only a digest of the device marker is persisted. The marker is independent
// of the public request ID and destroyed on the phone before opening StoreKit.
// A new session can use it for this one cancellation, never a new dispatch.
export function deviceRecovery(db: Sqlite, bundle: string, namespace: string, actor: AccountContext,
  attempt: Attempt, key: string | undefined) {
  if (!db.inTransaction) throw new DomainError(503, 'commerce_write_unavailable');
  if (!key || !deviceKey.test(key) || key.toLowerCase() === attempt.requestId.toLowerCase())
    throw new DomainError(422, 'invalid_request');
  const { accountId, authUserId, epoch } = actor;
  const identity = hash(JSON.stringify(['Sandbox', bundle, namespace, accountId, authUserId, epoch,
    attempt.productId, attempt.requestId]));
  const proof = hash(JSON.stringify([identity, key]));
  function record(operation: string) {
    const result = db.prepare(`INSERT INTO main.command_receipts
      (account_id,operation,key,intent_hash,status,result,created_at)
      VALUES (?,?,?,?,200,'{}',?) ON CONFLICT(account_id,operation,key) DO NOTHING`)
      .run(accountId, operation, identity, proof, new Date().toISOString());
    if (result.changes !== 1) conflict();
  }
  function recorded(operation: string) {
    return !!db.prepare(`SELECT 1 FROM main.command_receipts
      WHERE account_id=? AND operation=? AND key=? AND intent_hash=? AND status=200 AND result='{}'`)
      .get(accountId, operation, identity, proof);
  }
  return {
    bind() { record(prepared); },
    recover(closeExactDispatch: () => boolean): AppleAttemptResult<'cancelled'> {
      if (!recorded(prepared)) conflict();
      // Replaying a lost reply must never close a newer purchase attempt.
      if (!recorded(recovered)) {
        if (!closeExactDispatch()) conflict();
        record(recovered);
      }
      return { accountId, ...attempt, status: 'cancelled' };
    },
  };
}
