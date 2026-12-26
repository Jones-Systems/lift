import { z } from 'zod';
import type { Domain } from '../domain.js';
import { DomainError, revision } from '../errors.js';
import type { CanonicalAccountWriter } from '../integration/account-modules/canonical-writer.js';
import { assertAccountActive } from '../lifecycle/guards.js';
import type { AccountContext } from '../lifecycle/types.js';
import type { Preferences } from '../schemas.js';
import { command } from '../storage.js';
import { defaultUiCustomizationConfig } from './defaults.js';
import { uiConfigPatch, uiConfigPut, uiConfigReset, uiCustomizationConfig, type UiCustomizationConfig } from './schemas.js';

export const UI_CUSTOMIZATION_DOCUMENT_KIND = 'ui-customization';
export const UI_CUSTOMIZATION_RECEIPT_FIELDS = [
  'revision', 'derived', 'updatedAt', 'config', 'schema', 'navigation', 'items', 'destination', 'label', 'icon',
  'home', 'workouts', 'reports', 'plans', 'blocks', 'id', 'type', 'hidden', 'settings', 'showIllustration',
  'viewMode', 'listDays', 'range', 'reportTypes', 'maxReports', 'count', 'showMovements', 'style',
  'session', 'showRestTimer', 'showCues', 'coach', 'inputDefault', 'showQuickChips', 'quickChips', 'showPlanBanner',
  'theme', 'preset', 'colors', 'primary', 'accent', 'paper', 'surface', 'corners', 'density', 'fontScale',
] as const;

export function projectUiCustomizationDocument(raw: unknown): UiCustomizationConfig {
  const parsed = uiCustomizationConfig.safeParse(raw);
  if (!parsed.success) throw new DomainError(503, 'account_export_invalid_data');
  return parsed.data;
}

const savedView = z.object({
  revision: z.number().int().positive(), derived: z.literal(false), updatedAt: z.iso.datetime(), config: uiCustomizationConfig,
}).strict();

// Project the entire receipt before export. The generic plan-item filter would strip navigation.items.
export function projectUiCustomizationReceipt(raw: unknown) {
  const parsed = savedView.safeParse(raw);
  if (!parsed.success) throw new DomainError(503, 'account_export_invalid_data');
  return parsed.data;
}

function valid<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new DomainError(422, 'invalid_request', 'Check the submitted fields.',
    result.error.issues.map(({ path, message }) => ({ path, message })));
  return result.data;
}

export type UiCustomizationView = {
  revision: number;
  derived: boolean;
  updatedAt: string | null;
  config: UiCustomizationConfig;
};
type Row = { revision: number; data: string; updatedAt: string | null };
type Mutation = (accountId: string, actor: AccountContext, key: string | undefined, input: unknown) => UiCustomizationView;

export function createUiCustomizationService(domain: Domain, writer: CanonicalAccountWriter, clock = Date.now) {
  const db = domain.db, kind = UI_CUSTOMIZATION_DOCUMENT_KIND;
  const defaults = (accountId: string) =>
    defaultUiCustomizationConfig(domain.document<Preferences>(accountId, 'preferences').appMode);

  function get(accountId: string): UiCustomizationView {
    assertAccountActive(db, accountId);
    const row = db.prepare(`SELECT d.revision,d.data,r.created_at AS updatedAt FROM documents d
      LEFT JOIN document_revisions r USING(account_id,kind,revision)
      WHERE d.account_id=? AND d.kind=?`).get(accountId, kind) as Row | undefined;
    if (!row) return { revision: 0, derived: true, updatedAt: null, config: defaults(accountId) };
    const { revision, updatedAt } = row;
    try {
      return savedView.parse({ revision, derived: false, updatedAt, config: JSON.parse(row.data) });
    } catch { throw new DomainError(503, 'stored_ui_config_invalid'); }
  }

  function mutation<T extends { expectedRevision: number }>(operation: string, schema: z.ZodType<T>,
    apply: (input: T, current: UiCustomizationConfig, accountId: string) => UiCustomizationConfig): Mutation {
    return (accountId, actor, key, raw) => {
      if (accountId !== actor.accountId) throw new DomainError(403, 'account_mismatch');
      const input = valid(schema, raw);
      // Replays must return the original snapshot even after later writes or mode changes.
      const saved = writer.lifecycle.withActiveWrite(actor, () => {
        const result = command(db, accountId, operation, key, input, () => writer.assertWithinWrite(actor), () => {
          const current = get(accountId);
          revision(current.revision, input.expectedRevision);
          const config = apply(input, current.config, accountId);
          const data = JSON.stringify(config), updatedAt = new Date(clock()).toISOString();
          const next = current.revision + 1;
          if (current.derived) {
            db.prepare('INSERT INTO documents VALUES (?,?,1,?)').run(accountId, kind, data);
          } else {
            const change = db.prepare('UPDATE documents SET revision=?,data=? WHERE account_id=? AND kind=? AND revision=?')
              .run(next, data, accountId, kind, current.revision);
            if (change.changes !== 1) throw new DomainError(409, 'stale_revision');
          }
          db.prepare('INSERT INTO document_revisions VALUES (?,?,?,?,?)').run(accountId, kind, next, data, updatedAt);
          return { status: 200, body: { revision: next, derived: false, updatedAt, config } };
        });
        const parsed = savedView.safeParse(result.body);
        if (!parsed.success) throw new DomainError(503, 'stored_ui_config_invalid');
        return parsed.data;
      });
      writer.lifecycle.assertActive(actor);
      return saved;
    };
  }

  return {
    get,
    put: mutation('ui-customization.put', uiConfigPut, input => input.config),
    patch: mutation('ui-customization.patch', uiConfigPatch, ({ expectedRevision: _, ...sections }, current) =>
      valid(uiCustomizationConfig, { ...current, ...sections })),
    reset: mutation('ui-customization.reset', uiConfigReset, (_input, _current, accountId) => uiCustomizationConfig.parse(defaults(accountId))),
  };
}
