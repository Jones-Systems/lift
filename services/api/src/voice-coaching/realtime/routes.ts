import { Hono, type Context, type Env } from 'hono';
import { z } from 'zod';
import { DomainError } from '../../errors.js';
import type { AccountContext, LifecycleBindings } from '../../lifecycle/types.js';
import { writeLine } from '../../safe-output.js';
import { openLiveJournal } from './journal.js';
import { createLiveProvider, type LiveSettings } from './provider.js';
import type { LiveGrounding } from './screen.js';
import { createLiveSessions, type LiveSessions } from './sessions.js';

export type LiveConfiguration = LiveSettings & Readonly<{
  mode: 'accept' | 'drain';
  /** Check entitlement and consent independently of message quotas. */
  authorized(actor: AccountContext): boolean;
  grounding: LiveGrounding;
}>;

export function openLiveSessions(config: LiveConfiguration, dbPath: string, secret: string, lifecycle: LifecycleBindings) {
  if (!dbPath.trim() || dbPath === ':memory:' || typeof config.grounding !== 'function' || typeof config.authorized !== 'function')
    throw new Error('live_configuration_required');
  const provider = createLiveProvider(config);
  const journal = openLiveJournal(dbPath + '.live', secret);
  try {
    const sessions = createLiveSessions({
      journal, provider, lifecycle, grounding: config.grounding,
      authorize(actor) { if (config.authorized(actor) !== true) throw new DomainError(403, 'live_forbidden'); },
      report: reason => writeLine('Live voice needs reconciliation: ' + reason),
    });
    if (config.mode !== 'accept') sessions.drain();
    return sessions;
  } catch (error) { journal.close(); throw error; }
}

const key = z.uuid();
const request = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('start'), operationId: key, sdp: z.string().max(60_000)
    .regex(/^v=0\r?\n/).regex(/^m=audio /m).regex(/^m=application /m).refine(s => !/^m=(?!audio |application )/m.test(s)) }),
  z.strictObject({ action: z.literal('events'), operationId: key, revision: z.int().min(-1) }),
  z.strictObject({ action: z.literal('resume'), operationId: key, warningId: z.string().min(1).max(256) }),
  z.strictObject({ action: z.literal('stop'), operationId: key }),
]);

export function liveRoutes<E extends Env>(sessions: LiveSessions, context: (c: Context<E>) => AccountContext) {
  const app = new Hono<E>();
  app.post('/session', async c => {
    const actor = context(c);
    if (!actor?.accountId || !actor.authUserId || !actor.sessionId || !Number.isSafeInteger(actor.epoch) || actor.epoch < 0)
      throw new DomainError(401, 'unauthenticated');
    if (c.req.header('content-type')?.split(';')[0]?.trim() !== 'application/json') throw new DomainError(415, 'json_required');
    const body = request.safeParse(await c.req.json().catch(() => null));
    if (!body.success) throw new DomainError(400, 'live_request_invalid');
    const input = body.data;
    c.header('Cache-Control', 'no-store');
    return c.json(input.action === 'start'
      ? await sessions.start(actor, input.operationId, input.sdp, c.req.raw.signal)
      : await sessions.status(actor, input.operationId, input.action, c.req.raw.signal,
        input.action === 'events' ? input.revision : -1, input.action === 'resume' ? input.warningId : ''));
  });
  return app;
}
