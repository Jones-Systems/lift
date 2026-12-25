// A synthetic phone that enforces the same reading rules as modules/form-health/ios (HealthQueryEngine and
// HealthQueryJournal): one position per connection, one unfinished type at a time, windows that run end to end and
// forward only, the two newest windows of each type, and the days it reports. When the Swift changes, change this too.
import { addDays, dayStart as findDayStart, localDay } from '../../../src/health/windows';
/* eslint-disable @typescript-eslint/no-explicit-any */
const starts = new Map<string, string>();
function dayStart(day: string, zone: string): string {
  const key = `${zone} ${day}`, known = starts.get(key) ?? findDayStart(day, zone);
  starts.set(key, known); return known;
}
/** As HealthBucketBuilder.dayAfter: one calendar day on at the same clock time, then back to the start of that day. */
function dayAfter(start: string, zone: string): string {
  const clock = (at: number) => new Date(at).toLocaleTimeString('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit' });
  const from = Date.parse(start), day = addDays(localDay(from, zone), 1);
  let next = Date.parse(dayStart(day, zone));
  while (clock(next) < clock(from)) next += 900000;
  return dayStart(localDay(next, zone), zone);
}
type Published = { signature: string; ids: string[] };
type Page = { inputCursor: string | null; output: any; publishes: [string, Published | null][] };
type Stream = { context: any; cursor: string | null; sent: boolean; prepared: Page[] | null; withheld?: boolean; published: Map<string, Published> };
/** What a journal's marker says about its owner: the account, nothing because an older version wrote it, or nothing legible. */
type Marker = 'account' | 'legacy' | 'damaged';
type Journal = { id: string; accountId: string; marker: Marker; damaged?: boolean; serial: number; revision: number; firstDay: string; streams: Map<string, Stream> };
/** Without a day, a record belongs to the first day the connection reads. */
export type PhoneRecord = { type: string; metric: string; unit: string; aggregation: string; value: number; originalId?: string; day?: string };

