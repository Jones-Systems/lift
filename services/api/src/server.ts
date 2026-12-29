import { RuntimeOwner, assertRuntimeOwner } from './runtime-modules/admission.js';
import { moduleMigrations } from './runtime-modules/migrations.js';
import { communityNamespace, requiresTextPort } from './runtime-modules/dispatch.js';
import { setTimeout as delay } from 'node:timers/promises';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { z } from 'zod';
import { getMigrations } from 'better-auth/db/migration';
import { createAuth, type SocialProviders } from './auth.js';
import { nativeFacebookAvailable } from './credentials/facebook.js';
import { nativeGoogleAvailable } from './credentials/google.js';
import { credentialAuthProxy } from './credentials/proxy.js';
import { credentialMailFor, type CredentialMailPort } from './credentials/mail.js';
import { Domain } from './domain.js';
import { plusPreviewAccounts, plusPreviewSkip } from './plus-preview.js';
import { strictJson } from './runtime-modules/configuration.js';
import { createGroundedAnswerHost } from './integration/grounded-answer.js';
import { liveRoutes, openLiveSessions, type LiveConfiguration } from './voice-coaching/realtime/routes.js';
import { createStandardCoachingRoutes } from './integration/standard-coaching/routes.js';
import type { StandardCoachingConfiguration } from './integration/standard-coaching/composition.js';
import { readPackagedFormFollowupProjection, type PackagedFormFollowupProjection } from './grounding/packaged-form-artifact.js';
import { createFormFollowupGroundingRetriever } from './grounding/form-artifact.js';
import { createStarterPreparation } from './integration/first-plan/starter.js';
import { createFirstPlanHost, type FirstPlanPreparationPort } from './integration/first-plan/index.js';
import { ACCOUNT_EXPORT_MAX_BYTES, ACCOUNT_EXPORT_PART_BYTES, buildAccountExport } from './lifecycle/export.js';
import { AppleDeletionQueue } from './lifecycle/providers/deletion-apple.js';
import { challengeRequest, deletionGrantRequest, deletionProofs } from './lifecycle/deletion-proof.js';
import { AccountDeletionExecutor, createCommunityHoldAdapter, deletionOffer as offerDeletion, type AccountDeletionConfiguration, type AccountDeletionReport } from './lifecycle/account-deletion.js';
import { createDerivedResultAdapter, derivedResultTables } from './lifecycle/derived-results.js';
import { composeAccountMigrations, type CommunityAdditiveMigrations } from './lifecycle/composition.js';
import { AccountLifecycle, actionGrantRequest, deletionRequest, deletionConfirmation, deletionStatusRequest, exportRequest } from './lifecycle/service.js';
import { assertAccountActive, assertActive, assertPrincipalActive, hasLifecycleSchema, withActiveWrite, adultEligibility, subjectEligibility, bindSuppressionAuthority, ledgerForDatabase } from './lifecycle/guards.js';
import type { AccountContext, AdultEligibility, LifecycleAdapter, LifecycleBindings, SuppressionLedger } from './lifecycle/types.js';
import { readAccountSettings } from './settings.js';
import { bodyCapabilities, rejectBodyOperation, type BodyOperation } from './body/index.js';
import { createBodyMeasurementRoutes, createBodyScanRoutes, createManualRetentionRoutes } from './body/routes.js';
import { createBodyScans } from './body/scans.js';
import { createMovementAssessmentRoutes, createMovementAssessments, isMovementAssessmentPath } from './movement-assessments/index.js';
import { createManualMeasurements, type ManualMeasurements } from './body/measurements.js';
import { authSecretConfiguration, browserOriginsConfiguration, clientAddressReader, nonBlankSecret, type TrustedProxyConfiguration } from './configuration.js';
import { mountActivityRoutes } from './activity/routes.js';
import { mountLibraryRoutes } from './library/routes.js';
import { loadLibrary } from './library/loader.js';
import { setting } from './startup-settings.js';
import { mountScheduleRoutes } from './schedule/index.js';
import { mountUiCustomizationRoutes } from './ui-customization/index.js';
import { mountCustomExerciseRoutes } from './custom-exercises/index.js';
import { coachDeletion, createCoachLifecycleAdapter, mountCoachRoutes } from './coach/index.js';
import { mountLiveWebHost, type WebRootConfiguration } from './web/index.js';
import { createCommunityRoutes, createFeatureBoardRoutes, createCommunityExtensionRoutes } from './community/index.js';
import { createSourceRequestFactories, createRuntimeRequestFactories, type SourceRequestFactoryConfiguration } from './lifecycle/request-factories.js';
import { createSourceAccountModules, selectAccountModuleMigrations, createSourceTrainingLifecycleAdapters, hasRetainedFeedbackWithinWrite,
  type SourceAccountModuleConfiguration, type SourceTrainingFeedbackBindings } from './integration/account-modules/index.js';
import { createCanonicalAccountWriter } from './integration/account-modules/canonical-writer.js';
import { appendSourceBodyMeasurementMigration, appendSourceReportedLoadMigration, appendSourceManualRetentionMigration } from './integration/account-modules/migrations.js';
import { progressComparisonOwnedTables } from './progress-comparison/migration.js';
import { feedbackOwnedTables } from './training-feedback/migration.js';
import { createTrainingFeedbackRoutes } from './training-feedback/routes.js';
import type { FeedbackSourceKey } from './training-feedback/ledger-types.js';
import { createBugIntakeRoutes } from './bug-intake/index.js';
import { favoritesInput, saveProgressFavorites } from './training-stats/favorites.js';
import { createTrainingStatsRoutes } from './training-stats/index.js';
import { bugIntakeOwnedTables } from './bug-intake/migration.js';
import { usageOwnedTables } from './usage-limits/migration.js';
import { bindUsageLimits, parseUsageLimitsSettings, type UsageLimitsSettings } from './usage-limits/settings.js';
import { createUsageStatusRoutes } from './usage-limits/status-routes.js';
import { createNutritionController, createRetainedNutritionController, type NutritionController } from './integration/nutrition-conversation/host.js';
import { createNutritionConversationRoutes } from './integration/nutrition-conversation/routes.js';
import { DomainError, errorBody } from './errors.js';
import { moduleDeletions } from './lifecycle/coverage.js';
import { writeLine } from './safe-output.js';
import { createErrorLog } from './error-log.js';
import * as s from './schemas.js';
import { openStorage, command, type CommandResult, type Sqlite, type Migration } from './storage.js';
import { Transcription, maxWavBytes, type GrokConfig } from './transcription.js';
import { phoneConfiguration, type PhoneConfiguration } from './phone/index.js';
import { createAdaptiveContextPort, type AdaptiveContextSources } from './integration/adaptive/context.js';
import { createAdaptiveChanges, adaptiveApplyRequestSchema, adaptiveUndoRequestSchema, createAdaptiveHost, adaptiveRequestSchema, adaptiveDecisionRequestSchema, type AdaptivePort } from './integration/adaptive/index.js';
import { openSourceClosureStorage, type SourceClosureConfiguration } from './integration/closure/index.js';
import { recoverAppleReceipt } from './purchases/recover-receipt.js';
import { createAppleSandboxCheckout } from './integration/apple-sandbox/index.js';
import { createWebOffers } from './integration/commerce/intent.js';
import { selectTestCommerce, type TestCommerceConfiguration } from './integration/commerce/admission.js';
import { createAppleSandboxLifecycle, type AppleSandboxLifecycleOptions, createAppleSandboxPurchases, validateAppleConfiguration, parseAppleDeliveryRequest, type AppleSandboxConfiguration } from './purchases/index.js';

