import { isAbsolute, resolve, sep } from 'node:path';
import { z } from 'zod';
import { runtimeModulesConfiguration, strictJson } from '../../runtime-modules/configuration.js';

const directory = z.string().min(2).max(4096).refine(path =>
  isAbsolute(path) && resolve(path) === path && !path.includes('\0'));
const price = z.string().regex(/^price_[A-Za-z0-9]{1,200}$/);
const schema = z.object({
  mode: z.literal('persistent-test'), livemode: z.literal(false),
  secretKey: z.string().regex(/^sk_test_[A-Za-z0-9]{16,256}$/),
  webhookSecret: z.string().regex(/^whsec_[A-Za-z0-9]{16,256}$/),
  stripeAccount: z.string().regex(/^acct_[A-Za-z0-9]{1,200}$/),
  prices: z.object({ week: price, month: price, year: price }).strict(),
  successUrl: z.string().max(2048), cancelUrl: z.string().max(2048),
  allowLoopbackHttp: z.boolean().optional(), authorityDirectory: directory, backupDirectory: directory,
}).strict().refine(input => {
  const { authorityDirectory: authority, backupDirectory: backup } = input;
  return authority !== backup && !authority.startsWith(backup + sep) && !backup.startsWith(authority + sep)
    && new Set(Object.values(input.prices)).size === 3
    && [input.successUrl, input.cancelUrl].every(value => {
      if (!/^https?:\/\/[^/]/.test(value) || /[\\\s#]/.test(value) || !URL.canParse(value)) return false;
      const url = new URL(value);
      return !url.username && !url.password && (url.protocol === 'https:' ||
        (input.allowLoopbackHttp === true && ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname)));
    });
});

export type PersistentWebTestCommerceConfig = Readonly<z.infer<typeof schema>>;

function decode(raw: unknown) {
  if (typeof raw !== 'string') return raw;
  try { return strictJson(raw); } catch { throw new Error('FORM_WEB_TEST_COMMERCE invalid'); }
}

export function parsePersistentWebTestCommerceConfig(raw: unknown): PersistentWebTestCommerceConfig | undefined {
  if (raw === undefined) return undefined;
  const parsed = schema.safeParse(decode(raw));
  if (!parsed.success) throw new Error('FORM_WEB_TEST_COMMERCE invalid');
  return Object.freeze({ ...parsed.data, prices: Object.freeze(parsed.data.prices) });
}

// Only schema-owned key names may appear in diagnostics, including for malformed input.
export function describeWebCommerceReadiness(config: unknown) {
  const missing: string[] = [];
  let value: unknown;
  try { value = decode(config); } catch { value = undefined; }
  for (const key of Object.keys(schema.shape)) {
    if (key === 'allowLoopbackHttp') continue;
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, key)) missing.push(key);
  }
  if (value && typeof value === 'object' && 'prices' in value && value.prices && typeof value.prices === 'object') {
    for (const key of Object.keys(schema.shape.prices.shape))
      if (!Object.hasOwn(value.prices, key)) missing.push('prices.' + key);
  }
  return { configured: schema.safeParse(value).success, chargesEnabled: false as const, missing };
}

// Configuration admission only. The runtime owner still owns storage, backup and migration checks.
export function admitPersistentWebTestCommerce(input: { config: unknown; runtimeModules: unknown }) {
  const config = parsePersistentWebTestCommerceConfig(input.config);
  const runtime = runtimeModulesConfiguration.safeParse(input.runtimeModules);
  if (!config || !runtime.success || runtime.data.authorityDirectory !== config.authorityDirectory)
    throw new Error('persistent_test_commerce_runtime_required');
  return Object.freeze({ config, runtimeModules: Object.freeze(runtime.data), chargesEnabled: false as const });
}
