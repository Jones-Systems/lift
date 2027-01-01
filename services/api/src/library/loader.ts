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

// The website build and this API read one published folder. Keep these rules the same as
// apps/form-website/live/src/library.mjs, so a folder that one accepts never stops the other.
const buildOnly = /^(?:src|source|backups?|bak|sqlite3?|db|map|ts|tsx)$/;
const entry = z.object({
  slug: slug.refine(value => !buildOnly.test(value)), area: segment, title: text(180), summary: text(600),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  form: text(80), minutes: z.number().int().min(1).max(999), updated: z.iso.date(),
  answer: z.array(text(2400)).min(1).max(3).optional(), clinicianReview: z.iso.date().nullish(),
  sourceYears: z.array(z.number().int().min(1000).max(9999)).min(1).max(32).optional(),
  blocks: z.array(z.discriminatedUnion('type', [
    z.object({ type: z.literal('interactive'), fallback: text(2400) }).strict(),
    z.object({ type: z.literal('findings'), finding: text(800), study: text(800), who: text(800), limits: text(800) }).strict(),
  ])).min(1).max(24).optional(),
}).strict();
const published = z.object({ schemaVersion: z.literal(1), articles: z.array(entry).max(1000) }).strict();
const fileLimit = 512 * 1024;
function invalid(): never { throw new Error('invalid_published_library'); }

function directory(path: string) {
  if (!lstatSync(path).isDirectory() || realpathSync(path) !== path) invalid();
  return readdirSync(path).sort();
}

/** Take one bounded snapshot at startup, in the published order. Request paths never select files. */
export function loadLibrary(root?: string): readonly Article[] {
  if (root === undefined) return [];
  if (!isAbsolute(root) || resolve(root) !== root) invalid();
  let total = 0;
  function inspect(path: string) {
    const stat = lstatSync(path);
    total += stat.size;
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > fileLimit || total > 32 * 1024 * 1024 ||
        realpathSync(path) !== path) invalid();
    return stat;
  }
  function read<T>(path: string, schema: z.ZodType<T>): T {
    const stat = inspect(path);
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const opened = fstatSync(fd);
      if (opened.dev !== stat.dev || opened.ino !== stat.ino || opened.size !== stat.size ||
          !opened.isFile() || opened.nlink !== 1) invalid();
      const json = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(fd));
      const parsed = schema.safeParse(strictJson(json, fileLimit));
      return parsed.success ? parsed.data : invalid();
    } finally { closeSync(fd); }
  }
  const names = directory(root);
  if (!names.includes('index.json')) invalid();
  const { articles: entries } = read(join(root, 'index.json'), published);
  // Every folder is listed once and nothing else is here.
  const slugs = new Set(entries.map(item => item.slug));
  if (slugs.size !== entries.length || names.length !== entries.length + 1 || !entries.every(item => names.includes(item.slug))) invalid();
  return entries.map(listed => {
    const folder = join(root, listed.slug), files = directory(folder);
    if (!files.every(name => ['article.json', 'body.html', 'figures'].includes(name))) invalid();
    const detail = read(join(folder, 'article.json'), article);
    const { contentHash, ...content } = detail;
    if ((['slug', 'area', 'title', 'summary', 'contentHash'] as const).some(key => detail[key] !== listed[key]) ||
        hash(canonical(content)) !== contentHash ||
        (listed.sourceYears && listed.sourceYears.length !== detail.sources.length)) invalid();
    // Only the website shows these, and its build checks what they contain.
    if (files.includes('body.html')) inspect(join(folder, 'body.html'));
    if (files.includes('figures')) {
      const figures = directory(join(folder, 'figures'));
      if (figures.length > 24) invalid();
      for (const name of figures) {
        const stem = name.slice(0, -4);
        if (!name.endsWith('.svg') || !segment.safeParse(stem).success || buildOnly.test(stem)) invalid();
        inspect(join(folder, 'figures', name));
      }
    }
    return detail;
  });
}
