import { parseRuntimeModules, strictJson } from './runtime-modules/configuration.js';
import { plusPreviewAccounts } from './plus-preview.js';
import { assertSeparate } from './runtime-modules/files.js';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { promoDefinition } from './schemas.js';
import { accountExportConfiguration, registrationConfiguration, accountDeletionConfiguration, authSecretConfiguration, browserOriginsConfiguration, socialProviderConfiguration, trustedProxyConfiguration, witnessPath } from './configuration.js';
import { createCredentialMail, credentialMailConfiguration } from './credentials/https-mail.js';
import { phoneConfiguration } from './phone/provider.js';
import { validateAppleConfiguration } from './purchases/configuration.js';
import { parseUsageLimitsSettings } from './usage-limits/settings.js';
import { loadLibrary } from './library/loader.js';
import { parseWebRootConfiguration } from './web/configuration.js';
import { describeWebCommerceReadiness, parsePersistentWebTestCommerceConfig } from './integration/commerce/persistent-test-admission.js';
import { assertDatabasePath, assertExternalRuntimeDatabase } from './runtime-path.js';
import { operatorReason, reportCrashes, startupReason, writeLine } from './safe-output.js';
import { checkStartup, listenerReason } from './startup-check.js';
import type { LedgerSetUp } from './lifecycle/deletion-composition.js';
import { SettingError, StartupError, requiresFormPlus, setting, unknownSettings, type SettingName } from './startup-settings.js';

function jsonConfiguration(name: SettingName, fallback: unknown): unknown {
  const value = process.env[name];
  if (value === undefined) return fallback;
  if (value.length > 64 * 1024) throw new SettingError(name, 'at most 64 KiB of JSON');
  try { return strictJson(value); } catch { throw new SettingError(name, 'valid JSON without repeated keys'); }
}

function readPlusPreviewAccountIds() {
  return setting('FORM_PLUS_PREVIEW_ACCOUNT_IDS', () =>
    plusPreviewAccounts.parse(jsonConfiguration('FORM_PLUS_PREVIEW_ACCOUNT_IDS', [])));
}

