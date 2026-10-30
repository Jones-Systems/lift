import { DomainError } from '../errors.js';
import type { Sqlite } from '../storage.js';
import type { AccountContext, ExportSnapshot, LifecycleBindings, SafeExportSection } from '../lifecycle/types.js';
import { ACCOUNT_EXPORT_MAX_BYTES } from '../lifecycle/export.js';
import { captureManualRetentionCurrent, captureManualRetentionReceipt, captureManualRetentionCommandResult,
  isManualRetentionDecisionId, MANUAL_RETENTION_COMMAND_RESULT_SCHEMA, MANUAL_RETENTION_STATEMENT_BINDING,
  MANUAL_RETENTION_STATEMENT_SHA256 } from './manual-retention-contract.js';

const schema = 'form.body-manual-evidence-export/v1';
type Row = Record<string, unknown>;
const invalid = (): never => { throw new DomainError(503, 'body_manual_export_stored_invalid'); };
const oversized = (): never => { throw new DomainError(413, 'account_export_packaging_required'); };
const text = (value: unknown): string => typeof value === 'string' && value.length > 0 ? value : invalid();
const identifier = (value: unknown): string => isManualRetentionDecisionId(value) ? value : invalid();

/** Read-only historical disclosure. The caller must supply its active synchronous snapshot frame. */
export function exportManualEvidence(db: Sqlite, lifecycle: LifecycleBindings, context: AccountContext,
  snapshot: ExportSnapshot, retentionInstalled: boolean): SafeExportSection {
  const actor = Object.freeze({ ...context });
  const active = () => {
    if (!db.inTransaction) throw new DomainError(503, 'body_lifecycle_serialization_required');
    lifecycle.assertActive(actor);
    if (context.accountId !== actor.accountId || context.authUserId !== actor.authUserId ||
        context.sessionId !== actor.sessionId || context.epoch !== actor.epoch) invalid();
  };
  active();
  let count = 0;
  const append = (value: unknown) => {
    active();
    const result: unknown = snapshot.append('body', value);
    if (result !== null && (typeof result === 'object' || typeof result === 'function') &&
        typeof (result as { then?: unknown }).then === 'function')
      throw new DomainError(503, 'canonical_writer_requires_synchronous_effect');
    active(); count++;
  };
  // Static columns only; oversized source values never cross the SQLite/JS boundary.
  // No ORDER BY, retained callbacks, second connection, or unbounded row collection.
  function* rows(from: string, columns: Record<string, string>, predicate = 'account_id=@accountId', extra: Row = {}): Generator<Row> {
    active();
    const names = Object.keys(columns);
    const query = `SELECT ${names.map(name => `${columns[name]} AS "${name}"`).join(',')} FROM ${from} WHERE ${predicate}`;
    const size = names.map(name => `coalesce(length(CAST("${name}" AS BLOB)),0)`).join('+');
    const fields = names.map(name => `CASE WHEN (${size})<=@limit THEN "${name}" ELSE NULL END AS "${name}"`).join(',');
    for (const raw of db.prepare(`SELECT (${size}) AS sourceBytes,${fields} FROM (${query})`).iterate({ accountId: actor.accountId, limit: ACCOUNT_EXPORT_MAX_BYTES, ...extra })) {
      active();
      const row = raw as Row;
      if (typeof row.sourceBytes !== 'number' || row.sourceBytes > ACCOUNT_EXPORT_MAX_BYTES) oversized();
      yield row;
    }
  }
  const decisionFields = { decisionId: 'decision_id', state: 'state', revision: 'revision', statementSha256: 'statement_sha256',
    createdAt: 'created_at', updatedAt: 'updated_at', keyShape: '(statement_sha256 IS NULL AND grant_key IS NULL) OR (statement_sha256 IS NOT NULL AND grant_key IS NOT NULL)' };
  const current = (row: Row) => {
    const statement = row.statementSha256 === null ? null : { ...MANUAL_RETENTION_STATEMENT_BINDING, sha256: row.statementSha256 };
    const captured = captureManualRetentionCurrent({ decisionId: row.decisionId, state: row.state, revision: row.revision, statement });
    if (!captured || row.keyShape !== 1) return invalid();
    text(row.createdAt); text(row.updatedAt);
    return captured;
  };
  const decision = (id: unknown) => {
    identifier(id);
    for (const row of rows('body_manual_retention_decisions', decisionFields,
      'account_id=@accountId AND decision_id=@id', { id })) return current(row);
    return invalid();
  };
  const receiptShape = `CASE WHEN length(CAST(r.receipt AS BLOB))<=@limit AND json_valid(r.receipt) THEN json_type(r.receipt)='object'
    AND (SELECT count(*) FROM json_each(r.receipt))=4
    AND NOT EXISTS(SELECT 1 FROM json_each(r.receipt) WHERE key NOT IN('operation','decisionId','outcome','decisionRevision'))
    AND json_type(r.receipt,'$.operation')='text' AND json_type(r.receipt,'$.decisionId')='text'
    AND json_type(r.receipt,'$.outcome')='text' AND json_type(r.receipt,'$.decisionRevision')='integer' ELSE 0 END`;
  const receiptFields = { validShape: receiptShape, decisionId: 'r.decision_id', createdAt: 'r.created_at',
    receiptBytes: 'length(CAST(r.receipt AS BLOB))',
    originalGrant: 'EXISTS(SELECT 1 FROM body_manual_retention_decisions original WHERE original.account_id=r.account_id AND original.decision_id=r.decision_id AND original.grant_key=r.key)',
    operation: `CASE WHEN (${receiptShape}) THEN json_extract(r.receipt,'$.operation') END`,
    receiptDecisionId: `CASE WHEN (${receiptShape}) THEN json_extract(r.receipt,'$.decisionId') END`,
    outcome: `CASE WHEN (${receiptShape}) THEN json_extract(r.receipt,'$.outcome') END`,
    decisionRevision: `CASE WHEN (${receiptShape}) THEN json_extract(r.receipt,'$.decisionRevision') END` };
  const receipt = (row: Row) => {
    if (typeof row.receiptBytes !== 'number' || row.receiptBytes > ACCOUNT_EXPORT_MAX_BYTES) oversized();
    const captured = captureManualRetentionReceipt({ operation: row.operation, decisionId: row.receiptDecisionId,
      outcome: row.outcome, decisionRevision: row.decisionRevision });
    if (row.validShape !== 1 || !captured || captured.decisionId !== row.decisionId) return invalid();
    if ((captured.outcome === 'granted') !== (row.originalGrant === 1)) return invalid();
    if (!captureManualRetentionCommandResult({ schema: MANUAL_RETENTION_COMMAND_RESULT_SCHEMA, receipt: captured,
      current: decision(row.decisionId) })) return invalid();
    text(row.createdAt);
    return captured;
  };
  const measurementFields = { id: 'id', kind: 'kind', value: 'value', unit: 'unit', originalUnit: 'original_unit',
    measuredOn: 'measured_on', note: 'note', createdAt: 'created_at' };
  const measurement = (row: Row) => {
    const id = identifier(row.id), date = text(row.measuredOn), kind = text(row.kind), unit = row.unit, originalUnit = row.originalUnit;
    const weight = kind === 'weight';
    if (!['waist', 'hips', 'chest', 'thigh', 'upper_arm', 'weight'].includes(kind) ||
        unit !== (weight ? 'kg' : 'cm') || !(weight ? ['kg', 'lb'] : ['cm', 'in']).includes(text(originalUnit)) ||
        typeof row.value !== 'number' || !Number.isFinite(row.value) || row.value <= 0 ||
        row.value > 10000 * (originalUnit === 'in' ? 2.54 : originalUnit === 'lb' ? 0.45359237 : 1) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`)) ||
        new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date ||
        (row.note !== null && (typeof row.note !== 'string' || row.note.length > 200))) invalid();
    text(row.createdAt);
    return { id, kind, value: row.value, unit, originalUnit, measuredOn: date, note: row.note, provenance: 'manual_reported' };
  };
  const operationFields = { measurementId: 'r.measurement_id', operation: 'r.operation',
    present: 'm.id IS NOT NULL' };
  const operationFrom = 'body_manual_receipts r LEFT JOIN body_manual_measurements m ON m.account_id=r.account_id AND m.id=r.measurement_id';
  const attributionFields = { measurementId: 'a.measurement_id', decisionId: 'a.decision_id', decisionRevision: 'a.decision_revision',
    statementSha256: 'a.statement_sha256', createdAt: 'a.created_at', measurementPresent: 'm.id IS NOT NULL',
    receiptMeasurementId: 'r.measurement_id', receiptOperation: 'r.operation' };
  const attributionFrom = `body_manual_retention_attributions a
    LEFT JOIN body_manual_measurements m ON m.account_id=a.account_id AND m.id=a.measurement_id
    LEFT JOIN body_manual_receipts r ON r.account_id=a.account_id AND r.key=a.measurement_key`;
  const evidence = (kind: string, value: Row) => append({ schema, kind, ...value });
  const walk = (emit: boolean) => {
    let sourceBytes = 0;
    const budget = (row: Row) => {
      sourceBytes += Math.max(1, row.sourceBytes as number);
      if (sourceBytes > ACCOUNT_EXPORT_MAX_BYTES) oversized();
    };
    const operations = new Map<string, { creates: number; deletes: number; present: boolean }>();
    const revokedReceipts = new Set<string>();
    let measurements = 0;
    for (const row of rows('body_manual_measurements', measurementFields)) {
      budget(row); measurement(row);
      if (++measurements > 10000) oversized();
      operations.set(row.id as string, { creates: 0, deletes: 0, present: true });
      if (emit) evidence('measurement-metadata', { measurementId: row.id, createdAt: row.createdAt });
    }
    for (const row of rows(operationFrom, operationFields, 'r.account_id=@accountId')) {
      budget(row); identifier(row.measurementId);
      if (row.operation !== 'create' && row.operation !== 'delete') invalid();
      const id = row.measurementId as string;
      const history = operations.get(id) ?? { creates: 0, deletes: 0, present: false };
      if (row.operation === 'create') history.creates++;
      else history.deletes++;
      if ((row.present === 1) !== history.present) invalid();
      operations.set(id, history);
      if (emit) evidence('measurement-operation', { operation: row.operation, measurementId: row.measurementId });
    }
    for (const history of operations.values()) {
      if (history.creates !== 1 || history.deletes !== (history.present ? 0 : 1)) invalid();
    }
    if (!retentionInstalled) return;
    for (const row of rows('body_manual_retention_receipts r', receiptFields, 'r.account_id=@accountId')) {
      budget(row);
      const captured = receipt(row);
      if (captured.operation === 'revoke') revokedReceipts.add(captured.decisionId);
      if (emit) evidence('retention-receipt', { ...captured, createdAt: row.createdAt });
    }
    for (const row of rows('body_manual_retention_decisions', decisionFields)) {
      budget(row); const captured = current(row);
      // Validate the private grant-key association in SQLite; never project the key or intent digest.
      if (captured.statement !== null) {
        let matched = false;
        for (const r of rows('body_manual_retention_receipts r JOIN body_manual_retention_decisions d ON d.account_id=r.account_id AND d.decision_id=r.decision_id AND d.grant_key=r.key',
          receiptFields, 'r.account_id=@accountId AND d.decision_id=@id', { id: captured.decisionId })) {
          if (receipt(r).outcome !== 'granted') invalid(); matched = true;
        }
        if (!matched) invalid();
      }
      if (captured.state === 'revoked' && !revokedReceipts.has(captured.decisionId)) invalid();
      if (emit) evidence('retention-decision', { ...captured, createdAt: row.createdAt, updatedAt: row.updatedAt });
    }
    for (const row of rows(attributionFrom, attributionFields, 'a.account_id=@accountId')) {
      budget(row); identifier(row.measurementId); text(row.createdAt);
      const retainedDecision = decision(row.decisionId);
      if (retainedDecision.statement === null || row.decisionRevision !== 1 ||
          row.statementSha256 !== MANUAL_RETENTION_STATEMENT_SHA256 || row.receiptOperation !== 'create' ||
          row.receiptMeasurementId !== row.measurementId) invalid();
      if (emit) evidence('measurement-attribution', { measurementId: row.measurementId, decisionId: row.decisionId,
        decisionRevision: 1, statement: MANUAL_RETENTION_STATEMENT_BINDING, createdAt: row.createdAt,
        measurementPresent: row.measurementPresent === 1 });
    }
  };
  // Preflight all associations before the first append. The snapshot is synchronous and unchanged by this reader.
  walk(false);
  const measurements = [];
  for (const row of rows('body_manual_measurements', measurementFields)) {
    if (measurements.length >= 10000) oversized();
    measurements.push(measurement(row));
  }
  append({ measurements });
  evidence('retention-schema', { status: retentionInstalled ? 'installed' : 'absent' });
  walk(true);
  active();
  return { category: 'body', status: 'complete', count };
}
