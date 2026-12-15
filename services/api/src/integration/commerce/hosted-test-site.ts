import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { IncomingMessage } from 'node:http';
import type { Socket } from 'node:net';
import { isAbsolute, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { RuntimeOwner } from '../../runtime-modules/admission.js';
import { strictJson } from '../../runtime-modules/configuration.js';
import { createServer } from '../../server.js';
import type { TestCommerceConfiguration } from './admission.js';
import { validateCommerceConfiguration } from './index.js';

export type HostedCheckoutDistribution = {
  url: string;
  receipt: { schema: string; output: string; files: Record<string, { bytes: number; sha256: string }> };
};
type Options = {
  port: number;
  openRuntime: () => RuntimeOwner;
  secret: string;
  emails: readonly string[];
  testCommerce: TestCommerceConfiguration;
};
type Incoming = Pick<IncomingMessage, 'url'> & {
  socket: Pick<Socket, 'localAddress' | 'localPort' | 'remoteAddress'> & { encrypted?: boolean };
};
export type HostedCommerceTestHost = {
  url: string;
  handleRequest: (request: Request, incoming: Incoming) => Promise<Response>;
};

const assets = new Map([
  ['/account/', 'text/html'], ['/assets/runtime-config.json', 'application/json'],
  ['/assets/site.css', 'text/css'], ['/assets/account.css', 'text/css'],
  ['/assets/site.mjs', 'text/javascript'], ['/assets/account.mjs', 'text/javascript'],
  ['/assets/checkout-hosted.mjs', 'text/javascript'], ['/assets/checkout-origin.mjs', 'text/javascript'],
]);
const emailAuth = new Set(['/api/auth/sign-in/email', '/api/auth/sign-up/email']);
const routes = new Map([
  ['/v1/capabilities', 'GET'], ['/v1/me', 'GET'], ['/v1/entitlements', 'GET'],
  ['/v1/purchases/web/catalog', 'GET'], ['/v1/purchases/web/checkout', 'POST'], ['/api/auth/sign-out', 'POST'],
]);
const protection = {
  'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

// Snapshot only the account entry and its dependencies. Requests never select a filesystem path.
async function readAccount(receipt: HostedCheckoutDistribution['receipt'], origin: string) {
  const { schema, output, files } = receipt;
  if (schema !== 'form.website-build/v1' || !isAbsolute(output)) throw new Error('checkout_distribution_invalid');
  const content = new Map<string, string>();
  for (const path of assets.keys()) {
    const file = path === '/account/' ? 'account/index.html' : path.slice(1);
    const expected = files[file];
    if (!expected) throw new Error('checkout_distribution_invalid');
    const bytes = await readFile(join(output, file));
    if (bytes.length !== expected.bytes || createHash('sha256').update(bytes).digest('hex') !== expected.sha256)
      throw new Error('checkout_distribution_invalid');
    content.set(path, bytes.toString('utf8'));
  }
  if (!content.get('/account/')!.includes('src="/assets/checkout-hosted.mjs"') ||
    content.get('/assets/checkout-origin.mjs') !== `export const checkoutOrigin = ${JSON.stringify(origin)};\n` ||
    !isDeepStrictEqual(strictJson(content.get('/assets/runtime-config.json')!), {
      apiBase: origin, verifiedBrowserOrigin: origin, trackingEnabled: false,
      checkout: { enabled: true, environment: 'test' }, download: null,
    })) throw new Error('checkout_origin_mismatch');
  return content;
}

// Call inside withHostedCheckoutTestSite. The host owns TLS and must drain its listener before returning.
export async function withHostedCommerceTestSite<T>(site: HostedCheckoutDistribution, options: Options,
  serve: (host: HostedCommerceTestHost) => Promise<T>): Promise<T> {
  const { port, openRuntime, secret, emails, testCommerce } = options;
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || typeof serve !== 'function' ||
    typeof openRuntime !== 'function' || typeof secret !== 'string' || secret.length < 32 ||
    !Array.isArray(emails) || !emails.length || !emails.every(email => typeof email === 'string' && email.endsWith('.invalid')) ||
    Object.keys(options).sort().join(',') !== 'emails,openRuntime,port,secret,testCommerce' ||
    testCommerce?.mode !== 'disposable-test' || Object.keys(testCommerce).sort().join(',') !== 'configuration,mode,stripe')
    throw new Error('checkout_test_configuration_invalid');
  const authority = `127.0.0.1:${port}`, origin = 'https://' + authority, url = origin + '/account/';
  const configuration = validateCommerceConfiguration(testCommerce.configuration);
  if (site.url !== url || configuration.stripe.successUrl !== url || configuration.stripe.cancelUrl !== url)
    throw new Error('checkout_origin_mismatch');
  const { fetch, secret: resolveSecret } = testCommerce.stripe;
  if (typeof fetch !== 'function' || fetch === globalThis.fetch || typeof resolveSecret !== 'function')
    throw new Error('checkout_test_transport_required');
  const registration = { mode: 'allowlist' as const, emails: [...emails] };
  const content = await readAccount(site.receipt, origin);
  const runtimeOwner = openRuntime();
  const server = await createServer({ dbPath: runtimeOwner.mainPath, runtimeOwner, baseURL: origin, secret, registration,
    testCommerce: { mode: 'disposable-test', configuration, stripe: { fetch, secret: resolveSecret } } });

  let active = true;
  const deny = (status: number) => new Response(null, { status, headers: protection });
  async function handleRequest(request: Request, incoming: Incoming): Promise<Response> {
    if (!active) return deny(503);
    const { headers, method } = request;
    const path = incoming?.url, socket = incoming?.socket;
    const source = headers.get('origin');
    if (socket?.encrypted !== true || socket.localAddress !== '127.0.0.1' || socket.localPort !== port ||
      socket.remoteAddress !== '127.0.0.1' || !path || request.url !== origin + path || headers.get('host') !== authority ||
      (source !== null && source !== origin) || (method === 'POST' && source !== origin) || headers.has('authorization') ||
      [...headers.keys()].some(name => name === 'forwarded' || name.startsWith('x-forwarded-'))) return deny(403);

    if (method === 'GET' && content.has(path)) {
      // A no-referrer document can give same-origin POSTs an opaque Origin. Never accept "null" instead.
      const policy = path === '/account/' ? 'same-origin' : 'no-referrer';
      return new Response(content.get(path), {
        headers: { ...protection, 'Referrer-Policy': policy, 'Content-Type': assets.get(path) + '; charset=utf-8' },
      });
    }
    const credentials = emailAuth.has(path);
    if ((credentials ? 'POST' : routes.get(path)) !== method) return deny(404);
    if (headers.has('sec-fetch-site') && headers.get('sec-fetch-site') !== 'same-origin') return deny(403);
    const response = await server.handleRequest(request, socket.remoteAddress);
    if (!credentials) return response;

    // Keep normal Form authentication and every session cookie, without exposing native bearer tokens.
    const cookies = new Headers(protection);
    for (const cookie of response.headers.getSetCookie()) cookies.append('Set-Cookie', cookie);
    await response.body?.cancel();
    return Response.json({ success: response.ok }, { status: response.status, headers: cookies });
  }
  try {
    return await serve({ url, handleRequest });
  } finally {
    active = false;
    content.clear();
    await server.close(false);
  }
}