function readStartupConfiguration() {
  // Only a warning, because the server may share its environment with something else.
  for (const name of unknownSettings(process.env)) writeLine(`Warning: ${name} is not a setting of this server and does nothing. Check its spelling.`);
  const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const dbPath = setting('FORM_DATABASE_PATH', () => {
    const path = z.string().parse(process.env.FORM_DATABASE_PATH);
    assertExternalRuntimeDatabase(path, sourceRoot);
    return path;
  });
  const baseURL = setting('FORM_BASE_URL', () => {
    const value = z.string().parse(process.env.FORM_BASE_URL), url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) throw new Error('Exact base origin required');
    return value;
  });
  const secret = setting('BETTER_AUTH_SECRET', () => authSecretConfiguration.parse(process.env.BETTER_AUTH_SECRET));
  const release = setting('FORM_RELEASE_ID', () => z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/).optional().parse(process.env.FORM_RELEASE_ID || undefined));
  // Node takes an empty address for every address of this computer.
  const hostname = setting('FORM_HOST', () => z.string().min(1).parse(process.env.FORM_HOST ?? '127.0.0.1'));
  const port = setting('FORM_PORT', () => z.coerce.number().int().min(1).max(65535).parse(process.env.FORM_PORT ?? '8766'));
  const registrationConfig = setting('FORM_REGISTRATION', () => registrationConfiguration.parse(jsonConfiguration('FORM_REGISTRATION', { mode: 'closed' })));
  const promos = setting('FORM_PROMOS', () => z.array(promoDefinition).max(100).parse(jsonConfiguration('FORM_PROMOS', [])));
  const socialProviders = setting('FORM_SOCIAL_PROVIDERS', () => socialProviderConfiguration.parse(jsonConfiguration('FORM_SOCIAL_PROVIDERS', {})));
  const libraryRoot = process.env.FORM_LIBRARY_ROOT;
  const webRoot = setting('FORM_WEB_ROOT', () => parseWebRootConfiguration(process.env.FORM_WEB_ROOT));
  const requireFormPlus = setting('FORM_REQUIRE_SUBSCRIPTION', () => z.boolean().parse(jsonConfiguration('FORM_REQUIRE_SUBSCRIPTION', false)));
  const freeRelease = setting('FORM_FREE_RELEASE', () => z.enum(['true', 'false']).parse(process.env.FORM_FREE_RELEASE ?? 'false') === 'true');
  const webCommerce = setting('FORM_WEB_TEST_COMMERCE', () => {
    const testConfig = parsePersistentWebTestCommerceConfig(process.env.FORM_WEB_TEST_COMMERCE);
    return testConfig && describeWebCommerceReadiness(testConfig);
  });
  const grok = process.env.FORM_GROK_STT_ENABLED === 'true' ? {
    apiKey: setting('FORM_GROK_STT_KEY', () => z.string().min(1).max(8192).parse(process.env.FORM_GROK_STT_KEY)), allowCloudRequests: true as const,
  } : undefined;
  const trustedOrigins = setting('FORM_BROWSER_ORIGINS', () => browserOriginsConfiguration.parse(jsonConfiguration('FORM_BROWSER_ORIGINS', [])));
  const proxyInput = jsonConfiguration('FORM_TRUSTED_PROXY', undefined);
  const trustedProxy = proxyInput === undefined ? undefined : setting('FORM_TRUSTED_PROXY', () => trustedProxyConfiguration.parse(proxyInput));
  const phoneInput = jsonConfiguration('FORM_PHONE', undefined);
  const phone = phoneInput === undefined ? undefined : setting('FORM_PHONE', () => phoneConfiguration.parse(phoneInput));
  const mailInput = jsonConfiguration('FORM_CREDENTIAL_MAIL', undefined);
  const credentialMail = mailInput === undefined ? undefined : setting('FORM_CREDENTIAL_MAIL', () => credentialMailConfiguration.parse(mailInput));
  const starterFirstPlan = setting('FORM_STARTER_FIRST_PLAN', () => z.boolean().parse(jsonConfiguration('FORM_STARTER_FIRST_PLAN', false)));
  const appleSandboxCheckout = setting('FORM_APPLE_SANDBOX_CHECKOUT', () => z.boolean().parse(jsonConfiguration('FORM_APPLE_SANDBOX_CHECKOUT', false)));
  const appleInput = jsonConfiguration('FORM_APPLE_PURCHASES', undefined);
  const applePurchases = appleInput === undefined ? undefined : setting('FORM_APPLE_PURCHASES', () => validateAppleConfiguration(appleInput));
  const modules = setting('FORM_RUNTIME_MODULES', () => parseRuntimeModules(jsonConfiguration('FORM_RUNTIME_MODULES', undefined), true));
  setting('FORM_APPLE_SANDBOX_CHECKOUT', () => {
    if (appleSandboxCheckout && (!modules || !applePurchases)) throw new Error('Sandbox checkout requires configured purchases and runtime storage');
  });
  const usageInput = jsonConfiguration('FORM_USAGE_LIMITS', undefined);
  const usageLimits = usageInput === undefined ? undefined : setting('FORM_USAGE_LIMITS', () => parseUsageLimitsSettings(usageInput));
  if (modules) setting('FORM_RUNTIME_MODULES', () => {
    if (modules.authorityDirectory === sourceRoot || modules.authorityDirectory.startsWith(sourceRoot + '/'))
      throw new Error('Authority must be outside deployment source');
    assertSeparate(modules.authorityDirectory, dbPath);
  });
  const deletionInput = jsonConfiguration('FORM_ACCOUNT_DELETION', undefined);
  // Without the setting, a restored database could reopen deleted accounts.
  if (deletionInput === undefined && existsSync(witnessPath(dbPath)))
    throw new SettingError('FORM_ACCOUNT_DELETION', 'set, because account deletion was set up for this database');
  const accountDeletion = deletionInput === undefined ? undefined : setting('FORM_ACCOUNT_DELETION', () => {
    const value = accountDeletionConfiguration.parse(deletionInput);
    // Each keeps its own list of closed accounts, and runtime modules open Community, whose accounts cannot be deleted yet.
    if (modules) throw new Error('Account deletion is not available with runtime modules');
    assertExternalRuntimeDatabase(value.ledgerPath, sourceRoot);
    assertSeparate(dirname(value.ledgerPath), dbPath);
    return value;
  });
  const accountExport = setting('FORM_ACCOUNT_EXPORT', () =>
    accountExportConfiguration.parse(jsonConfiguration('FORM_ACCOUNT_EXPORT', undefined)));
  if (accountExport && !accountDeletion) throw new SettingError('FORM_ACCOUNT_EXPORT');
  // Either one adds the usage tables and the list of closed accounts that limits need.
  if (usageLimits && !modules && !accountDeletion) setting('FORM_USAGE_LIMITS', () => { throw new Error('Usage limits require account storage'); });
  return { dbPath, secret, baseURL, release, hostname, port, libraryRoot, registrationConfig, promos, socialProviders, webRoot, webCommerce, requireFormPlus,
    freeRelease,
    grok, trustedOrigins, trustedProxy, phone, credentialMail, starterFirstPlan, applePurchases, appleSandboxCheckout, usageLimits, modules, accountDeletion, accountExport };
}

