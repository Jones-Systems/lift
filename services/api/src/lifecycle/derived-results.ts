import type { Sqlite } from '../storage.js';
import { bodyScanOwnedTables } from '../body/scans.js';
import { movementAssessmentOwnedTables } from '../movement-assessments/assessments.js';
import { wearablePurgeOrder } from '../wearables/persistence/schema.js';
import type { LifecycleAdapter, LifecycleResult } from './types.js';

export const derivedResultTables = Object.freeze({ bodyScans: bodyScanOwnedTables, movementAssessments: movementAssessmentOwnedTables,
  // Apple Health imports. Apple holds nothing for Form to revoke; accounts with another provider are not offered deletion.
  wearables: wearablePurgeOrder });

/** Deletion coverage for saved Body Scan and form-check results and imported health data. Tables may be absent. */
export function createDerivedResultAdapter(db: Sqlite, category: keyof typeof derivedResultTables): LifecycleAdapter {
  const present = () => derivedResultTables[category].filter(table =>
    !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));
  const count = (accountId: string) => present().reduce((total, table) =>
    total + (db.prepare(`SELECT count(*) n FROM ${table} WHERE account_id=?`).get(accountId) as { n: number }).n, 0);
  const complete: LifecycleResult = Object.freeze({ status: 'complete' });
  return Object.freeze({ category,
    inventory: context => ({ category, status: 'complete', count: count(context.accountId) }),
    // The staged account export has no reviewed projection for these results yet, so it says so instead of omitting them.
    export: context => count(context.accountId) ? { category, status: 'unavailable', reason: 'derived_result_projection_required' } : { category, status: 'complete' },
    // Routes check the account again at save time, so a closed account needs no marker row here.
    suppress: () => complete,
    verifySuppressed: () => complete,
    purge: (_requestId, accountId) => {
      for (const table of present()) db.prepare(`DELETE FROM ${table} WHERE account_id=?`).run(accountId);
      return count(accountId) ? { status: 'pending', reason: 'derived_results_remain' } : complete;
    },
  } satisfies LifecycleAdapter);
}
