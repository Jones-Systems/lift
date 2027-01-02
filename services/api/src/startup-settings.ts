import { z } from 'zod';

/** What each setting accepts. Shown to the operator when a setting is wrong, so never include a supplied value. */
const expected = {
  FORM_DATABASE_PATH: 'an absolute path to the database file, outside the server’s own folder and its Git checkout',
  BETTER_AUTH_SECRET: 'a private random value of at least 32 characters',
  FORM_BASE_URL: 'the server’s http:// or https:// address, without a path, sign-in details, query or fragment',
  FORM_HOST: 'an address of this computer, such as 127.0.0.1',
  FORM_PORT: 'a whole number from 1 to 65535',
  FORM_RELEASE_ID: 'up to 64 letters, digits, dots, underscores, plus signs or hyphens, starting with a letter or digit',
  FORM_REGISTRATION: '{"mode":"closed"}, {"mode":"open"} or {"mode":"allowlist","emails":[…]} with 1 to 100 email addresses',
  FORM_PROMOS: 'a JSON list of up to 100 promos, each with code, entitlement, days, maxRedemptions and expiresAt',
  FORM_PLUS_PREVIEW_ACCOUNT_IDS: 'a JSON list of up to five distinct Form account IDs (lowercase UUIDs)',
  FORM_SOCIAL_PROVIDERS: 'a JSON object with optional google, apple and facebook entries, each with clientId and clientSecret',
  FORM_LIBRARY_ROOT: 'an absolute directory of validated published library article files without symlinks',
  FORM_WEB_ROOT: 'an absolute directory path containing a valid live-manifest.json and its declared files',
  FORM_REQUIRE_SUBSCRIPTION: 'true or false',
  FORM_FREE_RELEASE: 'true or false',
  FORM_WEB_TEST_COMMERCE: 'a persistent-test JSON object with livemode false, test keys, account, prices, redirects and separate authority and backup directories',
  FORM_GROK_STT_ENABLED: 'true to turn it on',
  FORM_GROK_STT_KEY: 'the provider key, because FORM_GROK_STT_ENABLED is true',
  FORM_BROWSER_ORIGINS: 'a JSON list of up to 20 different https:// origins, without paths or wildcards',
  FORM_TRUSTED_PROXY: 'a JSON object with addresses (1 to 8 exact IP addresses) and optional header (x-forwarded-for or x-real-ip)',
  FORM_PHONE: 'a JSON object with allowCloudRequests true, accountSid, serviceSid, apiKeySid, apiKeySecret and allowedPhones',
  FORM_CREDENTIAL_MAIL: 'a JSON object with apiKey, from (a bare email address) and optional provider (postmark or resend)',
  FORM_STARTER_FIRST_PLAN: 'true or false',
  FORM_APPLE_SANDBOX_CHECKOUT: 'true or false; true also needs FORM_APPLE_PURCHASES and FORM_RUNTIME_MODULES',
  FORM_APPLE_PURCHASES: 'a JSON object with bundleId, products (each with productId, type and entitlement) and optional environment Sandbox',
  FORM_USAGE_LIMITS: 'a JSON object with policy and grants as described in usage-limits.md; it also needs FORM_ACCOUNT_DELETION or FORM_RUNTIME_MODULES',
  FORM_ACCOUNT_EXPORT: 'true or false. Enabling export requires FORM_ACCOUNT_DELETION storage',
  FORM_ACCOUNT_DELETION: 'a JSON object with ledgerPath (an absolute path outside the server’s and the database’s folders) and optional acceptRequests (true or false), without FORM_RUNTIME_MODULES',
  FORM_RUNTIME_MODULES: 'the version 1 private-modules JSON object, with authorityDirectory outside the server’s folder and apart from the database and its backups',
} as const;
export type SettingName = keyof typeof expected;

/** Names that look like settings but are none, such as misspelled ones. A name that could hold something else is not repeated. */
export function unknownSettings(env: NodeJS.ProcessEnv): string[] {
  return Object.keys(env).filter(name => /^FORM_/i.test(name) && !Object.hasOwn(expected, name))
    .map(name => /^\w{1,64}$/.test(name) ? name : 'A name that starts with FORM_');
}

/** A reason the server did not start, in Form's own fixed words. */
export class StartupError extends Error {}

/** The CLI and the embedded server must agree before either opens a database. */
export function requiresFormPlus(config: {
  freeRelease?: boolean;
  requireFormPlus?: boolean;
  webRoot?: { freeRelease?: true } | undefined;
  promos?: readonly unknown[];
  plusPreviewAccountIds?: readonly string[];
  applePurchases?: object | undefined;
  appleSandboxCheckout?: boolean;
  testCommerce?: object | undefined;
  appleLifecycle?: object;
  socialProviders?: object;
  phone?: object | undefined;
  grok?: object | undefined;
  runtimeOwner?: object | undefined;
  liveCoaching?: object;
  sourceStandardCoaching?: object;
  adaptiveChanges?: boolean;
}): boolean {
  const free = config.freeRelease === true;
  if (config.webRoot && free !== (config.webRoot.freeRelease === true))
    throw new StartupError('Build FORM_WEB_ROOT with the same FORM_FREE_RELEASE setting as the API.');
  // A website has always implied a subscription, even with the explicit switch off.
  if (!free) return !!config.webRoot || config.requireFormPlus === true;
  if (config.requireFormPlus || config.applePurchases || config.appleLifecycle || config.appleSandboxCheckout || config.testCommerce)
    throw new StartupError('FORM_FREE_RELEASE cannot be combined with FORM_REQUIRE_SUBSCRIPTION, Apple purchases or web test commerce.');
  if (config.promos?.length || config.plusPreviewAccountIds?.length)
    throw new StartupError('Remove FORM_PROMOS and FORM_PLUS_PREVIEW_ACCOUNT_IDS for a free release.');
  if (config.phone || Object.values(config.socialProviders ?? {}).some(Boolean))
    throw new StartupError('Remove FORM_PHONE and FORM_SOCIAL_PROVIDERS for an email-only free release.');
  if (config.liveCoaching || config.sourceStandardCoaching || config.adaptiveChanges)
    throw new StartupError('Disable voice coaching and adaptive changes for a free release.');
  if (config.grok || config.runtimeOwner)
    throw new StartupError('Disable FORM_GROK_STT_ENABLED and remove FORM_RUNTIME_MODULES for a free release.');
  return false;
}

export class SettingError extends StartupError {
  constructor(name: SettingName, expectation: string = expected[name]) { super(`${name} must be ${expectation}`); this.name = 'SettingError'; }
}

/** Names the wrong field, but not an unknown one: a misplaced secret can be a key. */
function location(error: unknown): string {
  const issue = error instanceof z.ZodError ? error.issues[0] : undefined;
  if (!issue) return '';
  const path = issue.path.map(part => typeof part === 'number' ? `[${part}]` : `.${String(part)}`).join('').replace(/^\./, '');
  if (issue.code === 'unrecognized_keys') return ` (${path || 'the object'} has a field that isn’t accepted)`;
  return path ? ` (check ${path})` : '';
}

export function setting<T>(name: SettingName, read: () => T): T {
  try { return read(); } catch (error) {
    if (error instanceof SettingError) throw error;
    throw new SettingError(name, expected[name] + location(error));
  }
}
