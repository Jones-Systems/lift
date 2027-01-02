import type { Env, Hono } from 'hono';
import type { WebRootConfiguration } from './configuration.js';

const policy = "default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

function matchesIfNoneMatch(raw: string | undefined, etag: string): boolean {
  if (!raw || raw.length > 8192) return false;
  if (/^[ \t]*\*[ \t]*$/.test(raw)) return true;

  // RFC 9110 opaque tags can contain commas. Consume a whole tag before its separator.
  const tag = /(?:W\/)?("[\x21\x23-\x7e\x80-\xff]*")[ \t]*(?:,|$)/y;
  let matched = false;
  for (let i = 0; i < raw.length;) {
    if (raw[i] === ' ' || raw[i] === '\t' || raw[i] === ',') { i++; continue; }
    tag.lastIndex = i;
    const item = tag.exec(raw);
    if (!item) return false;
    if (item[1] === etag) matched = true;
    i = tag.lastIndex;
  }
  return matched;
}

export function mountLiveWebHost<E extends Env>(app: Hono<E>, config: WebRootConfiguration | undefined) {
  if (!config) return;
  // Hono dispatches HEAD through GET and removes the response body.
  app.get('*', (c, next) => {
    const path = new URL(c.req.url).pathname;
    const asset = config.lookup(path);
    if (!asset) return next();
    const microphone = !config.freeRelease && /^\/(app|coach|studio)(\/|$)/.test(path) ? 'self' : '';
    const headers = {
      'Content-Security-Policy': policy,
      'Permissions-Policy': `camera=(), microphone=(${microphone}), geolocation=()`,
      'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
      'Cache-Control': asset.immutable ? 'public, max-age=31536000, immutable'
        : asset.etag ? 'public, no-cache' : 'no-store',
      ...(asset.etag ? { ETag: asset.etag } : {}),
    };
    // CORS accesses c.res before dispatch, so Hono copies its headers onto the returned response.
    c.header('Cache-Control', headers['Cache-Control']);
    if (asset.etag && matchesIfNoneMatch(c.req.header('If-None-Match'), asset.etag)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(asset.body, { headers: {
      ...headers, 'Content-Type': asset.body.type, 'Content-Length': String(asset.body.size),
    } });
  });
}
