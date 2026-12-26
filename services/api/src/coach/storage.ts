import { DomainError, notFound } from '../errors.js';
import { assertActive } from '../lifecycle/guards.js';
import type { LifecycleAdapter } from '../lifecycle/types.js';
import { hash, type Sqlite } from '../storage.js';
import { coachChange, coachTurn, type CoachChange, type CoachHistory, type CoachTurn } from './contracts.js';

export const coachOwnedTables = Object.freeze(['coach_turns', 'coach_plan_edits'] as const);
// Undo is another event. The join below projects undoneAt without rewriting the original edit.
export const coachSchemaSql = `
CREATE TABLE IF NOT EXISTS coach_turns (
  seq INTEGER PRIMARY KEY, account_id TEXT NOT NULL REFERENCES form_accounts(id),
  turn_id TEXT NOT NULL, proposal_id TEXT, data TEXT NOT NULL CHECK(json_valid(data) AND length(data)<=131072),
  UNIQUE(account_id,turn_id), UNIQUE(account_id,proposal_id));
CREATE INDEX IF NOT EXISTS coach_turns_history ON coach_turns(account_id,seq);
CREATE TRIGGER IF NOT EXISTS immutable_coach_turns BEFORE UPDATE ON coach_turns
  BEGIN SELECT RAISE(ABORT, 'immutable_coach_turns'); END;
CREATE TABLE IF NOT EXISTS coach_plan_edits (
  seq INTEGER PRIMARY KEY, account_id TEXT NOT NULL REFERENCES form_accounts(id),
  change_id TEXT NOT NULL, plan_id TEXT NOT NULL, proposal_id TEXT,
  from_revision INTEGER NOT NULL, to_revision INTEGER NOT NULL CHECK(to_revision=from_revision+1),
  summary TEXT NOT NULL, created_at TEXT NOT NULL, action TEXT NOT NULL CHECK(action IN('apply','undo')),
  UNIQUE(account_id,change_id,action));
CREATE INDEX IF NOT EXISTS coach_edits_history ON coach_plan_edits(account_id,action,seq);
CREATE TRIGGER IF NOT EXISTS immutable_coach_edits BEFORE UPDATE ON coach_plan_edits
  BEGIN SELECT RAISE(ABORT, 'immutable_coach_edits'); END;`;

function installed(db: Sqlite) {
  return coachOwnedTables.filter(table => db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));
}

function readTurn(row: { data: string }): CoachTurn {
  const parsed = coachTurn.safeParse(JSON.parse(row.data) as unknown);
  if (!parsed.success) throw new DomainError(503, 'stored_coach_turn_invalid');
  return parsed.data;
}

const editEvents = `SELECT e.action,e.change_id AS changeId,e.plan_id AS planId,e.proposal_id AS proposalId,
  e.from_revision AS fromRevision,e.to_revision AS toRevision,e.summary,e.created_at AS createdAt,u.created_at AS undoneAt
  FROM coach_plan_edits e LEFT JOIN coach_plan_edits u
    ON e.action='apply' AND u.account_id=e.account_id AND u.change_id=e.change_id AND u.action='undo'
  WHERE e.account_id=?`;
const changes = editEvents + " AND e.action='apply'";
function readEdit(row: unknown) {
  const { action, ...fields } = row as Record<string, unknown>;
  const parsed = coachChange.safeParse(fields);
  if (!parsed.success || (action !== 'apply' && action !== 'undo')) throw new DomainError(503, 'stored_coach_edit_invalid');
  return { action, change: parsed.data };
}

function readChange(row: unknown): CoachChange {
  return readEdit(row).change;
}

function exportEdit(row: unknown) {
  const { action, change } = readEdit(row);
  return { kind: 'edit', action, ...change };
}

export function saveTurn(db: Sqlite, accountId: string, turn: CoachTurn) {
  db.exec(coachSchemaSql);
  db.prepare('INSERT INTO coach_turns(account_id,turn_id,proposal_id,data) VALUES(?,?,?,?)')
    .run(accountId, turn.turnId, turn.proposal?.proposalId ?? null, JSON.stringify(turn));
}

export function findProposal(db: Sqlite, accountId: string, planId: string, proposalId: string) {
  if (!installed(db).includes('coach_turns')) notFound();
  const row = db.prepare('SELECT data FROM coach_turns WHERE account_id=? AND proposal_id=?').get(accountId, proposalId) as { data: string } | undefined;
  const proposal = row && readTurn(row).proposal;
  if (!proposal || proposal.planId !== planId || proposal.proposalId !== proposalId) notFound();
  return proposal;
}

export function saveChange(db: Sqlite, accountId: string, change: CoachChange, action: 'apply' | 'undo') {
  db.exec(coachSchemaSql);
  db.prepare(`INSERT INTO coach_plan_edits(account_id,change_id,plan_id,proposal_id,from_revision,to_revision,summary,created_at,action)
    VALUES(?,?,?,?,?,?,?,?,?)`).run(accountId, change.changeId, change.planId, change.proposalId,
      change.fromRevision, change.toRevision, change.summary, change.createdAt, action);
}

