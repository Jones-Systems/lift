import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLiveSite } from '../live/build.mjs';
import { reader } from '../live/src/blog-pages.mjs';
import { publicationStatus } from '../src/editorial.mjs';
import { escapeHtml } from '../src/shell.mjs';

function htmlCheck(html, manifest) {
  assert.match(html, /^<!doctype html>/i);
  assert.doesNotMatch(
    html,
    /<style\b|\s(?:on\w+|style)=|<script(?! type="module" src="\/assets\/[\w-]+\.mjs"><\/script>)/i,
  );
  const stack = [];
  const ids = new Set();
  for (const [, close, name, attrs] of html.matchAll(/<(\/?)([\w-]+)\b([^>]*)>/g)) {
    if (close) {
      assert.equal(stack.pop(), name);
      continue;
    }
    if (!['input', 'link', 'meta', 'br'].includes(name) && !attrs.endsWith('/')) stack.push(name);
    const id = attrs.match(/\sid="([^"]+)"/)?.[1];
    if (id) {
      assert.ok(!ids.has(id), id);
      ids.add(id);
    }
    const path = attrs.match(/\s(?:src|href)="(\/[^"#]*)/)?.[1];
    if (['/app/exercises/', '/app/library/'].includes(path)) assert.equal(manifest.routes['/app/*'], 'app/index.html');
    else if (path) assert.ok(manifest.routes[path] || manifest.files.includes(path.slice(1)), path);
  }
  assert.deepEqual(stack, []);
}
test('live bundle has complete, safe routes, assets, CSP-clean pages and approved articles', async (t) => {
  const output = await mkdtemp(join(homedir(), '.live-build-test-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  const manifest = await buildLiveSite({ output });
  const read = (file) => readFile(join(output, file), 'utf8');
  const composer = await import(join(output, 'assets/blog-composer.mjs'));
  let local = JSON.stringify([{ title: 'Legacy', slug: '' }]);
  const storage = { getItem: () => local, setItem: (_, value) => { local = value; } };
  composer.saveDraft(storage, { title: 'New', slug: '' });
  const drafts = JSON.parse(local);
  assert.deepEqual(drafts.map(d => d.title), ['New', 'Legacy']);
  assert.ok(drafts[1].draftId);
  composer.saveDraft(storage, { ...drafts[1], slug: 'revised' });
  assert.deepEqual(JSON.parse(local).map(d => d.draftId), [drafts[1].draftId, drafts[0].draftId]);
  assert.deepEqual(JSON.parse(await read('live-manifest.json')), manifest);
  assert.equal(manifest.version, 1);
  assert.ok(manifest.files.includes('assets/voice/mic-owner.mjs'));
  const browser = fileURLToPath(new URL('../live/browser/', import.meta.url));
  for (const entry of await readdir(browser, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const source = join(entry.parentPath, entry.name);
    const asset = 'assets/' + source.slice(browser.length).replaceAll('\\', '/');
    assert.ok(manifest.files.includes(asset), asset);
    assert.deepEqual(await readFile(join(output, asset)), await readFile(source), asset);
  }
  const all = await readdir(output, { recursive: true, withFileTypes: true });
  assert.deepEqual(
    all
      .filter((e) => e.isFile())
      .map((e) =>
        join(e.parentPath, e.name)
          .slice(output.length + 1)
          .replaceAll('\\', '/'),
      )
      .sort(),
    [...manifest.files, 'live-manifest.json'].sort(),
  );
  for (const file of manifest.files) {
    assert.match(file, /^[\w.-]+(?:\/[\w.-]+)*$/);
    assert.ok(!file.includes('..'));
    if (file.endsWith('.html')) htmlCheck(await read(file), manifest);
  }
  for (const [route, file] of Object.entries(manifest.routes)) {
    assert.match(route, /^\/[\w/-]*\*?$/);
    assert.ok(manifest.files.includes(file));
  }
  for (const name of [
    'Bricolage700.ttf',
    'AtkinsonNext700.ttf',
    'AtkinsonNext400.ttf',
    'AtkinsonNext600.ttf',
    'SchibstedGrotesk_400Regular.ttf',
    'SchibstedGrotesk_700Bold.ttf',
    'atkinsonhyperlegiblenext-OFL.txt',
    'bricolagegrotesque-OFL.txt',
    'schibstedgrotesk-OFL.txt',
  ]) {
    assert.ok((await readFile(join(output, 'assets/fonts', name))).length > 1000);
  }
  assert.equal(manifest.routes['/'], 'index.html');
  for (const slug of [
    'library',
    'blog',
    'blog/compose',
    'journal',
    'login',
    'signup',
    'pricing',
    'privacy',
    'terms',
    'support',
    'account',
    'app',
    'studio',
  ]) {
    const target = { journal: 'blog', studio: 'app' }[slug] ?? slug;
    for (const suffix of ['', '/'])
      assert.equal(manifest.routes['/' + slug + suffix], target + '/index.html');
  }
  for (const alias of ['/studio/*', '/app/*']) assert.equal(manifest.routes[alias], 'app/index.html');
  const shell = await read('app/index.html');
  // No menu sends people to an empty library.
  assert.equal((await read('index.html')).match(/data-library hidden/g).length, 3);
  assert.match(shell, /id="library" href="[^"]+" hidden/);
  assert.match(await read('library/index.html'), /The first articles are still being checked\./);
  assert.ok(!manifest.files.some(file => file.startsWith('library/sample-') || file.endsWith('.json')));
  assert.ok(shell.includes('./library/index.mjs'));
  assert.ok(shell.includes('href="/assets/styles/library.css"'));
  assert.doesNotMatch(shell.replace(/<template id="subscription">[\s\S]*?<\/template>/, ''), /styles\/public\.css/);
  assert.ok(shell.includes('href="/assets/styles/app-look.css"'));
  assert.match(shell, /<template id="subscription">[\s\S]*Form Plus Subscription Required/);
  for (const label of ['Weekly', '$7', 'Monthly', '$20', 'Yearly', '$150', 'automatic renewal', 'Redeem code',
    '/account/#settings', 'Sign out']) assert.ok(shell.includes(label), label);
  assert.match(await read('privacy/index.html'), /Web transcription/);
  assert.match(await read('terms/index.html'), /\$150\/year/);
  const directory = new URL('../content/articles/', import.meta.url);
  let count = 0;
  for (const name of await readdir(directory)) {
    if (!name.endsWith('.json')) continue;
    const a = JSON.parse(await readFile(new URL(name, directory), 'utf8'));
    if (!publicationStatus(a).publishable) continue;
    count++;
    const file = 'blog/' + a.slug + '/index.html';
    for (const prefix of ['/blog/', '/journal/'])
      for (const suffix of ['', '/']) assert.equal(manifest.routes[prefix + a.slug + suffix], file);
    const html = await read(file);
    assert.ok(html.includes(escapeHtml(a.title)));
    assert.match(html, /Training takeaway/);
    a.title = '<script>alert("bad")</script>';
    assert.ok(reader(a, [a]).includes(escapeHtml(a.title)));
    assert.equal(publicationStatus(a).publishable, false);
  }
  assert.equal(count, 7);
  await assert.rejects(buildLiveSite({ output }), /empty output/);
});

test('opt-in sample articles are complete CSP-clean documents, with no JSON assets', async t => {
  const output = await mkdtemp(join(homedir(), '.library-build-test-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  const libraryRoot = fileURLToPath(new URL('fixtures/library-sample', import.meta.url));
  const manifest = await buildLiveSite({ output, env: { FORM_PUBLISHED_LIBRARY: libraryRoot } });
  assert.ok(!manifest.files.some(file => file.endsWith('.json')));
  const pages = manifest.files.filter(file => file.startsWith('library/') && file.endsWith('.html'));
  assert.equal(pages.length, 4);
  const home = await readFile(join(output, 'index.html'), 'utf8');
  assert.equal(home.split('href="/library/"').length, 4);
  assert.doesNotMatch(home, /data-library/);
  for (const file of pages) {
    const html = await readFile(join(output, file), 'utf8');
    htmlCheck(html, manifest);
    assert.equal(manifest.routes['/' + file.replace('index.html', '')], file);
    assert.match(html, /Sample:/);
    assert.match(html, /library\.css/);
    assert.doesNotMatch(html, /strength rating|evidence grade|\bsure\b/i);
  }
});
