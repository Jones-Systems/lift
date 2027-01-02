import { randomUUID } from 'node:crypto';
import type { Context, Env, Hono } from 'hono';
import { z } from 'zod';
import { DomainError } from '../errors.js';
import type { AccountContext } from '../lifecycle/types.js';
import { resourceId } from '../schemas.js';
import { createCoachChanges, type CoachBindings } from './changes.js';
import { readCoachContext } from './context.js';
import { coachEditRequest, coachHistoryQuery, coachTurn, coachTurnRequest, coachUndoRequest, type CoachTurnRequest } from './contracts.js';
import { openQuestion, type CoachCompletionPort } from './providers.js';
import { propose } from './proposals.js';
import { followUp } from './follow-up.js';
import { personWarning } from './person-warning.js';
import { answerQuestion, sorenessGuidance } from './rules.js';
import { history, saveTurn } from './storage.js';

export type CoachRouteBindings<E extends Env> = CoachBindings & Readonly<{
  context: (c: Context<E>) => AccountContext; completion?: CoachCompletionPort;
}>;

function valid<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new DomainError(422, 'invalid_request', 'Check the submitted fields.',
    result.error.issues.map(issue => ({ path: issue.path, message: issue.message })));
  return result.data;
}

async function body<T>(c: Context, schema: z.ZodType<T>) {
  if (c.req.header('content-type')?.split(';')[0]?.trim() !== 'application/json') throw new DomainError(415, 'json_required');
  let value: unknown;
  try { value = await c.req.json(); } catch { throw new DomainError(400, 'invalid_json'); }
  return valid(schema, value);
}

export function mountCoachRoutes<E extends Env>(app: Hono<E>, bindings: CoachRouteBindings<E>): void {
  const { domain, writer, clock = Date.now } = bindings, db = domain.db;
  const changes = createCoachChanges(bindings);
  const actor = (c: Context<E>) => {
    const context = Object.freeze({ ...bindings.context(c) });
    writer.lifecycle.assertActive(context);
    return context;
  };

  async function respond(accountId: string, input: CoachTurnRequest, now: number) {
    const hold = personWarning(input.message);
    if (hold) return { engine: 'rules', reply: hold.reply, safetyHold: true, proposal: null };
    const guidance = sorenessGuidance(input.message);
    if (guidance) return { engine: 'rules', reply: guidance, safetyHold: false, proposal: null };
    const context = readCoachContext(domain, accountId, input, now, bindings.listExercises);
    const question = followUp(input, context);
    if (question) return { ...question, engine: 'rules', safetyHold: false, proposal: null };
    const suggestion = propose(input, context);
    if (typeof suggestion === 'object' && suggestion) {
      const reply = `${suggestion.summary} Review this before applying it to ${suggestion.planName}. Finish any workout on this plan before applying changes.`;
      return { engine: 'rules', reply, safetyHold: false, proposal: suggestion };
    }
    const reply = suggestion ?? answerQuestion(input.message, context);
    const answer = reply ? { engine: 'rules', reply } : await openQuestion(input.message, context, bindings.completion);
    return { ...answer, safetyHold: false, proposal: null };
  }

  app.post('/v1/coach/turn', async c => {
    const input = await body(c, coachTurnRequest), context = actor(c), now = clock();
    const answer = await respond(context.accountId, input, now);
    const turn = coachTurn.parse({ ...answer, turnId: randomUUID(), createdAt: new Date(now).toISOString(),
      message: input.message, inputMode: input.inputMode });
    writer.lifecycle.withActiveWrite(context, () => saveTurn(db, context.accountId, turn));
    writer.lifecycle.assertActive(context);
    return c.json(turn);
  });
  app.get('/v1/coach/history', c => {
    const context = actor(c), query = valid(coachHistoryQuery, c.req.query());
    const result = db.transaction(() => history(db, context.accountId, query.limit, query.before)).deferred();
    writer.lifecycle.assertActive(context);
    return c.json(result);
  });
  app.post('/v1/plans/:planId/edits', async c => {
    const input = await body(c, coachEditRequest), context = actor(c);
    const result = changes.apply(context, valid(resourceId, c.req.param('planId')), c.req.header('idempotency-key'), input);
    writer.lifecycle.assertActive(context);
    return c.json(result);
  });
  app.post('/v1/plans/:planId/edits/:changeId/undo', async c => {
    const input = await body(c, coachUndoRequest), context = actor(c);
    const result = changes.undo(context, valid(resourceId, c.req.param('planId')), c.req.header('idempotency-key'),
      valid(z.uuid(), c.req.param('changeId')), input.expectedRevision);
    writer.lifecycle.assertActive(context);
    return c.json(result);
  });
}
