#!/usr/bin/env node
// Copies the website's approved articles into the app, word for word.
//
// These files are the one source: content/articles/*.json. Whether an
// article may be shown is decided by the website's own rule (approved, and unchanged since its
// review), so the app can never show words the website would hold back.
//
// Usage: node scripts/build-app-articles.mjs [--check]
// --check writes nothing and fails when the app's copy is out of date.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicationStatus, readLocalJson, validateArticle } from '../src/editorial.mjs';

const website = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const places = {
  from: join(website, 'content/articles'),
  to: resolve(website, '../form/src/discover/data/articles.generated.ts'),
};
/** An unhurried reading pace. */
const wordsAMinute = 180;

const wordCount = article => article.sections
  .flatMap(s => [s.heading, ...s.paragraphs, ...(s.checklist ?? [])]).join(' ').split(/\s+/).length;

/** Only the fields a reader sees, and none of the words changed. */
function forReaders(article) {
  const { review, approval } = article.lifecycle;
  return {
    article: {
      slug: article.slug, title: article.title, summary: article.summary, published: approval.date,
      minutes: Math.max(1, Math.round(wordCount(article) / wordsAMinute)),
      sections: article.sections.map(({ heading, paragraphs, checklist }) => ({ heading, paragraphs, ...(checklist && { checklist }) })),
      sources: article.sources.map(({ title, publisher, url }) => ({ title, publisher, url })),
    },
    credit: { author: article.author, reviewed: review.date, review: review.scope },
  };
}

export async function collect(from = places.from) {
  const ready = [], held = [];
  for (const file of (await readdir(from)).filter(name => name.endsWith('.json')).sort()) {
    const article = validateArticle(await readLocalJson(join(from, file)));
    if (file !== `${article.slug}.json`) throw new Error(`${file} holds an article called ${article.slug}`);
    const status = publicationStatus(article);
    if (status.publishable) ready.push(forReaders(article));
    else held.push({ slug: article.slug, reason: status.reason });
  }
  return { ready, held };
}

export function render(ready) {
  const show = value => JSON.stringify(value, null, 2);
  return `// Made by apps/form-website/scripts/build-app-articles.mjs from the website's approved articles. Edit those, then run it again.
import type { Article } from '../contract';

export const articles: Article[] = ${show(ready.map(r => r.article))};

/** Who wrote each article, and what kind of review it had. */
export type Credit = { author: string; reviewed: string; review: 'source-author-editorial' | 'independent-editorial' | 'clinical' };
export const credits: Record<string, Credit> = ${show(Object.fromEntries(ready.map(r => [r.article.slug, r.credit])))};
`;
}

export async function run({ check = false, from = places.from, to = places.to } = {}) {
  const { ready, held } = await collect(from);
  const wanted = render(ready);
  const current = await readFile(to, 'utf8').catch(error => { if (error.code === 'ENOENT') return ''; throw error; });
  if (check && current !== wanted) {
    throw new Error('The app’s articles do not match the website’s. Run: node scripts/build-app-articles.mjs');
  }
  if (!check && current !== wanted) await writeFile(to, wanted);
  return { count: ready.length, held, changed: current !== wanted };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--check')) { console.error('Usage: node scripts/build-app-articles.mjs [--check]'); process.exit(2); }
  run({ check: args.includes('--check') }).then(({ count, held, changed }) => {
    console.log(`${count} approved articles ${changed ? 'written for' : 'already match in'} the app.`);
    for (const { slug, reason } of held) console.log(`Held back: ${slug} (${reason})`);
  }).catch(error => { console.error(error.message); process.exitCode = 1; });
}
