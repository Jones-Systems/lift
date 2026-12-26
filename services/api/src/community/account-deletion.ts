import { DomainError } from '../errors.js';
import type { CanonicalAccountWriter } from '../integration/account-modules/canonical-writer.js';
import type { LifecycleAdapter } from '../lifecycle/types.js';
import type { Sqlite } from '../storage.js';
import type { createCommunityIntegration } from './integration.js';

// A category name alone cannot qualify a supplied, partial or hold adapter for erasure.
const qualified = new WeakMap<LifecycleAdapter, Sqlite>();
export function hasCommunityDeletion(db: Sqlite, adapters: readonly LifecycleAdapter[]): boolean {
  return adapters.some(adapter => qualified.get(adapter) === db);
}

export function createCommunityDeletionAdapter(db: Sqlite, modules: ReturnType<typeof createCommunityIntegration>,
  writer: Pick<CanonicalAccountWriter, 'guardLifecycleAdapter'>): LifecycleAdapter {
  const { lifecycleAdapter, community, extension, board } = modules;
  // The composed adapter reports failures as statuses. Roll back a partial suppression
  // before the lifecycle host records the failure and retries from the ledger.
  const suppress = db.transaction((accountId: string, epoch: number) => {
    const result = lifecycleAdapter.suppress(accountId, epoch);
    if (result.status !== 'complete') throw new DomainError(503, 'community_suppression_readback_failed');
    return result;
  });
  const adapter = writer.guardLifecycleAdapter({
    ...lifecycleAdapter,
    suppress,
    purge(requestId, accountId) {
      // Assignments and posts reference memberships. Reservations reference invitations.
      // Keep every shared group, including the closed groups whose authors can still export.
      extension.purgeAccount(accountId);
      community.purgeAccountCommunity(requestId, accountId);
      board.purgeAccount(requestId, accountId, { retentionAndAuditRedactionQualified: true });
      return { status: 'complete' };
    },
  });
  qualified.set(adapter, db);
  return adapter;
}
