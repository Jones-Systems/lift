import { BlockList, isIP } from 'node:net';
import { isAbsolute, resolve } from 'node:path';
import { z } from 'zod';

export { registration as registrationConfiguration } from './schemas.js';
export const accountExportConfiguration = z.boolean().default(false);

export const nonBlankSecret = z.string().regex(/\S/);
export const authSecretConfiguration = nonBlankSecret.min(32);
const clientId = z.string().trim().min(1).max(512);
const clientSecret = nonBlankSecret.max(8192);
export const facebookConfiguration = z.object({
  clientId, clientSecret, disableSignUp: z.boolean().optional(), limitedLogin: z.boolean().optional(),
}).strict().refine(value => !value.limitedLogin || /^[1-9][0-9]*$/.test(value.clientId),
  { path: ['clientId'], message: 'Limited Login requires a numeric Facebook app ID.' });
export const socialProviderConfiguration = z.object({
  google: z.object({ clientId, clientSecret, disableSignUp: z.boolean().optional() }).strict().optional(),
  facebook: facebookConfiguration.optional(),
  apple: z.object({ clientId, clientSecret, appBundleIdentifier: clientId.optional(), disableSignUp: z.boolean().optional() }).strict().optional(),
}).strict();

export const browserOrigin = z.string().min(1).max(2048).refine(value => {
  try {
    const url = new URL(value);
    return !value.includes('*') && url.protocol === 'https:' && !url.username && !url.password
      && url.pathname === '/' && !url.search && !url.hash && url.origin === value;
  } catch { return false; }
}, { message: 'Supply one exact HTTPS browser origin without a path, credentials, query, fragment or wildcard.' });
export const browserOriginsConfiguration = z.array(browserOrigin).max(20).refine(origins => new Set(origins).size === origins.length,
  { message: 'Browser origins must be unique.' });

/** The note beside the database that names its deletion ledger. It exists once deletion has been set up. */
export const witnessPath = (dbPath: string) => `${dbPath}.deletion-ledger.json`;
/** Whole-account deletion. The ledger file records which accounts are closed, separately from the main database. */
export const accountDeletionConfiguration = z.object({
  ledgerPath: z.string().min(1).max(4096).refine(path => isAbsolute(path) && resolve(path) === path && !path.includes('\0')),
  // false stops new deletions while confirmed ones still finish and closed accounts stay closed.
  acceptRequests: z.boolean().default(true),
}).strict();

const ipFamily = (value: string): 'ipv4' | 'ipv6' | null => value.includes('%') ? null : isIP(value) === 4 ? 'ipv4' : isIP(value) === 6 ? 'ipv6' : null;
export const trustedProxyConfiguration = z.object({
  addresses: z.array(z.string().refine(value => ipFamily(value) !== null, { message: 'Supply exact proxy IP addresses.' })).min(1).max(8),
  header: z.enum(['x-forwarded-for', 'x-real-ip']).default('x-forwarded-for'),
}).strict();
export type TrustedProxyConfiguration = z.input<typeof trustedProxyConfiguration>;

/** Returns the address that request limits count: the direct peer, unless that peer is the configured proxy and names a visitor. */
export function clientAddressReader(input?: TrustedProxyConfiguration): (peerAddress: string, headers: Headers) => string {
  if (input === undefined) return peerAddress => peerAddress;
  const { addresses, header } = trustedProxyConfiguration.parse(input);
  const proxies = new BlockList();
  for (const address of addresses) proxies.addAddress(address, ipFamily(address)!);
  return (peerAddress, headers) => {
    const family = ipFamily(peerAddress);
    if (!family || !proxies.check(peerAddress, family)) return peerAddress;
    // The proxy adds the last entry. Earlier entries came from the visitor and could be invented.
    const visitor = headers.get(header)?.split(',').at(-1)?.trim() ?? '';
    return ipFamily(visitor) ? visitor : peerAddress;
  };
}

export { runtimeModulesConfiguration, parseRuntimeModules } from './runtime-modules/configuration.js';
