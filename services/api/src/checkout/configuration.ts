export const stripeApiVersion = '2025-02-24.acacia';
// Integer minor units; every configured Price must be USD.
export const stripeCurrency = 'usd';
export const stripeCatalog = Object.freeze({
  weekly: Object.freeze({ productId: 'form.plus.week', amount: 700, interval: 'week' }),
  monthly: Object.freeze({ productId: 'form.plus.month', amount: 2000, interval: 'month' }),
  yearly: Object.freeze({ productId: 'form.plus.year', amount: 15000, interval: 'year' }),
});
export type Plan = keyof typeof stripeCatalog;
export type StripeConfiguration = Readonly<{
  enabled: true;
  livemode: false;
  stripeAccount: string;
  prices: Readonly<Record<Plan, string>>;
  apiKeyEnv: string;
  webhookSecretEnvs: readonly string[];
  successUrl: string;
  cancelUrl: string;
}>;

const env = (name: unknown) => typeof name === 'string' && /^[A-Z][A-Z0-9_]{0,127}$/.test(name);
export function stripeConfiguration(value?: StripeConfiguration): StripeConfiguration | null {
  if (value === undefined) return null;
  if (!value || Object.keys(value).sort().join(',') !==
      'apiKeyEnv,cancelUrl,enabled,livemode,prices,stripeAccount,successUrl,webhookSecretEnvs'
    || value.enabled !== true || value.livemode !== false || !env(value.apiKeyEnv)
    || typeof value.stripeAccount !== 'string' || !/^acct_[A-Za-z0-9]{1,200}$/.test(value.stripeAccount)
    || !Array.isArray(value.webhookSecretEnvs) || value.webhookSecretEnvs.length < 1 || value.webhookSecretEnvs.length > 3
    || !value.webhookSecretEnvs.every(env) || value.webhookSecretEnvs.includes(value.apiKeyEnv)
    || !value.prices || Object.keys(value.prices).sort().join(',') !== 'monthly,weekly,yearly'
    || Object.values(value.prices).some(p => typeof p !== 'string' || !/^price_[A-Za-z0-9]{1,200}$/.test(p))
    || new Set(Object.values(value.prices)).size !== 3) throw new Error('stripe_configuration_invalid');
  for (const text of [value.successUrl, value.cancelUrl]) {
    if (typeof text !== 'string' || text.length > 2048 || !URL.canParse(text)) throw new Error('stripe_url_invalid');
    const url = new URL(text);
    if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('stripe_url_invalid');
  }
  return Object.freeze({ ...value, prices: Object.freeze({ ...value.prices }), webhookSecretEnvs: Object.freeze([...value.webhookSecretEnvs]) });
}

export function stripeNamespace(config: StripeConfiguration): string {
  return `stripe:test:${config.stripeAccount}`;
}
