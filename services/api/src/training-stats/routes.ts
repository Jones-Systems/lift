import { Hono, type Context, type Env } from 'hono';
import type { Sqlite } from '../storage.js';
import type { AccountContext } from '../lifecycle/types.js';
import { resourceId } from '../schemas.js';
import { DomainError } from '../errors.js';
import { createTrainingStatsService, type TrainingStatsOptions } from './service.js';
import { createMovementGroupStats } from './groups.js';
import type { WeeklySetRange } from './movement-groups.js';
import { exerciseSeriesQuery, groupsQuery, recordsQuery, seriesQuery } from './schemas.js';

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
  const service = createTrainingStatsService(bindings.db, bindings);
  const groups = createMovementGroupStats(bindings.db, bindings);
  const app = new Hono<E>();
  const respond = <T>(c: Context<E>, read: (accountId: string) => T) => {
    const actor = bindings.context(c), body = JSON.stringify(read(actor.accountId));
    bindings.context(c);
    return new Response(body, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  };
  app.get('/series', c => respond(c, accountId => service.series(accountId, seriesQuery(c.req.query()))));
  app.get('/records', c => respond(c, accountId => service.records(accountId, recordsQuery(c.req.query()))));
  app.get('/exercises/:exerciseId/series', c => respond(c, accountId => {
    const exerciseId = resourceId.safeParse(c.req.param('exerciseId'));
    if (!exerciseId.success) throw new DomainError(422, 'invalid_request');
    return service.exerciseSeries(accountId, exerciseId.data, exerciseSeriesQuery(c.req.query()));
  }));
  app.get('/groups', c => respond(c, accountId => groups.week(accountId, groupsQuery(c.req.query()))));
  return app;
}
