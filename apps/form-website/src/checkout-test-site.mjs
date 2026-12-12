import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const config = Object.freeze({
  verifiedBrowserOrigin: 'https://account.example.test',
  apiBase: 'https://api.example.test',
  trackingEnabled: false,
  checkout: Object.freeze({ enabled: true, environment: 'test' }),
  download: null,
});

// Only the account template's containers, controls and events are needed in Node.
function element(tag, attributes = '') {
  return {
    tag, attributes: {}, events: {}, children: [], textContent: '',
    hidden: /\shidden\b/.test(attributes), disabled: /\sdisabled\b/.test(attributes),
    selector: attributes.match(/\s(data-[\w-]+)\b/)?.[1],
    addEventListener(name, handler) {
      const previous = this.events[name];
      this.events[name] = event => { previous?.(event); return handler(event); };
    },
    setAttribute(name, value) { this.attributes[name] = value; },
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
    click() { if (!this.disabled) return this.events.click(); },
    reset() {},
    querySelectorAll(selector) {
      return this.children.flatMap(child => {
        if (typeof child === 'string') return [];
        const matches = child.tag === selector || (child.selector && '[' + child.selector + ']' === selector);
        return [...(matches ? [child] : []), ...child.querySelectorAll(selector)];
      });
    },
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; },
  };
}

export function accountTestDocument(html) {
  const document = element('document');
  document.createElement = element;
  document.defaultView = element('window');
  const stack = [document];
  for (const [, close, tag, attributes] of html.matchAll(/<(\/?)(section|div|form|fieldset|button|p)\b([^>]*)>/g)) {
    if (close) {
      if (stack.pop()?.tag !== tag) throw new Error('invalid_account_markup');
    } else {
      const node = element(tag, attributes);
      node.ownerDocument = document;
      stack.at(-1).append(node);
      stack.push(node);
    }
  }
  const root = document.querySelector('[data-account]');
  if (!root || stack.length !== 1) throw new Error('invalid_account_markup');
  return root;
}

// fetchImpl(url, init) owns the synthetic session and returns a fetch-compatible
// response from an in-memory API. Runtime files and checkout links never go to it.
export function createCheckoutTestAdapter(options) {
  const fetchImpl = options?.fetchImpl;
  if (typeof fetchImpl !== 'function' || fetchImpl === globalThis.fetch ||
      Object.keys(options).join(',') !== 'fetchImpl') throw new TypeError('synthetic_transport_required');
  return {
    config,
    async bind(receipt) {
      const html = await readFile(join(receipt.output, 'account/index.html'), 'utf8');
      const entry = html.match(/<script type="module" src="(\/assets\/checkout-browser\.mjs)"><\/script>/)?.[1];
      if (!entry) throw new Error('missing_account_entry');
      const { mountTestAccount } = await import(pathToFileURL(join(receipt.output, entry)).href);
      const transport = async (url, init) => {
        if (url === '/assets/runtime-config.json') {
          return new Response(await readFile(join(receipt.output, url)));
        }
        if (new URL(url).origin !== config.apiBase) throw new Error('unexpected_checkout_origin');
        return fetchImpl(url, init);
      };
      return {
        receipt, html,
        async openAccount() {
          const root = accountTestDocument(html), opened = [];
          const adapter = await mountTestAccount(root, transport, url => opened.push(url));
          return { root, adapter, opened };
        },
      };
    },
  };
}

const catalog = '/v1/purchases/web/catalog', checkout = '/v1/purchases/web/checkout';
const hosted = 'https://checkout.stripe.com/c/pay/cs_test_Synthetic123#opaque';
const accountId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const identity = { accountId, appAccountToken: accountId };
const offer = { plan: 'monthly', label: 'Monthly', priceLabel: '$20.00 USD / month' };

