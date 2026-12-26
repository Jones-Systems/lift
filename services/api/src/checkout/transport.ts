import { stripeApiVersion, type StripeConfiguration } from './configuration.js';
import { invalid, object, ref, type Json } from './evidence.js';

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
export async function connectStripe(config: StripeConfiguration, ports: StripeTransport, stop?: AbortSignal) {
  const key = ports.secret(config.apiKeyEnv);
  if (typeof key !== 'string' || !/^(?:sk|rk)_test_[A-Za-z0-9]{16,256}$/.test(key)) return invalid();
  const send = ports.fetch ?? fetch;
  const deadline = AbortSignal.timeout(10_000);
  const signal = stop ? AbortSignal.any([stop, deadline]) : deadline;
  function prepare(path: string, operation: 'GET' | 'DELETE' | { key: string; body: URLSearchParams } = 'GET') {
    const headers = new Headers({ Authorization: 'Bearer ' + key, 'Stripe-Version': stripeApiVersion });
    if (typeof operation !== 'string') headers.set('Idempotency-Key', operation.key);
    const init: RequestInit = {
      headers, signal, redirect: 'error',
      ...(typeof operation === 'string' ? { method: operation } : { method: 'POST', body: operation.body }),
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
    cancelSubscription: (id: string) => prepare('subscriptions/' + ref(id, 'sub'), 'DELETE')(),
    disputesForCharge: (id: string) => prepare('disputes?charge=' + encodeURIComponent(id))(),
    async get(resource: 'prices' | 'checkout/sessions' | 'subscriptions' | 'charges' | 'invoices', id: string): Promise<Json> {
      const value = await prepare(resource + '/' + encodeURIComponent(id))();
      if (value.id !== id || value.livemode !== false) return invalid();
      return value;
    },
  };
}
