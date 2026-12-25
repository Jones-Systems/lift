import { exportReceipt, grantReceipt, LifecycleError, object, type ExportNext, type ExportReceipt } from './contracts';
import type { LifecycleApi } from './api';

const TRIES = 3;
type Exported = ExportReceipt['records'][number];
type Summary = { exported: number; unqualified: number; remaining: number; next: ExportNext | null; value: Record<string, unknown> };
const invalid = () => new LifecycleError('invalid_export_receipt', true);
const kindOf = (record: Exported) => (record.value as { kind?: unknown } | null)?.kind;
const HEALTH = 'wearables';
/** The section's own records, without what it says about itself. */
const recordsOf = (records: readonly Exported[], category: string) => records.filter(record => record.category === category
  && (category === HEALTH ? kindOf(record) === 'measure' : kindOf(record) !== 'manifest'));
/** Fields the server left out for safety are counted for each part. */
const fieldsLeftOut = (manifest: ExportReceipt['manifest']) => manifest.omissions.reduce<number>((sum, entry) => {
  const { category, count } = (entry ?? {}) as { category?: unknown; count?: unknown };
  return category === 'unprojectedFields' && Number.isSafeInteger(count) ? sum + (count as number) : sum;
}, 0);

/** What a section says about itself, checked against the records that came with it. */
function summaryOf(records: readonly Exported[], category: string): Summary {
  const summaries = records.filter(record => record.category === category && kindOf(record) === 'manifest');
  if (summaries.length !== 1) throw invalid();
  const value = object(summaries[0]!.value), { exported, unqualified, remaining = 0 } = value;
  if (![exported, unqualified, remaining].every(count => Number.isSafeInteger(count) && (count as number) >= 0)
    || recordsOf(records, category).length !== exported
    || (value.next === undefined) !== (remaining === 0)) throw invalid();
  let next: ExportNext | null = null;
  if (value.next !== undefined) {
    const { after, version, category: owner } = object(value.next);
    if (owner !== category || !Number.isSafeInteger(after) || typeof version !== 'string') throw invalid();
    next = { category, after: after as number, version };
  }
  return { exported: exported as number, unqualified: unqualified as number, remaining: remaining as number, next, value };
}

/**
 * Reads the parts of the sections that did not fit in the export and returns one export that holds them all. The server
 * refuses a part if the records changed since the first, and the counts have to add up, so nothing is missing unseen.
 */
async function withTheRest(first: ExportReceipt, read: (next: ExportNext) => Promise<ExportReceipt>, current: () => boolean): Promise<ExportReceipt | null> {
  let whole = first;
  for (const cut of first.records.filter(record => kindOf(record) === 'manifest' && (record.value as { next?: unknown }).next !== undefined)) {
    const joined = await withRestOf(whole, cut, read, current);
    if (!joined) return null;
    whole = joined;
  }
  return whole;
}
async function withRestOf(first: ExportReceipt, cut: Exported, read: (next: ExportNext) => Promise<ExportReceipt>, current: () => boolean): Promise<ExportReceipt | null> {
  const { category } = cut, start = summaryOf(first.records, category), whole = start.exported + start.unqualified + start.remaining;
  const rest: Exported[] = [];
  let { exported, unqualified, remaining, next } = start, leftOut = fieldsLeftOut(first.manifest);
  while (next) {
    const part = await read(next);
    if (!current()) return null;
    const found = summaryOf(part.records, category);
    exported += found.exported; unqualified += found.unqualified; leftOut += fieldsLeftOut(part.manifest);
    if (found.remaining >= remaining || exported + unqualified + found.remaining !== whole
      || part.records.some(record => record.category !== category)) throw invalid();
    for (const record of recordsOf(part.records, category)) rest.push(record);
    remaining = found.remaining; next = found.next;
  }
  const { next: _next, remaining: _remaining, externalStatus, ...value } = start.value, health = category === HEALTH;
  const status = unqualified ? 'unavailable' : !health ? 'complete' : typeof externalStatus === 'string' ? externalStatus : 'unknown';
  const records = [...first.records.filter(record => record !== cut), ...rest,
    ...(health ? [{ category, value: { ...value, status, exported, unqualified, externalStatus } }] : [])];
  const about = (entry: unknown) => (entry as { category?: unknown } | null)?.category === category;
  const reason = status === 'complete' ? {} : { reason: `adapter_reported_${status}` };
  return { records, manifest: { ...first.manifest,
    categories: first.manifest.categories.map(entry => about(entry) ? { category, status, count: records.filter(about).length, ...reason } : entry),
    omissions: [...first.manifest.omissions.filter(entry => !about(entry)).map(entry =>
      (entry as { category?: unknown } | null)?.category === 'unprojectedFields' ? { ...entry as object, count: leftOut } : entry),
    ...(status === 'complete' ? [] : [{ category, ...reason }])] } };
}

export type AccountExport = Readonly<{
  isCurrent(): boolean;
  /** Asks the server for everything it can export and hands it over once. Null means the person left first. */
  run(password: string, stillHere: () => boolean): Promise<'delivered' | 'cancelled' | null>;
}>;
export function createAccountExport(options: {
  api: Pick<LifecycleApi, 'grant' | 'export'>; accountId: string; isCurrent(): boolean;
  deliver(receipt: ExportReceipt): Promise<'delivered' | 'cancelled'>;
}): AccountExport {
  const { api, accountId, isCurrent, deliver } = options;
  return Object.freeze({ isCurrent, async run(password: string, stillHere: () => boolean) {
    const current = () => isCurrent() && stillHere();
    const whole = await wholeExport(api, password, accountId, current);
    return whole && current() ? deliver(whole) : null;
  } });
}

/** One export with every record in it, or none. Null means the person left. */
async function wholeExport(api: Pick<LifecycleApi, 'grant' | 'export'>, password: string, accountId: string, current: () => boolean): Promise<ExportReceipt | null> {
  for (let tries = 1; ; tries++) {
    const grant = grantReceipt(await api.grant('account_export', password), 'account_export', Date.now());
    if (!current()) return null;
    const first = exportReceipt(await api.export(grant), accountId);
    if (!current()) return null;
    try {
      const whole = await withTheRest(first, async next => exportReceipt(await api.export(grant, next), accountId), current);
      return whole && exportReceipt(whole, accountId);
    } catch (error) {
      // Something was saved or removed on the way. Start again, so the export shows one moment and not two.
      if ((error as { code?: unknown } | null)?.code !== 'account_export_changed' || tries === TRIES) throw error;
      if (!current()) return null;
    }
  }
}
