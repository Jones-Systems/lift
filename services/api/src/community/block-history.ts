import { DomainError } from '../errors.js';
import { prepareCached } from '../lifecycle/guards.js';
import type { Sqlite } from '../storage.js';

// Runtime and source-only databases share SQL12 but have different numbered histories.
// Record this format separately. Old servers ignore extra columns and user_version,
// but require the original subject index. Replace it in the same transaction as the cutoff.
export const communityBlockColumnSql = 'ALTER TABLE community_blocks ADD COLUMN unblocked_at TEXT;';
export const communityBlockBarrierSql = `
 DROP INDEX community_blocks_subject;
 CREATE INDEX community_blocks_subject_history ON community_blocks(subject_account_id,active,owner_account_id,unblocked_at);
 PRAGMA user_version = 1;
`;
export const communityBlockHistorySql = communityBlockColumnSql + communityBlockBarrierSql;

// Blocks are directional. Either active block hides both people, and both directions
// must respect the most recent unblock, even in another group.
export function pairHistory(db: Sqlite, a: string, b: string) {
 const row = prepareCached(db, `SELECT max(active) AS blocked, max(unblocked_at) AS cutoff FROM community_blocks
  WHERE (owner_account_id=? AND subject_account_id=?) OR (owner_account_id=? AND subject_account_id=?)`)
  .get(a, b, b, a) as { blocked: number | null; cutoff: string | null };
 if (row.cutoff !== null && (!Number.isFinite(Date.parse(row.cutoff)) || new Date(row.cutoff).toISOString() !== row.cutoff))
  throw new DomainError(503, 'community_integrity_unavailable');
 return { blocked: row.blocked === 1, unblockedAt: row.cutoff };
}