function readAccess(config: ReturnType<typeof readStartupConfiguration>) {
  const { freeRelease, requireFormPlus, webRoot, promos, applePurchases, appleSandboxCheckout, webCommerce,
    socialProviders, phone, grok, modules } = config;
  const plusPreviewAccountIds = readPlusPreviewAccountIds();
  const formPlusRequired = requiresFormPlus({ freeRelease, requireFormPlus, webRoot, promos, plusPreviewAccountIds,
    applePurchases, appleSandboxCheckout, testCommerce: webCommerce, socialProviders, phone, grok, runtimeOwner: modules });
  return { formPlusRequired, plusPreviewAccountIds };
}

async function openDeletion(configuration: NonNullable<ReturnType<typeof readStartupConfiguration>['accountDeletion']>, dbPath: string) {
  const { openAccountDeletion } = await import('./lifecycle/deletion-composition.js');
  // The operator has to know which file to restore or which command to run.
  try { return openAccountDeletion(configuration, dbPath); } catch (error) { throw new StartupError(operatorReason(error)); }
}

async function compose(configuration = readStartupConfiguration()) {
  const { plusPreviewAccountIds } = readAccess(configuration);
  const { RuntimeOwner } = await import('./runtime-modules/admission.js');
  const { createServer } = await import('./server.js');
  const { dbPath, secret, baseURL, release, hostname, port, registrationConfig, promos, socialProviders, webRoot,
    grok, trustedOrigins, trustedProxy, phone, credentialMail, starterFirstPlan, applePurchases, appleSandboxCheckout, usageLimits, modules, accountDeletion } = configuration;

  assertDatabasePath(dbPath);
  const owner = modules ? new RuntimeOwner(modules, dbPath) : undefined;
  const deletion = accountDeletion ? await openDeletion(accountDeletion, dbPath) : undefined;
  let server: Awaited<ReturnType<typeof createServer>>;
  try {
    server = await createServer({ dbPath, secret, baseURL, ...(release ? { release } : {}), ...(owner ? { runtimeOwner: owner } : {}), ...deletion?.server,
      ...(configuration.libraryRoot !== undefined ? { libraryRoot: configuration.libraryRoot } : {}),
      publicStagedLifecycleEnabled: configuration.accountExport,
      freeRelease: configuration.freeRelease, requireFormPlus: configuration.requireFormPlus, starterFirstPlan, appleSandboxCheckout, registration: registrationConfig, promos, trustedOrigins, socialProviders: {
        ...(socialProviders.google ? { google: socialProviders.google } : {}),
        ...(socialProviders.apple ? { apple: socialProviders.apple } : {}),
        ...(socialProviders.facebook ? { facebook: socialProviders.facebook } : {}),
      }, ...(webRoot ? { webRoot } : {}), ...(grok ? { grok } : {}), ...(phone ? { phone } : {}), ...(trustedProxy ? { trustedProxy } : {}),
      ...(credentialMail ? { credentialMail: createCredentialMail(credentialMail) } : {}), ...(applePurchases ? { applePurchases } : {}),
      plusPreviewAccountIds, ...(usageLimits ? { usageLimits } : {}) });
  } catch (error) {
    owner?.close(false); deletion?.close();
    throw error;
  }
  return { server, hostname, port };
}

