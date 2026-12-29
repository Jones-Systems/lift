import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, realpathSync } from 'node:fs';
import { extname, isAbsolute, join, resolve } from 'node:path';
import { z } from 'zod';
import { strictJson } from '../runtime-modules/configuration.js';

const manifest = z.object({
  version: z.literal(1), freeRelease: z.literal(true).optional(), files: z.array(z.string()).min(1),
  routes: z.record(z.string(), z.string()),
}).strict();
const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json',
}));
const assetPath = /^(?:[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/;
const pagePath = /^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]*$/;
const reserved = /^\/(?:api|v1|health)(?:\/|$)/;
const revalidatable = new Set(['.js', '.mjs', '.css', '.svg', '.ttf', '.woff2', '.woff']);
type Asset = { body: Blob; immutable: boolean; etag?: string };
export type WebRootConfiguration = { freeRelease?: true; lookup: (path: string) => Asset | undefined };

function invalid(): never { throw new Error('invalid_live_web_root'); }

// Snapshot admitted files once. Requests never resolve a path or follow a replaced symlink.
export function parseWebRootConfiguration(raw: unknown): WebRootConfiguration | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'string' || !isAbsolute(raw) || resolve(raw) !== raw || realpathSync(raw) !== raw ||
      !lstatSync(raw).isDirectory()) invalid();
  const read = (name: string) => {
    const path = join(raw, name);
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.nlink !== 1 || realpathSync(path) !== path) invalid();
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const opened = fstatSync(fd);
      if (opened.dev !== stat.dev || opened.ino !== stat.ino || !opened.isFile() || opened.nlink !== 1) invalid();
      return readFileSync(fd);
    } finally { closeSync(fd); }
  };
  const data = manifest.parse(strictJson(read('live-manifest.json').toString('utf8'), 1024 * 1024));
  const files = new Map<string, Asset>(), routes = new Map<string, Asset>(), prefixes = new Map<string, Asset>();
  for (const name of data.files) {
    const ext = extname(name), type = types.get(ext);
    if (!type || !assetPath.test(name) || name.includes('..') || files.has('/' + name) || reserved.test('/' + name)
      || /(?:^|[/.])(?:src|source|backups?|bak|sqlite3?|db|map|ts|tsx)(?:[/.]|$)/i.test(name)) invalid();
    const bytes = read(name);
    const cacheable = revalidatable.has(ext);
    const immutable = cacheable && /[.-][a-f0-9]{8,64}\.[^.]+$/i.test(name);
    const asset: Asset = { body: new Blob([bytes], { type }), immutable };
    if (cacheable) {
      asset.etag = '"' + createHash('sha256').update(bytes).digest('base64url') + '"';
    }
    files.set('/' + name, asset);
  }
  for (const [route, target] of Object.entries(data.routes)) {
    const asset = files.get('/' + target);
    const wildcard = route.endsWith('/*'), path = wildcard ? route.slice(0, -1) : route;
    if (!asset || !target.endsWith('.html') || !pagePath.test(path) || reserved.test(path) ||
        (wildcard && path === '/')) invalid();
    (wildcard ? prefixes : routes).set(path, asset);
  }
  const ordered = [...prefixes].sort(([a], [b]) => b.length - a.length);
  return { ...(data.freeRelease ? { freeRelease: true as const } : {}), lookup(path) {
    if (reserved.test(path)) return;
    return files.get(path) ?? routes.get(path) ??
      (pagePath.test(path) ? ordered.find(([prefix]) => path.startsWith(prefix))?.[1] : undefined);
  } };
}
