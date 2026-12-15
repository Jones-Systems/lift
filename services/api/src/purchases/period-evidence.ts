import { createHash } from 'node:crypto';
import type { Sqlite } from '../storage.js';
import type { VerifiedAppleTransaction } from './types.js';

const operation = 'apple.subscription-period.v1';
const expired = JSON.stringify({ status: 'expired' });
const revoked = JSON.stringify({ status: 'revoked' });
type Period = Pick<VerifiedAppleTransaction, 'bundleId' | 'originalTransactionId' | 'transactionId' |
  'productId' | 'purchaseDate' | 'signedDate'>;

function digest(parts: readonly string[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

function identity(accountId: string, period: Period) {
  const lineage = digest(['Sandbox', period.bundleId, accountId, period.originalTransactionId]);
  return { lineage, transaction: digest([lineage, period.transactionId, period.productId]),
    purchaseDate: period.purchaseDate, signedDate: period.signedDate };
}

// An unowned period cannot enter the transaction ledger. Only the private receipt key
// carries ordering data. Operation history exposes the disposition, never the claims.
export function retainUnownedPeriod(db: Sqlite, accountId: string, proof: VerifiedAppleTransaction,
  proofHash: string, now: number): void {
  if (proof.type !== 'Auto-Renewable Subscription') return;
  const result = proof.revocationDate === undefined ? expired : revoked;
  const key = JSON.stringify({ ...identity(accountId, proof), revoked: proof.revocationDate !== undefined });
  db.prepare(`INSERT INTO command_receipts VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(account_id,operation,key) DO NOTHING`)
    .run(accountId, operation, key, proofHash, 200, result, new Date(now).toISOString());
  if (!db.prepare('SELECT 1 FROM command_receipts WHERE account_id=? AND operation=? AND key=? AND status=200 AND result=?')
    .get(accountId, operation, key, result)) throw new Error('apple_period_receipt_unknown');
}

// A transaction-only veto is sufficient to deny access, but cannot identify
// a dispatch. Require the period written by the very same signed notification.
export function matchesRevokedPeriod(db: Sqlite, accountId: string, proof: VerifiedAppleTransaction,
  notificationDigest: string, now: number): boolean {
  const { lineage, transaction, purchaseDate } = identity(accountId, proof);
  return !!db.prepare(`SELECT 1 FROM main.command_receipts
    WHERE account_id=@accountId AND operation=@operation AND intent_hash=@notificationDigest
      AND status=200 AND result=@revoked AND json_extract(key,'$.revoked')=1
      AND json_extract(key,'$.lineage')=@lineage AND json_extract(key,'$.transaction')=@transaction
      AND json_extract(key,'$.purchaseDate')=@purchaseDate AND json_extract(key,'$.signedDate') BETWEEN @purchaseDate AND @now
      AND NOT EXISTS (SELECT 1 FROM main.command_receipts WHERE account_id=@accountId AND operation=@operation
        AND json_extract(key,'$.lineage')=@lineage AND json_extract(key,'$.purchaseDate')>=@purchaseDate
        AND (json_extract(key,'$.transaction')<>@transaction OR json_extract(key,'$.purchaseDate')<>@purchaseDate))
    LIMIT 1`).get({ accountId, operation, notificationDigest, revoked, lineage, transaction, purchaseDate, now });
}

// A different transaction can still receive its own historical delivery receipt.
// An earlier or conflicting version of the expired transaction itself cannot.
export function conflictsWithUnownedTransaction(db: Sqlite, accountId: string, period: Period): boolean {
  const { transaction, purchaseDate, signedDate } = identity(accountId, period);
  return !!db.prepare(`SELECT 1 FROM command_receipts
    WHERE account_id=@accountId AND operation=@operation AND json_extract(key,'$.transaction')=@transaction
      AND (result<>@expired OR json_extract(key,'$.purchaseDate')<>@purchaseDate OR json_extract(key,'$.signedDate')>=@signedDate)
    LIMIT 1`).get({ accountId, operation, transaction, expired, purchaseDate, signedDate });
}

// Rank different periods by purchase date, including ties. Only a newer signed
// version of the very same transaction can extend an expired period.
export function blockedByUnownedPeriod(db: Sqlite, accountId: string, period: Period, expiredProofHash?: string): boolean {
  return !!db.prepare(`SELECT 1 FROM command_receipts
    WHERE account_id=@accountId AND operation=@operation AND json_extract(key,'$.lineage')=@lineage
      AND json_extract(key,'$.purchaseDate')>=@purchaseDate
      AND (result<>@expired OR json_extract(key,'$.transaction')<>@transaction
        OR json_extract(key,'$.purchaseDate')<>@purchaseDate OR json_extract(key,'$.signedDate')>@signedDate
        OR (json_extract(key,'$.signedDate')=@signedDate AND intent_hash IS NOT @expiredProofHash))
    LIMIT 1`).get({ accountId, operation, expired, ...identity(accountId, period), expiredProofHash: expiredProofHash ?? null });
}
