import { LifecycleError, object, type ExportReceipt } from './contracts';

const CATEGORY = 'wearables', RESTARTS = 3;
type Page = { items: unknown[]; unqualified: number; continueAfter: string | null };
function healthPage(value: unknown): Page {
  const { items, unqualified, continueAfter } = object(value);
  if (!Array.isArray(items) || !Number.isSafeInteger(unqualified) || (continueAfter !== null && (typeof continueAfter !== 'string' || !continueAfter)))
    throw new LifecycleError('invalid_export_receipt', true);
  return { items, unqualified: unqualified as number, continueAfter: continueAfter as string | null };
}

/**
 * An account export holds only as many Apple Health records as fit. This reads the rest and returns one export with all
 * of them. If they change on the way, it starts them again from the first, so the result is never a mix of two moments.
 */
export async function withAllHealthRecords(receipt: ExportReceipt, read: (after: string | null) => Promise<unknown>, isCurrent: () => boolean): Promise<ExportReceipt> {
  const kind = (record: { category: string; value: unknown }) => record.category === CATEGORY ? (record.value as { kind?: unknown } | null)?.kind : undefined;
  const summary = receipt.records.find(record => kind(record) === 'manifest')?.value as Record<string, unknown> | undefined;
  if (typeof summary?.continueAfter !== 'string') return receipt;
  let measures = receipt.records.filter(record => kind(record) === 'measure'), unqualified = Number(summary.unqualified) || 0;
  let after: string | null = summary.continueAfter;
  for (let restarts = 0; isCurrent();) {
    let page: Page;
    try { page = healthPage(await read(after)); }
    catch (error) {
      if ((error as { code?: unknown } | null)?.code !== 'health_export_changed' || ++restarts > RESTARTS) throw error;
      measures = []; unqualified = 0; after = null;
      continue;
    }
    measures.push(...page.items.map(data => ({ category: CATEGORY, value: { kind: 'measure', data } })));
    unqualified += page.unqualified;
    if (page.continueAfter === null) break;
    if (page.continueAfter === after) throw new LifecycleError('invalid_export_receipt', true);
    after = page.continueAfter;
  }
  const { continueAfter: _next, remaining: _left, ...kept } = summary;
  const status = unqualified ? 'unavailable' : typeof summary.externalStatus === 'string' ? summary.externalStatus : 'unknown';
  const records = [...receipt.records.filter(record => !['manifest', 'measure'].includes(String(kind(record)))), ...measures,
    { category: CATEGORY, value: { ...kept, status, exported: measures.length, unqualified } }];
  const count = records.filter(record => record.category === CATEGORY).length, { manifest } = receipt;
  const about = (entry: unknown) => (entry as { category?: unknown } | null)?.category === CATEGORY;
  return { records, manifest: { ...manifest,
    categories: manifest.categories.map(entry => about(entry) ? { category: CATEGORY, status, count, ...(status === 'complete' ? {} : { reason: `adapter_reported_${status}` }) } : entry),
    omissions: manifest.omissions.flatMap(entry => !about(entry) ? [entry] : status === 'complete' ? [] : [{ category: CATEGORY, reason: `adapter_reported_${status}` }]) } };
}
