import { z } from 'zod';
import { assertTimeZone } from '../activity/calendar.js';
import type { AccountContext } from '../lifecycle/types.js';
import { promoDefinition } from '../schemas.js';
import type { Sqlite } from '../storage.js';
import { createUsageLimitsConfiguration, identifierPattern, MAX_CAPABILITIES, usageOperationKinds, type UsagePolicyConfig } from './policy.js';
import type { UsageLedgerOptions } from './types.js';

// The same rules the ledger applies when it resolves a person's rights, checked before the server starts.
const names = z.array(z.string().regex(identifierPattern)).max(MAX_CAPABILITIES);
/** Deployment settings. Limits, period, and who may use coaching are all written out; nothing has a default. */
export const usageLimitsSettings = z.strictObject({
  policy: z.custom<UsagePolicyConfig>(value => value !== null && typeof value === 'object'),
  grants: z.strictObject({
    grantPolicyId: z.string().min(1).max(160),
    operations: z.array(z.enum(usageOperationKinds)).min(1),
    /** Capabilities for every signed-in account. */
    everyone: names,
    /** Extra capabilities by active entitlement name, exactly as `GET /v1/entitlements` lists it. */
    entitlements: z.record(z.string().min(1).max(160), names),
  }).refine(grants => new Set([...grants.everyone, ...Object.values(grants.entitlements).flat()]).size <= MAX_CAPABILITIES),
});
export type UsageLimitsSettings = z.infer<typeof usageLimitsSettings>;

export function parseUsageLimitsSettings(input: unknown): UsageLimitsSettings {
  const settings = usageLimitsSettings.parse(input);
  configurationFor(settings, () => []);
  assertReachesSomeone(settings);
  return settings;
}

/** A misspelled name would refuse coaching to everyone, and nothing would say why. The refused name itself is not repeated. */
function assertReachesSomeone({ policy, grants }: UsageLimitsSettings): void {
  const refuse = (...path: (string | number)[]): never => { throw new z.ZodError([{ code: 'custom', path: ['grants', ...path], message: 'usage_grants_unusable', input: undefined }]); };
  const used = Object.values(policy.operations).map(operation => operation!.capability), unused = (names: readonly string[]) => names.findIndex(name => !used.includes(name));
  if (unused(grants.everyone) >= 0) refuse('everyone', unused(grants.everyone));
  for (const [entitlement, granted] of Object.entries(grants.entitlements)) {
    if (!promoDefinition.shape.entitlement.safeParse(entitlement).success) refuse('entitlements');
    if (unused(granted) >= 0) refuse('entitlements', entitlement, unused(granted));
  }
  const held = [...grants.everyone, ...Object.values(grants.entitlements).flat()];
  const unreachable = grants.operations.findIndex(operation => !held.includes(policy.operations[operation]!.capability));
  if (unreachable >= 0) refuse('operations', unreachable);
}

function configurationFor(settings: UsageLimitsSettings, activeEntitlements: (actor: AccountContext) => readonly string[]) {
  const { grantPolicyId, operations, everyone, entitlements } = settings.grants;
  const configuration = createUsageLimitsConfiguration({ policy: settings.policy, grants: {
    grantPolicyId, configuredOperations: operations,
    resolveCapabilities: actor => [...new Set([...everyone,
      ...activeEntitlements(actor).flatMap(name => Object.hasOwn(entitlements, name) ? entitlements[name]! : [])])],
  } });
  return configuration!;
}

/** The time zone the person saved with their schedule, otherwise the one on their activity calendar. */
export function savedTimeZone(db: Sqlite, accountId: string): string | undefined {
  if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='documents'").get()) {
    const schedule = db.prepare("SELECT json_extract(data,'$.zone') AS zone FROM documents WHERE account_id=? AND kind='schedule' AND json_valid(data)")
      .get(accountId) as { zone: unknown } | undefined;
    if (typeof schedule?.zone === 'string') {
      try { return assertTimeZone(schedule.zone); } catch { /* Invalid schedule zones fall back to the activity calendar. */ }
    }
  }
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='activity_calendar'").get()) return undefined;
  return (db.prepare('SELECT time_zone FROM activity_calendar WHERE account_id=?').get(accountId) as { time_zone: string } | undefined)?.time_zone;
}

export type UsageLimitsBinding = Required<Pick<UsageLedgerOptions, 'policy' | 'resolveRights' | 'timeZoneFor'>>;
export function bindUsageLimits(db: Sqlite, settings: UsageLimitsSettings,
  activeEntitlements: (actor: AccountContext) => readonly string[]): UsageLimitsBinding {
  return Object.freeze({ ...configurationFor(settings, activeEntitlements), timeZoneFor: (accountId: string) => savedTimeZone(db, accountId) });
}
