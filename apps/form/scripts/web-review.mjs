import { randomBytes, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdtemp, readFile, realpath, rm, stat } from 'node:fs/promises';
import { createServer, request as requestHttp } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { startBackend } from '../../../services/api/tests/e2e/native-backend.ts';

const [exportPath, portText, mode = 'seeded', ...extra] = process.argv.slice(2);
const port = Number(portText);
if (!exportPath || !/^[0-9]+$/.test(portText ?? '') || port < 1024 || port > 65535 ||
    !['seeded', 'empty'].includes(mode) || extra.length) {
  throw new Error('Usage: web-review.mjs <Expo web export directory> <loopback port> [seeded|empty]');
}

const localHost = `127.0.0.1:${port}`;
const publicOrigin = process.env.FORM_REVIEW_TAILSCALE_ORIGIN;
const ownerLogin = process.env.FORM_REVIEW_TAILSCALE_LOGIN;
const origin = publicOrigin ?? `http://${localHost}`;
const browser = new URL(origin);
if (publicOrigin !== undefined || ownerLogin !== undefined) {
  if (browser.protocol !== 'https:' || browser.origin !== publicOrigin ||
      !browser.hostname.endsWith('.ts.net') || !ownerLogin || /[\s,]/.test(ownerLogin)) {
    throw new Error('Hosted review requires an exact Tailscale HTTPS origin and one owner login');
  }
}
const webRoot = await realpath(exportPath);
await stat(join(webRoot, 'index.html'));
const { account } = JSON.parse(await readFile(new URL('../e2e/journeys.json', import.meta.url), 'utf8'));
const scratch = await mkdtemp(join(tmpdir(), 'form-web-review-'));
const shutdown = new AbortController();
const stop = () => shutdown.abort();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function forward(request, response, apiOrigin) {
  const headers = Object.fromEntries(
    ['accept', 'authorization', 'content-type', 'content-length', 'idempotency-key', 'x-form-manual-retention']
      .filter(name => request.headers[name] !== undefined)
      .map(name => [name, request.headers[name]]),
  );
  if (request.headers.origin === origin) headers.origin = apiOrigin;
  const upstream = requestHttp(new URL(apiOrigin), {
    path: request.url,
    method: request.method,
    headers,
    timeout: 20_000,
  });
  upstream.on('response', incoming => {
    for (const name of ['content-type', 'set-auth-token', 'retry-after']) {
      if (incoming.headers[name] !== undefined) response.setHeader(name, incoming.headers[name]);
    }
    response.writeHead(incoming.statusCode ?? 502);
    incoming.pipe(response);
  });
  upstream.on('timeout', () => upstream.destroy(new Error('Fixture timed out')));
  upstream.on('error', () => {
    if (response.headersSent) response.destroy();
    else response.writeHead(502).end('Fixture unavailable');
  });
  request.on('error', () => upstream.destroy());
  response.on('close', () => upstream.destroy());
  request.pipe(upstream);
}

async function serveAsset(path, method, response) {
  const assetPath = resolve(webRoot, path === '/' ? 'index.html' : `.${path}`);
  const actual = await realpath(assetPath);
  const location = relative(webRoot, actual);
  const type = contentTypes[extname(actual)];
  if (location === '..' || location.startsWith(`..${sep}`) || isAbsolute(location) || !type ||
      !(await stat(actual)).isFile()) {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, { 'Content-Type': type });
  if (method === 'HEAD') response.end();
  else createReadStream(actual).on('error', () => response.destroy()).pipe(response);
}

async function seed(apiOrigin) {
  let token;
  async function write(path, body, method = 'POST') {
    const headers = {
      Origin: apiOrigin,
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    const response = await fetch(apiOrigin + path, {
      method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Fixture seed failed at ${path} (${response.status})`);
    return response;
  }
  const signup = await write('/api/auth/sign-up/email', account);
  token = signup.headers.get('set-auth-token');
  if (!token) throw new Error('Fixture signup returned no session token');
  const draft = await write('/v1/me/onboarding', {
    expectedRevision: 0,
    step: 'review',
    answers: { goals: ['Build strength'], trainingBackground: 'new', injuryHistory: 'None' },
    preferences: { coachVoice: 'calm', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['Dumbbells'] },
  }, 'PATCH');
  const { revision } = await draft.json();
  await write('/v1/me/onboarding/complete', { expectedRevision: revision });
  await write('/v1/plans/first', { profileRevision: 1, preferencesRevision: 1 });
  await write('/api/auth/sign-out', {});
}

let fixture;
let server;
try {
  fixture = await startBackend({
    origin: 'http://127.0.0.1:0',
    controlPort: 0,
    allowEmail: account.email,
    controlToken: randomBytes(32).toString('base64url'),
    root: join(scratch, 'data'),
    ready: join(scratch, 'ready.json'),
  }, shutdown.signal);
  if (mode === 'seeded') await seed(fixture.origin);
  shutdown.signal.throwIfAborted();

  server = createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    if ((request.headers.host !== localHost && request.headers.host !== browser.host) ||
        (ownerLogin !== undefined && request.headers['tailscale-user-login'] !== ownerLogin) ||
        (request.headers.origin !== undefined && request.headers.origin !== origin) ||
        !request.url?.startsWith('/') || request.url.startsWith('//')) {
      response.writeHead(403).end('Preview origin required');
      return;
    }
    try {
      const path = decodeURIComponent(new URL(request.url, origin).pathname);
      if (path.startsWith('/v1/') || path.startsWith('/api/auth/')) {
        if (request.method !== 'GET' && request.method !== 'HEAD' && request.headers.origin !== origin) {
          response.writeHead(403).end('Preview origin required');
          return;
        }
        forward(request, response, fixture.origin);
      } else if (!['GET', 'HEAD'].includes(request.method)) {
        response.writeHead(405).end('Method not allowed');
      } else {
        await serveAsset(path, request.method, response);
      }
    } catch {
      if (response.headersSent) response.destroy();
      else response.writeHead(404).end('Not found');
    }
  });
  await new Promise((ready, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', ready);
  });
  process.stdout.write(`Form browser review ready at ${origin} (${mode})\n`);
  if (!shutdown.signal.aborted) {
    await new Promise(done => shutdown.signal.addEventListener('abort', done, { once: true }));
  }
} finally {
  try {
    if (server?.listening) {
      const closed = new Promise((done, reject) => server.close(error => error ? reject(error) : done()));
      server.closeAllConnections();
      await closed;
    }
  } finally {
    await fixture?.stop();
    await rm(scratch, { recursive: true });
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
}
