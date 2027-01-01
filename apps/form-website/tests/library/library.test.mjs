import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLibrary as apiLibrary } from '../../../../services/api/src/library/loader.ts';
import { parseWebRootConfiguration } from '../../../../services/api/src/web/configuration.ts';
import { buildLiveSite } from '../../live/build.mjs';
import { loadLibrary } from '../../live/src/library.mjs';
import { sanitizeBody, sanitizeFigure } from '../../live/src/library-markup.mjs';
import { bindLibrary, catalogue, mountLibraryView } from '../../live/browser/library/index.mjs';
import { reader } from '../../live/browser/library/reader.mjs';

const samples = fileURLToPath(new URL('../fixtures/library-sample', import.meta.url));
async function scratch(t) {
  const root = await mkdtemp(join(homedir(), '.library-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('the API and the website build read the same published folder', async t => {
  const root = await scratch(t);
  const output = join(root, 'site');
  const articles = await loadLibrary(samples);
  const fields = ['schemaVersion', 'slug', 'area', 'title', 'summary', 'sections', 'sources', 'contentHash'];
  assert.ok(articles.length);
  assert.deepEqual(apiLibrary(samples), articles.map(article => Object.fromEntries(fields.map(key => [key, article[key]]))));
  await buildLiveSite({ output, libraryRoot: samples });
  const host = parseWebRootConfiguration(output);
  const page = await host.lookup('/library/sample-workout-space/').body.text();
  assert.match(page, /has not had a clinician review/);
  assert.match(page, /href="#source-1".*href="#source-2"/);
  assert.match(page, /2025 · Guideline/);
  assert.match(page, /href="\/library\/sample-kit\/"/);
  assert.match(page, /door opens to the left/);
  assert.ok(host.lookup('/library/sample-workout-space/figures/layout.svg'));
  assert.equal(host.lookup('/library/index.json'), undefined);
  const findings = await host.lookup('/library/sample-training-log/').body.text();
  for (const label of ['Finding', 'Kind of study', 'Who was studied', 'Limits']) assert.ok(findings.includes(label));
});

test('the build and the API reject ambiguous, mismatched, unsafe and unlisted inputs', async t => {
  const root = await scratch(t);
  await cp(samples, root, { recursive: true });
  const refused = async message => {
    await assert.rejects(loadLibrary(root), message);
    assert.throws(() => apiLibrary(root));
  };
  const file = join(root, 'index.json');
  const original = await readFile(file, 'utf8');
  for (const mutate of [
    v => v.schemaVersion++, v => v.articles.pop(), v => v.articles[1] = v.articles[0],
    v => v.articles[0].contentHash = '0'.repeat(64), v => v.articles[0].title = 'Different',
    v => v.articles[0].blocks = [{ type: 'sure', fallback: 'Excluded' }],
    ...['../escape', 'src', 'source', 'backup', 'bak', 'sqlite', 'db', 'map', 'ts', 'tsx', 'api'].map(
      slug => v => v.articles[0].slug = slug),
  ]) {
    const index = JSON.parse(original);
    mutate(index);
    await writeFile(file, JSON.stringify(index));
    await refused(/Invalid published/);
  }
  await writeFile(file, original.replace('{', '{"schemaVersion":1,'));
  await refused();
  await writeFile(file, original);
  const detail = join(root, 'sample-kit/article.json');
  const article = JSON.parse(await readFile(detail, 'utf8'));
  for (const change of [{ schemaVersion: 2 }, { sources: [{ ...article.sources[0], kind: 'unknown' }] },
    { sections: [{ heading: 'Changed', paragraphs: ['Changed'] }] }]) {
    await writeFile(detail, JSON.stringify({ ...article, ...change }));
    await refused();
  }
  await writeFile(detail, JSON.stringify(article));
  await symlink(detail, join(root, 'sample-kit/body.html'));
  await refused();
  await symlink(samples, join(root, 'alias'));
  await assert.rejects(loadLibrary(join(root, 'alias')));
  assert.throws(() => apiLibrary(join(root, 'alias')));
});

test('only balanced semantic HTML, local references and inert SVG geometry pass', () => {
  const slugs = new Set(['notes']);
  assert.equal(sanitizeBody('<p id="a"><a href="#a">A</a></p>', slugs),
    '<p id="body-a"><a href="#body-a">A</a></p>');
  assert.match(sanitizeBody('<a href="https://example.org/">Link</a>', slugs), /https:/);
  for (const value of ['<script>bad()</script>', '<style>p{}</style>', '<p style="color:red">A</p>',
    '<p onclick="bad()">A</p>', '<p class="hidden">A</p>', '<iframe></iframe>', '<object></object>',
    '<a href="javascript:bad()">bad</a>', '<a href="article:missing">bad</a>', '<a href="//example.org">bad</a>',
    '<a href="https://example.org/" href="javascript:bad()">bad</a>', '<p><em>x</p>', '<svg onload="bad()"/>'])
    assert.throws(() => sanitizeBody(value, slugs), /Unsafe/);
  for (const content of ['<script/>', '<use href="external"/>', '<path onload="bad()"/>',
    '<rect fill="url(external)"/>', '<foreignObject/>']) {
    assert.throws(() => sanitizeFigure(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><title>A</title>${content}</svg>`));
  }
});

test('member mount reads only the API projection and handles withdrawal and cancellation', async () => {
  const item = JSON.parse(await readFile(join(samples, 'sample-kit/article.json'), 'utf8'));
  const calls = [];
  const container = { querySelector: () => null };
  const page = { location: new URL('https://example.invalid/app/library/?article=sample-kit') };
  const api = { get: async path => { calls.push(path); return item; } };
  await mountLibraryView(container, { api, page });
  assert.match(container.innerHTML, /Pack a smaller gym bag/);
  assert.match(container.innerHTML, /Accessed 2026 · Other/);
  assert.doesNotMatch(container.innerHTML, /has not had a clinician review/);
  assert.equal(calls[0], '/v1/library/articles/sample-kit');
  const altered = structuredClone(item);
  altered.sections[0].paragraphs[0] = 'Put everything in. [[s1]]';
  for (const refused of [altered, { ...item, schemaVersion: 2 }, { ...item, slug: 'sample-training-log' }]) {
    await mountLibraryView(container, { api: { get: async () => refused }, page });
    assert.match(container.innerHTML, /role="alert">The library couldn’t load/);
    assert.doesNotMatch(container.innerHTML, /Put everything in|Pack a smaller/);
  }
  api.get = async () => { throw Object.assign(new Error(), { status: 404 }); };
  await mountLibraryView(container, { api, page });
  assert.match(container.innerHTML, /no longer available/);
  page.location.search = '';
  api.get = async path => { calls.push(path); return { schemaVersion: 1, articles: [] }; };
  await mountLibraryView(container, { api, page });
  assert.equal(calls.at(-1), '/v1/library/articles');
  assert.match(container.innerHTML, /Browse exercises/);
  const before = container.innerHTML;
  await mountLibraryView(container, { api, page, signal: AbortSignal.abort() });
  assert.equal(container.innerHTML, before);
  assert.equal(calls.length, 2);
  const unsafe = { ...item, title: '<img>', summary: '<script>' };
  assert.doesNotMatch(reader(unsafe, '/library/'), /<img|<script/);
  const markup = catalogue(Array.from({ length: 7 }, (_, i) =>
    ({ ...unsafe, slug: 'a-' + i, area: 'topic-' + i, kinds: ['trial'] })), true);
  assert.match(markup, /More topics/);
  assert.equal(markup.match(/data-extra/g).length, 2);
  assert.match(markup, /\/app\/library\/\?article=a-0/);
  assert.doesNotMatch(markup, /<img|<script/);
});

test('filter controls restore, combine, re-rank, persist to the reader and clear', () => {
  const page = { location: new URL('https://example.invalid/app/library/?area=equipment') };
  page.history = { replaceState: (_, __, url) => { page.location = new URL(url); } };
  function control(dataset = {}, value = '') {
    const target = new EventTarget();
    return Object.assign(target, {
      dataset, value,
      setAttribute(key, v) { this[key] = v; },
      getAttribute(key) { return this[key]; },
      click() { this.dispatchEvent(new Event('click')); },
      focus() { this.focused = true; },
    });
  }
  const controls = { input: control(), '[data-more]': control(), '[data-clear]': control(),
    '[role=status]': {}, '[data-none]': {} };
  const buttons = [control({ filter: 'area' }, 'equipment'), control({ filter: 'kind' }, 'trial')];
  function entry(area, kinds, slug) {
    const link = { href: new URL('?article=' + slug, page.location).href };
    return { dataset: { area, kinds, slug }, querySelector: () => link, textContent: slug, link };
  }
  const entries = [entry('logging', 'trial', 'notes'), entry('equipment', 'other', 'kit')];
  bindLibrary({
    querySelector: key => controls[key],
    querySelectorAll: key => key === '[data-filter]' ? buttons : entries,
  }, page);
  assert.equal(buttons[0]['aria-pressed'], 'true');
  assert.equal(entries[1].dataset.rank, '0');
  assert.match(entries[1].link.href, /area=equipment&article=kit/);
  buttons[1].click();
  assert.equal(controls['[data-none]'].hidden, false);
  assert.equal(controls['[role=status]'].textContent, '0 articles');
  assert.equal(page.location.searchParams.get('kind'), 'trial');
  controls['[data-more]'].click();
  assert.equal(controls['[data-more]']['aria-expanded'], 'true');
  controls['[data-clear]'].click();
  assert.equal(page.location.search, '');
  assert.equal(controls.input.focused, true);
  assert.equal(controls['[role=status]'].textContent, '2 articles');
  controls.input.value = 'NOTES';
  controls.input.dispatchEvent(new Event('input'));
  assert.equal(page.location.searchParams.get('q'), 'NOTES');
  assert.equal(controls['[role=status]'].textContent, '1 article');
  assert.equal(entries[1].hidden, true);
});
