import type { Context, Env, Hono } from 'hono';
import type { z } from 'zod';
import type { Domain } from '../domain.js';
import { DomainError } from '../errors.js';
import type { CanonicalAccountWriter } from '../integration/account-modules/canonical-writer.js';
import type { AccountContext } from '../lifecycle/types.js';
import { createPlanItemMoves } from '../planning/item-moves.js';
import type { SavedPlan } from '../schemas.js';
import { command, type CommandResult } from '../storage.js';
import { changeCreate, changeDeleteQuery, itemMove, itemMoveUndo, scheduleQuery, templatePut } from './schemas.js';
import { createScheduleService } from './service.js';

export type ScheduleRouteBindings<E extends Env> = Readonly<{
  domain: Domain;
  writer: CanonicalAccountWriter;
  context: (c: Context<E>) => AccountContext;
  afterPlanWriteWithinWrite: (actor: AccountContext, plan: SavedPlan) => void;
  clock?: () => number;
}>;

const keyPattern = /^[A-Za-z0-9_.:-]{1,128}$/;
async function parse<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  if (c.req.header('content-type')?.split(';')[0]?.trim() !== 'application/json') throw new DomainError(415, 'json_required');
  let value: unknown;
  try { value = await c.req.json(); } catch { throw new DomainError(400, 'invalid_json'); }
  return valid(schema, value);
}
function valid<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new DomainError(422, 'invalid_request', 'Check the submitted fields.', result.error.issues.map(x => ({ path: x.path, message: x.message })));
  return result.data;
}

/** Mounts `/v1/schedule` and the every-week exercise move commands under `/v1/plans/item-moves`. */
export function mountScheduleRoutes<E extends Env>(app: Hono<E>, bindings: ScheduleRouteBindings<E>): void {
  const { domain, writer } = bindings, db = domain.db;
  const service = createScheduleService(domain, bindings.clock ? { clock: bindings.clock } : {});
  const moves = createPlanItemMoves(domain, writer, { afterPlanWriteWithinWrite: bindings.afterPlanWriteWithinWrite });
  const actor = (c: Context<E>) => { const context = Object.freeze({ ...bindings.context(c) }); writer.lifecycle.assertActive(context); return context; };
  const receipt = (c: Context<E>, operation: string, intent: unknown, effect: (context: AccountContext) => CommandResult, required = true) => {
    const context = actor(c), key = c.req.header('idempotency-key');
    const result = writer.lifecycle.withActiveWrite(context, () => key || required
      ? command(db, context.accountId, operation, key, intent, () => {}, () => effect(context))
      : db.transaction(() => effect(context)).immediate());
    writer.lifecycle.assertActive(context);
    return c.json(result.body as Record<string, unknown>, result.status);
  };

  app.get('/v1/schedule', c => {
    const context = actor(c), query = valid(scheduleQuery, c.req.query());
    const view = service.read(context.accountId, query);
    writer.lifecycle.assertActive(context);
    return c.json(view);
  });
  app.put('/v1/schedule/template', async c => {
    const input = await parse(c, templatePut);
    return receipt(c, 'schedule.template.put', input, context => ({ status: 200, body: service.putTemplate(context.accountId, input) }), false);
  });
  app.post('/v1/schedule/changes', async c => {
    const input = await parse(c, changeCreate);
    return receipt(c, 'schedule.change.create', input, context => ({ status: 201, body: service.addChange(context.accountId, input) }));
  });
  app.delete('/v1/schedule/changes/:changeId', c => {
    const changeId = c.req.param('changeId'), query = valid(changeDeleteQuery, c.req.query());
    if (!/^[0-9a-f-]{36}$/.test(changeId)) throw new DomainError(404, 'schedule_change_not_found');
    return receipt(c, `schedule.change.delete:${changeId}`, query,
      context => ({ status: 200, body: service.removeChange(context.accountId, changeId, query.expectedRevision) }), false);
  });
  app.post('/v1/plans/item-moves', async c => {
    const input = await parse(c, itemMove), context = actor(c);
    const result = writer.lifecycle.withActiveWrite(context, () => moves.move(context, c.req.header('idempotency-key'), input));
    writer.lifecycle.assertActive(context);
    return c.json(result.body as Record<string, unknown>, result.status);
  });
  app.post('/v1/plans/item-moves/:moveId/undo', async c => {
    const moveId = c.req.param('moveId');
    if (!keyPattern.test(moveId)) throw new DomainError(404, 'item_move_not_found');
    const input = await parse(c, itemMoveUndo), context = actor(c);
    const result = writer.lifecycle.withActiveWrite(context, () => moves.undo(context, moveId, input));
    writer.lifecycle.assertActive(context);
    return c.json(result.body as Record<string, unknown>, result.status);
  });
}
