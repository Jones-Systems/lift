import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { AccountContext } from '../lifecycle/types.js';
import { DomainError } from '../errors.js';
import type { MovementAssessments } from './assessments.js';
import { movementAssessmentLimits } from './schemas.js';

export const movementAssessmentsPath = '/v1/movement-assessments';
/** Root middleware that supplies the verified account for these routes also keys off this path. */
export const isMovementAssessmentPath = (path: string) => path === movementAssessmentsPath || path.startsWith(`${movementAssessmentsPath}/`);

// Derived Movement Assessments. JSON only and small: a clip-sized or multipart body is refused before parsing.
export function createMovementAssessmentRoutes(deps: { context(c: Context): AccountContext; service?: MovementAssessments }) {
  const routes = new Hono();
  const binding = (c: Context) => {
    const actor = deps.context(c);
    if (!deps.service) throw new DomainError(501, 'movement_assessment_persistence_unavailable');
    return { actor, service: deps.service };
  };
  routes.use('*', async (c, next) => { binding(c); await next(); });
  routes.use('*', bodyLimit({ maxSize: movementAssessmentLimits.bodyBytes,
    onError: c => c.json({ error: { code: 'movement_assessment_media_forbidden' } }, 413) }));
  const json = async (c: Context): Promise<unknown> => {
    if (c.req.header('content-type')?.split(';')[0]?.trim() !== 'application/json') throw new DomainError(415, 'json_required');
    try { return await c.req.json(); } catch { throw new DomainError(422, 'movement_assessment_invalid_input'); }
  };
  // Repeated parameters are refused rather than silently collapsed.
  const params = (c: Context): Record<string, string> => {
    const search = new URL(c.req.url).searchParams;
    if ([...search.keys()].some(name => search.getAll(name).length !== 1)) throw new DomainError(422, 'movement_assessment_invalid_input');
    return Object.fromEntries(search);
  };
  const reviewQuery = (c: Context, list = false) => {
    const { include, ...filters } = params(c);
    if ((include !== undefined && include !== 'review' && include !== 'unscored') || (!list && Object.keys(filters).length)) {
      throw new DomainError(422, 'movement_assessment_invalid_input');
    }
    return { filters, detailed: include === 'review', unscored: include === 'unscored' };
  };
  routes.get('/', c => {
    const { actor, service } = binding(c);
    const { filters, detailed, unscored } = reviewQuery(c, true);
    return c.json(unscored ? service.listHistory(actor, filters) : service.list(actor, filters, detailed));
  });
  // Registered before the identifier route so "capabilities" is never read as an assessment id.
  routes.get('/capabilities', c => {
    const { actor, service } = binding(c);
    const filters = params(c);
    if (filters.include !== 'unscored') return c.json(service.capabilities(actor, filters));
    delete filters.include;
    return c.json(service.history(actor, filters));
  });
  // Read the upload first: the account must still be active at the moment of the save, not when the upload began.
  routes.post('/', async c => {
    const { detailed, unscored } = reviewQuery(c);
    const input = await json(c);
    const { actor, service } = binding(c);
    const key = c.req.header('idempotency-key');
    return c.json(unscored ? service.saveUnscored(actor, input, key) : service.save(actor, input, key, detailed), 201);
  });
  routes.get('/:id', c => {
    const { actor, service } = binding(c);
    const { detailed, unscored } = reviewQuery(c);
    const id = c.req.param('id');
    return c.json(unscored ? service.getHistoryRecord(actor, id) : service.get(actor, id, detailed));
  });
  routes.delete('/:id', c => {
    const { actor, service } = binding(c);
    const { detailed, unscored } = reviewQuery(c);
    if (detailed) throw new DomainError(422, 'movement_assessment_invalid_input');
    return c.json(service.delete(actor, c.req.param('id'), c.req.header('idempotency-key'), unscored));
  });
  return routes;
}
