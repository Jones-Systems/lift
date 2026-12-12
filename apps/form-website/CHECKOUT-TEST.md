# Hosted checkout test distribution

Import `withHostedCheckoutTestSite` from [build.mjs](build.mjs) in a Node 22+
test host. Call `await withHostedCheckoutTestSite({ port }, visit)` with the
integer port of the host's HTTPS listener (1024–65535) and a function
`visit({ receipt, url })`. The only option is `port`. The helper builds a fresh
site, awaits the callback and removes the site and receipt on return or error.
Finish serving the site before the callback settles.

## Host contract

- Bind the disposable service to `https://127.0.0.1:<port>` with browser-trusted
  TLS. Use that exact origin for the Form API base URL and browser origin.
  Serve `receipt.output` at the site root, including module JavaScript and
  `/assets/runtime-config.json`. The receipt itself stays outside the web root.
  Keep requests same-origin, disable caching and framing, and omit referrers.
- Use an isolated browser session already signed in to this service with its
  normal session cookie. The page never accepts credentials or tokens.
  The host supplies authentication, the disposable test commerce API, Stripe
  test configuration and any settlement handling. Keep all secrets on the server.
- Route the following requests on the same listener, preserving the browser's
  cookies, Origin, JSON bodies and idempotency keys. Keep normal authentication
  and origin checks in place.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/v1/capabilities` | Check session support |
| GET | `/v1/me` | Confirm the signed-in account before and after sensitive operations |
| GET | `/v1/entitlements` | Check membership and Sandbox purchase capabilities |
| GET | `/v1/purchases/web/catalog` | Return eligible test offers with account-bound intents and any pending plan |
| POST | `/v1/purchases/web/checkout` | Accept `{ plan, intent }` plus `resume: true` for recovery, with an `Idempotency-Key`. Return only `{ url }` |
| POST | `/api/auth/sign-out` | End the session |

## Account journey

Open the supplied `url` (`/account/`) in the top-level tab. Use it as the
test checkout success and cancellation return address. An anonymous visitor
can select **Check readiness** after signing in elsewhere on the same service.
Only a trusted click on an eligible plan or **Resume** choice can start checkout.
The page rechecks the offer and account, then accepts only an HTTPS
`checkout.stripe.com/c/pay/cs_test_…` link. It opens the link in the current tab.
Returning to the page or refreshing membership reads access from the server.
URL parameters never unlock membership. The host owns browser, API and listener
cleanup.

The normal CLI and `buildSite` keep checkout disabled. The two synthetic
helpers capture links without visiting Stripe. The cases in
[checkout-test-site.test.mjs](tests/checkout-test-site.test.mjs) and
[checkout.test.mjs](tests/checkout.test.mjs) use simulated requests and
navigation. Authenticated browser and provider behavior remain unverified.

## Opt in to the disposable Form API

On Node 24+, import `withHostedCommerceTestSite` from
[the API composition](../../services/api/src/integration/commerce/hosted-test-site.ts).
Nest it inside the website callback. The following host code assumes a fresh
provisioned [runtime fixture](../../services/api/tests/runtime-modules/fixture.ts),
a disposable auth secret, a synthetic email allowlist and an injected test
commerce configuration.

```js
await withHostedCheckoutTestSite({ port }, async site => {
  const configuration = testCommerce.configuration;
  const stripe = { ...configuration.stripe, successUrl: site.url, cancelUrl: site.url };
  return withHostedCommerceTestSite(site, {
    port, secret, emails,
    openRuntime: () => new RuntimeOwner(fixture.configuration, fixture.path),
    testCommerce: { ...testCommerce, configuration: { ...configuration, stripe } },
  }, async ({ url, handleRequest }) => {
    await runHttpsVisit({
      hostname: '127.0.0.1', port, url,
      fetch: (request, env) => handleRequest(request, env.incoming),
    });
  });
});
```

- The caller supplies `runHttpsVisit`. It owns a direct, browser-trusted HTTPS
  listener and an isolated browser. Pass the original Fetch request and Node
  incoming message, including the raw request target and TLS socket. Preserve
  each `Set-Cookie` separately. Close the browser and drain and close the
  listener before returning, including on error. The composition closes Form,
  the website helper removes its build and the fixture owner removes its database.
- Supply only `mode: 'disposable-test'`, `configuration` and `stripe` with
  explicitly injected test `secret` and `fetch` functions. Use an in-memory
  provider fixture for offline checks. The composition reads only the account
  page and seven dependencies listed in its allowlist from the supplied build.
  It rejects a different origin, return address or file digest before opening
  the runtime. It exposes no webhook or general API proxy.
- For the host's session setup, use the isolated browser on this same origin
  to POST JSON to `/api/auth/sign-up/email` with a listed `.invalid` email,
  synthetic password and name, or `/api/auth/sign-in/email` with the existing
  test email and password. The normal Form auth routes issue the cookies.
  The host returns only `{ success }` and cookies for these requests. Never
  inject a bearer, cookie or account ID into the page. Visit `url` or select
  **Check readiness** in the same browser session.
- The document uses `Referrer-Policy: same-origin` to keep referrers off
  cross-origin navigation while retaining a usable Origin for same-origin
  POSTs. Every POST requires the exact HTTPS origin. Missing, opaque and
  foreign origins are rejected.

The [in-process test](../../services/api/tests/integration/commerce-hosted-site.test.ts)
exercises this wiring with a simulated socket, browser and provider. It opens
no listener and captures the requested navigation without visiting Stripe.
