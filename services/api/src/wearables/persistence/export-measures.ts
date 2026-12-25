import type { AccountContext, StoredMeasure } from '../types.js';
import { fail, measure } from '../validation.js';
import type { WearablePersistenceDependencies } from './types.js';

const rowBytes = 1024 * 1024, wrapperBytes = 80;
type Row = { connection_id: string; generation: number; record_id: string; bytes: number; data: string | null };

/** Exports live measures in primary-key order for as long as they fit in `room`, and counts the ones that don't. */
export function exportMeasures(deps: WearablePersistenceDependencies, ctx: AccountContext, room: number,
  append: (value: StoredMeasure) => void): { exported: number; unqualified: number; remaining: number } {
  const { db, lifecycle, qualifyExport } = deps;
  if (!qualifyExport) return fail('health_export_unqualified', 503);
  const live = `FROM wearable_measures WHERE account_id=@accountId AND NOT coalesce(json_extract(data,'$.deleted'),0)`;
  const total = (db.prepare(`SELECT count(*) AS n ${live}`).get({ accountId: ctx.accountId }) as { n: number }).n;
  const rows = db.prepare(`SELECT connection_id,generation,record_id,length(CAST(data AS BLOB)) AS bytes,
    CASE WHEN length(CAST(data AS BLOB))<=@rowBytes THEN data END AS data ${live} ORDER BY connection_id,generation,record_id`)
    .iterate({ accountId: ctx.accountId, rowBytes }) as Iterable<Row>;
  let left = room, exported = 0, unqualified = 0;
  for (const row of rows) {
    if (row.data === null) fail('health_export_packaging_required', 413);
    left -= row.bytes + wrapperBytes;
    if (left < 0) break;
    const { connectionId, generation, provider, importedAt, digest, aiEligible, provenance, deleted: _deleted, ...payload } = JSON.parse(row.data!) as StoredMeasure;
    if (aiEligible !== false || provenance !== 'unqualified_import') fail('health_storage_provenance_invalid', 503);
    const normalized: StoredMeasure = { ...measure(payload), connectionId, generation, provider, importedAt, digest, aiEligible: false, provenance, deleted: false };
    lifecycle.assertActive(ctx); const qualified = qualifyExport(ctx, structuredClone(normalized)); lifecycle.assertActive(ctx);
    if (qualified === true) { append(normalized); exported++; } else unqualified++;
  }
  return { exported, unqualified, remaining: total - exported - unqualified };
}
