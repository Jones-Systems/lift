import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { z } from 'zod';
import { canonical, hash } from '../canonical.js';
import { strictJson } from '../runtime-modules/configuration.js';

const reserved = new Set(['api', 'v1', 'health', 'library', 'articles', 'index', 'manifest', 'admin', 'assets', 'search',
  'new', 'edit', 'settings', 'auth', 'login', 'logout', 'account', 'me', 'constructor', 'prototype']);
const segment = z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const slug = segment.refine(value => !reserved.has(value));
export const sourceKind = z.enum(['guideline', 'review_of_trials', 'trial', 'observational_study', 'other']);
export const filters = z.object({
  area: segment.optional(), kind: sourceKind.optional(), q: z.string().trim().max(200).optional(),
}).strict();
const text = (max: number) => z.string().max(max).regex(/\S/);
const article = z.object({
  schemaVersion: z.literal(1), slug, area: segment, title: text(180), summary: text(600),
  sections: z.array(z.object({
    heading: text(160), paragraphs: z.array(text(2400)).min(1).max(12),
    checklist: z.array(text(400)).min(1).max(12).optional(),
  }).strict()).min(1).max(24),
  sources: z.array(z.object({
    kind: sourceKind, title: text(240), url: z.string().max(2048).refine(value => value.trim() === value && URL.canParse(value)).pipe(z.url({ protocol: /^https$/ })).refine(value => {
      const url = new URL(value);
      return !url.username && !url.password;
    }),
    publisher: text(160).optional(), accessed: z.iso.date().optional(), supports: text(800).optional(),
  }).strict()).min(1).max(32),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
}).strict();

export type Article = z.infer<typeof article>;
const fileLimit = 512 * 1024;
function invalid(): never { throw new Error('invalid_published_library'); }

/** Take one bounded snapshot at startup. Request paths never select files. */
export function loadLibrary(root?: string): readonly Article[] {
  if (root === undefined) return [];
  if (!isAbsolute(root) || resolve(root) !== root || realpathSync(root) !== root || !lstatSync(root).isDirectory()) invalid();
  const files = readdirSync(root).sort();
  if (files.length > 1000) invalid();
  let total = 0;
  return files.map(name => {
    if (!name.endsWith('.json') || !slug.safeParse(name.slice(0, -5)).success) invalid();
    const path = join(root, name), stat = lstatSync(path);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > fileLimit || realpathSync(path) !== path) invalid();
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const opened = fstatSync(fd);
      total += opened.size;
      if (opened.dev !== stat.dev || opened.ino !== stat.ino || opened.size !== stat.size ||
          !opened.isFile() || opened.nlink !== 1 || total > 32 * 1024 * 1024) invalid();
      const json = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(fd));
      const parsed = article.safeParse(strictJson(json, fileLimit));
      if (!parsed.success) invalid();
      const { contentHash, ...content } = parsed.data;
      if (name !== content.slug + '.json' || hash(canonical(content)) !== contentHash) invalid();
      return parsed.data;
    } finally { closeSync(fd); }
  });
}
