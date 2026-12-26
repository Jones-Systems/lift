import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { Hono } from 'hono';
import { createServer } from '../../src/server.js';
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

function assertSecurityHeaders(response: Response, live = false) {
  assert.equal(response.headers.get('Permissions-Policy'), 'camera=(), microphone=(' + (live ? 'self' : '') + '), geolocation=()');
  assert.equal(response.headers.get('Content-Security-Policy'), "default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  assert.equal(response.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(response.headers.get('Referrer-Policy'), 'same-origin');
}

function etagFor(bytes: string | Buffer) {
  return '"' + createHash('sha256').update(bytes).digest('base64url') + '"';
}

function assertNotModified(response: Response, etag: string, cacheControl: string) {
  assert.equal(response.status, 304);
  assert.equal(response.body, null);
  assert.equal(response.headers.get('Content-Length'), null);
  assert.equal(response.headers.get('Content-Type'), null);
  assert.equal(response.headers.get('ETag'), etag);
  assert.equal(response.headers.get('Cache-Control'), cacheControl);
  assertSecurityHeaders(response);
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
    assertSecurityHeaders(response, live);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  }
  const immutable = 'public, max-age=31536000, immutable';
  for (const method of ['GET', 'HEAD']) {
    const response = await app.request('/main-abcdef12.js', { method });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), method === 'GET' ? 'script' : '');
    assert.equal(response.headers.get('Cache-Control'), immutable);
    assert.equal(response.headers.get('ETag'), etagFor('script'));
    const headers = { 'If-None-Match': etagFor('script') };
    assertNotModified(await app.request('/main-abcdef12.js', { method, headers }), etagFor('script'), immutable);
  }
  for (const path of ['/private.html', '/live-manifest.json', '/app/data.sqlite', '/app/.env', '/app/..%2Fprivate.html', '/other'])
    assert.equal((await app.request(path)).status, 404);
  for (const method of ['POST', 'PUT', 'DELETE']) assert.equal((await app.request('/', { method })).status, 404);
});

test('stable public assets use strong byte validators on GET and HEAD', async t => {
  const { root, manifest } = fixture(t);
  const files = {
    'main.js': 'text/javascript; charset=utf-8', 'module.mjs': 'text/javascript; charset=utf-8',
    'style.css': 'text/css; charset=utf-8', 'icon.svg': 'image/svg+xml',
    'heading.ttf': 'font/ttf', 'body.woff2': 'font/woff2', 'text.woff': 'font/woff',
  };
  const bytes = Buffer.from([0, 128, 255, 13, 10]);
  for (const name of Object.keys(files)) writeFileSync(join(root, name), bytes);
  manifest(Object.keys(files));
  const app = new Hono();
  mountLiveWebHost(app, parseWebRootConfiguration(root));
  for (const [name, type] of Object.entries(files)) {
    for (const method of ['GET', 'HEAD']) {
      const response = await app.request('/' + name, { method });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Content-Type'), type);
      assert.equal(response.headers.get('Content-Length'), String(bytes.length));
      assert.equal(response.headers.get('Cache-Control'), 'public, no-cache');
      assert.equal(response.headers.get('ETag'), etagFor(bytes));
      if (method === 'GET') assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
      else assert.equal(response.body, null);
    }
  }
  assert.equal((await app.request('/live-manifest.json')).status, 404);
});

test('If-None-Match uses weak comparison on complete tags and a standalone wildcard', async t => {
  const { root, manifest, write } = fixture(t);
  write('main.js', 'script');
  manifest(['main.js']);
  const app = new Hono();
  mountLiveWebHost(app, parseWebRootConfiguration(root));
  const etag = etagFor('script');
  const request = (value: string, method = 'GET') =>
    app.request('/main.js', { method, headers: { 'If-None-Match': value } });
  for (const method of ['GET', 'HEAD']) {
    for (const value of [etag, 'W/' + etag, '"other,tag" \t,\t W/' + etag + ' , "last"', '*']) {
      assertNotModified(await request(value, method), etag, 'public, no-cache');
    }
  }
  for (const value of ['"other"', 'w/' + etag, 'W/ ' + etag, '*, "other"', '"other,*,tag"',
    etag + ', "unterminated', etag + ', "' + 'a'.repeat(8192) + '"']) {
    const response = await request(value);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('ETag'), etag);
    assert.equal(await response.text(), 'script');
  }
  assert.equal((await request('*', 'POST')).status, 404);
});