const deletionRetryMs = 5 * 60 * 1000;
export type SourceTrainingConfiguration = Pick<SourceTrainingFeedbackBindings, 'registrationWithinWrite' | 'retentionAllowedWithinWrite'>;
export type ServerConfig = {
  runtimeOwner?: RuntimeOwner;
  /** Training and account data only. Authentication and session expiry always use live time. */
  clock?: () => number;
  libraryRoot?: string;
  publicStagedLifecycleEnabled?: boolean;
  accountDeletion?: AccountDeletionConfiguration & { report?: AccountDeletionReport };
  sourceRequestFactories?: SourceRequestFactoryConfiguration;
  sourceBodyMeasurements?: (db: Sqlite, bindings: LifecycleBindings) => ManualMeasurements;
  sourceAccountModules?: SourceAccountModuleConfiguration;
  sourceTraining?: SourceTrainingConfiguration;
  sourceReportedLoad?: 'selected-migration-22';
  sourceManualRetention?: 'selected-migration-23';
  sourceNutritionConversations?: { projectionBytes: Uint8Array };
  sourceFirstPlan?: FirstPlanPreparationPort;
  starterFirstPlan?: boolean;
  sourceAdaptive?: Pick<AdaptivePort, 'readCurrent' | 'captureContent'>;
  reviewedAdaptive?: AdaptiveContextSources;
  adaptiveChanges?: boolean;
  sourceAccountClosure?: SourceClosureConfiguration;
  sourceGroundedAnswers?: { projectionBytes: Uint8Array };
  sourceStandardCoaching?: StandardCoachingConfiguration;
  liveCoaching?: LiveConfiguration;
  /** Coaching usage limits. Absent means no limits are configured and nothing is counted. */
  usageLimits?: UsageLimitsSettings;
  moduleMigrations?: { activity: Migration; community: Migration; additions?: CommunityAdditiveMigrations };
  lifecycle?: { ledger: SuppressionLedger; adapters?: readonly LifecycleAdapter[]; createAdapters?: (db: Sqlite, bindings: LifecycleBindings) => readonly LifecycleAdapter[] };
  /** Shown by /health so releases can be told apart. */
  release?: string;
  dbPath: string;
  baseURL: string;
  secret: string;
  registration?: s.Registration;
  trustedOrigins?: string[];
  trustedProxy?: TrustedProxyConfiguration;
  socialProviders?: SocialProviders;
  webRoot?: WebRootConfiguration;
  requireFormPlus?: boolean;
  credentialMail?: CredentialMailPort;
  promos?: s.PromoDefinition[];
  plusPreviewAccountIds?: readonly string[];
  grok?: GrokConfig;
  phone?: PhoneConfiguration;
  applePurchases?: AppleSandboxConfiguration;
  appleLifecycle?: AppleSandboxLifecycleOptions;
  appleSandboxCheckout?: boolean;
  testCommerce?: TestCommerceConfiguration;
};
type Env = { Variables: { accountId: string; authUserId: string; accountContext: AccountContext; activityContext: AccountContext; deletionHistoryOnly?: boolean } };
type ApiContext = Context<Env>;
export function createSubjectEligibilityProvider(db: Sqlite, actor: AccountContext): (accountId: string) => AdultEligibility {
  return accountId => subjectEligibility(db, actor, accountId);
}
async function body<T>(c: ApiContext, schema: z.ZodType<T>, syntax: 'json' | 'strict' = 'json'): Promise<T> {
  if (c.req.header('content-type')?.split(';')[0]?.trim() !== 'application/json') throw new DomainError(415, 'json_required');
  let value: unknown;
  try {
    value = syntax === 'strict' ? strictJson(new TextDecoder('utf-8', { fatal: true }).decode(await c.req.arrayBuffer())) : await c.req.json();
  } catch { throw new DomainError(400, 'invalid_json'); }
  const result = schema.safeParse(value);
  if (!result.success) throw new DomainError(422, 'invalid_request', 'Check the submitted fields.', result.error.issues.map(x => ({ path: x.path, message: x.message })));
  return result.data;
}
function isPublicLifecyclePath(path:string):boolean {
  return ['/v1/me/account-action-grants','/v1/me/deletion-requests','/v1/account-deletion/status','/v1/me/account-export'].includes(path) || /^\/v1\/me\/deletion-requests\/[^/]+\/(confirm|challenge)$/.test(path);
}
function isTrainingFeedbackPath(path: string): boolean {
  return path === '/v1/training-feedback' || path.startsWith('/v1/training-feedback/');
}
const workspacePath = /^\/v1\/(?:plans|workouts|workout-sessions|history|stats|training-stats|trends|schedule|exercises|coach|coaching|transcriptions|adaptive|me\/(?:custom-exercises|ui-customization))(?:\/|$)/;
function isBugReportPath(path: string): boolean {
  return path === '/v1/bug-reports' || path.startsWith('/v1/bug-reports/');
}

export type FormServer = { lifecycle?: AccountLifecycle; accountDeletion?: AccountDeletionExecutor; sourceAccountModules?: ReturnType<typeof createSourceAccountModules>; reconcileModulesRestore?: ReturnType<typeof createSourceRequestFactories>['reconcileRestore']; app: Hono<Env>; auth: ReturnType<typeof createAuth>; domain: Domain; db: Sqlite; migrationBackups: string[]; handleRequest: (request: Request, peerAddress: string) => Response | Promise<Response>; /** Refuses new requests, lets running ones finish for a limited time, then closes cleanly. */
  stop: (waitMs: number) => Promise<void>; close: (clean?: boolean) => void | Promise<void> };
