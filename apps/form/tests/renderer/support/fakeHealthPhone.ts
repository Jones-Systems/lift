// A synthetic phone that enforces the same reading rules as modules/form-health/ios (HealthQueryEngine and
// HealthQueryJournal): one position per connection, one unfinished type at a time, and an exact match to clear it.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Page = { inputCursor: string | null; output: any };
type Stream = { context: any; cursor: string | null; sent: boolean; prepared: Page | null };
type Journal = { id: string; serial: number; revision: number; streams: Map<string, Stream> };
export type PhoneRecord = { type: string; metric: string; unit: string; aggregation: string; value: number; originalId?: string };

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
        journals.set(namespace, { id: uuid(), serial: 0, revision: 0, streams: new Map() });
      }
      const journal = journals.get(namespace) ?? refuse('health_journal_missing');
      if (journal.streams.has(key)) { if (mode !== 'resume') refuse('health_context_mismatch'); }
      else {
        if (mode === 'resume' || checkpoint.cursor !== null || journal.streams.size >= 7 || [...journal.streams.values()].some(s => s.prepared)) refuse('health_reconciliation_required');
        journal.streams.set(key, { context, cursor: null, sent: false, prepared: null }); journal.serial += 1;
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
        const c = stream.context, groups = new Map<string, PhoneRecord[]>();
        for (const r of state.records.filter(item => item.type === c.type)) groups.set(r.originalId ?? r.type, [...(groups.get(r.originalId ?? r.type) ?? []), r]);
        const start = c.from, end = new Date(Date.parse(c.from) + 86400000).toISOString();
        const day = new Intl.DateTimeFormat('en-CA', { timeZone: c.timeZone }).format(new Date(start));
        const records = [...groups].map(([group, values]) => {
          journal.revision += 1;
          return { id: `hk1:${hex(bound!.namespace)}:${values[0].originalId ?? '00000000-0000-4000-9000-000000000001'}`, kind: c.type === 'workouts' ? 'workout' : 'daily',
            type: c.type, day, zone: c.timeZone, start, end: c.type === 'workouts' ? new Date(Date.parse(start) + 1800000).toISOString() : end,
            sourceBundleId: 'invalid.synthetic', sourceName: 'Synthetic ' + group.slice(0, 4), deviceModel: null, algorithm: null, originalId: values[0].originalId ?? null,
            revision: { token: `hk1:${journal.id}:${journal.revision}`, order: journal.revision }, quality: 'unknown',
            values: values.map(({ metric, unit, aggregation, value }) => ({ metric, unit, aggregation, value })) };
        });
        stream.prepared = { inputCursor: stream.cursor, output: { records, tombstones: [], anchor: `hk1:${journal.id}:${uuid()}`, more: false, logicalBucketsComplete: true } };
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
  return { module, state };
}

export const SYNTHETIC_HEALTH: PhoneRecord[] = [
  { type: 'workouts', metric: 'workout_duration', unit: 's', aggregation: 'workout', value: 1800, originalId: '00000000-0000-4000-a000-000000000001' },
  { type: 'steps', metric: 'steps', unit: 'count', aggregation: 'sum', value: 4200 },
  { type: 'activeEnergy', metric: 'active_energy', unit: 'kcal', aggregation: 'sum', value: 310 },
  { type: 'sleep', metric: 'sleep_asleep', unit: 's', aggregation: 'interval_union', value: 25200 },
];