test('only a new snapshot changes the validator and the served bytes together', async t => {
  const { root, manifest, write } = fixture(t);
  manifest(['main.js']);
  const snapshot = () => {
    const app = new Hono();
    mountLiveWebHost(app, parseWebRootConfiguration(root));
    return app;
  };
  write('main.js', 'before');
  const original = snapshot();
  const headers = { 'If-None-Match': etagFor('before') };
  write('main.js', 'after!');
  assertNotModified(await original.request('/main.js', { headers }), etagFor('before'), 'public, no-cache');
  assert.equal(await (await original.request('/main.js')).text(), 'before');
  const changed = await snapshot().request('/main.js', { headers });
  assert.equal(changed.status, 200);
  assert.equal(changed.headers.get('ETag'), etagFor('after!'));
  assert.equal(await changed.text(), 'after!');
});

test('HTML pages, notices and other excluded files ignore even wildcard conditions', async t => {
  const { root, manifest, write } = fixture(t);
  const files = [
    'page-abcdef12.html', 'OFL.txt', 'OFL-abcdef12.txt', 'site.xml', 'app.webmanifest', 'icon.png', 'icon-abcdef12.png',
  ];
  for (const name of files) write(name, name);
  manifest(files, { '/': files[0]! });
  const app = new Hono();
  mountLiveWebHost(app, parseWebRootConfiguration(root));
  for (const name of ['', ...files]) {
    const response = await app.request('/' + name, { headers: { 'If-None-Match': '*' } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('ETag'), null);
    if (name === 'OFL.txt') assert.equal(response.headers.get('Content-Type'), 'text/plain; charset=utf-8');
    assert.equal(await response.text(), name || files[0]);
  }
});

test('composed server keeps static response headers and leaves API and health routes alone', async t => {
  const { root, manifest, write } = fixture(t);
  write('main.js', 'script');
  manifest(['main.js', 'main-abcdef12.js', 'index.html'], { '/': 'index.html' });
  const baseURL = 'https://web.synthetic.invalid';
  const server = await createServer({
    dbPath: join(root, 'test.sqlite'), baseURL, secret: 'synthetic-web-host-test-over-32-characters',
    webRoot: parseWebRootConfiguration(root)!,
  });
  try {
    const request = (path: string, headers: Record<string, string> = {}, method = 'GET') =>
      server.handleRequest(new Request(baseURL + path, { method, headers }), '127.0.0.1');
    for (const method of ['GET', 'HEAD']) {
      const response = await request('/main.js', { Origin: baseURL }, method);
      assert.equal(response.status, 200);
      assertSecurityHeaders(response);
      assert.equal(response.headers.get('Cache-Control'), 'public, no-cache');
      assert.equal(response.headers.get('ETag'), etagFor('script'));
      assert.equal(response.headers.get('Content-Type'), 'text/javascript; charset=utf-8');
      assert.equal(response.headers.get('Content-Length'), '6');
      assert.equal(await response.text(), method === 'GET' ? 'script' : '');
      const conditional = await request('/main.js', { Origin: baseURL, 'If-None-Match': etagFor('script') }, method);
      assertNotModified(conditional, etagFor('script'), 'public, no-cache');
    }
    assertNotModified(await request('/main-abcdef12.js', { 'If-None-Match': '*' }),
      etagFor('script'), 'public, max-age=31536000, immutable');
    const page = await request('/', { 'If-None-Match': '*' });
    assert.equal(page.status, 200);
    assertSecurityHeaders(page);
    assert.equal(page.headers.get('Cache-Control'), 'no-store');
    assert.equal(page.headers.get('ETag'), null);
    assert.equal(await page.text(), 'home');
    for (const path of ['/health', '/v1/capabilities', '/api/auth/get-session', '/api/missing']) {
      const normal = await request(path);
      const result = await request(path, { 'If-None-Match': '*' });
      assert.equal(result.status, path === '/api/missing' ? 404 : 200, path);
      assert.equal(result.headers.get('ETag'), null);
      assert.equal(result.headers.get('Cache-Control'), 'no-store', path);
      assert.deepEqual(await result.json(), await normal.json());
    }
  } finally {
    await server.close();
  }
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
