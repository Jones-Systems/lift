import type { Context, Env, Hono } from 'hono';
import type { z } from 'zod';
import type { Domain } from '../domain.js';
import { DomainError, notFound } from '../errors.js';
import type { CanonicalAccountWriter } from '../integration/account-modules/canonical-writer.js';
import type { AccountContext } from '../lifecycle/types.js';
import { resourceId, revisionCommand } from '../schemas.js';
import type { CommandResult } from '../storage.js';
import { CUSTOM_EXERCISE_REF_ID, customExerciseCreate, customExercisePatch } from './schemas.js';
import { changeCustomExercise, createCustomExercise, listCustomExercises, readCustomExercise } from './service.js';

export type CustomExerciseRouteBindings<E extends Env> = Readonly<{
  domain: Domain;
  writer: CanonicalAccountWriter;
  context: (c: Context<E>) => AccountContext;
}>;

async function parse<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  if (c.req.header('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw new DomainError(415, 'json_required');
  let raw: unknown;
  try { raw = await c.req.json(); } catch { throw new DomainError(400, 'invalid_json'); }
  const result = schema.safeParse(raw);
  if (!result.success) throw new DomainError(422, 'invalid_request', 'Check the submitted fields.',
    result.error.issues.map(({ path, message }) => ({ path, message })));
  return result.data;
}

/** Mount after account authentication and before the trends router. */
export function mountCustomExerciseRoutes<E extends Env>(app: Hono<E>, bindings: CustomExerciseRouteBindings<E>) {
  const { domain, writer } = bindings, db = domain.db;
  const base = '/v1/me/custom-exercises';
  function actor(c: Context<E>) {
    const context = Object.freeze({ ...bindings.context(c) });
    writer.lifecycle.assertActive(context);
    c.header('Cache-Control', 'no-store');
    return context;
  }
  function write(c: Context<E>, effect: (accountId: string, key: string | undefined) => CommandResult) {
    const context = actor(c);
    const result = writer.lifecycle.withActiveWrite(context, () => effect(context.accountId, c.req.header('idempotency-key')));
    writer.lifecycle.assertActive(context);
    return c.json(result.body as Record<string, unknown>, result.status);
  }

  // Trends normally falls back to the most logged movement for unknown selectors.
  app.use('/v1/stats/trends', (c, next) => {
    const id = c.req.query('exercise');
    if (id === CUSTOM_EXERCISE_REF_ID) notFound();
    if (id?.startsWith('cx_')) readCustomExercise(db, actor(c).accountId, id);
    return next();
  });
  app.get(base, c => {
    const context = actor(c), sessionId = c.req.query('sessionId');
    if (sessionId !== undefined && !resourceId.safeParse(sessionId).success) throw new DomainError(422, 'invalid_request');
    const items = sessionId === undefined ? listCustomExercises(db, context.accountId)
      : domain.sessionCustomExercises(context.accountId, sessionId);
    writer.lifecycle.assertActive(context);
    return c.json({ items });
  });
  app.get(`${base}/:exerciseId`, c => {
    const context = actor(c), exercise = readCustomExercise(db, context.accountId, c.req.param('exerciseId'));
    writer.lifecycle.assertActive(context);
    return c.json(exercise);
  });
  app.post(base, async c => {
    const fields = await parse(c, customExerciseCreate);
    return write(c, (accountId, key) => createCustomExercise(db, accountId, key, fields));
  });
  app.patch(`${base}/:exerciseId`, async c => {
    const input = await parse(c, customExercisePatch);
    return write(c, (accountId, key) => changeCustomExercise(db, accountId, c.req.param('exerciseId'), key, { operation: 'patch', input }));
  });
  app.post(`${base}/:exerciseId/retire`, async c => {
    const input = await parse(c, revisionCommand);
    return write(c, (accountId, key) => changeCustomExercise(db, accountId, c.req.param('exerciseId'), key, { operation: 'retire', input }));
  });
}
