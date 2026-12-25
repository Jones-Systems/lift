import type { AccountContext, StoredMeasure } from '../types.js';
import { fail, integer, measure, text } from '../validation.js';
import type { WearablePersistenceDependencies } from './types.js';

/** One page stays well inside the account export's 16 MiB, whatever else the account holds. */
export const measurePageLimits = { rows: 5000, bytes: 4 * 1024 * 1024, rowBytes: 1024 * 1024 } as const;
type Position = { connectionId: string; generation: number; recordId: string };
type Row = { connection_id: string; generation: number; record_id: string; bytes: number; data: string | null };
type MeasurePage = { exported: number; unqualified: number; next: string | null; remaining: number };

const encode = (at: Position) => Buffer.from(JSON.stringify([at.connectionId, at.generation, at.recordId])).toString('base64url');
function decode(after: string): Position {
  let value: unknown;
  try { value = JSON.parse(Buffer.from(text(after, 4096), 'base64url').toString('utf8')); } catch { return fail('health_invalid_input'); }
  if (!Array.isArray(value) || value.length !== 3) return fail('health_invalid_input');
  return { connectionId: text(value[0]), generation: integer(value[1]), recordId: text(value[2], 512) };
}

/** Reads live measures in primary-key order after a position, so pages never repeat or skip a stored row. */
export function readMeasurePage(deps: WearablePersistenceDependencies, ctx: AccountContext, after: string | null,
  append: (value: StoredMeasure) => void): MeasurePage {
  const { db, lifecycle, qualifyExport } = deps;
  if (!qualifyExport) return fail('health_export_unqualified', 503);
  const at = after === null ? { connectionId: '', generation: -1, recordId: '' } : decode(after);
  const rest = `FROM wearable_measures WHERE account_id=@accountId AND (connection_id,generation,record_id)>(@connectionId,@generation,@recordId)
    AND NOT coalesce(json_extract(data,'$.deleted'),0)`;
  const rows = db.prepare(`SELECT connection_id,generation,record_id,length(CAST(data AS BLOB)) AS bytes,
    CASE WHEN length(CAST(data AS BLOB))<=@rowBytes THEN data END AS data ${rest} ORDER BY connection_id,generation,record_id LIMIT @limit`)
    .iterate({ accountId: ctx.accountId, ...at, rowBytes: measurePageLimits.rowBytes, limit: measurePageLimits.rows + 1 }) as Iterable<Row>;
  let last: Position | null = null, more = false, read = 0, bytes = 0, exported = 0, unqualified = 0;
  for (const row of rows) {
    if (row.data === null) fail('health_export_packaging_required', 413);
    if (read === measurePageLimits.rows || (read > 0 && bytes + row.bytes > measurePageLimits.bytes)) { more = true; break; }
    const { connectionId, generation, provider, importedAt, digest, aiEligible, provenance, deleted: _deleted, ...payload } = JSON.parse(row.data!) as StoredMeasure;
    if (aiEligible !== false || provenance !== 'unqualified_import') fail('health_storage_provenance_invalid', 503);
    const normalized: StoredMeasure = { ...measure(payload), connectionId, generation, provider, importedAt, digest, aiEligible: false, provenance, deleted: false };
    lifecycle.assertActive(ctx); const qualified = qualifyExport(ctx, structuredClone(normalized)); lifecycle.assertActive(ctx);
    if (qualified === true) { append(normalized); exported++; } else unqualified++;
    read++; bytes += row.bytes;
    last = { connectionId: row.connection_id, generation: row.generation, recordId: row.record_id };
  }
  const remaining = more ? (db.prepare(`SELECT count(*) AS n ${rest}`).get({ accountId: ctx.accountId, ...last! }) as { n: number }).n : 0;
  return { exported, unqualified, next: more ? encode(last!) : null, remaining };
}

/** The pages that follow the one in the account export. Each is its own snapshot. */
export function createMeasureExport(deps: WearablePersistenceDependencies) {
  return (ctx: AccountContext, after: string) => {
    deps.lifecycle.assertActive(ctx);
    const items: StoredMeasure[] = [];
    const page = deps.db.transaction(() => readMeasurePage(deps, ctx, after, value => items.push(value))).deferred();
    deps.lifecycle.assertActive(ctx);
    return { items, unqualified: page.unqualified, remaining: page.remaining, continueAfter: page.next };
  };
}
