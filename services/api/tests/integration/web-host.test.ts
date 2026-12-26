import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { Hono } from 'hono';
import { mountLiveWebHost, parseWebRootConfiguration } from '../../src/web/index.js';

function fixture(t: TestContext) {
  mkdirSync('.scratch', { recursive: true });
  const root = mkdtempSync(resolve('.scratch/web-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (name: string, text: string) => writeFileSync(join(root, name), text);
  const manifest = (files: string[], routes: Record<string, string> = {}) =>
    write('live-manifest.json', JSON.stringify({ version: 1, files, routes }));
  write('index.html', 'home'); write('app.html', 'live'); write('main-abcdef12.js', 'script'); write('private.html', 'private');
  return { root, manifest, write };
}

test('manifest-only GET and HEAD, CSP, cache and microphone boundaries', async t => {
  const { root, manifest, write } = fixture(t);
  manifest(['index.html', 'app.html', 'main-abcdef12.js'], {
    '/': 'index.html', '/blog': 'index.html', '/app': 'app.html', '/app/*': 'app.html',
    '/studio': 'app.html', '/studio/*': 'app.html', '/coach/*': 'app.html',
  });
  const app = new Hono();
  mountLiveWebHost(app, parseWebRootConfiguration(root));
  write('index.html', 'changed');
  for (const path of ['/api/test', '/health', '/v1/me']) {
    app.get(path, c => c.text('api'));
  }
  for (const path of ['/api/test', '/health', '/v1/me']) assert.equal(await (await app.request(path)).text(), 'api');
  for (const path of ['/', '/blog', '/app', '/app/', '/app/settings', '/coach/new', '/studio', '/studio/', '/studio/record']) {
    const response = await app.request(path);
    const live = path !== '/' && path !== '/blog';
    assert.equal(await response.text(), live ? 'live' : 'home');
    assert.equal(response.headers.get('Permissions-Policy'), 'camera=(), microphone=(' + (live ? 'self' : '') + '), geolocation=()');
    assert.equal(response.headers.get('Content-Security-Policy'), "default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('X-Frame-Options'), 'DENY');
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
  }
  const head = await app.request('/main-abcdef12.js', { method: 'HEAD' });
  assert.equal(head.status, 200); assert.equal(await head.text(), '');
  assert.match(head.headers.get('Cache-Control') ?? '', /immutable/);
  for (const path of ['/private.html', '/live-manifest.json', '/app/data.sqlite', '/app/.env', '/app/..%2Fprivate.html', '/other'])
    assert.equal((await app.request(path)).status, 404);
  for (const method of ['POST', 'PUT', 'DELETE']) assert.equal((await app.request('/', { method })).status, 404);
});

test('listed fonts and license notices have their own MIME types and the manifest stays private', async t => {
  const { root, manifest, write } = fixture(t);
  const files = { 'heading.ttf': 'font/ttf', 'body.woff2': 'font/woff2', 'OFL.txt': 'text/plain; charset=utf-8' };
  for (const name of Object.keys(files)) write(name, name);
  manifest(Object.keys(files));
  const app = new Hono();
  mountLiveWebHost(app, parseWebRootConfiguration(root));
  for (const [name, type] of Object.entries(files)) {
    const response = await app.request('/' + name);
    assert.equal(response.headers.get('Content-Type'), type);
    assert.equal(await response.text(), name);
  }
  assert.equal((await app.request('/live-manifest.json')).status, 404);
});

test('invalid roots, traversal, links, sensitive files and undeclared targets fail at startup', t => {
  const { root, manifest, write } = fixture(t);
  assert.equal(parseWebRootConfiguration(undefined), undefined);
  assert.throws(() => parseWebRootConfiguration('relative'));
  const outside = mkdtempSync(resolve('.scratch/outside-'));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  writeFileSync(join(outside, 'private.html'), 'outside');
  symlinkSync(join(outside, 'private.html'), join(root, 'link.html'));
  symlinkSync(outside, join(root, 'linked'));
  for (const name of ['.hidden.html', 'data.sqlite', 'test.ts', 'backup.js', 'db.sqlite.html']) write(name, 'private');
  for (const name of ['../index.html', '/index.html', 'link.html', 'linked/private.html', '.hidden.html', 'data.sqlite', 'test.ts', 'backup.js', 'db.sqlite.html']) {
    manifest([name]); assert.throws(() => parseWebRootConfiguration(root));
  }
  for (const route of ['/v1/*', '/api/*', '/health', '/app/../home']) {
    manifest(['index.html'], { [route]: 'index.html' }); assert.throws(() => parseWebRootConfiguration(root));
  }
  manifest(['index.html'], { '/': 'private.html' }); assert.throws(() => parseWebRootConfiguration(root));
});
