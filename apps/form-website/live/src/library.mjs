import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, readdir, realpath } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { check, fields, text, date, list, metadata, segment, validateArticle } from '../browser/library/schema.mjs';
import { citations } from '../browser/library/reader.mjs';
import { sanitizeBody, sanitizeFigure } from './library-markup.mjs';

const blocked = /^(?:src|source|backups?|bak|sqlite3?|db|map|ts|tsx)$/;
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return '{' + Object.entries(value).sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => JSON.stringify(k) + ':' + canonical(v)).join(',') + '}';
  }
  return JSON.stringify(value);
}

// JSON.parse validates the grammar but collapses duplicate object members.
function parse(input) {
  const value = JSON.parse(input);
  const stack = [];
  for (const [token] of input.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}[\]]/g)) {
    if (token === '{' || token === '[') {
      check(stack.length < 64);
      stack.push(new Set());
    } else if (token === '}' || token === ']') stack.pop();
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1));
      check(!stack.at(-1).has(key));
      stack.at(-1).add(key);
    }
  }
  return value;
}

async function directory(path) {
  check((await lstat(path)).isDirectory() && await realpath(path) === path);
  return (await readdir(path)).sort();
}

// Keep article.json byte-for-byte usable as <slug>.json by the API. Only the
// build index carries presentation fields that do not exist in the v1 feed.
function validateEntry(entry) {
  check(fields(entry, ['slug', 'title', 'summary', 'area', 'form', 'minutes', 'updated', 'contentHash',
    'answer', 'clinicianReview', 'sourceYears', 'blocks']) && metadata(entry) && !blocked.test(entry.slug) &&
    text(entry.form, 80) && Number.isInteger(entry.minutes) && entry.minutes > 0 && entry.minutes <= 999 && date(entry.updated));
  if (entry.answer !== undefined) check(list(entry.answer, 3, p => text(p, 2400)));
  if (entry.clinicianReview != null) check(date(entry.clinicianReview));
  if (entry.sourceYears !== undefined)
    check(list(entry.sourceYears, 32, year => Number.isInteger(year) && year >= 1000 && year <= 9999));
  if (entry.blocks !== undefined) check(list(entry.blocks, 24, block =>
    (fields(block, ['type', 'fallback']) && block.type === 'interactive' && text(block.fallback, 2400)) ||
    (fields(block, ['type', 'finding', 'study', 'who', 'limits']) && block.type === 'findings' &&
      [block.finding, block.study, block.who, block.limits].every(v => text(v, 800)))));
}

export async function loadLibrary(root) {
  if (root === undefined) return [];
  check(root === resolve(root));
  let total = 0;
  async function read(path) {
    const stat = await lstat(path);
    check(stat.isFile() && stat.nlink === 1 && stat.size <= 512 * 1024 && await realpath(path) === path);
    total += stat.size;
    check(total <= 32 * 1024 * 1024);
    const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const current = await handle.stat();
      check(current.ino === stat.ino && current.dev === stat.dev && current.size === stat.size && current.nlink === 1);
      return new TextDecoder('utf-8', { fatal: true }).decode(await handle.readFile());
    } finally { await handle.close(); }
  }
  const names = await directory(root);
  check(names.includes('index.json') && names.length <= 1001);
  const index = parse(await read(join(root, 'index.json')));
  check(fields(index, ['schemaVersion', 'articles']) && index.schemaVersion === 1 &&
    Array.isArray(index.articles) && index.articles.length === names.length - 1);
  const slugs = new Set();
  for (const entry of index.articles) {
    validateEntry(entry);
    check(!slugs.has(entry.slug) && names.includes(entry.slug));
    slugs.add(entry.slug);
  }
  const articles = [];
  for (const entry of index.articles) {
    const folder = join(root, entry.slug);
    const files = await directory(folder);
    check(files.includes('article.json') && files.every(f => ['article.json', 'body.html', 'figures'].includes(f)));
    const article = validateArticle(parse(await read(join(folder, 'article.json'))));
    const { contentHash, ...content } = article;
    check(['slug', 'area', 'title', 'summary', 'contentHash'].every(key => article[key] === entry[key]));
    check(createHash('sha256').update(canonical(content)).digest('hex') === contentHash);
    if (entry.sourceYears) check(entry.sourceYears.length === article.sources.length);
    const body = files.includes('body.html') ? sanitizeBody(await read(join(folder, 'body.html')), slugs,
      value => citations(value, article.sources.length)) : '';
    const figures = [];
    if (files.includes('figures')) {
      const names = await directory(join(folder, 'figures'));
      check(names.length <= 24);
      for (const name of names) {
        const stem = name.slice(0, -4);
        check(name.endsWith('.svg') && segment(stem) && !blocked.test(stem));
        figures.push({ file: `library/${entry.slug}/figures/${name}`,
          ...sanitizeFigure(await read(join(folder, 'figures', name))) });
      }
    }
    articles.push({ ...article, ...entry, kinds: [...new Set(article.sources.map(s => s.kind))], body, figures });
  }
  return articles;
}
