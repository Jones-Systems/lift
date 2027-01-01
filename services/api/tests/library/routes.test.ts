import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { canonical, hash } from '../../src/canonical.js';
import { loadLibrary } from '../../src/library/loader.js';
import { createServer } from '../../src/server.js';

const baseURL = 'https://synthetic.invalid';
const path = '/v1/library/articles';
const content = {
  schemaVersion: 1, slug: 'plan-a-week', area: 'training', title: 'Plan a week', summary: 'Choose your days.',
  sections: [{ heading: 'Calendar', paragraphs: ['Find a free afternoon.'] }],
  sources: [{ kind: 'guideline', title: 'Synthetic source', url: 'https://example.invalid/article' }],
};
const signed = <T extends object>(fields: T) => ({ ...fields, contentHash: hash(canonical(fields)) });

function folder(t: TestContext) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'published-library-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const libraryRoot = join(root, 'articles');
  mkdirSync(libraryRoot);
  const entries = new Map<string, object>();
  const list = (articles: unknown[] = [...entries.values()], schemaVersion = 1) =>
    writeFileSync(join(libraryRoot, 'index.json'), JSON.stringify({ schemaVersion, articles }));
  const write = (value: Record<string, unknown>, slug = content.slug) => {
    mkdirSync(join(libraryRoot, slug), { recursive: true });
    writeFileSync(join(libraryRoot, slug, 'article.json'), JSON.stringify(value));
    const { area, title, summary, contentHash } = value;
    entries.set(slug, { slug: value.slug, area, title, summary, contentHash, form: 'Guide', minutes: 1, updated: '2026-01-15' });
    list();
  };
  const start = async (configured = true) => {
    const server = await createServer({ baseURL, secret: randomBytes(32).toString('hex'), dbPath: join(root, 'test.sqlite'),
      requireFormPlus: true, ...(configured ? { libraryRoot } : {}) });
    t.after(() => server.close());
    return (suffix = '', init?: RequestInit) => server.app.request(path + suffix, init);
  };
  return { root, libraryRoot, write, list, entries, start };
}

test('public collection and misses work without storage, authentication or a subscription', async t => {
  const get = await folder(t).start(false);
  const empty = await get();
  assert.equal(empty.status, 200);
  assert.deepEqual(await empty.json(), { schemaVersion: 1, articles: [] });
  const missing = await get('/missing');
  assert.equal(missing.status, 404);
  for (const response of [empty, missing]) {
    assert.match(response.headers.get('cache-control')!, /public/);
    assert.ok(response.headers.has('etag'));
  }
  assert.equal((await get('', { method: 'POST' })).status, 401);
});

test('published snapshots support combined filters, details and revalidation without editorial metadata', async t => {
  const { write, start } = folder(t);
  const article = signed(content);
  write(article);
  write(signed({ ...content, slug: 'other-topic', area: 'recovery', sources: [{ ...content.sources[0], kind: 'trial' }] }), 'other-topic');
  const get = await start();
  write({ ...article, sure: 'not published' });
  const list = await get('?kind=guideline&area=training&q=AFTERNOON');
  const { sections, sources, ...summary } = article;
  assert.deepEqual(await list.json(), { schemaVersion: 1, articles: [{ ...summary, kinds: ['guideline'] }] });
  for (const query of ['?kind=trial&area=training', '?area=unknown', '?q=missing']) {
    assert.deepEqual(await (await get(query)).json(), { schemaVersion: 1, articles: [] });
  }
  for (const query of ['?kind=grade', '?kind=trial&kind=guideline', '?extra=value']) assert.equal((await get(query)).status, 422);
  const detail = await get('/' + content.slug);
  assert.deepEqual(await detail.json(), article);
  const etag = detail.headers.get('etag')!;
  assert.notEqual(etag, list.headers.get('etag'));
  const fresh = await get('/' + content.slug, { headers: { 'If-None-Match': 'W/' + etag } });
  assert.equal(fresh.status, 304);
  assert.equal(await fresh.text(), '');
  assert.equal(fresh.headers.get('etag'), etag);
  assert.equal((await get('/%2e%2e%2fprivate')).status, 404);
});

test('bad hashes, unsafe paths, unknown fields and non-public source metadata fail admission', async t => {
  const { root, libraryRoot, write } = folder(t);
  for (const value of [
    { ...signed(content), title: 'Changed' }, signed({ ...content, schemaVersion: 2 }), signed({ ...content, slug: '../outside' }),
    signed({ ...content, slug: 'different' }), signed({ ...content, sure: {} }),
    ...[{ grade: 'high' }, { kind: 'unclassified' }, { url: 'file:///outside' }].map(extra =>
      signed({ ...content, sources: [{ ...content.sources[0], ...extra }] })),
  ]) {
    write(value);
    assert.throws(() => loadLibrary(libraryRoot));
  }
  write(signed(content));
  assert.equal(loadLibrary(libraryRoot).length, 1);
  const alias = join(root, 'alias');
  symlinkSync(libraryRoot, alias);
  assert.throws(() => loadLibrary(alias));
  symlinkSync(join(libraryRoot, 'index.json'), join(libraryRoot, content.slug, 'body.html'));
  assert.throws(() => loadLibrary(libraryRoot));
});

test('the index and the folders must agree, with no stray, missing or linked files', t => {
  const { root, libraryRoot, write, list, entries } = folder(t);
  const refused = (why: string) => assert.throws(() => loadLibrary(libraryRoot), /invalid_published_library/, why);
  refused('no index');
  list([]);
  assert.deepEqual(loadLibrary(libraryRoot), []);
  write(signed({ ...content, slug: 'second' }), 'second');
  write(signed(content));
  assert.deepEqual(loadLibrary(libraryRoot).map(item => item.slug), ['second', content.slug], 'published order');
  const [first, last] = [...entries.values()];
  for (const [why, articles, version] of [
    ['unknown index version', [first, last], 2], ['unlisted folder', [first], 1], ['listed twice', [first, first], 1],
    ['listed but missing', [first, last, { ...last, slug: 'third' }], 1], ['different title', [first, { ...last, title: 'Other' }], 1],
    ['different hash', [first, { ...last, contentHash: '0'.repeat(64) }], 1], ['extra field', [first, { ...last, sure: {} }], 1],
    ['source years that do not match', [first, { ...last, sourceYears: [2025, 2025] }], 1],
  ] as const) {
    list([...articles], version);
    refused(why);
  }
  list();
  const folderPath = join(libraryRoot, content.slug);
  for (const stray of [join(libraryRoot, 'notes.json'), join(folderPath, 'draft.json')]) {
    writeFileSync(stray, '{}');
    refused(stray);
    rmSync(stray);
  }
  mkdirSync(join(folderPath, 'figures'));
  writeFileSync(join(folderPath, 'figures', 'layout.svg'), '<svg/>');
  assert.equal(loadLibrary(libraryRoot).length, 2);
  writeFileSync(join(folderPath, 'figures', 'layout.png'), '');
  refused('figure type');
  rmSync(join(folderPath, 'figures'), { recursive: true });
  const moved = join(root, 'moved');
  renameSync(folderPath, moved);
  symlinkSync(moved, folderPath);
  refused('linked folder');
});

test('reserved route segments are refused even with a matching name and digest', t => {
  const { libraryRoot, write } = folder(t);
  write(signed({ ...content, slug: 'index' }), 'index');
  assert.throws(() => loadLibrary(libraryRoot));
});
