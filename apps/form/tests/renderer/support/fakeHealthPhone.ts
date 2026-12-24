// A synthetic phone that enforces the same reading rules as modules/form-health/ios (HealthQueryEngine and
// HealthQueryJournal): one position per connection, one unfinished type at a time, windows that run end to end and
// forward only, the two newest windows of each type, and an exact match to clear it.
import { addDays, dayStart as findDayStart, localDay } from '../../../src/health/windows';
/* eslint-disable @typescript-eslint/no-explicit-any */
const starts = new Map<string, string>();
function dayStart(day: string, zone: string): string {
  const key = `${zone} ${day}`, known = starts.get(key) ?? findDayStart(day, zone);
  starts.set(key, known); return known;
}
type Page = { inputCursor: string | null; output: any };
type Published = { signature: string; ids: string[] };
type Stream = { context: any; cursor: string | null; sent: boolean; prepared: Page | null; published: Map<string, Published> };
type Journal = { id: string; serial: number; revision: number; firstDay: string; streams: Map<string, Stream> };
/** Without a day, a record belongs to the first day the connection reads. */
export type PhoneRecord = { type: string; metric: string; unit: string; aggregation: string; value: number; originalId?: string; day?: string };

export function createFakeHealthPhone(options: { records?: PhoneRecord[]; status?: string } = {}) {
  const journals = new Map<string, Journal>(), retired = new Map<string, string>();
  const state = { records: options.records ?? [], status: options.status ?? 'available', permission: 'prompted' as 'prompted' | 'unnecessary' | 'fails',
    prompts: 0, queries: 0, failQuery: null as string | null, failForget: false, journals, retired };
  let bound: { namespace: string; key: string } | null = null, ids = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`;
  const hex = (text: string) => { let h = 7; for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(16).padStart(8, '0').repeat(8); };
  const refuse = (code: string): never => { throw Object.assign(new Error(code), { code }); };
  const namespaceOf = (c: any) => hex(JSON.stringify([c.accountId, c.connectionId, c.generation, c.deviceGeneration]));
  const keyOf = (c: any) => hex(JSON.stringify([namespaceOf(c), c.type, c.from, c.to, c.timeZone]));
  const streamOf = (c: any) => JSON.stringify(['healthkit-v1', c.type, c.from, c.to]);
  function reconcile(journal: Journal, stream: Stream, cursor: string | null) {
    if (cursor === stream.cursor) return;
    if (!stream.prepared || !stream.sent || stream.prepared.output.anchor !== cursor) refuse('health_checkpoint_mismatch');
    stream.cursor = cursor; stream.prepared = null; stream.sent = false; journal.serial += 1;
  }
  function receipt(journal: Journal, stream: Stream) {
    return { version: 1, context: { ...stream.context }, contextId: keyOf(stream.context), journalId: journal.id, journalSerial: journal.serial,
      revisionOrder: journal.revision, stream: streamOf(stream.context), cursor: stream.cursor };
  }
  const module = {
    async availability() { return state.status; },
    async requestRead() {
      if (state.permission === 'fails') refuse('health_request_failed');
      if (state.permission === 'unnecessary') return 'unnecessary';
      state.prompts += 1; state.permission = 'unnecessary'; return 'prompted';
    },
    async cancelAll() { bound = null; },
    async bindQueryContext(context: any, checkpoint: any, mode: string) {
      bound = null;
      const namespace = namespaceOf(context), key = keyOf(context);
      if (mode === 'create_connection') {
        if (journals.has(namespace) || retired.has(namespace)) refuse('health_journal_exists');
        journals.set(namespace, { id: uuid(), serial: 0, revision: 0, firstDay: localDay(Date.parse(context.from), context.timeZone), streams: new Map() });
      }
      const journal = journals.get(namespace) ?? refuse('health_journal_missing');
      if (journal.streams.has(key)) { if (mode !== 'resume') refuse('health_context_mismatch'); }
      else {
        if (mode === 'resume' || checkpoint.cursor !== null || [...journal.streams.values()].some(s => s.prepared)) refuse('health_reconciliation_required');
        const held = [...journal.streams].filter(([, s]) => s.context.type === context.type).sort(([, a], [, b]) => Date.parse(a.context.from) - Date.parse(b.context.from));
        const newest = held.at(-1)?.[1];
        if (newest) {
          if (newest.context.to !== context.from || newest.context.timeZone !== context.timeZone) refuse('health_context_mismatch');
          if (newest.cursor === null) refuse('health_reconciliation_required');
          for (const [old] of held.slice(0, -1)) journal.streams.delete(old);
        }
        journal.streams.set(key, { context, cursor: null, sent: false, prepared: null, published: new Map() }); journal.serial += 1;
      }
      const stream = journal.streams.get(key)!;
      reconcile(journal, stream, checkpoint.cursor);
      bound = { namespace, key };
      return receipt(journal, stream);
    },
    async reconcileQueryCheckpoint(contextId: string, checkpoint: any) {
      if (!bound || bound.key !== contextId) refuse('health_context_unbound');
      const journal = journals.get(bound!.namespace)!, stream = journal.streams.get(contextId)!;
      reconcile(journal, stream, checkpoint.cursor);
      return receipt(journal, stream);
    },
    async query(input: any) {
      if (!bound) refuse('health_context_unbound');
      const journal = journals.get(bound!.namespace)!, stream = journal.streams.get(bound!.key)!;
      if (input.anchor !== stream.cursor) refuse('health_checkpoint_mismatch');
      if ([...journal.streams.values()].some(s => s !== stream && s.prepared)) refuse('health_pending_other_context');
      state.queries += 1;
      if (!stream.prepared) {
        const c = stream.context, groups = new Map<string, PhoneRecord[]>(), records: any[] = [], tombstones: any[] = [];
        for (const r of state.records.filter(item => item.type === c.type)) {
          const day = r.day ?? journal.firstDay, start = dayStart(day, c.timeZone), group = `${day} ${r.originalId ?? ''}`;
          if (start >= c.from && start < c.to) groups.set(group, [...(groups.get(group) ?? []), r]);
        }
        // Like Apple's anchored query, only what changed since the saved position comes back.
        for (const [group, values] of groups) {
          const signature = JSON.stringify(values), day = group.slice(0, 10), start = dayStart(day, c.timeZone);
          if (stream.published.get(group)?.signature === signature) continue;
          journal.revision += 1;
          const id = `hk1:${hex(JSON.stringify([bound!.namespace, c.type, group]))}:00000000-0000-4000-9000-000000000001`;
          records.push({ id, kind: c.type === 'workouts' ? 'workout' : 'daily',
            type: c.type, day, zone: c.timeZone, start, end: c.type === 'workouts' ? new Date(Date.parse(start) + 1800000).toISOString() : dayStart(addDays(day, 1), c.timeZone),
            sourceBundleId: 'invalid.synthetic', sourceName: 'Synthetic', deviceModel: null, algorithm: null, originalId: values[0].originalId ?? null,
            revision: { token: `hk1:${journal.id}:${journal.revision}`, order: journal.revision }, quality: 'unknown',
            values: values.map(({ metric, unit, aggregation, value }) => ({ metric, unit, aggregation, value })) });
          stream.published.set(group, { signature, ids: values.map(value => `${id}:${value.metric}`) });
        }
        for (const [group, { ids: gone }] of [...stream.published]) if (!groups.has(group)) {
          journal.revision += 1; stream.published.delete(group);
          for (const id of gone) tombstones.push({ id, revision: { token: `hk1:${journal.id}:${journal.revision}`, order: journal.revision } });
        }
        stream.prepared = { inputCursor: stream.cursor, output: { records, tombstones, anchor: `hk1:${journal.id}:${uuid()}`, more: false, logicalBucketsComplete: true } };
        journal.serial += 1;
      }
      stream.sent = true;
      if (state.failQuery === stream.context.type) refuse('health_query_failed');
      return JSON.parse(JSON.stringify(stream.prepared.output));
    },
    async forgetQueryContext(context: any, journalId: string, serial: number, receiptId: string) {
      if (state.failForget) refuse('health_journal_effect_unknown');
      const namespace = namespaceOf(context), journal = journals.get(namespace);
      if (retired.has(namespace)) { if (retired.get(namespace) !== receiptId) refuse('health_purge_mismatch'); return; }
      if (!journal || journal.id !== journalId) refuse('health_purge_mismatch');
      if (journal!.serial !== serial) refuse('health_journal_changed');
      journals.delete(namespace); retired.set(namespace, receiptId); bound = null;
    },
  };
  /** Puts back streams whose window a test has rewritten, under the identity that window has. */
  function adopt(streams: Stream[]) { for (const stream of streams) journals.get(namespaceOf(stream.context))!.streams.set(keyOf(stream.context), stream); }
  return { module, state, adopt };
}

export const SYNTHETIC_HEALTH: PhoneRecord[] = [
  { type: 'workouts', metric: 'workout_duration', unit: 's', aggregation: 'workout', value: 1800, originalId: '00000000-0000-4000-a000-000000000001' },
  { type: 'steps', metric: 'steps', unit: 'count', aggregation: 'sum', value: 4200 },
  { type: 'activeEnergy', metric: 'active_energy', unit: 'kcal', aggregation: 'sum', value: 310 },
  { type: 'sleep', metric: 'sleep_asleep', unit: 's', aggregation: 'interval_union', value: 25200 },
];
