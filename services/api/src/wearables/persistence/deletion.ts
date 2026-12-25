import type { LifecycleAdapter, LifecycleResult } from '../../lifecycle/types.js';
import type { Sqlite } from '../../storage.js';
import { wearablePurgeOrder } from './schema.js';

const complete: LifecycleResult = Object.freeze({ status: 'complete' });
const present = (db: Sqlite) => wearablePurgeOrder.filter(table => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));

/** Whole-account deletion of imported health data. It counts and deletes rows, and never hands a record to its caller.
 *  An export supplied for the same data keeps its own reader, so one adapter owns the category for both. */
export const importedHealthDeletion = Object.freeze({
  category: 'wearables',
  tables: wearablePurgeOrder,
  /** The tables have no numbered migration, so a server that never had them has nothing to clear. */
  installed: (db: Sqlite): boolean => present(db).length > 0,
  /** Apple holds nothing for Form to revoke. Any other provider does, and this server cannot revoke it. */
  holds: (db: Sqlite, accountId: string): boolean => present(db).includes('wearable_connections') &&
    !!db.prepare("SELECT 1 FROM wearable_connections WHERE account_id=? AND json_extract(data,'$.provider') IS NOT 'healthkit' LIMIT 1").get(accountId),
  createAdapter(db: Sqlite, exporter?: Pick<LifecycleAdapter, 'export' | 'exportContinues'>): LifecycleAdapter {
    const count = (accountId: string) => present(db).reduce((total, table) =>
      total + (db.prepare(`SELECT count(*) n FROM ${table} WHERE account_id=?`).get(accountId) as { n: number }).n, 0);
    return Object.freeze({ category: 'wearables', ...(exporter?.exportContinues ? { exportContinues: true as const } : {}),
      inventory: context => ({ category: 'wearables', status: 'complete', count: count(context.accountId) }),
      export: (context, snapshot) => exporter ? exporter.export(context, snapshot) : count(context.accountId) ? { category: 'wearables', status: 'unavailable', reason: 'trusted_export_qualification_required' } : { category: 'wearables', status: 'complete' },
      // Imports check the account again at save time, so a closed account needs no marker row here.
      suppress: () => complete,
      verifySuppressed: () => complete,
      purge: (_requestId, accountId) => {
        for (const table of present(db)) db.prepare(`DELETE FROM ${table} WHERE account_id=?`).run(accountId);
        return count(accountId) ? { status: 'pending', reason: 'imported_health_data_remains' } : complete;
      },
    } satisfies LifecycleAdapter);
  },
});