export function findChange(db: Sqlite, accountId: string, planId: string, changeId: string) {
  if (!installed(db).includes('coach_plan_edits')) notFound();
  const row = db.prepare(changes + ' AND e.plan_id=? AND e.change_id=?').get(accountId, planId, changeId);
  if (!row) notFound();
  return readChange(row);
}

export function history(db: Sqlite, accountId: string, limit: number, before?: string): CoachHistory {
  const tables = installed(db);
  const rows = tables.includes('coach_turns') ? db.prepare(`SELECT data FROM coach_turns WHERE account_id=?
    AND seq<coalesce((SELECT seq FROM coach_turns WHERE account_id=? AND turn_id=?),?)
    ORDER BY seq DESC LIMIT ?`).all(accountId, accountId, before ?? null, before ? 0 : Number.MAX_SAFE_INTEGER, limit + 1) as { data: string }[] : [];
  const items = rows.slice(0, limit).map(readTurn);
  const page: CoachChange[] = [];
  if (tables.includes('coach_plan_edits')) {
    const ids = items.flatMap(turn => turn.proposal ? [turn.proposal.proposalId] : []);
    if (ids.length) page.push(...db.prepare(changes + ' AND e.proposal_id IN (SELECT value FROM json_each(?)) ORDER BY e.seq DESC')
      .all(accountId, JSON.stringify(ids)).map(readChange));
    // Direct edits have no turn. Keep the most recent ones on the first page only.
    if (!before && page.length < limit) page.push(...db.prepare(changes + ' AND e.proposal_id IS NULL ORDER BY e.seq DESC LIMIT ?')
      .all(accountId, limit - page.length).map(readChange));
  }
  return { items, nextBefore: rows.length > limit ? items.at(-1)!.turnId : null, changes: page };
}

const category = 'coach';
const complete = { status: 'complete' } as const;
export function createCoachLifecycleAdapter(db: Sqlite): LifecycleAdapter {
  const count = (accountId: string) => installed(db).reduce((n, table) =>
    n + (db.prepare(`SELECT count(*) AS n FROM ${table} WHERE account_id=?`).get(accountId) as { n: number }).n, 0);
  return Object.freeze({
    category, exportLast: true,
    inventory(context) {
      assertActive(db, context);
      return { category, ...complete, count: count(context.accountId) };
    },
    export(context, snapshot) {
      assertActive(db, context);
      const { accountId } = context, tables = installed(db), next = snapshot.next;
      // A new turn, edit or undo changes the account's append-only sequence. Never mix export snapshots.
      const mark = (table: typeof coachOwnedTables[number]) => tables.includes(table) ?
        db.prepare(`SELECT count(*) AS n,max(seq) AS last FROM ${table} WHERE account_id=?`)
          .get(accountId) as { n: number; last: number | null } : { n: 0, last: null };
      const turns = mark('coach_turns'), edits = mark('coach_plan_edits');
      const version = hash(JSON.stringify([accountId, turns, edits]));
      const total = turns.n + edits.n;
      const start = next?.after ?? 0;
      if (next && (next.category !== category || next.version !== version || !Number.isSafeInteger(start) || start < 0 || start >= total))
        throw new DomainError(409, 'account_export_changed');
      let exported = 0;
      // Bound the rows handed to JS even when the account has years of conversation history.
      const pages = [
        { kind: 'turn', sql: 'SELECT data FROM coach_turns WHERE account_id=? ORDER BY seq', size: turns.n, offset: start },
        { kind: 'edit', sql: editEvents + ' ORDER BY e.seq', size: edits.n, offset: Math.max(0, start - turns.n) },
      ];
      page: for (const { kind, sql, size, offset } of pages) {
        if (offset >= size || exported >= 100) continue;
        for (const row of db.prepare(sql + ' LIMIT ? OFFSET ?').iterate(accountId, 100 - exported, offset)) {
          const value = kind === 'turn' ? { kind, ...readTurn(row as { data: string }) } : exportEdit(row);
          if (Buffer.byteLength(JSON.stringify(value)) + 512 > (snapshot.remainingBytes?.() ?? Infinity)) break page;
          snapshot.append(category, value);
          exported++;
        }
      }
      if (next && !exported) throw new DomainError(413, 'account_export_packaging_required');
      const after = start + exported, remaining = total - after;
      snapshot.append(category, { kind: 'manifest', exported, remaining, unqualified: 0, ...(remaining ? { next: { category, after, version } } : {}) });
      return { category, status: remaining ? 'pending' : 'complete', count: exported };
    },
    // Account suppression is enforced by the canonical writer, including after an asynchronous completion.
    suppress: () => complete,
    verifySuppressed: () => complete,
    purge: (_requestId, accountId) => db.transaction(() => {
      let removed = 0;
      for (const table of installed(db)) removed += db.prepare(`DELETE FROM ${table} WHERE account_id=?`).run(accountId).changes;
      if (count(accountId)) throw new DomainError(503, 'coach_purge_incomplete');
      return { ...complete, count: removed };
    }).immediate(),
  } satisfies LifecycleAdapter);
}

export const coachDeletion = Object.freeze({
  category, tables: coachOwnedTables, installed: (db: Sqlite) => installed(db).length > 0,
  holds: () => false, settle: () => {}, createAdapter: createCoachLifecycleAdapter,
});
