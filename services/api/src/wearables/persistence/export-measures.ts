import { createHash } from 'node:crypto';
import { DomainError } from '../../errors.js';
import type { ExportNext } from '../../lifecycle/types.js';
import type { AccountContext, StoredMeasure } from '../types.js';
import { fail, measure } from '../validation.js';
import type { WearablePersistenceDependencies } from './types.js';

const rowBytes = 1024 * 1024, wrapperBytes = 80;
type Row = { connection_id: string; generation: number; record_id: string; bytes: number; data: string | null };

/** Exports live measures in primary-key order for as long as they fit in `room`. `next` says where to go on when some did not.
 *  A later part must read exactly the records the first one saw. If any changed since, it refuses and the export starts again. */
export function exportMeasures(deps: WearablePersistenceDependencies, ctx: AccountContext, room: number,
  append: (value: StoredMeasure) => void, from?: ExportNext): { exported: number; unqualified: number; remaining: number; next?: ExportNext } {
  const { db, lifecycle, qualifyExport } = deps;
  if (!qualifyExport) return fail('health_export_unqualified', 503);
  const start = from?.after ?? 0;
  if (from && (!Number.isSafeInteger(start) || start < 0)) throw new DomainError(409, 'account_export_changed');
  const rows = db.prepare(`SELECT connection_id,generation,record_id,length(CAST(data AS BLOB)) AS bytes,
    CASE WHEN length(CAST(data AS BLOB))<=@rowBytes THEN data END AS data FROM wearable_measures
    WHERE account_id=@accountId AND NOT coalesce(json_extract(data,'$.deleted'),0) ORDER BY connection_id,generation,record_id`)
    .iterate({ accountId: ctx.accountId, rowBytes }) as Iterable<Row>;
  const all = createHash('sha256');
  let left = room, total = 0, exported = 0, unqualified = 0;
  for (const row of rows) {
    if (row.data === null) fail('health_export_packaging_required', 413);
    all.update(JSON.stringify([row.connection_id, row.generation, row.record_id, row.data]));
    if (total++ < start || left < 0) continue;
    left -= row.bytes + wrapperBytes;
    if (left < 0) continue;
    const { connectionId, generation, provider, importedAt, digest, aiEligible, provenance, deleted: _deleted, ...payload } = JSON.parse(row.data!) as StoredMeasure;
    if (aiEligible !== false || provenance !== 'unqualified_import') fail('health_storage_provenance_invalid', 503);
    const normalized: StoredMeasure = { ...measure(payload), connectionId, generation, provider, importedAt, digest, aiEligible: false, provenance, deleted: false };
    lifecycle.assertActive(ctx); const qualified = qualifyExport(ctx, structuredClone(normalized)); lifecycle.assertActive(ctx);
    if (qualified === true) { append(normalized); exported++; } else unqualified++;
  }
  const version = all.digest('hex'), after = start + exported + unqualified, remaining = total - after;
  if (from && (from.version !== version || start >= total)) throw new DomainError(409, 'account_export_changed');
  if (from && after === start) fail('health_export_packaging_required', 413);
  return { exported, unqualified, remaining, ...(remaining ? { next: { category: 'wearables', after, version } } : {}) };
}
