import type { LifecycleAdapter, LifecycleResult } from '../../lifecycle/types.js';
import type { Sqlite } from '../../storage.js';
import { wearablePurgeOrder } from './schema.js';

const complete: LifecycleResult = Object.freeze({ status: 'complete' });
const present = (db: Sqlite) => wearablePurgeOrder.filter(table => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));

/** What shows that another provider may still give Form access. */
const elsewhere = (db: Sqlite) => [['wearable_connections', "account_id=? AND json_extract(data,'$.provider') IS NOT 'healthkit'"], ['wearable_provider_auth_state', 'account_id=?']]
  .filter(([table]) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)).map(([table, rows]) => `${table} WHERE ${rows}`);

/** Whole-account deletion of imported health data. It counts and deletes rows, and never hands a record to its caller. */
export const importedHealthDeletion = Object.freeze({
  category: 'wearables',
  tables: wearablePurgeOrder,
  /** The tables have no numbered migration, so a server that never had them has nothing to clear. */
  installed: (db: Sqlite): boolean => present(db).length > 0,
  /** Apple holds nothing for Form to revoke. Any other provider does, and this server cannot revoke it. */
  holds: (db: Sqlite, accountId: string): boolean => elsewhere(db).some(rows => !!db.prepare(`SELECT 1 FROM ${rows} LIMIT 1`).get(accountId)),
  /** Removes the record of another provider's access, once the operator has ended that access there. */
  settle: (db: Sqlite, accountId: string): void => { for (const rows of elsewhere(db)) db.prepare(`DELETE FROM ${rows}`).run(accountId); },
  createAdapter(db: Sqlite): LifecycleAdapter {
    const count = (accountId: string) => present(db).reduce((total, table) =>
      total + (db.prepare(`SELECT count(*) n FROM ${table} WHERE account_id=?`).get(accountId) as { n: number }).n, 0);
    return Object.freeze({ category: 'wearables',
      inventory: context => ({ category: 'wearables', status: 'complete', count: count(context.accountId) }),
      export: context => count(context.accountId) ? { category: 'wearables', status: 'unavailable', reason: 'trusted_export_qualification_required' } : { category: 'wearables', status: 'complete' },
      // Imports check the account again at save time, so a closed account needs no marker row here.
      suppress: () => complete,
      verifySuppressed: () => complete,
      purge: (_requestId, accountId) => {
        // The records go either way. A connection to another provider stays, as the only sign that it still has to be ended there.
        const held = importedHealthDeletion.holds(db, accountId);
        for (const table of present(db)) db.prepare(`DELETE FROM ${table} WHERE account_id=?${held && table === 'wearable_connections'
          ? " AND json_extract(data,'$.provider') IS 'healthkit'" : ''}`).run(accountId);
        if (held) return { status: 'pending', reason: 'other_health_provider_connected' };
        return count(accountId) ? { status: 'pending', reason: 'imported_health_data_remains' } : complete;
      },
    } satisfies LifecycleAdapter);
  },
});
