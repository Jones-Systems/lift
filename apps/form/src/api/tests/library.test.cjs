const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');

const file = join(__dirname, '../library.ts');
const code = transpileCached(ts, file, readFileSync(file, 'utf8'), {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
});
const base = 'https://example.invalid';
const endpoint = base + '/v1/library/articles';
const article = require('../../../../form-website/tests/fixtures/library-sample/sample-kit/article.json');
const { sections, sources, ...metadata } = article;
const summary = { ...metadata, kinds: sources.map(s => s.kind) };
const index = { schemaVersion: 1, articles: [summary] };
const empty = { schemaVersion: 1, articles: [] };
const json = (value, etag = '"revision"') => Response.json(value, { headers: { ETag: etag } });
const hit = () => new Response(null, { status: 304 });

function fixture(...responses) {
  const disk = new Map(), calls = [];
  class File {
    constructor(_, key) { this.key = key; }
    get exists() { return disk.has(this.key); }
    create() { disk.set(this.key, ''); }
    write(value) { disk.set(this.key, value); }
    async text() { return disk.get(this.key); }
    delete() { disk.delete(this.key); }
  }
  const mod = { exports: {} };
  const imports = {
    './client': { API_BASE: base },
    'expo-file-system': { File, Paths: { cache: 'cache' } },
    'expo-crypto': { CryptoDigestAlgorithm: { SHA256: 'sha256' },
      digestStringAsync: async (algorithm, text) => createHash(algorithm).update(text).digest('hex') },
  };
  new Function('require', 'module', 'exports', code)(name => imports[name], mod, mod.exports);
  function open() {
    return mod.exports.createLibraryClient(base, async (url, init) => {
      calls.push({ url, ...init });
      const response = responses.shift();
      if (!response) throw new TypeError('Offline');
      return response;
    });
  }
  return { open, client: open(), disk, calls };
}

test('empty feed, unknown article and invalid paths never issue a detail request', async () => {
  const { client, calls } = fixture(json(empty), hit());
  assert.deepEqual(await client.list(), empty);
  assert.equal(await client.article(article.slug), null);
  for (const key of ['../a', 'admin', 'a/b', 'a?b', 'with space']) await assert.rejects(client.article(key));
  assert.deepEqual(calls.map(c => c.url), [endpoint, endpoint]);
});
test('GET revalidates index and detail independently and survives an offline restart', async () => {
  const { client, open, calls } = fixture(json(index), hit(), json(article, '"detail"'), hit(), hit());
  assert.deepEqual(await client.list(), index);
  assert.deepEqual(await client.article(article.slug), article);
  assert.deepEqual(await client.article(article.slug), article);
  assert.deepEqual(calls.map(c => c.headers['If-None-Match']), [undefined, '"revision"', undefined, '"revision"', '"detail"']);
  assert.equal(calls[2].url, endpoint + '/' + article.slug);
  assert.ok(calls.every(c => c.method === 'GET' && c.credentials === 'omit'));
  assert.deepEqual(await open().article(article.slug), article);
  assert.deepEqual(await open().list({ q: 'Sort by use' }), index);
});
test('topic, source and full-text filters cannot evict unfiltered results', async () => {
  const { client, calls } = fixture(json(index), json(article), hit(), hit(), hit(), json(empty));
  await client.article(article.slug);
  assert.deepEqual(await client.list({ area: 'equipment', kind: 'other' }), index);
  assert.deepEqual(await client.list({ area: 'equipment', kind: 'trial' }), empty);
  assert.deepEqual(await client.list({ q: 'missing word' }), empty);
  assert.equal(new URL(calls.at(-1).url).searchParams.get('q'), 'missing word');
  assert.deepEqual(await client.article(article.slug), article);
});
test('bad schemas, unknown kinds, invalid hashes and malformed responses are never offline hits', async () => {
  for (const value of [{ ...index, schemaVersion: 2 }, { ...index, articles: [summary, summary] },
    { ...index, articles: [{ ...summary, kinds: ['unknown'] }] }, { ...index, extra: true }]) {
    await assert.rejects(fixture(json(value)).client.list());
  }
  for (const value of [{ ...article, sections: [] }, { ...article, sections: [{ ...sections[0], heading: 'Changed' }] },
    { ...article, sources: [{ ...sources[0], url: 'javascript:void(0)' }] }, { ...article, slug: 'other' }]) {
    const { client } = fixture(json(index), json(value));
    await assert.rejects(client.article(article.slug));
    await assert.rejects(client.article(article.slug));
  }
  const { client } = fixture(json(index), json({}), new Response(null, { status: 503 }));
  await client.list();
  await assert.rejects(client.list());
  await assert.rejects(client.list());
  await assert.rejects(fixture(hit()).client.list());
});
test('withdrawal, replacement or detail 404 removes cached bytes before another offline read', async () => {
  const changed = { ...index, articles: [{ ...summary, contentHash: 'a'.repeat(64) }] };
  for (const event of [[json(empty)], [json(changed)], [hit(), new Response(null, { status: 404 })]]) {
    const { client, open, disk } = fixture(json(index), json(article), ...event);
    await client.article(article.slug);
    assert.equal(disk.size, 2);
    if (event.length === 1) await client.list();
    else assert.equal(await client.article(article.slug), null);
    assert.equal(disk.size, 1);
    if (event[0].status === 200 && (await open().list()).articles.length) await assert.rejects(open().article(article.slug));
    else assert.equal(await open().article(article.slug), null);
  }
});

