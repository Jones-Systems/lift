import { stripeApiVersion, type StripeConfiguration } from './configuration.js';
import { invalid, object, type Json } from './evidence.js';

export type StripeTransport = Readonly<{
  secret: (environmentReference: string) => string | undefined;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
}>;
export type StripeClient = Awaited<ReturnType<typeof connectStripe>>;

export function signingSecrets(config: StripeConfiguration, ports: StripeTransport): string[] {
  return config.webhookSecretEnvs.map(k => ports.secret(k))
    .filter((s): s is string => typeof s === 'string' && /^whsec_[A-Za-z0-9]{16,256}$/.test(s));
}

// A single operation keeps the same test key across account verification and all reads/writes.
export async function connectStripe(config: StripeConfiguration, ports: StripeTransport) {
  const key = ports.secret(config.apiKeyEnv);
  if (typeof key !== 'string' || !/^(?:sk|rk)_test_[A-Za-z0-9]{16,256}$/.test(key)) return invalid();
  const send = ports.fetch ?? fetch;
  const signal = AbortSignal.timeout(10_000);
  function prepare(path: string, checkout?: { key: string; body: URLSearchParams }) {
    const headers = new Headers({ Authorization: 'Bearer ' + key, 'Stripe-Version': stripeApiVersion });
    if (checkout) headers.set('Idempotency-Key', checkout.key);
    const init: RequestInit = {
      headers, signal, redirect: 'error',
      ...(checkout ? { method: 'POST', body: checkout.body } : { method: 'GET' }),
    };
    // A timeout during preflight must fail before the caller commits a new reservation.
    signal.throwIfAborted();
    return async (): Promise<Json> => {
      const response = await send('https://api.stripe.com/v1/' + path, init);
      if (!response.ok) return invalid();
      return object(await response.json());
    };
  }
  const owner = await prepare('account')();
  if (owner.object !== 'account' || owner.id !== config.stripeAccount) return invalid();
  return {
    prepareCreate: (key: string, body: URLSearchParams) => prepare('checkout/sessions', { key, body }),
    disputesForCharge: (id: string) => prepare('disputes?charge=' + encodeURIComponent(id))(),
    async get(resource: 'prices' | 'checkout/sessions' | 'subscriptions' | 'charges' | 'invoices', id: string): Promise<Json> {
      const value = await prepare(resource + '/' + encodeURIComponent(id))();
      if (value.id !== id || value.livemode !== false) return invalid();
      return value;
    },
  };
}
