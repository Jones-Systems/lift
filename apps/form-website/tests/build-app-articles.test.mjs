import assert from 'node:assert/strict';
import { copyFile, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { collect, places, run } from '../scripts/build-app-articles.mjs';

const names = (await readdir(places.from)).filter(name => name.endsWith('.json')).sort();
const source = await Promise.all(names.map(async name => JSON.parse(await readFile(join(places.from, name), 'utf8'))));

/** The website's articles in a folder of their own, so a test can change one. */
async function copy(t) {
  const folder = await mkdtemp(join(tmpdir(), 'form-articles-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  await Promise.all(names.map(name => copyFile(join(places.from, name), join(folder, name))));
  const change = async (name, edit) => {
    const article = JSON.parse(await readFile(join(folder, name), 'utf8'));
    edit(article);
    await writeFile(join(folder, name), JSON.stringify(article, null, 2));
  };
  return { folder, change, to: join(folder, 'articles.generated.ts') };
}

test('every approved article is in the app, word for word', async () => {
  const { ready } = await collect();
  const approved = source.filter(a => a.lifecycle.state === 'approved');
  assert.ok(approved.length > 0);
  assert.deepEqual(ready.map(r => r.article.slug), approved.map(a => a.slug));
  for (const [i, { article, credit }] of ready.entries()) {
    const from = approved[i];
    assert.equal(article.title, from.title);
    assert.equal(article.summary, from.summary);
    assert.deepEqual(article.sections, from.sections);
    assert.deepEqual(article.sources, from.sources.map(({ title, publisher, url }) => ({ title, publisher, url })));
    assert.equal(credit.author, from.author);
    assert.ok(article.minutes >= 1);
  }
});

test('drafts, reviewed articles and articles changed since their review stay out', async t => {
  const { folder, change } = await copy(t);
  await change(names[0], a => { a.lifecycle = { state: 'draft' }; });
  await change(names[1], a => { a.lifecycle = { state: 'reviewed', review: a.lifecycle.review }; });
  await change(names[2], a => { a.sections[0].paragraphs[0] += ' One more thing.'; });
  const { ready, held } = await collect(folder);
  assert.deepEqual(held.map(h => h.reason), ['draft', 'reviewed', 'changed since review']);
  assert.deepEqual(ready.map(r => r.article.slug), source.slice(3).map(a => a.slug));
});

test('the check passes when the copy matches and fails when either side moves', async t => {
  const { folder, change, to } = await copy(t);
  await assert.rejects(run({ check: true, from: folder, to }), /do not match/);
  assert.equal((await run({ from: folder, to })).changed, true);
  assert.equal((await run({ check: true, from: folder, to })).changed, false);
  await writeFile(to, (await readFile(to, 'utf8')).replace('150 minutes', '15 minutes'));
  await assert.rejects(run({ check: true, from: folder, to }), /do not match/);
  await run({ from: folder, to });
  await change(names[0], a => { a.lifecycle = { state: 'draft' }; });
  await assert.rejects(run({ check: true, from: folder, to }), /do not match/);
});

test('the copy in the app is up to date', async () => {
  assert.equal((await run({ check: true })).changed, false);
});
