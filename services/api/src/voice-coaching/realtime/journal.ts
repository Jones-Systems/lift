import Database from 'better-sqlite3';
import { createHmac } from 'node:crypto';
import { DomainError } from '../../errors.js';
import type { LiveUsage } from './provider.js';

type Pending = { operation: string; provider: string | null };

/** One process holds this file through shutdown. A second owner must never "recover" a running peer. */
export function openLiveJournal(path: string, secret: string) {
  const db = new Database(path, { timeout: 0 });
  try {
    db.pragma('locking_mode = EXCLUSIVE');
    db.pragma('synchronous = FULL');
    db.exec(`BEGIN EXCLUSIVE;
      CREATE TABLE IF NOT EXISTS live_calls (
        operation TEXT PRIMARY KEY, owner TEXT UNIQUE, provider TEXT UNIQUE,
        seconds INTEGER, active_seconds INTEGER, paused_seconds INTEGER,
        terminal TEXT
      );
      COMMIT;`);
  } catch (error) {
    db.close();
    throw error;
  }
  const digest = (purpose: string, data: string) =>
    createHmac('sha256', secret).update('live/' + purpose + '/' + data).digest('hex');
  return {
    operation: (account: string, key: string) => digest('operation', JSON.stringify([account, key])),
    reserve(account: string, operation: string) {
      const owner = digest('owner', account);
      if (!db.prepare('INSERT OR IGNORE INTO live_calls(operation,owner) VALUES (?,?)').run(operation, owner).changes)
        throw new DomainError(409, 'live_already_requested_or_busy');
      return digest('safety', account);
    },
    remember(operation: string, provider: string) {
      const saved = db.prepare('UPDATE live_calls SET provider=? WHERE operation=? AND owner IS NOT NULL AND provider IS NULL')
        .run(provider, operation);
      if (!saved.changes) throw new Error('live_reservation_lost');
    },
    /** Free the account after a proved refusal. The operation row stays so the same request is never sent twice. */
    refuse(operation: string) {
      const freed = db.prepare("UPDATE live_calls SET owner=NULL, terminal='refused' WHERE operation=? AND owner IS NOT NULL AND provider IS NULL")
        .run(operation);
      if (!freed.changes) throw new Error('live_reservation_lost');
    },
    pending: () => db.prepare('SELECT operation,provider FROM live_calls WHERE owner IS NOT NULL').all() as Pending[],
    finish(operation: string, terminal: string, usage: LiveUsage) {
      // Keep only the opaque duplicate guard and final provider evidence. Never store SDP, auth, audio or transcripts.
      db.prepare(`UPDATE live_calls SET owner=NULL, provider=NULL, terminal=?, seconds=?, active_seconds=?, paused_seconds=?
        WHERE operation=? AND owner IS NOT NULL`)
        .run(terminal, usage.seconds, usage.active_seconds ?? null, usage.paused_seconds ?? null, operation);
    },
    final: (operation: string) => db.prepare('SELECT terminal,seconds,active_seconds,paused_seconds FROM live_calls WHERE operation=? AND terminal IS NOT NULL').get(operation),
    close() { if (db.open) db.close(); },
  };
}
export type LiveJournal = ReturnType<typeof openLiveJournal>;
