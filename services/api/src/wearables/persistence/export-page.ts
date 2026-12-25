import { createHash } from 'node:crypto';
import type { AccountContext, StoredMeasure } from '../types.js';
import { fail, integer, measure, text } from '../validation.js';
import type { WearablePersistenceDependencies } from './types.js';

/** `bytes` counts records as they are sent. The first page also shares the account export's limit with everything else the account holds. */
export const measurePageLimits = { rows: 5000, bytes: 4 * 1024 * 1024, rowBytes: 1024 * 1024 } as const;
/** What wraps each record in the account export: `,{"category":"wearables","value":{"kind":"measure","data":` and its end. */
const wrapperBytes = 80;
type Position = { connectionId: string; generation: number; recordId: string };
type Row = { connection_id: string; generation: number; record_id: string; bytes: number; data: string | null };
type MeasurePage = { exported: number; unqualified: number; next: string | null; remaining: number };
type Dependencies = Pick<WearablePersistenceDependencies, 'db' | 'lifecycle' | 'qualifyExport'>;
const beginning: Position = { connectionId: '', generation: -1, recordId: '' };

const encode = (revision: string, at: Position) => Buffer.from(JSON.stringify(at.generation < 0 ? [revision]
  : [revision, at.connectionId, at.generation, at.recordId])).toString('base64url');
function decode(after: string): { revision: string; at: Position } {
  let value: unknown;
  try { value = JSON.parse(Buffer.from(text(after, 4096), 'base64url').toString('utf8')); } catch { return fail('health_invalid_input'); }
  if (!Array.isArray(value) || (value.length !== 1 && value.length !== 4)) return fail('health_invalid_input');
  const revision = text(value[0], 64);
  return { revision, at: value.length === 1 ? beginning : { connectionId: text(value[1]), generation: integer(value[2]), recordId: text(value[3], 512) } };
}

/** Changes whenever a record an export would hold is added, changed or removed. */
function dataRevision({ db }: Dependencies, accountId: string): string {
  const hash = createHash('sha256');
  for (const row of db.prepare(`SELECT connection_id,generation,record_id,data FROM wearable_measures WHERE account_id=?
    AND NOT coalesce(json_extract(data,'$.deleted'),0) ORDER BY connection_id,generation,record_id`).raw().iterate(accountId))
    hash.update(JSON.stringify(row));
  return hash.digest('hex');
}

/** What the person receives for one record, the same on every page. The revision's token is a sync position, not their data. */
export function exportedMeasure(value: StoredMeasure) {
  const { id, metric, value: amount, unit, start, end, day, zone, aggregation, quality, revision, source,
    connectionId, generation, provider, importedAt, digest, aiEligible, provenance, deleted } = value;
  return { id, metric, value: amount, unit, start, end, day, zone, aggregation, quality, revision: { order: revision.order },
    source: { bundleId: source.bundleId, name: source.name, device: source.device, algorithm: source.algorithm, originalId: source.originalId,
      ...(source.eventTimestamp === undefined ? {} : { eventTimestamp: source.eventTimestamp }) },
    connectionId, generation, provider, importedAt, digest, aiEligible, provenance, deleted };
}
export type ExportedMeasure = ReturnType<typeof exportedMeasure>;

/**
 * Reads live measures in primary-key order after a position, so pages never repeat or skip a stored row.
 * A position belongs to the data it was given for: once that changes, the person starts again rather than receive a mix.
 */
export function readMeasurePage(deps: Dependencies, ctx: AccountContext, after: string | null,
  append: (value: ExportedMeasure) => void, room: number = measurePageLimits.bytes): MeasurePage {
  const { db, lifecycle, qualifyExport } = deps;
  if (!qualifyExport) return fail('health_export_unqualified', 503);
  const from = after === null ? null : decode(after), at = from?.at ?? beginning;
  if (from && from.revision !== dataRevision(deps, ctx.accountId)) fail('health_export_changed', 409);
  const rest = `FROM wearable_measures WHERE account_id=@accountId AND (connection_id,generation,record_id)>(@connectionId,@generation,@recordId)
    AND NOT coalesce(json_extract(data,'$.deleted'),0)`;
  const rows = db.prepare(`SELECT connection_id,generation,record_id,length(CAST(data AS BLOB)) AS bytes,
    CASE WHEN length(CAST(data AS BLOB))<=@rowBytes THEN data END AS data ${rest} ORDER BY connection_id,generation,record_id LIMIT @limit`)
    .iterate({ accountId: ctx.accountId, ...at, rowBytes: measurePageLimits.rowBytes, limit: measurePageLimits.rows + 1 }) as Iterable<Row>;
  const limit = Math.min(room, measurePageLimits.bytes);
  let last = at, more = false, read = 0, bytes = 0, exported = 0, unqualified = 0;
  for (const row of rows) {
    if (row.data === null) fail('health_export_packaging_required', 413);
    if (read === measurePageLimits.rows) { more = true; break; }
    const { connectionId, generation, provider, importedAt, digest, aiEligible, provenance, deleted: _deleted, ...payload } = JSON.parse(row.data!) as StoredMeasure;
    if (aiEligible !== false || provenance !== 'unqualified_import') fail('health_storage_provenance_invalid', 503);
    const normalized: StoredMeasure = { ...measure(payload), connectionId, generation, provider, importedAt, digest, aiEligible: false, provenance, deleted: false };
    const value = exportedMeasure(normalized), size = Buffer.byteLength(JSON.stringify(value)) + wrapperBytes;
    if (bytes + size > limit) { more = true; break; }
    lifecycle.assertActive(ctx); const qualified = qualifyExport(ctx, structuredClone(normalized)); lifecycle.assertActive(ctx);
    if (qualified === true) { append(value); exported++; bytes += size; } else unqualified++;
    read++;
    last = { connectionId: row.connection_id, generation: row.generation, recordId: row.record_id };
  }
  if (!more) return { exported, unqualified, next: null, remaining: 0 };
  const remaining = (db.prepare(`SELECT count(*) AS n ${rest}`).get({ accountId: ctx.accountId, ...last }) as { n: number }).n;
  return { exported, unqualified, next: encode(from?.revision ?? dataRevision(deps, ctx.accountId), last), remaining };
}

/** The pages that follow the one in the account export. Without a position it starts at the first record, for an export whose data has changed. */
export function createMeasureExport(deps: Dependencies) {
  return (ctx: AccountContext, after: string | null) => {
    deps.lifecycle.assertActive(ctx);
    const items: ExportedMeasure[] = [];
    const page = deps.db.transaction(() => readMeasurePage(deps, ctx, after, value => items.push(value))).deferred();
    deps.lifecycle.assertActive(ctx);
    return { items, unqualified: page.unqualified, remaining: page.remaining, continueAfter: page.next };
  };
}
