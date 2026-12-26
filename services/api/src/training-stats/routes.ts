import { Hono, type Context, type Env } from 'hono';
import type { Sqlite } from '../storage.js';
import type { AccountContext } from '../lifecycle/types.js';
import type { TrainingStatsOptions } from './service.js';
import type { WeeklySetRange } from './movement-groups.js';
import { trendsQuery } from './schemas.js';
import { readTrends } from './trends.js';

export type TrainingStatsRouteBindings<E extends Env> = TrainingStatsOptions & Readonly<{
  db: Sqlite;
  /** Returns the active account context; the caller's guard rejects suppressed or changed accounts. */
  context: (c: Context<E>) => AccountContext;
  typicalRange?: WeeklySetRange;
}>;

/**
 * Read-only training statistics mounted under `/v1/stats`. There is deliberately no entitlement
 * check on these routes: progress is part of the free product. The existing `GET /v1/stats` stays in
 * the server unchanged.
 */
export function createTrainingStatsRoutes<E extends Env>(bindings: TrainingStatsRouteBindings<E>): Hono<E> {
  const app = new Hono<E>();
  const respond = <T>(c: Context<E>, read: (accountId: string) => T) => {
    const actor = bindings.context(c), body = JSON.stringify(read(actor.accountId));
    bindings.context(c);
    return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  };
  app.get('/trends', c => respond(c, accountId => readTrends(bindings.db, accountId, trendsQuery(c.req.query()), bindings)));
  return app;
}