async function start(): Promise<void> {
  // A stop can arrive before the server is ready. It then closes without serving, so that nothing stays locked.
  let stopping = false, shutdown = async (): Promise<void> => {};
  const stop = () => { if (!stopping) { stopping = true; void shutdown(); } };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  const { startListener } = await import('./runtime-modules/composition.js');
  const { serve } = await import('@hono/node-server');
  if (stopping) return;
  const { server, hostname, port } = await compose();
  if (stopping) return void await server.stop(0);
  const listener = await startListener(server, () => serve({ hostname, port, fetch: (request, env) => {
    return server.handleRequest(request, env.incoming.socket.remoteAddress ?? 'unknown');
  } }));
  // A server that never listened, such as when its port is taken, has served nobody. It closes normally, so that nothing stays locked.
  let listened = false;
  listener.once('listening', () => {
    listened = true;
    const address = listener.address();
    if (address && typeof address === 'object') process.stdout.write(`Form is ready on http://${address.family === 'IPv6' ? `[${address.address}]` : address.address}:${address.port}\n`);
  });
  // The process ends either way. Without its database it could only refuse every request.
  listener.on('error', error => { try { server.close(!listened); } finally { writeLine(`Form listener failed: ${listenerReason(error, port)}`); process.exit(1); } });
  shutdown = async () => {
    const answered = new Promise(resolve => listener.close(resolve));
    if ('closeIdleConnections' in listener) listener.closeIdleConnections();
    try { await server.stop(5000); } catch { process.exitCode = 1; console.error('Form clean shutdown failed'); }
    if ('closeIdleConnections' in listener) listener.closeIdleConnections();
    // The last answers get a moment to be sent. Whatever still runs after that can no longer save anything.
    await Promise.race([answered, delay(1000)]);
    process.exit();
  };
}

/** Which of the two set-ups the operator asked for. Neither is guessed: undefined continues one that is already recorded. */
function ledgerSetUp(options: readonly string[]): LedgerSetUp | null {
  if (options.length === 0) return undefined;
  if (options.length === 1 && options[0] === '--first-time') return 'first-time';
  const [name, ledger, count, closedAccounts] = options;
  if (options.length !== 4 || name !== '--ledger' || count !== '--closed-accounts') return null;
  const record = z.object({ ledger: z.uuid(), closedAccounts: z.string().regex(/^\d{1,9}$/).transform(Number) }).safeParse({ ledger, closedAccounts });
  return record.success ? record.data : null;
}