export function createFakeHealthPhone(options: { records?: PhoneRecord[]; status?: string } = {}) {
  const journals = new Map<string, Journal>(), retired = new Map<string, string>();
  const state = { records: options.records ?? [], status: options.status ?? 'available', permission: 'prompted' as 'prompted' | 'unnecessary' | 'fails',
    prompts: 0, queries: 0, failQuery: null as string | null, failScan: null as string | null, failErase: false, pageBytes: 48 * 1024, sourceName: 'Synthetic', journals, retired };
  let bound: { namespace: string; key: string } | null = null, ids = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`;
  const hex = (text: string) => { let h = 7; for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(16).padStart(8, '0').repeat(8); };
  const refuse = (code: string): never => { throw Object.assign(new Error(code), { code }); };
  const namespaceOf = (c: any) => hex(JSON.stringify([c.accountId, c.connectionId, c.generation, c.deviceGeneration]));
  const keyOf = (c: any) => hex(JSON.stringify([namespaceOf(c), c.type, c.from, c.to, c.timeZone]));
  const streamOf = (c: any) => JSON.stringify(['healthkit-v1', c.type, c.from, c.to]);
  function reconcile(journal: Journal, stream: Stream, cursor: string | null) {
    if (cursor === stream.cursor) return;
    const page = stream.prepared?.[0];
    if (!page || !stream.sent || page.output.anchor !== cursor) refuse('health_checkpoint_mismatch');
    for (const [group, value] of page!.publishes) { if (value) stream.published.set(group, value); else stream.published.delete(group); }
    const rest = stream.prepared!.slice(1);
    stream.cursor = cursor; stream.prepared = rest.length ? rest : null; stream.sent = false; journal.serial += 1;
  }
  function drop(journal: Journal, stream: Stream) {
    if (stream.prepared) { stream.prepared = null; stream.sent = false; journal.serial += 1; }
  }
  /** As the Swift: the marker names the owner, or else what the journal itself holds proves it. */
  function owner(namespace: string, journal: Journal): string | null {
    if (journal.marker === 'account') return journal.accountId;
    const context = journal.damaged ? null : [...journal.streams.values()][0]?.context;
    if (!context || namespaceOf(context) !== namespace) return null;
    if (journal.marker === 'legacy') { journal.marker = 'account'; journal.accountId = context.accountId; }
    return context.accountId;
  }
  function forEachOf(accountId: string, work: (namespace: string, journal: Journal) => void) {
    let unproved = false;
    for (const [namespace, journal] of [...journals]) {
      const found = owner(namespace, journal);
      if (found === null) unproved = true; else if (found === accountId) work(namespace, journal);
    }
    if (unproved) refuse('health_journal_owner_unknown');
  }
  function receipt(journal: Journal, stream: Stream) {
    return { version: 1, context: { ...stream.context }, contextId: keyOf(stream.context), journalId: journal.id, journalSerial: journal.serial,
      revisionOrder: journal.revision, stream: streamOf(stream.context), cursor: stream.cursor };
  }
  // Form is closed just as the phone answers. Whatever it had saved stays saved.
  const closed = (type: string) => { if (state.failQuery === type) refuse('health_cancelled'); };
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
        journals.set(namespace, { id: uuid(), accountId: context.accountId, marker: 'account', serial: 0, revision: 0, firstDay: localDay(Date.parse(context.from), context.timeZone), streams: new Map() });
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
      if (stream.withheld) drop(journal, stream);
      stream.withheld = false;
      bound = { namespace, key };
      return receipt(journal, stream);
    },
    async reconcileQueryCheckpoint(contextId: string, checkpoint: any) {
      if (!bound || bound.key !== contextId) refuse('health_context_unbound');
      const journal = journals.get(bound!.namespace)!, stream = journal.streams.get(contextId)!;
      reconcile(journal, stream, checkpoint.cursor);
      return receipt(journal, stream);
    },
    async discardQueryPage(contextId: string, checkpoint: any) {
      if (!bound || bound.key !== contextId) refuse('health_context_unbound');
      const journal = journals.get(bound!.namespace)!, stream = journal.streams.get(contextId)!;
      reconcile(journal, stream, checkpoint.cursor); drop(journal, stream);
      return receipt(journal, stream);
    },
    async query(input: any) {
      if (!bound) refuse('health_context_unbound');
      const journal = journals.get(bound!.namespace)!, stream = journal.streams.get(bound!.key)!;
      if (input.anchor !== stream.cursor) refuse('health_checkpoint_mismatch');
      if ([...journal.streams.values()].some(s => s !== stream && s.prepared)) refuse('health_pending_other_context');
      state.queries += 1;
      if (!stream.prepared) {
        // Apple Health itself failed, before any page was saved.
        if (state.failScan === stream.context.type) refuse('health_read_failed');
        const c = stream.context, groups = new Map<string, PhoneRecord[]>(), units: { records: any[]; tombstones: any[]; publish: [string, Published | null] }[] = [];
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
          const record = { id, kind: c.type === 'workouts' ? 'workout' : 'daily',
            type: c.type, day, zone: c.timeZone, start, end: c.type === 'workouts' ? new Date(Date.parse(start) + 1800000).toISOString() : dayAfter(start, c.timeZone),
            sourceBundleId: 'invalid.synthetic', sourceName: state.sourceName, deviceModel: null, algorithm: null, originalId: values[0].originalId ?? null,
            revision: { token: `hk1:${journal.id}:${journal.revision}`, order: journal.revision }, quality: 'unknown',
            values: values.map(({ metric, unit, aggregation, value }) => ({ metric, unit, aggregation, value })) };
          units.push({ records: [record], tombstones: [], publish: [group, { signature, ids: values.map(value => `${id}:${value.metric}`) }] });
        }
        for (const [group, { ids: gone }] of [...stream.published]) if (!groups.has(group)) {
          journal.revision += 1;
          units.push({ records: [], publish: [group, null], tombstones: gone.map(id => ({ id, revision: { token: `hk1:${journal.id}:${journal.revision}`, order: journal.revision } })) });
        }
        if (!units.length && input.anchor !== null) {
          closed(stream.context.type);
          // The place in Apple Health is saved even so.
          journal.serial += 1;
          return { records: [], tombstones: [], anchor: input.anchor, more: false, logicalBucketsComplete: true };
        }
        // Pages end at 100 records or about 48 KiB, counting each value as the entry of its own it is sent as.
        const pages: (typeof units)[] = [[]]; let bytes = 0;
        for (const unit of units) {
          const size = unit.records.reduce((sum, r) => sum + r.values.length * (JSON.stringify(r).length + 200), 0) + unit.tombstones.reduce((sum, t) => sum + JSON.stringify(t).length + 50, 0);
          if (pages.at(-1)!.length && (pages.at(-1)!.length >= input.limit || bytes + size > state.pageBytes)) { pages.push([]); bytes = 0; }
          pages.at(-1)!.push(unit); bytes += size;
        }
        let cursor = stream.cursor;
        stream.prepared = pages.map((page, index) => {
          const inputCursor = cursor; cursor = `hk1:${journal.id}:${uuid()}`;
          return { inputCursor, publishes: page.map(unit => unit.publish), output: { records: page.flatMap(unit => unit.records), tombstones: page.flatMap(unit => unit.tombstones),
            anchor: cursor, more: index < pages.length - 1, logicalBucketsComplete: true } };
        });
        journal.serial += 1;
      }
      stream.sent = true;
      closed(stream.context.type);
      return JSON.parse(JSON.stringify(stream.prepared[0].output));
    },
    async forgetQueryContext() { refuse('unused_here'); },
    async eraseQueryPosition(identity: any, receiptId: string) {
      bound = null;
      if (state.failErase) refuse('health_journal_effect_unknown');
      const namespace = namespaceOf(identity);
      if (journals.delete(namespace)) retired.set(namespace, receiptId);
    },
    async eraseAccountPositions(accountId: string, receiptId: string) {
      bound = null;
      if (state.failErase) refuse('health_journal_effect_unknown');
      forEachOf(accountId, namespace => { journals.delete(namespace); retired.set(namespace, receiptId); });
    },
    async withholdAccountPages(accountId: string) {
      forEachOf(accountId, (_, journal) => { for (const stream of journal.streams.values()) if (stream.prepared && !stream.withheld) {
        stream.withheld = true; for (const page of stream.prepared) page.output = { ...page.output, records: [], tombstones: [] };
        journal.serial += 1;
      } });
    },
    async waitingQuery(identity: any) {
      const journal = journals.get(namespaceOf(identity)) ?? refuse('health_journal_missing');
      const held = [...journal.streams.values()].find(stream => stream.prepared)?.context;
      return held ? { type: held.type, from: held.from, to: held.to } : null;
    },
  };
  /** Batches with health values saved on this phone and not yet confirmed by the server. */
  const waitingValues = () => [...journals.values()].flatMap(journal => [...journal.streams.values()]).filter(stream => stream.prepared && !stream.withheld).length;
  /** Puts back streams whose window a test has rewritten, under the identity that window has. */
  function adopt(streams: Stream[]) { for (const stream of streams) journals.get(namespaceOf(stream.context))!.streams.set(keyOf(stream.context), stream); }
  return { module, state, adopt, waitingValues };
}

export const SYNTHETIC_HEALTH: PhoneRecord[] = [
  { type: 'workouts', metric: 'workout_duration', unit: 's', aggregation: 'workout', value: 1800, originalId: '00000000-0000-4000-a000-000000000001' },
  { type: 'steps', metric: 'steps', unit: 'count', aggregation: 'sum', value: 4200 },
  { type: 'activeEnergy', metric: 'active_energy', unit: 'kcal', aggregation: 'sum', value: 310 },
  { type: 'sleep', metric: 'sleep_asleep', unit: 's', aggregation: 'interval_union', value: 25200 },
];
