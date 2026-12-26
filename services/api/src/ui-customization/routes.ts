import type { Context, Env, Hono } from 'hono';
import type { Domain } from '../domain.js';
import { DomainError } from '../errors.js';
import type { CanonicalAccountWriter } from '../integration/account-modules/canonical-writer.js';
import type { AccountContext } from '../lifecycle/types.js';
import { createUiCustomizationService } from './service.js';

export type UiCustomizationRouteBindings<E extends Env> = Readonly<{
  domain: Domain;
  writer: CanonicalAccountWriter;
  context: (c: Context<E>) => AccountContext;
  clock?: () => number;
}>;

export function mountUiCustomizationRoutes<E extends Env>(app: Hono<E>, deps: UiCustomizationRouteBindings<E>): void {
  const path = '/v1/me/ui-customization';
  const service = createUiCustomizationService(deps.domain, deps.writer, deps.clock);
  const version = (c: Context<E>) => {
    const values = new URL(c.req.url).searchParams.getAll('version');
    if (!values.length || (values.length === 1 && values[0] === '1')) return service;
    if (values.length === 1 && values[0] === '2') return service.v2;
    throw new DomainError(422, 'unsupported_version');
  };
  const context = (c: Context<E>) => {
    const actor = Object.freeze({ ...deps.context(c) });
    deps.writer.lifecycle.assertActive(actor);
    return actor;
  };
  app.get(path, c => {
    const actor = context(c);
    const view = version(c).get(actor.accountId);
    deps.writer.lifecycle.assertActive(actor);
    return c.json(view);
  });

  const write = (method: 'put' | 'patch' | 'reset') => async (c: Context<E>) => {
    const actor = context(c);
    const mutate = version(c)[method];
    if (c.req.header('content-type')?.split(';')[0]?.trim() !== 'application/json') throw new DomainError(415, 'json_required');
    let input: unknown;
    try { input = await c.req.json(); } catch { throw new DomainError(400, 'invalid_json'); }
    return c.json(mutate(actor.accountId, actor, c.req.header('idempotency-key'), input));
  };
  app.put(path, write('put'));
  app.patch(path, write('patch'));
  app.post(path + '/reset', write('reset'));
}