reportCrashes('Form stopped');
const args = process.argv.slice(2);
const setUp = args[0] === '--set-up-account-deletion' ? ledgerSetUp(args.slice(1)) : null;
if (args.length === 0) {
  try { await start(); } catch (error) {
    const reason = startupReason(error);
    if (!reason) throw error;
    writeLine(`Form did not start: ${reason}`);
    process.exit(1);
  }
} else if (args.length === 1 && args[0] === '--check-config') {
  try {
    const config = readStartupConfiguration();
    const { formPlusRequired, plusPreviewAccountIds } = readAccess(config);
    setting('FORM_LIBRARY_ROOT', () => loadLibrary(config.libraryRoot));
    await checkStartup(config);
    process.stdout.write(JSON.stringify({
      check: 'startup-config-preflight',
      valid: true,
      registration: config.registrationConfig.mode,
      ...(config.accountExport ? { accountExportEnabled: true } : {}),
      runtimeModulesConfigured: config.modules !== undefined,
      promosConfigured: config.promos.length > 0,
      ...(plusPreviewAccountIds.length ? { plusPreviewConfigured: true } : {}),
      browserOriginsConfigured: config.trustedOrigins.length > 0,
      trustedProxyConfigured: config.trustedProxy !== undefined,
      starterPlanEnabled: config.starterFirstPlan,
      googleConfigured: config.socialProviders.google !== undefined,
      appleSignInConfigured: config.socialProviders.apple !== undefined,
      ...(config.socialProviders.facebook ? { facebookConfigured: true } : {}),
      ...(config.webRoot ? { webRootConfigured: true } : {}),
      ...(config.freeRelease ? { freeRelease: true, formPlusRequired,
        accountDeletionAccepting: config.accountDeletion?.acceptRequests === true }
        : formPlusRequired ? { formPlusRequired: true } : {}),
      ...(config.webCommerce ? { webTestCommerce: config.webCommerce } : {}),
      grokTranscriptionConfigured: config.grok !== undefined,
      phoneConfigured: config.phone !== undefined,
      credentialMailConfigured: config.credentialMail !== undefined,
      applePurchasesConfigured: config.applePurchases !== undefined,
      usageLimitsConfigured: config.usageLimits !== undefined,
      accountDeletionConfigured: config.accountDeletion !== undefined,
    }) + '\n');
  } catch (error) {
    process.stderr.write(`Form startup config preflight failed: ${operatorReason(error)}\n`);
    process.exitCode = 1;
  }
} else if (setUp !== null) {
  try {
    const { accountDeletion, dbPath } = readStartupConfiguration();
    if (!accountDeletion) throw new Error('Set FORM_ACCOUNT_DELETION first.');
    const { setUpAccountDeletion } = await import('./lifecycle/deletion-composition.js');
    process.stdout.write(JSON.stringify({ setUp: 'account-deletion', ...setUpAccountDeletion(accountDeletion, dbPath, setUp) }) + '\n');
  } catch (error) {
    process.stderr.write(`Account deletion was not set up: ${operatorReason(error)}\n`);
    process.exitCode = 1;
  }
} else if (args.length === 2 && args[0] === '--finish-account-deletion') {
  try {
    const configuration = readStartupConfiguration();
    if (!configuration.accountDeletion) throw new Error('Set FORM_ACCOUNT_DELETION first.');
    if (!existsSync(configuration.dbPath)) throw new Error('There is no database at FORM_DATABASE_PATH.');
    const { server } = await compose(configuration);
    try {
      // The sign-in library checks the database in the background. Closing it earlier would print a false alarm.
      await (await server.auth.$context).checkSchema?.();
      const result = server.accountDeletion!.settleElsewhere(args[1]!);
      process.stdout.write(JSON.stringify({ finish: 'account-deletion', ...result }) + '\n');
      if (!result.finished) process.exitCode = 1;
    } finally { await server.close(); }
  } catch (error) {
    process.stderr.write(`Account deletion was not finished: ${operatorReason(error)}\n`);
    process.exitCode = 1;
  }
} else {
  process.stderr.write('Usage: cli.js [--check-config | --set-up-account-deletion [--first-time | --ledger ID --closed-accounts NUMBER] | --finish-account-deletion REQUEST_ID]\n');
  process.exitCode = 1;
}
