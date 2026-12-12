import { DomainError } from '../errors.js';
import type { Sqlite } from '../storage.js';
import { invalid, isSessionId, reject, type SessionIdentity } from './evidence.js';

export type Reservation = Readonly<{
  account_id: string; request_id: string; binding_id: string; intent_hash: string; price_id: string; expires_at: number;
  session_id: string | null; subscription_id: string | null; state: 'pending' | 'completed' | 'expired';
}>;
type Intent = Pick<Reservation, 'account_id' | 'request_id' | 'intent_hash' | 'price_id'>;
const isDigest = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);

function find(db: Sqlite, namespace: string, requestId: string) {
  return db.prepare('SELECT * FROM stripe_web_checkouts WHERE namespace=? AND request_id=?')
    .get(namespace, requestId) as Reservation | undefined;
}

// Only a normal first request can return without a reservation. A resume key never becomes a provider key.
export function selectReservation(db: Sqlite, namespace: string, intent: Intent, resume: boolean): Reservation | undefined {
  let row = find(db, namespace, intent.request_id);
  if (!row) {
    const pending = db.prepare("SELECT * FROM stripe_web_checkouts WHERE namespace=? AND account_id=? AND state='pending'")
      .get(namespace, intent.account_id) as Reservation | undefined;
    if (!resume) {
      if (pending) throw new DomainError(409, 'stripe_checkout_pending');
      return undefined;
    }
    if (!pending) throw new DomainError(409, 'stripe_checkout_closed');
    row = pending;
  }
  if (row.account_id !== intent.account_id || row.intent_hash !== intent.intent_hash || row.price_id !== intent.price_id)
    throw new DomainError(409, 'idempotency_mismatch');
  if (row.state !== 'pending') throw new DomainError(409, 'stripe_checkout_closed');
  if (!isDigest(row.request_id) || !isDigest(row.binding_id) || row.request_id === row.binding_id
    || !Number.isSafeInteger(row.expires_at) || row.expires_at <= 0 || row.expires_at > 8_640_000_000_000 || row.subscription_id !== null
    || row.session_id !== null && !isSessionId(row.session_id)) throw new DomainError(503, 'stripe_checkout_unknown');
  return row;
}

// Pin the original row across provider awaits, including a replacement by the same account and plan.
export function currentReservation(db: Sqlite, namespace: string, expected: Reservation): Reservation {
  const row = find(db, namespace, expected.request_id);
  if (!row || row.state !== 'pending' || row.account_id !== expected.account_id || row.intent_hash !== expected.intent_hash
    || row.price_id !== expected.price_id || row.binding_id !== expected.binding_id || row.expires_at !== expected.expires_at
    || (expected.session_id !== null && expected.session_id !== row.session_id))
    throw new DomainError(409, 'stripe_checkout_closed');
  if (row.subscription_id !== null || row.session_id !== null && !isSessionId(row.session_id)) return invalid();
  return row;
}

// A webhook can race a lost POST response. Only a reservation made by this server may bind it.
export function reservationFor(db: Sqlite, namespace: string, session: SessionIdentity): Reservation | null {
  const prior = db.prepare('SELECT * FROM stripe_web_checkouts WHERE namespace=? AND binding_id=?')
    .get(namespace, session.bindingId) as Reservation | undefined;
  if (!prior || prior.account_id !== session.accountId || prior.expires_at !== session.expiresAt
    || (prior.session_id !== null && prior.session_id !== session.sessionId)) return null;
  return prior;
}

// Both callers hold a write transaction and have authenticated the expiry evidence.
export function expireReservation(db: Sqlite, namespace: string, session: SessionIdentity): void {
  const prior = reservationFor(db, namespace, session);
  if (!prior || prior.state === 'completed') return reject('stripe_checkout_unbound');
  if (prior.state === 'pending')
    db.prepare("UPDATE stripe_web_checkouts SET session_id=?,state='expired' WHERE namespace=? AND binding_id=?")
      .run(session.sessionId, namespace, session.bindingId);
}