test('concurrent clients cannot restore a withdrawn article with a late response', async () => {
  let finish;
  const delayed = new Promise(resolve => { finish = resolve; });
  const { client, open, disk, calls } = fixture(json(index), delayed, json(empty));
  const detail = client.article(article.slug);
  await new Promise(resolve => setImmediate(resolve));
  const removal = open().list();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.length, 2);
  finish(json(article));
  assert.deepEqual(await detail, article);
  assert.deepEqual(await removal, empty);
  assert.equal(disk.size, 1);
  assert.equal(await open().article(article.slug), null);
});

test('a saved copy is reported only when Form cannot be reached', async () => {
  const { client, open } = fixture(json(index), json(article), hit(), hit());
  let saved = 0;
  const count = () => { saved++; };
  await client.article(article.slug, count);
  await client.article(article.slug, count);
  assert.equal(saved, 0);
  assert.deepEqual(await open().article(article.slug, count), article);
  assert.ok(saved > 0);
  for (const filters of [{}, { q: 'sort by use' }]) {
    saved = 0;
    assert.deepEqual(await open().list(filters, count), index);
    assert.ok(saved > 0);
  }
});
test('the website\'s reading details are accepted from the index or the article, outside the content hash', async () => {
  const details = { form: 'Sample guide', minutes: 3, updated: '2026-01-16', answer: ['Pack less. [[s1]]'], clinicianReview: null,
    sourceYears: sources.map(() => 2025), blocks: [{ type: 'interactive', fallback: 'Plain words.' }] };
  const listed = { ...index, articles: [{ ...summary, ...details }] };
  const fromIndex = fixture(json(listed), json(article));
  assert.deepEqual(await fromIndex.client.article(article.slug), { ...article, ...details });
  assert.deepEqual(await fromIndex.open().article(article.slug), { ...article, ...details });
  assert.deepEqual(await fixture(json(index), json({ ...article, ...details })).client.article(article.slug), { ...article, ...details });
  // A review recorded since the copy was saved shows at once.
  const reviewed = { ...index, articles: [{ ...summary, ...details, clinicianReview: '2026-02-01' }] };
  const later = fixture(json(index), json({ ...article, ...details }), json(reviewed), hit());
  await later.client.article(article.slug);
  assert.equal((await later.client.article(article.slug)).clinicianReview, '2026-02-01');
});
test('bad reading details and citations without a source are refused', async () => {
  for (const bad of [{ minutes: 0 }, { minutes: '3' }, { clinicianReview: 'yes' }, { answer: [] }, { updated: '2026-02-30' },
    { blocks: [{ type: 'unknown', fallback: 'Words' }] }, { blocks: [{ type: 'interactive' }] }]) {
    await assert.rejects(fixture(json({ ...index, articles: [{ ...summary, ...bad }] })).client.list(), JSON.stringify(bad));
  }
  for (const bad of [{ sourceYears: [...sources.map(() => 2025), 2024] }, { answer: ['Made up. [[s99]]'] }]) {
    await assert.rejects(fixture(json(index), json({ ...article, ...bad })).client.article(article.slug), JSON.stringify(bad));
  }
});
