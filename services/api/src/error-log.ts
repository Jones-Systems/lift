import { randomUUID } from 'node:crypto';
import type { Context, MiddlewareHandler } from 'hono';
import { matchedRoutes } from 'hono/route';
import { z } from 'zod';
import { DomainError } from './errors.js';

const windowMs = 60_000, perFailure = 5, perWindow = 60;

/** The route as registered, such as /v1/plans/:planId. The requested address can hold IDs. */
function routePattern(c: Context): string {
  const paths = matchedRoutes(c).map(route => route.path);
  return paths.find(path => !path.endsWith('*')) ?? paths.at(-1) ?? 'unmatched';
}

/** A code or class name only: messages can repeat submitted values. */
function errorName(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown';
  const code = (error as { code?: unknown }).code, name = error.constructor.name;
  if (typeof code === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(code)) return code;
  return /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name) ? name : 'Error';
}

/** Writes one line per request that failed unexpectedly, up to a limit per minute. */
export function createErrorLog({ write = line => console.error(line), now = Date.now }: {
  write?: (line: string) => void; now?: () => number;
} = {}) {
  let windowStart = now(), written = 0, skipped = 0;
  const failures = new Map<string, number>(), references = new WeakMap<Context, string | undefined>();
  /** Returns the logged reference, or undefined when the limit kept this failure out of the log. */
  function report(c: Context, error: unknown): string | undefined {
    if (references.has(c)) return references.get(c);
    const time = now();
    if (time - windowStart >= windowMs || time < windowStart) { windowStart = time; written = 0; failures.clear(); }
    const failure = { method: c.req.method, route: routePattern(c), error: errorName(error) };
    const key = JSON.stringify(failure), count = failures.get(key) ?? 0;
    let reference: string | undefined;
    if (count < perFailure && written < perWindow) {
      reference = randomUUID();
      failures.set(key, count + 1); written++;
      write(`Form unexpected error ${JSON.stringify({ time: new Date(time).toISOString(), reference, ...failure, ...(skipped ? { skippedBefore: skipped } : {}) })}`);
      skipped = 0;
    } else skipped++;
    references.set(c, reference);
    return reference;
  }
  /** Mount first. It also sees failures that a feature's own error handler turned into a plain 503. */
  const observe: MiddlewareHandler = async (c, next) => {
    await next();
    if (c.error ? !(c.error instanceof DomainError || c.error instanceof z.ZodError) : c.res.status === 500) report(c, c.error);
  };
  return { report, observe };
}