// The fixture owns authentication and settlement. No cookie, return parameter,
// or checkout response supplies an entitlement to the page.
export function createCheckoutFixture() {
  let signedIn = false, pending = false, paid = false;
  const calls = [];
  async function fetchImpl(url, init) {
    const { pathname } = new URL(url);
    calls.push({ url, pathname, init });
    if (pathname === '/v1/capabilities') return Response.json({ authentication: {
      emailPassword: { status: 'configured_unverified', registration: 'closed', passwordRecovery: 'unconfigured', emailChange: 'unconfigured' },
      session: { transport: 'signed_bearer_or_cookie', expiresInSeconds: 604800 },
    } });
    if (!signedIn) return Response.json({}, { status: 401 });
    if (pathname === '/v1/me') return Response.json({ ...identity, profile: { name: 'Sample', revision: 0 },
      preferences: { revision: 0 }, onboarding: { status: 'draft', revision: 0 } });
    if (pathname === '/v1/entitlements') return Response.json({
      ...identity, active: paid ? ['form_plus'] : [],
      grants: paid ? [{ id: 'b'.repeat(64), entitlement: 'form_plus', active: true, source: 'stripe', environment: 'test',
        grantedAt: '2026-01-01T00:00:00.000Z', expiresAt: '2027-01-01T00:00:00.000Z' }] : [],
      purchases: { status: 'configured_unverified', environment: 'Sandbox', chargesEnabled: false,
        verification: 'apple_jws_offline', onlineCertificateRevocation: false },
    });
    const intent = pending ? 'd'.repeat(64) : 'c'.repeat(64);
    if (pathname === catalog) return Response.json({ accountId, environment: 'test',
      plans: [{ ...offer, intent }], ...(pending ? { resume: 'monthly' } : {}) });
    if (pathname === checkout) {
      const body = JSON.parse(init.body);
      if (paid || body.plan !== offer.plan || body.intent !== intent || pending !== (body.resume === true) ||
          Object.keys(body).length !== (pending ? 3 : 2) || !init.headers['Idempotency-Key']) {
        return Response.json({}, { status: 409 });
      }
      pending = true;
      return Response.json({ url: hosted });
    }
    if (pathname === '/api/auth/sign-out') {
      signedIn = false;
      return Response.json({ success: true });
    }
    throw new Error('unexpected_endpoint');
  }
  return {
    fetchImpl, calls, authenticate() { signedIn = true; }, settle() { pending = false; paid = true; },
    posts: () => calls.filter(call => call.pathname === checkout).map(call => call.init),
  };
}

// Only serve the built account page and its dependencies. This listener has no
// upstream, cookie jar, credential endpoints or caller-selectable destination.
export async function visitCheckoutBrowser({ receipt }, fixture, visit) {
  const host = '127.0.0.1';
  const assets = new Map([
    ['/account/', 'text/html'], ['/assets/runtime-config.json', 'application/json'],
    ...['site', 'account', 'checkout-browser'].map(name => ['/assets/' + name + '.mjs', 'text/javascript']),
    ...['site', 'account'].map(name => ['/assets/' + name + '.css', 'text/css']),
  ]);
  const routes = new Map([
    ['/v1/capabilities', 'GET'], ['/v1/me', 'GET'], ['/v1/entitlements', 'GET'],
    [catalog, 'GET'], [checkout, 'POST'], ['/api/auth/sign-out', 'POST'],
  ]);
  const server = createServer(async (request, response) => {
    const authority = host + ':' + server.address().port;
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', "default-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
    response.setHeader('X-Form-Checkout-Test', 'synthetic');
    const reject = () => response.writeHead(400).end();
    try {
      const { headers, method, url } = request;
      if (headers.host !== authority || (headers.origin && headers.origin !== 'http://' + authority)) return reject();
      const path = url.split('?')[0];
      if (method === 'GET' && assets.has(path)) {
        const file = path === '/account/' ? 'account/index.html' : path.slice(1);
        const bytes = await readFile(join(receipt.output, file));
        return response.writeHead(200, { 'Content-Type': assets.get(path) + '; charset=utf-8' }).end(bytes);
      }
      const prefix = '/_checkout-test';
      const endpoint = url.slice(prefix.length);
      if (!url.startsWith(prefix) || routes.get(endpoint) !== method || headers.cookie || headers.authorization ||
          headers['x-form-checkout-test'] !== 'synthetic') return reject();
      const init = { method, headers: { 'Idempotency-Key': headers['idempotency-key'] } };
      if (method === 'POST') {
        if (headers['content-type'] !== 'application/json') return reject();
        init.body = '';
        for await (const chunk of request) {
          if (init.body.length + chunk.length > 1024) return reject();
          init.body += chunk;
        }
      }
      const result = await fixture.fetchImpl(config.apiBase + endpoint, init);
      const body = await result.text();
      response.writeHead(result.status, { 'Content-Type': 'application/json' }).end(body);
    } catch {
      reject();
    }
  });
  try {
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, host, resolve));
    const url = 'http://' + host + ':' + server.address().port + '/account/';
    return await visit({ url, receipt, fixture });
  } finally {
    if (server.listening) await new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    });
  }
}
