import { z } from 'zod';
import { DomainError, revision } from '../errors.js';
import { expectedRevision, resourceId } from '../schemas.js';
import type { Sqlite } from '../storage.js';

export const favoritesKind = 'progress-favorites';
const order = z.array(resourceId).max(500).refine(ids => new Set(ids).size === ids.length);
export const favoritesInput = z.object({ expectedRevision, order }).strict();
const document = z.object({ order }).strict();

export function progressFavorites(db: Sqlite, accountId: string) {
  const row = db.prepare('SELECT revision,data FROM documents WHERE account_id=? AND kind=?')
    .get(accountId, favoritesKind) as { revision: number; data: string } | undefined;
  if (!row) return { revision: 0, order: [] as string[] };
  return { revision: row.revision, ...document.parse(JSON.parse(row.data)) };
}

/** Called under the active account write lock. Changing the picker must not invalidate a plan's preferences revision. */
export function saveProgressFavorites(db: Sqlite, accountId: string, input: z.infer<typeof favoritesInput>) {
  if (!db.inTransaction) throw new DomainError(503, 'favorites_transaction_required');
  const current = progressFavorites(db, accountId);
  revision(current.revision, input.expectedRevision);
  const next = current.revision + 1, data = JSON.stringify({ order: input.order });
  if (current.revision === 0) db.prepare('INSERT INTO documents VALUES (?,?,?,?)').run(accountId, favoritesKind, next, data);
  else db.prepare('UPDATE documents SET revision=?,data=? WHERE account_id=? AND kind=?').run(next, data, accountId, favoritesKind);
  db.prepare('INSERT INTO document_revisions VALUES (?,?,?,?,?)').run(accountId, favoritesKind, next, data, new Date().toISOString());
  return { revision: next, order: input.order };
}