export async function createServer(config: ServerConfig): Promise<FormServer> {
  try { return await createServerCandidate(config); }
  catch(error) { if(config.runtimeOwner) { try { config.runtimeOwner.close(false); } catch(closeError) { throw new AggregateError([error,closeError],'Server start and owner close failed'); } } throw error; }
}
async function createServerCandidate(config: ServerConfig): Promise<FormServer> {
  const library = setting('FORM_LIBRARY_ROOT', () => loadLibrary(config.libraryRoot));
  const clientAddress = clientAddressReader(config.trustedProxy);
  if (config.adaptiveChanges === true && !config.reviewedAdaptive && !config.sourceAdaptive)
    throw new Error('Adaptive changes require a trusted review source');
  if (config.reviewedAdaptive && (config.sourceAdaptive || config.runtimeOwner)) {
    throw new Error('Adaptive review requires a single context owner');
  }
  if (config.starterFirstPlan === true && config.sourceFirstPlan) {
    throw new Error('A starter plan requires a single planning owner');
  }
  const runtime = config.runtimeOwner;
  let packaged: PackagedFormFollowupProjection | undefined;
  let groundedConfiguration = config.sourceGroundedAnswers;
  if (runtime) {
    if (config.lifecycle || config.moduleMigrations || config.sourceRequestFactories || config.sourceBodyMeasurements || config.sourceAccountModules || config.sourceTraining || config.sourceReportedLoad || config.sourceManualRetention || config.sourceNutritionConversations || config.sourceFirstPlan || config.sourceAdaptive || config.sourceAccountClosure || config.sourceGroundedAnswers || config.sourceStandardCoaching || config.publicStagedLifecycleEnabled || config.accountDeletion) throw new Error('Runtime ownership cannot mix source injections');
    assertRuntimeOwner(runtime);
    packaged = await readPackagedFormFollowupProjection();
    assertRuntimeOwner(runtime);
    groundedConfiguration = packaged.status === 'available' ? { projectionBytes: packaged.projectionBytes } : undefined;
    config = {...config, moduleMigrations, lifecycle:{ledger:runtime.ledger}, publicStagedLifecycleEnabled:false};
  }
  const groundedAnswers = createGroundedAnswerHost(groundedConfiguration);
  if (config.accountDeletion && (!config.lifecycle || config.sourceAccountClosure))
    throw new Error('Account deletion requires its own lifecycle ledger');
  const publicExport = config.publicStagedLifecycleEnabled === true, publicLifecycle = publicExport || !!config.accountDeletion;
  if (publicLifecycle && !config.lifecycle) throw new Error('Public lifecycle requires internal lifecycle');
  if (!authSecretConfiguration.safeParse(config.secret).success) throw new Error('Supply a high-entropy auth secret of at least 32 characters');
  for (const provider of Object.values(config.socialProviders ?? {})) {
    if (typeof provider === 'object' && provider?.clientSecret !== undefined && !nonBlankSecret.safeParse(provider.clientSecret).success)
      throw new Error('Supply a nonblank client secret for social sign-in');
  }
  const url = new URL(config.baseURL);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash)
    throw new Error('baseURL must be an exact HTTP(S) origin');
  const browserOrigins = browserOriginsConfiguration.parse(config.trustedOrigins ?? []);
  const trustedOrigins = [...new Set([url.origin, 'formprivacy://', ...browserOrigins])];
  const registration = s.registration.parse(config.registration ?? { mode: 'closed' });
  const promos = z.array(s.promoDefinition).max(100).parse(config.promos ?? []);
  const previewAccounts = new Set(plusPreviewAccounts.parse(config.plusPreviewAccountIds));
  if (config.grok && (config.grok.allowCloudRequests !== true || !config.grok.apiKey || config.grok.apiKey.length > 8192))
    throw new Error('Grok requires explicit cloud-request enablement and a supplied bounded key');
  const usageSettings = config.usageLimits ? parseUsageLimitsSettings(config.usageLimits) : undefined;
  if (config.liveCoaching && (!config.lifecycle || (usageSettings && config.liveCoaching.mode === 'accept')))
    throw new Error('Live coaching requires lifecycle storage and cannot accept sessions with usage limits enabled');
  if (usageSettings && !config.lifecycle) throw new Error('Usage limits require account lifecycle storage');
  const phone = config.phone ? phoneConfiguration.parse(config.phone) : undefined;
  if (config.appleLifecycle && (!config.applePurchases || !config.lifecycle || config.testCommerce))
    throw new Error('Apple lifecycle requires one configured Sandbox owner and lifecycle storage');
  if (config.appleSandboxCheckout === true && (!runtime || !config.applePurchases || config.testCommerce))
    throw new Error('Sandbox checkout requires configured purchases and a single runtime owner');
  const prepareCommerce = selectTestCommerce(config);
  const appleConfig = config.applePurchases ? validateAppleConfiguration(config.applePurchases) : undefined;
  const receiptConfig = config.testCommerce
    ? validateAppleConfiguration(config.testCommerce.configuration.apple) : appleConfig;
  if (config.moduleMigrations && !config.lifecycle) throw new DomainError(503, 'suppression_authority_required');
  if (config.sourceNutritionConversations && !config.lifecycle) throw new DomainError(503, 'nutrition_lifecycle_bindings_required');
  if (config.sourceFirstPlan && !config.lifecycle) throw new DomainError(503, 'first_plan_lifecycle_bindings_required');
  if (config.sourceBodyMeasurements && !config.lifecycle) throw new DomainError(503, 'body_lifecycle_bindings_required');
  if (config.sourceRequestFactories && (config.sourceRequestFactories.mode !== 'source-only' || !config.moduleMigrations || !config.lifecycle))
    throw new DomainError(503, 'request_factory_bindings_required');
  if (config.sourceRequestFactories?.communityModules === 'b2-b4-b5' && !config.moduleMigrations?.additions)
    throw new DomainError(503, 'community_additive_migrations_required');
  if (config.sourceAccountModules && (!config.lifecycle || config.sourceRequestFactories?.mode !== 'source-only' || config.sourceRequestFactories.communityModules !== 'b2-b4-b5'))
    throw new DomainError(503, 'account_modules_source_bindings_required');
  if (config.sourceTraining && (!['usage-bug-and-training-feedback', 'usage-bug-training-feedback-and-source-prescription',
    'usage-bug-training-feedback-source-prescription-and-board-correction'].includes(config.sourceAccountModules?.modules ?? '') ||
      Object.keys(config.sourceTraining).some(key => key !== 'registrationWithinWrite' && key !== 'retentionAllowedWithinWrite')))
    throw new DomainError(503, 'training_feedback_bindings_unavailable');
  if (config.sourceManualRetention !== undefined && (config.sourceManualRetention !== 'selected-migration-23' ||
    config.sourceBodyMeasurements !== createManualMeasurements || !config.lifecycle ||
    config.sourceAccountModules?.modules !== 'usage-bug-training-feedback-source-prescription-and-board-correction'))
    throw new DomainError(503, 'body_manual_retention_configuration_invalid');
  config.lifecycle?.ledger.currentSequence();
  const baseMigrations = config.moduleMigrations ? composeAccountMigrations(config.moduleMigrations.activity, config.moduleMigrations.community, config.moduleMigrations.additions) : undefined;
  const accountMigrations = config.sourceAccountModules ? selectAccountModuleMigrations(config.sourceAccountModules, baseMigrations) : baseMigrations;
  const bodyMigrations = config.sourceAccountModules && config.sourceBodyMeasurements
    ? appendSourceBodyMeasurementMigration(accountMigrations) : accountMigrations;
  if (config.sourceReportedLoad !== undefined && config.sourceReportedLoad !== 'selected-migration-22')
    throw new DomainError(503, 'source_reported_load_configuration_invalid');
  const loadMigrations = config.sourceReportedLoad ? appendSourceReportedLoadMigration(bodyMigrations) : bodyMigrations;
  const selectedMigrations = config.sourceManualRetention ? appendSourceManualRetentionMigration(loadMigrations) : loadMigrations;
  runtime?.stage('server:before-open');
  runtime?.beforeOpen(config.dbPath);
  const closure = await openSourceClosureStorage(config);
  let storage: Awaited<ReturnType<typeof openStorage>>;
  try { storage = closure ?? await openStorage(config.dbPath, selectedMigrations, config.sourceReportedLoad, config.sourceManualRetention,
    undefined, undefined, undefined, undefined, !!config.accountDeletion); }
  catch(error) { runtime?.close(false); throw error; }
  const clock = config.clock ?? Date.now;
  const db = storage.db, domain = new Domain(db, ['usage-bug-training-feedback-and-source-prescription',
    'usage-bug-training-feedback-source-prescription-and-board-correction'].includes(config.sourceAccountModules?.modules ?? '')
    ? { sourcePrescription: 'selected-migration-19', ...(config.sourceReportedLoad ? { sourceReportedLoad: config.sourceReportedLoad } : {}) } : {}, previewAccounts, clock);
  let nutrition: NutritionController | undefined;
  let liveSessions: ReturnType<typeof openLiveSessions> | undefined;
  try {
    runtime?.attachMain(db);
    const lifecycleLedger = config.lifecycle && (config.accountDeletion ? ledgerForDatabase(db, config.lifecycle.ledger) : config.lifecycle.ledger);
    if (lifecycleLedger) bindSuppressionAuthority(db, lifecycleLedger);
    const writer = createCanonicalAccountWriter(db), bindings = writer.lifecycle;
    const commerce = await prepareCommerce(storage, writer,
      actor => domain.entitlements(actor.accountId).active.includes('form_plus'));
    nutrition = runtime ? createNutritionController({ lifecycle: bindings,
      ...(packaged?.status === 'available' ? { retriever: createFormFollowupGroundingRetriever(packaged.projectionBytes) } : {}) })
      : createRetainedNutritionController({ lifecycle: bindings,
      ...(config.sourceNutritionConversations ? { projectionBytes: config.sourceNutritionConversations.projectionBytes } : {}) });
    runtime?.stage('server:factories');
    const communityDeletion = config.accountDeletion?.community === true;
    const factoryInput = {db, lifecycle:bindings, purgeReadiness:writer.purgeReadiness, subjectEligibilityFor:(actor:AccountContext)=>createSubjectEligibilityProvider(db,actor),
      ...(communityDeletion ? { communityDeletion: writer } : {})};
    const runtimeFactories=runtime?createRuntimeRequestFactories({...factoryInput,owner:runtime}):undefined;
    const requestFactories = runtimeFactories ?? (config.sourceRequestFactories ? createSourceRequestFactories({ ...factoryInput,
      configuration: config.sourceRequestFactories, subjectEligibilityFor: actor => createSubjectEligibilityProvider(db, actor) }) : undefined);
    const tableInstalled = (table: string) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table);
    const lifecycleFactories = requestFactories ?? (config.lifecycle &&
      (tableInstalled('community_group_policy') || tableInstalled('community_board_features'))
      ? createSourceRequestFactories({ ...factoryInput, configuration: { mode: 'source-only' } }) : undefined);
    const configuredAdapters = config.lifecycle?.createAdapters?.(db, bindings) ?? config.lifecycle?.adapters ?? [];
    // Coach creates its tables on the first write. Only the source-only closure host pins an exact schema and adapter set.
    const coachAdapter = closure ? undefined : writer.guardLifecycleAdapter(createCoachLifecycleAdapter(db));
    // Account deletion owns its modules' categories. An adapter supplied for one of them adds only its export.
    const moduleAdapters = !config.accountDeletion ? [] : moduleDeletions.flatMap((module): LifecycleAdapter[] => {
      if (module === coachDeletion) return [];
      const exporter = configuredAdapters.find(adapter => adapter.category === module.category);
      if (!exporter) return module.installed(db) ? [module.createAdapter(db)] : [];
      return [{ ...module.createAdapter(db), ...(exporter.exportLast ? { exportLast: true } : {}), export: (context, snapshot) => exporter.export(context, snapshot) }];
    });
    const suppliedAdapters = configuredAdapters.filter(adapter => !moduleAdapters.some(owner => owner.category === adapter.category));
    if (lifecycleFactories && suppliedAdapters.some(adapter => lifecycleFactories.adapters.some(owned => owned.category === adapter.category)))
      throw new DomainError(503, 'duplicate_module_lifecycle_adapter');
    const bodyMeasurements = config.sourceManualRetention
      ? createManualMeasurements(db, bindings, undefined, config.sourceManualRetention)
      : config.sourceBodyMeasurements?.(db, bindings);
    // Saved Body Scan and form-check results are covered by whole-account deletion, so both stay available with it.
    // Other lifecycle compositions keep them unavailable; users can always delete single results here.
    const derivedResults = !config.lifecycle || !!config.accountDeletion;
    const bodyScans = derivedResults ? createBodyScans(db) : undefined;
    const movementAssessments = derivedResults ? createMovementAssessments(db) : undefined;
    const derivedAdapters = config.lifecycle ? (['bodyScans', 'movementAssessments'] as const)
      .filter(category => !!config.accountDeletion || derivedResultTables[category].some(tableInstalled))
      .map(category => createDerivedResultAdapter(db, category)) : [];
    const training = config.sourceTraining ? { domain, writer,
      ...(requestFactories?.activity ? { activity: requestFactories.activity } : {}),
      registrationWithinWrite: config.sourceTraining.registrationWithinWrite,
      retentionAllowedWithinWrite: config.sourceTraining.retentionAllowedWithinWrite } : undefined;
    const requireFormPlus = !!config.webRoot || config.requireFormPlus === true;
    const entitlements = (actor: AccountContext) => {
      const promo = domain.entitlements(actor.accountId);
      const paid = commerce ? commerce.entitlements(actor) : purchases.entitlements(actor.accountId);
      return { grants: [...promo.grants, ...paid.grants], active: [...new Set([...promo.active, ...paid.active])] };
    };
    const activeEntitlements = (actor: AccountContext) => entitlements(actor).active;
    const usageLimits = usageSettings ? bindUsageLimits(db, usageSettings, activeEntitlements) : undefined;
    const lifecycleAccountModules = config.lifecycle && (config.sourceAccountModules ||
      [...usageOwnedTables, ...bugIntakeOwnedTables].some(tableInstalled)) ? createSourceAccountModules(db, bindings, training, usageLimits) : undefined;
    if (usageLimits && !lifecycleAccountModules) throw new Error('Usage limits require usage storage');
    const accountModules = config.sourceAccountModules ? lifecycleAccountModules : undefined;
    const trainingAdapters = config.lifecycle && [...progressComparisonOwnedTables, ...feedbackOwnedTables].some(tableInstalled)
      ? createSourceTrainingLifecycleAdapters(db, domain, writer) : [];
    if (communityDeletion && !lifecycleFactories) throw new DomainError(503, 'community_restore_schema_unavailable');
    const factoryAdapters = (lifecycleFactories?.adapters ?? []).map(adapter =>
      config.accountDeletion && !communityDeletion && adapter.category === 'community' ? createCommunityHoldAdapter(db) : adapter);
    const adapters = [...suppliedAdapters, ...factoryAdapters, ...(bodyMeasurements ? [writer.guardLifecycleAdapter(bodyMeasurements.lifecycleAdapter)] : []),
      ...(lifecycleAccountModules?.adapters ?? []), ...trainingAdapters, ...derivedAdapters, ...moduleAdapters,
      ...(coachAdapter ? [coachAdapter] : []), ...(commerce ? [commerce.lifecycleAdapter] : [])];
    if (new Set(adapters.map(adapter => adapter.category)).size !== adapters.length)
      throw new DomainError(503, 'duplicate_module_lifecycle_adapter');
    const closureHost = closure?.compose(writer, adapters);
    const auth = createAuth(db, { baseURL: url.origin, secret: config.secret, trustedOrigins, registration,
      ...(config.socialProviders ? { socialProviders: config.socialProviders } : {}), ...(phone ? { phone } : {}),
      ...(config.credentialMail ? { credentialMail: config.credentialMail } : {}) });
    const providers = Object.entries(config.socialProviders ?? {}).filter(([, provider]) => !!provider).map(([name]) => name);
    const nativeFacebook = config.socialProviders?.facebook && nativeFacebookAvailable(await auth.$context);
    const authContext = config.accountDeletion ? await auth.$context : undefined;
    const appleQueue = authContext && new AppleDeletionQueue(db, config.secret, authContext.socialProviders.find(p => p.id === 'apple'));
    const proofs = authContext && appleQueue && deletionProofs(db, authContext, config.secret, phone, appleQueue);
    const resumeApple = () => { void appleQueue?.resume().catch(() => writeLine('Apple sign-in removal needs attention.')); };
    const deletionOpen = config.accountDeletion?.acceptRequests === true;
    const deletionOffer = (accountId: string, authUserId: string) => deletionOpen ? offerDeletion(db, accountId, authUserId, adapters, !!proofs?.method(authUserId)) : 'unavailable';
    const assertDeletable = (actor: AccountContext): void => {
      if (config.accountDeletion && deletionOffer(actor.accountId, actor.authUserId) !== 'offered') throw new DomainError(501, 'account_deletion_unavailable');
    };
    let lifecycle = closureHost?.lifecycle ?? (lifecycleLedger && !runtime ? new AccountLifecycle(db, adapters, lifecycleLedger,
      undefined, undefined, undefined, proofs && appleQueue ? { assertDeletable, proofs, apple: appleQueue } : undefined) : undefined);
    if (hasLifecycleSchema(db) && !lifecycle && !runtime) throw new DomainError(503, 'suppression_authority_required');
    domain.configurePromos(promos);
    runtime?.stage('server:auth-schema');
    const schema = await getMigrations(auth.options);
    if (schema.toBeCreated.length || schema.toBeAdded.length || schema.unsafeChanges.length || schema.schemaProblems.length)
      throw new Error('Pinned auth schema mismatch; a reviewed migration is required');
    if (runtime) {
      if (!config.lifecycle || !requestFactories) throw new Error('Runtime composition absent');
      const ledger=config.lifecycle.ledger;
      lifecycle=runtime.admit(()=>{runtime.stage('server:lifecycle');return new AccountLifecycle(db,adapters,ledger);},requestFactories.reconcileRestore);
    }
    // An intentionally disabled source host must never fall through to the bare service.
    const staged = closureHost ? closureHost.requests : lifecycle;
    const deletion = config.accountDeletion && lifecycle ? new AccountDeletionExecutor(db, lifecycle, config.accountDeletion, config.accountDeletion.report ??
      (event => writeLine(`Account deletion needs attention: ${event.code}${event.requestId ? ` (request ${event.requestId})` : ''}`))) : undefined;
    const runtimeReadiness = () => ({ configured:!!runtime, independentActivity:!!requestFactories?.activityIntegration,
      legacyAvailable:false, legacyCoverage:'unknown', pendingBoard:config.sourceRequestFactories?.communityModules==='b2-b4-b5'||!!runtime,
      textModeration:!!config.sourceRequestFactories?.communityExtension?.textModeration,
      enrollment:!!config.sourceRequestFactories?.communityExtension?.textModeration,
      limiter:runtimeFactories?.limiter.readiness() ?? 'unavailable',
      publicStagedLifecycle:publicLifecycle, accountDeletion:{supported:deletionOpen,purge:!!deletion,complete:!!deletion},
      batchApplication:false, publication:false, providerQualification:false });
    const purchases = createAppleSandboxPurchases(db, appleConfig);
    const capabilities = commerce?.capabilities ?? purchases.capabilities;
    const appleCheckout = commerce ?? (config.appleSandboxCheckout === true && appleConfig
      ? createAppleSandboxCheckout(domain, writer, appleConfig, purchases) : null);
    const lifecycleOptions = config.appleLifecycle ?? (config.appleSandboxCheckout === true ? { environment: 'Sandbox' as const } : undefined);
    const appleEvents = lifecycleOptions
      ? createAppleSandboxLifecycle(db, appleConfig, writer, lifecycleOptions) : null;
    const notification = commerce?.appleNotification ?? appleEvents?.notification;
    const reconcile = commerce?.appleReconcile ?? appleEvents?.reconcile;
    const app = new Hono<Env>(), transcription = new Transcription(db, config.grok);
    const errorLog = createErrorLog();
    app.use('*', errorLog.observe);
    let closing=false, stopping=false, activeRequests=0;
    app.use('*', async (c, next) => {
      if(closing||stopping) throw new DomainError(503,'server_closed');
      runtime?.assertServing(); activeRequests++;
      try { await next(); runtime?.assertServing(); } finally { activeRequests--; }
    });
    app.use('*', async (c, next) => {
      c.header('Cache-Control', 'no-store'); c.header('X-Content-Type-Options', 'nosniff');
      await next();
    });
    app.use('*', cors({
      origin: origin => trustedOrigins.includes(origin) ? origin : undefined,
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
      exposeHeaders: ['set-auth-token'], credentials: true, maxAge: 600,
    }));
    app.use('*', (c, next) => (isTrainingFeedbackPath(c.req.path) || (c.req.method === 'POST' && c.req.path === '/v1/coaching/standard/turn') || c.req.path === '/v1/grounded-answers' || c.req.path.startsWith('/v1/body/') || isMovementAssessmentPath(c.req.path) || c.req.path.startsWith('/v1/nutrition/conversations/') || (accountModules && isBugReportPath(c.req.path)) || (!publicLifecycle && isPublicLifecyclePath(c.req.path))) ? next() : bodyLimit({
      maxSize: c.req.path === '/v1/transcriptions' ? maxWavBytes
        : commerce && c.req.method === 'POST' && c.req.path === '/v1/purchases/web/webhook' ? 1024 * 1024
          : notification && c.req.method === 'POST' && c.req.path === '/v1/purchases/apple/notifications' ? 256 * 1024
            : 64 * 1024,
      onError: context => context.json({ error: { code: 'body_too_large', message: 'The request exceeds its byte limit.' } }, 413) })(c, next));
    app.onError((error, c) => {
      if (error instanceof DomainError) return c.json(errorBody(error), error.status);
      if (error instanceof z.ZodError) return c.json({ error: { code: 'invalid_request', message: 'Check the submitted fields.' } }, 422);
      // Never include SQL, profile payloads, session tokens or provider errors in public errors.
      const reference = errorLog.report(c, error);
      return c.json({ error: { code: 'internal_error', message: 'The request could not be completed.', ...(reference ? { reference } : {}) } }, 500);
    });
    app.notFound(c => c.json({ error: { code: 'not_found', message: 'not_found' } }, 404));
    app.get('/health', c => c.json({ status: 'ok', service: 'form-api', release: config.release ?? 'unknown', schemaVersion: (db.prepare('SELECT MAX(version) AS version FROM form_migrations').get() as { version: number }).version }));
    mountLibraryRoutes(app, library);
    app.get('/v1/capabilities', c => c.json({
      runtimeModules:runtimeReadiness(),
      authentication: {
        emailPassword: { status: 'configured_unverified', registration: registration.mode,
          passwordRecovery: credentialMailFor(db).status(), emailChange: credentialMailFor(db).status() },
        google: config.socialProviders?.google
          ? { status: 'configured_unverified', ...(nativeGoogleAvailable(config.socialProviders.google) ? { nativeChallenge: 'nonce-v1' } : {}) }
          : { status: 'unconfigured' },
        apple: { status: config.socialProviders?.apple ? 'configured_unverified' : 'unconfigured' },
        facebook: { status: config.socialProviders?.facebook ? 'configured_unverified' : 'unconfigured',
          ...(nativeFacebook ? { nativeChallenge: 'nonce-v1' } : {}) },
        phone: { status: phone ? 'configured_unverified' : 'unconfigured' },
        session: { transport: 'signed_bearer_or_cookie', expiresInSeconds: 604800 },
      },
      transcription: { grok: { status: config.grok ? 'configured_unverified' : 'unconfigured' }, appleOnDevice: { status: 'client_capability_required' } },
      purchases: { apple: capabilities(), chargesEnabled: false },
      promos: { status: db.prepare('SELECT code_hash FROM promos LIMIT 1').get() ? 'configured_unverified' : 'unconfigured', chargesEnabled: false },
      units: { canonicalLoad: 'kg', canonicalHeight: 'cm', volume: 'kg-repetitions' },
    }));
    app.use('/v1/*',(c,next)=>{
      if(!publicLifecycle && isPublicLifecyclePath(c.req.path)) throw new DomainError(501,'staged_account_lifecycle_unavailable');
      return next();
    });
    app.on(['GET', 'POST'], '/api/auth/*', c => errorLog.quietly(c, () => credentialAuthProxy(c.req.raw, { db, auth, registration, providers })));
    // Providers authenticate signed deliveries themselves. The Stripe signature
    // covers the exact request bytes. Never decode and reserialize the event.
    if (commerce) app.post('/v1/purchases/web/webhook', async c => {
      const raw = new Uint8Array(await c.req.arrayBuffer());
      if (raw.byteLength > 1024 * 1024) return c.body(null, 413);
      return c.body(null, await commerce.stripeWebhook(raw, c.req.header('stripe-signature')));
    });
    if (notification) app.post('/v1/purchases/apple/notifications', async c =>
      c.body(null, await notification(await body(c, z.unknown()))));
    app.post('/v1/account-deletion/status', async c => {
      if (!publicLifecycle || !lifecycle || !staged) throw new DomainError(501, 'staged_account_lifecycle_unavailable');
      const input = await body(c, deletionStatusRequest);
      const authorization = c.req.header('authorization');
      if (!authorization?.startsWith('DeletionReceipt ')) throw new DomainError(401, 'status_receipt_invalid');
      return c.json(staged.status(input.requestId, authorization.slice('DeletionReceipt '.length), c.req.query('receipt') === 'sign-in-v1'));
    });
    app.use('/v1/*', async (c, next) => {
      const session = await errorLog.quietly(c, () => auth.api.getSession({ headers: c.req.raw.headers }));
      if (!session) throw new DomainError(401, 'unauthenticated');
      if (c.req.method !== 'GET' && c.req.method !== 'OPTIONS') {
        const origin = c.req.header('origin');
        if (origin && !trustedOrigins.includes(origin)) throw new DomainError(403, 'origin_not_allowed');
        if (!c.req.header('authorization') && !origin) throw new DomainError(403, 'origin_required');
      }
      const live = db.prepare('SELECT userId,expiresAt FROM session WHERE id=?').get(session.session.id) as { userId: string; expiresAt: number } | undefined;
      if (!live || live.userId !== session.user.id || live.expiresAt <= Date.now()) throw new DomainError(401, 'account_session_invalid');
      assertPrincipalActive(db, session.user.id);
      c.set('authUserId', session.user.id);
      if (['/v1/body/', '/v1/community/', '/v1/activity/', '/v1/nutrition/conversations/', '/v1/coaching/standard/'].some(prefix => c.req.path.startsWith(prefix)) ||
          (liveSessions && c.req.path === '/v1/coaching/live/session') || isMovementAssessmentPath(c.req.path) || isTrainingFeedbackPath(c.req.path) || (accountModules && isBugReportPath(c.req.path))) {
        const mapping = db.prepare('SELECT id FROM form_accounts WHERE auth_user_id=?').get(session.user.id) as { id: string } | undefined;
        if (!mapping) throw new DomainError(403, 'account_not_initialized');
        c.set('accountId', mapping.id);
      } else c.set('accountId', db.transaction(() => {
        const current = db.prepare('SELECT userId,expiresAt FROM session WHERE id=?').get(session.session.id) as { userId: string; expiresAt: number } | undefined;
        if (!current || current.userId !== session.user.id || current.expiresAt <= Date.now()) throw new DomainError(401, 'account_session_invalid');
        assertPrincipalActive(db, session.user.id);
        return domain.account(session.user.id, session.user.name);
      }).immediate());
      c.set('accountContext', Object.freeze({ accountId: c.get('accountId'), authUserId: session.user.id, sessionId: session.session.id, epoch: assertAccountActive(db, c.get('accountId')) }));
      assertActive(db, c.get('accountContext'));
      if (requireFormPlus && workspacePath.test(c.req.path) && !activeEntitlements(c.get('accountContext')).includes('form_plus')) {
        // Before confirming deletion, the native app pages through workout IDs and statuses to clear pending sets on the device.
        const deletionListing = deletionOpen && c.req.method === 'GET' && c.req.path === '/v1/history' && c.req.query('limit') === '50' &&
          db.prepare("SELECT 1 FROM account_deletion_requests WHERE account_id=? AND phase='awaiting_reauthentication'").get(c.get('accountId'));
        if (!deletionListing) return c.json({ error: 'subscription_required', entitlement: 'form_plus' }, 402);
        c.set('deletionHistoryOnly', true);
      }
      await next();
    });
    app.route('/v1/coaching/standard', createStandardCoachingRoutes<Env>({
      context: c => c.get('accountContext'), lifecycle: bindings,
      ...(config.sourceStandardCoaching ? { configuration: config.sourceStandardCoaching } : {}),
      ...(usageLimits && lifecycleAccountModules ? { ledger: { usage: lifecycleAccountModules.usage, trusted: lifecycleAccountModules.trusted } } : {}),
    }));
    if (config.liveCoaching) {
      liveSessions = openLiveSessions(config.liveCoaching, config.dbPath, config.secret, bindings);
      app.route('/v1/coaching/live', liveRoutes<Env>(liveSessions, c => c.get('accountContext')));
    }
    if (usageLimits && lifecycleAccountModules) app.route('/v1/usage', createUsageStatusRoutes<Env>({
      context: c => c.get('accountContext'), usage: lifecycleAccountModules.usage }));
    app.route('/v1/training-feedback', createTrainingFeedbackRoutes<Env>({
      context: c => c.get('accountContext'), assertActive: actor => assertActive(db, actor), training: accountModules?.trainingFeedback,
    }));
    app.route('/v1/nutrition/conversations', createNutritionConversationRoutes<Env>({
      context: c => c.get('accountContext'), lifecycle: bindings, controller: nutrition,
    }));
    app.post('/v1/grounded-answers', async (c, next) => {
      const actor = Object.freeze({ ...c.get('accountContext') });
      assertActive(db, actor);
      if (!groundedAnswers.configured) throw new DomainError(501, 'grounded_answer_unavailable');
      await next();
      assertActive(db, actor);
    }, bodyLimit({ maxSize: 64 * 1024,
      onError: c => c.json({ error: { code: 'body_too_large', message: 'The request exceeds its byte limit.' } }, 413),
    }), async c => {
      const actor = Object.freeze({ ...c.get('accountContext') });
      assertActive(db, actor);
      if (!groundedAnswers.configured) throw new DomainError(501, 'grounded_answer_unavailable');
      let input: unknown;
      try { input = await body(c, z.unknown()); }
      catch (error) { assertActive(db, actor); throw error; }
      const answer = groundedAnswers.answer(actor, input, original => assertActive(db, original));
      assertActive(db, actor);
      return c.json(answer);
    });
    const account = (c: ApiContext) => { assertActive(db, c.get('accountContext')); return c.get('accountId'); };
    if (accountModules) app.route('/v1/bug-reports', createBugIntakeRoutes<Env>({
      context: c => { const actor = c.get('accountContext'); assertActive(db, actor); return actor; },
      serviceFor: accountModules.bugFor,
    }));
    type ChildEnv = { Bindings:{actor:AccountContext} };
    const childContext = (c:Context):AccountContext => {
      const actor=(c.env as ChildEnv['Bindings']).actor; assertActive(db,actor); return actor;
    };
    const boardApp=new Hono<ChildEnv>(); boardApp.use('*', errorLog.observe);
    const boardRoutes=createFeatureBoardRoutes({context:childContext,serviceFor:actor=>{
      if(!requestFactories) throw new DomainError(503,'board_unavailable'); return requestFactories.boardFor(actor);
    }});
    boardRoutes.all('*',c=>c.json({error:{code:'not_found'}},404)); boardApp.route('/v1/community/board',boardRoutes);
    const parentApp=new Hono<ChildEnv>(); parentApp.use('*', errorLog.observe);
    const ownershipTransfers = communityDeletion && deletionOpen;
    parentApp.route('/v1/community',createCommunityRoutes({context:childContext,ownershipTransfers,serviceFor:actor=>{
      if(!requestFactories) throw new DomainError(503,'community_unavailable'); return requestFactories.serviceFor(actor);
    }}));
    const extensionApp=new Hono<ChildEnv>(); extensionApp.use('*', errorLog.observe);
    extensionApp.route('/v1/community',createCommunityExtensionRoutes({context:childContext,serviceFor:actor=>{
      if(!requestFactories) throw new DomainError(503,'community_extension_unavailable'); return requestFactories.extensionFor(actor);
    }}));
    app.all('/v1/community/*',c=>{
      const path=c.req.path.slice('/v1/community'.length), namespace=communityNamespace(path,c.req.method,ownershipTransfers);
      if(!namespace) return c.json({error:{code:'not_found'}},404);
      if((runtime || config.sourceRequestFactories?.communityModules==='b2-b4-b5') &&
        !config.sourceRequestFactories?.communityExtension?.textModeration && requiresTextPort(path,c.req.method)) throw new DomainError(503,'community_text_moderation_unavailable');
      const child=namespace==='board'?boardApp:namespace==='extension'?extensionApp:parentApp;
      return child.fetch(c.req.raw,Object.freeze({actor:Object.freeze({...c.get('accountContext')})}));
    });
    if (requestFactories?.activityIntegration) {
      const integration = requestFactories.activityIntegration;
      app.use('/v1/activity/*', async (c, next) => {
        const lease = integration.openOwnerRequest(c.get('accountContext'));
        c.set('activityContext', lease.context);
        try { await next(); } finally { lease.release(); }
      });
      mountActivityRoutes(app, { service: integration.service, context: c => c.get('activityContext') });
    } else app.all('/v1/activity/*', () => { throw new DomainError(503, 'activity_persistability_unavailable'); });
    app.get('/v1/body/capabilities', c => c.json(bodyCapabilities(!!bodyMeasurements, !!config.sourceManualRetention && !!bodyMeasurements?.manualRetention, !!bodyScans,
      deletionOffer(account(c), c.get('authUserId')) === 'offered')));
    app.route('/v1/body/scans', createBodyScanRoutes({
      context: c => { const actor = c.get('accountContext') as AccountContext; assertActive(db, actor); return actor; },
      ...(bodyScans ? { service: bodyScans } : {}),
    }));
    app.route('/v1/movement-assessments', createMovementAssessmentRoutes({
      context: c => { const actor = c.get('accountContext') as AccountContext; assertActive(db, actor); return actor; },
      ...(movementAssessments ? { service: movementAssessments } : {}),
    }));
    app.route('/v1/body/measurements', createBodyMeasurementRoutes({
      context: c => { const actor = c.get('accountContext') as AccountContext; assertActive(db, actor); return actor; },
      ...(bodyMeasurements ? { serviceFor: () => bodyMeasurements } : {}),
    }));
    app.route('/v1/body/manual-retention', createManualRetentionRoutes({
      context: c => { const actor = c.get('accountContext') as AccountContext; assertActive(db, actor); return actor; },
      ...(config.sourceManualRetention && bodyMeasurements?.manualRetention ? { serviceFor: () => bodyMeasurements.manualRetention! } : {}),
    }));
    app.all('/v1/body/operations/:operation', c => rejectBodyOperation(
      Object.freeze({ accountId: account(c) }), c.req.param('operation') as BodyOperation));
    app.all('/v1/body/*', c => rejectBodyOperation(Object.freeze({ accountId: account(c) }), 'save_assessment'));
    const id = (c: ApiContext, field: string) => s.resourceId.parse(c.req.param(field));
    const invalidateTraining = (actor: AccountContext, sources: readonly FeedbackSourceKey[]): void => {
      if (!hasRetainedFeedbackWithinWrite(db, writer, actor)) return;
      const trainingFeedback = accountModules?.trainingFeedback;
      if (!trainingFeedback) throw new DomainError(503, 'training_feedback_bindings_unavailable');
      trainingFeedback.invalidateWithinWrite(actor, sources);
    };
    const afterPlanWriteWithinWrite = (actor: AccountContext, plan: { id: string }): void => {
      writer.assertWithinWrite(actor);
      invalidateTraining(actor, [{ kind: 'plan', id: plan.id }]);
      writer.assertWithinWrite(actor);
    };
    const preparation = config.sourceFirstPlan ??
      (config.starterFirstPlan === true ? createStarterPreparation(domain) : undefined);
    const firstPlan = createFirstPlanHost(domain, preparation, { writer, afterPlanWriteWithinWrite, starter: !config.sourceFirstPlan });
    mountScheduleRoutes(app, { domain, writer, clock, context: c => c.get('accountContext'), afterPlanWriteWithinWrite });
    mountUiCustomizationRoutes(app, { domain, writer, context: c => c.get('accountContext') });
    mountCustomExerciseRoutes(app, { domain, writer, context: c => c.get('accountContext') });
    if (!closure) mountCoachRoutes(app, { domain, writer, clock, context: c => c.get('accountContext'),
      afterPlanWriteWithinWrite, listExercises: accountId => domain.exercises(accountId) });
    const changed = <T>(c: ApiContext, effect: () => T, sources: (result: T) => readonly FeedbackSourceKey[]): T => {
      const actor = Object.freeze({ ...c.get('accountContext') });
      writer.assertWithinWrite(actor);
      const result = effect(); invalidateTraining(actor, sources(result)); writer.assertWithinWrite(actor); return result;
    };
    const receipt = (c: ApiContext, operation: string, intent: unknown, authorize: () => void, effect: () => CommandResult, refusals?: ReadonlySet<string>) => {
      const result = bindings.withActiveWrite(c.get('accountContext'), () => command(db, account(c), operation, c.req.header('idempotency-key'), intent, authorize, effect, refusals));
      return c.json(result.body as Record<string, unknown>, result.status);
    };
    app.get('/v1/me', c => c.json({ accountId: account(c), appAccountToken: account(c), profile: domain.document(account(c), 'profile'), preferences: domain.document(account(c), 'preferences'), onboarding: domain.onboarding(account(c)),
      ...(firstPlan.pending(account(c)) ? { firstPlanPending: true } : {}) }));
    app.get('/v1/me/settings', c => {
      const offer = deletionOffer(account(c), c.get('authUserId')), initiation = publicExport || offer === 'offered';
      const method = proofs?.method(c.get('authUserId'));
      const activeAppleSubscription = offer === 'offered' && purchases.entitlements(account(c)).grants.some(g => g.active && g.expiresAt !== null);
      return c.json({ ...readAccountSettings(db, account(c), c.get('authUserId'), offer, method, activeAppleSubscription), registration: { mode: registration.mode }, runtimeModules:runtimeReadiness(), stagedAccountLifecycle: {
        status: publicLifecycle ? 'configured_unverified' : 'unavailable', initiation, passwordActionReauthentication: initiation && (!proofs || method === 'password'),
        phoneActionReauthentication: offer === 'offered' && method === 'phone',
        oauthActionReauthentication: offer === 'offered' && (method === 'apple' || method === 'google' || method === 'facebook'), wholeAccountDeletionComplete: offer === 'offered', exportMaxBytes: ACCOUNT_EXPORT_MAX_BYTES, export: publicExport, billingCancellation: 'not_performed' } });
    });
    app.post('/v1/me/deletion-requests/:requestId/challenge', async c => {
      if (!proofs || !lifecycle) throw new DomainError(501, 'account_deletion_unavailable');
      const input = await body(c, challengeRequest), actor = c.get('accountContext');
      assertDeletable(actor);
      c.header('Cache-Control', 'no-store');
      return c.json(await lifecycle.deletionChallenge(actor, z.uuid().parse(c.req.param('requestId')), input));
    });
    app.post('/v1/me/account-action-grants', async c => {
      if (!publicLifecycle || !lifecycle || !staged) throw new DomainError(501, 'staged_account_lifecycle_unavailable');
      c.header('Cache-Control', 'no-store');
      const input = await body(c, z.union([actionGrantRequest, deletionGrantRequest]));
      if ('proof' in input) {
        if (!proofs) throw new DomainError(501, 'account_deletion_unavailable');
        assertDeletable(c.get('accountContext'));
        return c.json(await proofs.issue(c.get('accountContext'), input), 201);
      }
      if (input.purpose === 'account_export' && !publicExport) throw new DomainError(501, 'staged_account_lifecycle_unavailable');
      if (input.purpose === 'account_delete') assertDeletable(c.get('accountContext'));
      const activeLifecycle = staged;
      return c.json(await activeLifecycle.issueGrant(c.get('accountContext'), input, async () => {
        const result = await errorLog.quietly(c, () => auth.api.verifyPassword({ headers: c.req.raw.headers, body: { password: input.password } }));
        return result.status === true;
      }), 201);
    });
    app.post('/v1/me/deletion-requests', async c => {
      if (!publicLifecycle || !lifecycle || !staged) throw new DomainError(501, 'staged_account_lifecycle_unavailable');
      const input = await body(c, deletionRequest);
      assertDeletable(c.get('accountContext'));
      return c.json(staged.initiate(c.get('accountContext'), c.req.header('idempotency-key'), input), 201);
    });
    app.post('/v1/me/deletion-requests/:requestId/confirm', async c => {
      if (!publicLifecycle || !lifecycle || !staged) throw new DomainError(501, 'staged_account_lifecycle_unavailable');
      const input = await body(c, deletionConfirmation), requestId = z.uuid().parse(c.req.param('requestId'));
      assertDeletable(c.get('accountContext'));
      if (!deletion) return c.json(staged.confirm(c.get('accountContext'), requestId, input));
      try { lifecycle.confirm(c.get('accountContext'), requestId, input); }
      catch (error) {
        // The ledger may already have closed the account; finish that now instead of waiting for the next pass.
        if (error instanceof DomainError && error.code === 'deletion_effect_unknown') deletion.resume();
        throw error;
      }
      deletion.finish(requestId);
      resumeApple();
      return c.json(lifecycle.receipt(requestId, c.req.query('receipt') === 'sign-in-v1'));
    });
    app.post('/v1/me/account-export', async c => {
      if (!publicExport || !lifecycle || !staged) throw new DomainError(501, 'staged_account_lifecycle_unavailable');
      const input = await body(c, exportRequest);
      const actor = c.get('accountContext');
      staged.consumeExportGrant(actor, input.grant, !!input.next);
      const result = buildAccountExport(db, actor, context => assertActive(db, context), lifecycle.adapters,
        ACCOUNT_EXPORT_MAX_BYTES, input.next, ACCOUNT_EXPORT_PART_BYTES);
      c.header('Content-Type', 'application/json; charset=utf-8');
      c.header('Content-Disposition', 'attachment; filename="form-account-export.json"');
      assertActive(db, actor);
      return c.body(result.json);
    });
    app.get('/v1/me/plus-preview', c => {
      const preview = domain.plusPreview(account(c));
      // A first plan needs workspace access. Let invited clients offer Skip before setup on gated servers.
      return c.json(requireFormPlus && preview.eligible && !preview.skipped
        ? { ...preview, requiresPlus: true } : preview);
    });
    app.post('/v1/me/plus-preview', async c => {
      const input = await body(c, plusPreviewSkip, 'strict');
      const actor = c.get('accountContext');
      return c.json(bindings.withActiveWrite(actor, () => domain.skipPlusPreview(actor.accountId, input, c.req.header('idempotency-key'))));
    });
    app.get('/v1/me/profile', c => c.json(domain.document(account(c), 'profile')));
    app.patch('/v1/me/profile', async c => { const input = await body(c, s.profilePatch);
      return c.json(bindings.withActiveWrite(c.get('accountContext'), () => changed(c,
        () => domain.patchDocument<s.Profile>(account(c), 'profile', input), () => []))); });
    app.put('/v1/me/progress-favorites', async c => {
      const input = await body(c, favoritesInput, 'strict');
      const actor = c.get('accountContext');
      return c.json(bindings.withActiveWrite(actor, () => {
        for (const id of input.order) domain.exercise(actor.accountId, id);
        return saveProgressFavorites(db, actor.accountId, input);
      }));
    });
    app.get('/v1/me/preferences', c => c.json(domain.document(account(c), 'preferences')));
    app.patch('/v1/me/preferences', async c => {
      const input = await body(c, s.preferencesPatch);
      const update = () => changed(c, () => domain.patchDocument<s.Preferences>(account(c), 'preferences', input), () => []);
      if (c.req.header('idempotency-key')) return receipt(c, 'preferences.patch', input, () => {}, () => ({ status: 200, body: update() }));
      return c.json(bindings.withActiveWrite(c.get('accountContext'), update));
    });
    app.get('/v1/me/onboarding', c => c.json(domain.onboarding(account(c))));
    app.patch('/v1/me/onboarding', async c => { const input = await body(c, s.onboardingPatch);
      return c.json(withActiveWrite(db, c.get('accountContext'), () => domain.patchOnboarding(account(c), input))); });
    app.post('/v1/me/onboarding/complete', async c => {
      const input = await body(c, s.revisionCommand);
      return receipt(c, 'onboarding.complete', input, () => { domain.onboarding(account(c)); },
        () => ({ status: 200, body: changed(c, () => domain.completeOnboarding(account(c), input.expectedRevision), () => []) }),
        new Set(['stale_revision', 'onboarding_completed', 'onboarding_incomplete']));
    });
    app.get('/v1/exercises', c => c.json({ items: domain.exercises(account(c)) }));
    app.get('/v1/exercises/:exerciseId', c => c.json(domain.exercise(account(c), id(c, 'exerciseId'))));
    app.get('/v1/plans', c => c.json({ items: domain.plans(account(c)) }));
    // The user can ask for and select a proposal. Neither operation edits the plan.
    const contextPort = config.reviewedAdaptive
      ? createAdaptiveContextPort(domain, writer, config.reviewedAdaptive) : config.sourceAdaptive;
    const adaptive = createAdaptiveHost(domain, {
      ...contextPort, writer, trainingFeedback: accountModules?.trainingFeedback,
    });
    app.post('/v1/adaptive/propose', async c => {
      c.header('Cache-Control', 'no-store');
      const input = await body(c, adaptiveRequestSchema);
      return c.json(adaptive.propose(c.get('accountContext'), input));
    });
    app.post('/v1/adaptive/decide', async c => {
      c.header('Cache-Control', 'no-store');
      const input = await body(c, adaptiveDecisionRequestSchema);
      return c.json(adaptive.decide(c.get('accountContext'), input));
    });
    if (config.adaptiveChanges === true) {
      const changes = createAdaptiveChanges(domain, writer, adaptive, afterPlanWriteWithinWrite);
      app.post('/v1/adaptive/apply', async c => {
        const input = await body(c, adaptiveApplyRequestSchema);
        return c.json(changes.apply(c.get('accountContext'), input, c.req.header('idempotency-key')));
      });
      app.post('/v1/adaptive/undo', async c => {
        const input = await body(c, adaptiveUndoRequestSchema);
        return c.json(changes.undo(c.get('accountContext'), input, c.req.header('idempotency-key')));
      });
    }
    app.post('/v1/plans/first', async c => {
      const input = await body(c, s.firstPlanConfirmation);
      const result = await firstPlan.create(c.get('accountContext'), input, c.req.header('idempotency-key'));
      account(c);
      return c.json(result, 201);
    });
    app.post('/v1/plans', async c => {
      const input = await body(c, s.planFields);
      return receipt(c, 'plan.create', input, () => {}, () => ({ status: 201,
        body: changed(c, () => domain.createPlan(account(c), input), plan => [{ kind: 'plan', id: plan.id }]) }));
    });
    app.get('/v1/plans/:planId', c => c.json(domain.plan(account(c), id(c, 'planId'))));
    app.patch('/v1/plans/:planId', async c => { const input = await body(c, s.planPatch);
      const actor = Object.freeze({ ...c.get('accountContext') });
      return c.json(bindings.withActiveWrite(actor, () => domain.patchPlan(account(c), id(c, 'planId'), input,
        plan => afterPlanWriteWithinWrite(actor, plan)))); });
    app.post('/v1/plans/:planId/archive', async c => {
      const planId = id(c, 'planId'), input = await body(c, s.revisionCommand);
      return receipt(c, `plan.archive:${planId}`, input, () => { domain.plan(account(c), planId); },
        () => ({ status: 200, body: changed(c, () => domain.archivePlan(account(c), planId, input.expectedRevision), () => [{ kind: 'plan', id: planId }]) }));
    });
    app.post('/v1/workout-sessions', async c => {
      const input = await body(c, s.sessionCreate);
      return receipt(c, 'session.create', input, () => { domain.plan(account(c), input.planId); }, () => {
        // Checked in the same write as the start, so two phones, or a request that arrives late, cannot both create one.
        const active = input.ifNoneActive ? domain.activeSession(account(c)) : null;
        if (active) return { status: 200, body: { started: false, session: active } };
        const session = changed(c, () => domain.startSession(account(c), input.planId, input.expectedPlanRevision, input.itemIds), value => [{ kind: 'session', id: value.id }]);
        return { status: 201, body: input.ifNoneActive ? { started: true, session } : session };
      });
    });
    app.get('/v1/workout-sessions/active', c => c.json({ session: domain.activeSession(account(c)) }));
    app.get('/v1/workout-sessions/:sessionId', c => c.json(domain.session(account(c), id(c, 'sessionId'))));
    app.post('/v1/workout-sessions/:sessionId/sets', async c => {
      const sessionId = id(c, 'sessionId'), input = await body(c, z.union([s.setCreate, s.sourceSetCreate, s.nextSetCreate, s.nextSourceSetCreate]));
      return receipt(c, `set.create:${sessionId}`, input, () => domain.authorizeOccurrence(account(c), sessionId, input.occurrenceId),
        () => ({ status: 201, body: changed(c, () => domain.createSet(account(c), sessionId, input), () => [{ kind: 'session', id: sessionId }]) }));
    });
    app.patch('/v1/workout-sessions/:sessionId/sets/:setId', async c => {
      const sessionId = id(c, 'sessionId'), setId = id(c, 'setId'), input = await body(c, z.union([s.setPatch, s.sourceSetPatch]));
      return receipt(c, `set.edit:${sessionId}:${setId}`, input, () => { domain.set(account(c), sessionId, setId); },
        () => ({ status: 200, body: changed(c, () => domain.patchSet(account(c), sessionId, setId, input), () => [{ kind: 'session', id: sessionId }]) }));
    });
    app.post('/v1/workout-sessions/:sessionId/sets/:setId/void', async c => {
      const sessionId = id(c, 'sessionId'), setId = id(c, 'setId'), input = await body(c, s.revisionCommand);
      return receipt(c, `set.void:${sessionId}:${setId}`, input, () => { domain.set(account(c), sessionId, setId); },
        () => ({ status: 200, body: changed(c, () => domain.voidSet(account(c), sessionId, setId, input.expectedRevision), () => [{ kind: 'session', id: sessionId }]) }));
    });
    app.post('/v1/workout-sessions/:sessionId/complete', async c => {
      const sessionId = id(c, 'sessionId'), input = await body(c, s.revisionCommand);
      return receipt(c, `session.complete:${sessionId}`, input, () => { domain.session(account(c), sessionId); },
        () => ({ status: 200, body: changed(c, () => domain.completeSession(account(c), sessionId, input.expectedRevision), () => [{ kind: 'session', id: sessionId }]) }));
    });
    // Every workout in a page repeats its whole plan, and apps already installed refuse a page without that. Compressed, a page is
    // about a seventh of the size, which counts because Today and Progress read it each time they are opened.
    app.use('/v1/history', compress({ encoding: 'gzip' }));
    app.get('/v1/history', c => {
      const limit = z.coerce.number().int().min(1).max(50).parse(c.req.query('limit') ?? '20');
      const before = c.req.query('before'); if (before) z.string().min(1).max(256).parse(before);
      const page = domain.history(account(c), limit, before);
      if (c.get('deletionHistoryOnly'))
        return c.json({ items: page.items.map(({ id, status }) => ({ id, status })), nextBefore: page.nextBefore });
      return c.json(page);
    });
    app.get('/v1/stats', c => c.json(domain.stats(account(c))));
    app.route('/v1/stats', createTrainingStatsRoutes<Env>({ db, now: clock, context: c => { const actor = c.get('accountContext'); assertActive(db, actor); return actor; } }));
    app.get('/v1/exercises/:exerciseId/cue-preferences', c => c.json(withActiveWrite(db, c.get('accountContext'), () => domain.cues(account(c), id(c, 'exerciseId')))));
    app.patch('/v1/exercises/:exerciseId/cue-preferences', async c => { const input = await body(c, s.cuePatch);
      return c.json(withActiveWrite(db, c.get('accountContext'), () => domain.patchCues(account(c), id(c, 'exerciseId'), input))); });
    app.get('/v1/entitlements', c => {
      return c.json({ accountId: account(c), appAccountToken: account(c), ...entitlements(c.get('accountContext')), purchases: capabilities() });
    });
    app.post('/v1/promo-redemptions', async c => {
      const input = await body(c, s.promoRedemption);
      return receipt(c, 'promo.redeem', { code: input.code.toUpperCase() }, () => {}, () => ({ status: 201, body: domain.redeem(account(c), input.code) }));
    });
    if (appleCheckout) {
      app.get('/v1/purchases/apple/eligibility', c => c.json(appleCheckout.appleEligibility(c.get('accountContext'))));
      app.post('/v1/purchases/apple/reserve', async c => {
        const input = await body(c, z.unknown());
        return c.json(appleCheckout.appleReserve(c.get('accountContext'), input));
      });
      app.post('/v1/purchases/apple/dispatch', async c => {
        const input = await body(c, z.unknown());
        return c.json(appleCheckout.appleDispatch(c.get('accountContext'), input, c.req.header('idempotency-key')));
      });
      app.post('/v1/purchases/apple/recover', async c => {
        const input = await body(c, z.unknown());
        return c.json(appleCheckout.appleRecover(c.get('accountContext'), input, c.req.header('idempotency-key')));
      });
      app.post('/v1/purchases/apple/cancel', async c => {
        const input = await body(c, z.unknown());
        return c.json(appleCheckout.appleCancel(c.get('accountContext'), input));
      });
    }
    if (commerce && config.testCommerce) {
      const offers = createWebOffers(db, config.testCommerce.configuration.stripe, config.secret);
      app.get('/v1/purchases/web/catalog', async c => {
        const actor = c.get('accountContext');
        return c.json(offers.catalog(actor, await commerce.catalog(actor)));
      });
      app.post('/v1/purchases/web/checkout', async c => {
        const actor = c.get('accountContext');
        const key = c.req.header('idempotency-key');
        const selection = offers.selection(actor, await body(c, z.unknown()), key);
        return c.json(await commerce.checkout(actor, selection.input, key, selection.verify));
      });
    }
    if (reconcile) app.post('/v1/purchases/apple/reconcile', async c => {
      const input = await body(c, z.unknown());
      return c.json(await reconcile(c.get('accountContext'), input));
    });
    const restore = commerce?.appleRestore ?? appleEvents?.reconcileKnown;
    if (restore) app.post('/v1/purchases/apple/restore', async c => {
      await body(c, z.object({}).strict());
      return c.json(await restore(c.get('accountContext')));
    });
    if (receiptConfig) app.post('/v1/purchases/apple/acknowledge', async c => {
      const parsed = parseAppleDeliveryRequest(await body(c, z.unknown()));
      if (!parsed) throw new DomainError(422, 'invalid_request');
      if (c.req.header('idempotency-key') !== parsed.idempotencyKey) throw new DomainError(409, 'idempotency_mismatch');
      if (!receiptConfig.products.some(product => product.productId === parsed.productId))
        throw new DomainError(422, 'apple_product_not_allowed');
      return c.json(recoverAppleReceipt(db, c.get('accountContext'), parsed, receiptConfig.bundleId));
    });
    app.post('/v1/purchases/apple/verify', async c => {
      const input = await body(c, z.unknown());
      if (appleCheckout) return c.json(await appleCheckout.appleVerify(c.get('accountContext'), input, c.req.header('idempotency-key')));
      const parsed = parseAppleDeliveryRequest(input);
      if (!parsed) throw new DomainError(422, 'invalid_request');
      const key = c.req.header('idempotency-key');
      if (key && key !== parsed.idempotencyKey) throw new DomainError(409, 'idempotency_mismatch');
      if (!appleConfig) throw new DomainError(501, 'purchase_verification_unconfigured');
      return c.json(await purchases.deliver(account(c), parsed, c.get('accountContext')));
    });
    app.post('/v1/transcriptions', async c => {
      if (!config.grok) throw new DomainError(501, 'transcription_unconfigured');
      if (c.req.header('content-type') !== 'audio/wav') throw new DomainError(415, 'wav_required');
      return c.json(await transcription.transcribe(account(c), c.req.header('idempotency-key'), new Uint8Array(await c.req.arrayBuffer()), c.get('accountContext')), 201);
    });
    app.get('/v1/transcriptions/:attemptId', c => c.json(transcription.get(account(c), id(c, 'attemptId'))));
    mountLiveWebHost(app, config.webRoot);
    // With limits on or off. Only the runtime owner's exclusive lock proves that no other server is using this database.
    // A failure here holds up neither the start nor a deletion: the same turns are closed again at the next chance.
    const closeAbandonedTurns = (othersStopped: boolean) => {
      try { lifecycleAccountModules?.recoverInterrupted(othersStopped); }
      catch { writeLine('Interrupted coaching turns could not be closed. The server will try again.'); }
    };
    // An earlier version may not know how to close a turn left behind, and a turn left behind blocks that account's deletion.
    const finishOwnTurns = () => {
      let left: number | undefined;
      try { left = lifecycleAccountModules?.finishOwnTurns() ?? 0; } catch { /* Not known, so the operator is told. */ }
      if (left !== 0) writeLine(`${left ?? 'Some'} coaching turns may be unfinished. Before going back to an earlier version, start this one again and stop it after five minutes.`);
    };
    closeAbandonedTurns(runtime !== undefined);
    deletion?.resume();
    // Only the admitted test commerce host can send. Recover committed work on
    // startup and pick up new cancellations outside webhook and lifecycle writes.
    const cancellations = new AbortController();
    const sendCancellations = () => {
      void commerce?.sendStripeCancellations(cancellations.signal).catch(() => {
        if (!cancellations.signal.aborted) writeLine('Stripe cancellations could not be checked. The server will try again.');
      });
    };
    const cancellationTimer = commerce ? setInterval(sendCancellations, 60_000) : undefined;
    cancellationTimer?.unref();
    sendCancellations();
    const stopCancellations = () => { clearInterval(cancellationTimer); cancellations.abort(); };
    const deletionTimer = deletion ? setInterval(() => { closeAbandonedTurns(false); deletion.resume(); }, deletionRetryMs) : undefined;
    deletionTimer?.unref();
    const appleTimer = appleQueue?.enabled ? setInterval(resumeApple, 30_000) : undefined;
    appleTimer?.unref();
    resumeApple();
    return { ...(lifecycle?{lifecycle}:{}), ...(deletion?{accountDeletion:deletion}:{}), ...(accountModules?{sourceAccountModules:accountModules}:{}), ...(lifecycleFactories?{reconcileModulesRestore:lifecycleFactories.reconcileRestore}:{}), app, auth, domain, db, migrationBackups: storage.migrationBackups,
      handleRequest: (request, peerAddress) => {
        if(closing||stopping) return new Response(null,{status:503});
        runtime?.assertServing();
        const headers = new Headers(request.headers);
        headers.set('x-form-peer-ip', clientAddress(peerAddress, request.headers));
        headers.delete('x-forwarded-for'); headers.delete('x-real-ip');
        // Copying Request wraps its body in an eagerly pulled stream; preserve the untouched body until a route reads it.
        const init: RequestInit & { duplex: 'half' } = {
          method: request.method, headers, body: request.body, duplex: 'half', signal: request.signal,
          cache: request.cache, credentials: request.credentials, integrity: request.integrity,
          keepalive: request.keepalive, mode: request.mode, redirect: request.redirect,
          referrer: request.referrer, referrerPolicy: request.referrerPolicy,
        };
        return app.fetch(new Request(request.url, init));
      }, stop: async waitMs => {
        stopping=true; stopCancellations(); liveSessions?.drain();
        for(const end=performance.now()+waitMs; (activeRequests || liveSessions?.pending) && performance.now()<end;) await delay(20);
        // A request that never ends must not keep the server from starting again. Once the database is closed it can save nothing.
        if(closing) return; closing=true; clearInterval(deletionTimer); clearInterval(appleTimer); appleQueue?.close(); liveSessions?.close(); nutrition?.close(); finishOwnTurns();
        if(runtime) runtime.close(true); else if(db.open) db.close();
      }, close: (clean=true) => {
        if(closing) return; closing=true; stopCancellations(); clearInterval(deletionTimer); clearInterval(appleTimer); appleQueue?.close(); liveSessions?.close(); nutrition?.close(); if(clean) finishOwnTurns();
        if(activeRequests) { runtime?.close(false); if(db.open) db.close(); throw new Error('Requests must drain before clean close'); }
        if(runtime) runtime.close(clean); else if(db.open) db.close();
      } };
  } catch (error) { liveSessions?.close(); nutrition?.close(); if(runtime) runtime.close(false); else if(db.open) db.close(); throw error; }
}
