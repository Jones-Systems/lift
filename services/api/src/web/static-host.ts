import type { Env, Hono } from 'hono';
import type { WebRootConfiguration } from './configuration.js';

const policy = "default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

export function mountLiveWebHost<E extends Env>(app: Hono<E>, config: WebRootConfiguration | undefined) {
  if (!config) return;
  // Hono dispatches HEAD through GET and removes the response body.
  app.get('*', (c, next) => {
    const path = new URL(c.req.url).pathname;
    const asset = config.lookup(path);
    if (!asset) return next();
    const microphone = /^\/(app|coach|studio)(\/|$)/.test(path) ? 'self' : '';
    return new Response(asset.body, { headers: {
      'Content-Security-Policy': policy,
      'Permissions-Policy': `camera=(), microphone=(${microphone}), geolocation=()`,
      'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      'Content-Type': asset.body.type, 'Content-Length': String(asset.body.size),
      'Cache-Control': asset.immutable ? 'public, max-age=31536000, immutable' : 'no-store',
    } });
  });
}
