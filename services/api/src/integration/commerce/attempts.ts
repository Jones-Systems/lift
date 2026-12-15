import { z } from 'zod';
import { applePreparationLifetimeMs } from '../../checkout/migration.js';
import { DomainError } from '../../errors.js';
import type { AccountContext, LifecycleAdapter } from '../../lifecycle/types.js';
import { hash, type Sqlite } from '../../storage.js';

const input = z.object({ productId: z.string().min(1).max(200), requestId: z.uuid() }).strict();
type Attempt = z.infer<typeof input>;
export type AppleAttemptResult<S extends 'reserved' | 'dispatched' | 'cancelled'> = Attempt & { accountId: string; status: S };

export function parseAttempt(body: unknown, products: readonly string[]): Attempt {
  const parsed = input.safeParse(body);
  if (!parsed.success || !products.includes(parsed.data.productId)) throw new DomainError(422, 'invalid_request');
  return parsed.data;
}

function actorDigest(actor: AccountContext) {
  return hash(JSON.stringify([actor.accountId, actor.authUserId, actor.sessionId, actor.epoch]));
}

export function pendingApple(db: Sqlite, accountId: string) {
  return !!db.prepare(`SELECT 1 FROM stripe_web_apple_attempts
    WHERE account_id=? AND state IN ('prepared','dispatched') AND (state='dispatched' OR reserved_at_ms>?)`)
    .get(accountId, Date.now() - applePreparationLifetimeMs);
}

// Reads can ignore an expired preparation. Each store permanently supersedes it
// in the transaction that reserves its replacement, even if the clock later rolls back.
export function reserveApple(db: Sqlite, namespace: string, actor: AccountContext, attempt: Attempt): AppleAttemptResult<'reserved'> {
  const now = Date.now();
  db.prepare(`UPDATE stripe_web_apple_attempts SET state='superseded'
    WHERE namespace=? AND account_id=? AND state='prepared' AND reserved_at_ms<=?`)
    .run(namespace, actor.accountId, now - applePreparationLifetimeMs);
  const inserted = db.prepare(`INSERT INTO stripe_web_apple_attempts
    (namespace,account_id,request_id,product_id,actor_hash,reserved_at_ms,state)
    VALUES(?,?,?,?,?,?,'prepared') ON CONFLICT DO NOTHING`)
    .run(namespace, actor.accountId, attempt.requestId, attempt.productId, actorDigest(actor), now);
  if (inserted.changes !== 1) throw new DomainError(409, 'apple_attempt_conflict');
  return { accountId: actor.accountId, ...attempt, status: 'reserved' };
}

// Only this transition grants permission. A lost dispatch response leaves an
// unknown provider outcome, so neither time nor a replay can release the hold.
export function dispatchApple(db: Sqlite, namespace: string, actor: AccountContext, attempt: Attempt): AppleAttemptResult<'dispatched'> {
  const now = Date.now();
  const updated = db.prepare(`UPDATE stripe_web_apple_attempts SET state='dispatched',dispatched_at_ms=?
    WHERE namespace=? AND account_id=? AND request_id=? COLLATE BINARY AND product_id=? AND actor_hash=?
    AND state='prepared' AND reserved_at_ms<=? AND reserved_at_ms>?`)
    .run(now, namespace, actor.accountId, attempt.requestId, attempt.productId, actorDigest(actor),
      now, now - applePreparationLifetimeMs);
  if (updated.changes !== 1) throw new DomainError(409, 'apple_attempt_conflict');
  return { accountId: actor.accountId, ...attempt, status: 'dispatched' };
}

export function cancelApple(db: Sqlite, namespace: string, actor: AccountContext, attempt: Attempt): AppleAttemptResult<'cancelled'> {
  const updated = db.prepare(`UPDATE stripe_web_apple_attempts SET state='cancelled'
    WHERE namespace=? AND account_id=? AND request_id=? AND product_id=? AND actor_hash=? AND state IN ('prepared','dispatched')`)
    .run(namespace, actor.accountId, attempt.requestId, attempt.productId, actorDigest(actor));
  if (updated.changes !== 1) throw new DomainError(409, 'apple_attempt_conflict');
  return { accountId: actor.accountId, ...attempt, status: 'cancelled' };
}

// Attempt identities remain private, like Stripe checkout keys. Suppression
// invalidates the actor without claiming that a provider cancelled a purchase.
export function withAppleAttempts(db: Sqlite, namespace: string, billing: LifecycleAdapter): LifecycleAdapter {
  const retained = (accountId: string) => (db.prepare(`SELECT count(*) n FROM stripe_web_apple_attempts
    WHERE namespace=? AND account_id=?`).get(namespace, accountId) as { n: number }).n;
  return {
    ...billing,
    inventory(actor) {
      const result = billing.inventory(actor);
      const attempts = retained(actor.accountId);
      if (!attempts || (result.status !== 'complete' && result.status !== 'retained')) return result;
      return { ...result, status: 'retained', reason: 'commerce_records_retained', count: (result.count ?? 0) + attempts };
    },
    purge(requestId, accountId) {
      const result = billing.purge(requestId, accountId);
      if (result.status !== 'complete' && result.reason !== 'pending_external') return result;
      const attempts = retained(accountId);
      if (!attempts) return result;
      return { status: 'pending', reason: result.reason ?? 'commerce_records_retained', count: (result.count ?? 0) + attempts };
    },
  };
}
